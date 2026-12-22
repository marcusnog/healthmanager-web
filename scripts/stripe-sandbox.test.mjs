// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { billingCatalog, configureStripeSandbox } from "./stripe-sandbox.mjs";

const credential = "sk_test_FakeCredentialOnlyForOfflineTests";
const response = (data, status = 200) => ({ status, ok: status < 400, json: async () => structuredClone(data) });
const list = data => response({ data, has_more: false });

function fakeStripe() {
  const products = new Map();
  const prices = new Map();
  const writes = [];
  const metadata = params => Object.fromEntries([...params.entries()].filter(([key]) => key.startsWith("metadata[")).map(([key,value]) => [key.slice(9, -1), value]));
  const fetchImpl = vi.fn(async (url, options) => {
    expect(url.origin).toBe("https://api.stripe.com");
    expect(options.headers.Authorization).toBe(`Bearer ${credential}`);
    expect(options.redirect).toBe("error");
    const endpoint = url.pathname.replace("/v1/", "");
    if (options.method === "GET") {
      if (endpoint === "products") throw Error("Unexpected product listing");
      if (endpoint.startsWith("products/")) return products.has(endpoint.slice(9)) ? response(products.get(endpoint.slice(9))) : response({}, 404);
      if (endpoint === "prices") return list([...prices.values()].filter(price => price.lookup_key === url.searchParams.get("lookup_keys[]") && String(price.active) === url.searchParams.get("active")));
    }
    expect(options.method).toBe("POST");
    expect(options.headers["Idempotency-Key"]).toBeTruthy();
    const params = options.body;
    writes.push({ endpoint, params, idempotency: options.headers["Idempotency-Key"] });
    if (endpoint === "products") {
      const id = params.get("id");
      const resource = { object: "product", id, name: params.get("name"), active: true, livemode: false, metadata: metadata(params) };
      expect(products.has(id)).toBe(false);
      products.set(id, resource);
      return response(resource);
    }
    if (endpoint === "prices") {
      const id = `price_${prices.size + 1}`;
      const resource = {
        object: "price", id, product: params.get("product"), currency: params.get("currency"), active: true,
        livemode: false, unit_amount: Number(params.get("unit_amount")), type: "recurring", billing_scheme: "per_unit", lookup_key: params.get("lookup_key"),
        recurring: { interval: params.get("recurring[interval]"), interval_count: Number(params.get("recurring[interval_count]")), usage_type: params.get("recurring[usage_type]") },
        metadata: metadata(params),
      };
      expect([...prices.values()].some(price => price.lookup_key === resource.lookup_key)).toBe(false);
      prices.set(id, resource);
      return response(resource);
    }
    throw new Error("Operação inesperada");
  });
  return { fetchImpl, products, prices, writes };
}

describe("catálogo de teste", () => {
  it("prepara três produtos e seis preços sem duplicar recursos ou criar links de pagamento", async () => {
    const { fetchImpl, products, prices, writes } = fakeStripe();
    const first = await configureStripeSandbox({ credential, fetchImpl });
    expect(products.size).toBe(3);
    expect(prices.size).toBe(6);
    expect([...prices.values()].map(price => price.unit_amount)).toEqual([9900, 95040, 19900, 191040, 39900, 383040]);
    expect(await configureStripeSandbox({ credential, fetchImpl })).toEqual(first);
    expect(writes).toHaveLength(9);
    expect(Object.keys(first)).toEqual(billingCatalog.map(plan => plan.plan));
  });

  it("recusa credenciais de produção antes da primeira chamada", async () => {
    const { fetchImpl } = fakeStripe();
    await expect(configureStripeSandbox({ credential: "sk_live_fixture", fetchImpl })).rejects.toThrow();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("interrompe antes de criar preços se um valor existente divergir", async () => {
    const { fetchImpl, prices, writes } = fakeStripe();
    await configureStripeSandbox({ credential, fetchImpl });
    prices.delete("price_1");
    prices.get("price_6").unit_amount = 1;
    await expect(configureStripeSandbox({ credential, fetchImpl })).rejects.toThrow(/Conflito/);
    expect(writes).toHaveLength(9);
  });
});
