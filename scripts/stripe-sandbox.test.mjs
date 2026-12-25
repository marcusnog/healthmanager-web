// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { billingCatalog, billingCatalogFor, configureStripeCatalog, configureStripeSandbox, main } from "./stripe-sandbox.mjs";
import catalog from "../src/app/institucional/plan-catalog.json";

const credential = "sk_test_FakeCredentialOnlyForOfflineTests";
const response = (data, status = 200) => ({ status, ok: status < 400, json: async () => structuredClone(data) });
const list = data => response({ data, has_more: false });

function fakeStripe({ key = credential, livemode = false } = {}) {
  const products = new Map();
  const prices = new Map();
  const writes = [];
  const metadata = params => Object.fromEntries([...params.entries()].filter(([key]) => key.startsWith("metadata[")).map(([key,value]) => [key.slice(9, -1), value]));
  const fetchImpl = vi.fn(async (url, options) => {
    expect(url.origin).toBe("https://api.stripe.com");
    expect(options.headers.Authorization).toBe(`Bearer ${key}`);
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
      const resource = { object: "product", id, name: params.get("name"), active: true, livemode, metadata: metadata(params) };
      expect(products.has(id)).toBe(false);
      products.set(id, resource);
      return response(resource);
    }
    if (endpoint === "prices") {
      const id = `price_${prices.size + 1}`;
      const resource = {
        object: "price", id, product: params.get("product"), currency: params.get("currency"), active: true,
        livemode, unit_amount: Number(params.get("unit_amount")), type: "recurring", billing_scheme: "per_unit", lookup_key: params.get("lookup_key"),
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

const liveKey = "rk_live_fixture";

describe("catálogo live", () => {
  it("cria produtos e preços separados, com os mesmos valores", async () => {
    const stripe = fakeStripe({ key: liveKey, livemode: true });
    const result = await configureStripeCatalog({ credential: liveKey, mode: "live", fetchImpl: stripe.fetchImpl });
    expect([...stripe.products.keys()]).toEqual(["essencial", "profissional", "clinica"].map(plan => `prod_hm_saas_live_${plan}`));
    expect([...stripe.prices.values()].map(price => price.unit_amount)).toEqual([9900, 95040, 19900, 191040, 39900, 383040]);
    for (const price of stripe.prices.values()) {
      expect(price.lookup_key).toMatch(/^hm_saas_live_v1_/);
      expect(price.metadata.hm_catalog).toBe("healthmanager-saas-live-v1");
    }
    expect(stripe.writes.every(write => write.idempotency.startsWith("healthmanager-saas-live-v1:"))).toBe(true);
    expect(Object.keys(result)).toEqual(["essencial", "profissional", "clinica"]);
  });

  it("recusa objetos de teste retornados a uma chave live", async () => {
    const stripe = fakeStripe({ key: liveKey, livemode: false });
    await expect(configureStripeCatalog({ credential: liveKey, mode: "live", fetchImpl: stripe.fetchImpl })).rejects.toThrow(/Conflito/);
  });

  it.each([
    ["live", "sk_test_FakeCredential"], ["test", "sk_live_FakeCredential"], ["live", "pk_live_FakeCredential"], ["live", undefined], ["outro", "sk_test_FakeCredential"],
  ])("recusa no modo %s uma chave incompatível sem chamar a Stripe nem exibi-la", async (mode, key) => {
    const fetchImpl = vi.fn();
    const error = await configureStripeCatalog({ credential: key, mode, fetchImpl }).catch(reason => reason);
    expect(error).toBeInstanceOf(Error);
    if (key) expect(error.message).not.toContain(key);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe("linha de comando", () => {
  const quiet = () => ({ log: vi.spyOn(console, "log").mockImplementation(() => {}), table: vi.spyOn(console, "table").mockImplementation(() => {}) });
  afterEach(() => vi.restoreAllMocks());

  it.each([[[]], [["--dry-run"]]])("usa dry-run de teste por padrão (%j)", async args => {
    const spies = quiet();
    const fetchImpl = vi.fn();
    await main(args, { env: {}, fetchImpl });
    expect(spies.table.mock.calls[0][0][0].lookup_key).toBe("hm_saas_test_v1_essencial_monthly");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("mostra o catálogo live em dry-run sem ler chave", async () => {
    const spies = quiet();
    const fetchImpl = vi.fn();
    await main(["--live", "--dry-run"], { env: {}, fetchImpl });
    expect(spies.table.mock.calls[0][0][0].lookup_key).toBe("hm_saas_live_v1_essencial_monthly");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each([
    [["--live"]], [["--live", "--apply"]], [["--live", "--confirm-live"]], [["--apply", "--confirm-live"]],
    [["--live", "--apply", "--confirm-live", "--extra"]], [["--live", "--live", "--apply"]],
  ])("recusa combinação incompleta %j", async args => {
    const fetchImpl = vi.fn();
    await expect(main(args, { env: { STRIPE_LIVE_CATALOG_KEY: liveKey, STRIPE_SANDBOX_SECRET_KEY: credential }, fetchImpl })).rejects.toThrow();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("em live usa somente STRIPE_LIVE_CATALOG_KEY e nunca imprime a chave", async () => {
    const spies = quiet();
    const stripe = fakeStripe({ key: liveKey, livemode: true });
    await expect(main(["--live", "--apply", "--confirm-live"], { env: { STRIPE_SANDBOX_SECRET_KEY: liveKey }, fetchImpl: stripe.fetchImpl })).rejects.toThrow();
    expect(stripe.fetchImpl).not.toHaveBeenCalled();
    await main(["--live", "--apply", "--confirm-live"], { env: { STRIPE_LIVE_CATALOG_KEY: liveKey }, fetchImpl: stripe.fetchImpl });
    expect(stripe.prices.size).toBe(6);
    expect(JSON.stringify(spies.log.mock.calls)).not.toContain(liveKey);
  });
});

// Espelho de HealthManager.Application/SubscriptionCatalog.cs, que fica no repositório da API.
const apiPrices = [
  ["essencial", "monthly", 9900], ["essencial", "annual", 95040],
  ["profissional", "monthly", 19900], ["profissional", "annual", 191040],
  ["clinica", "monthly", 39900], ["clinica", "annual", 383040],
];
const apiCatalog = "../HealthManager/src/HealthManager.Application/SubscriptionCatalog.cs";

describe("preços", () => {
  it("exibe os mesmos valores que a API cobra e o script cadastra", () => {
    const shown = Object.entries(catalog.plans).flatMap(([plan, data]) => [[plan, "monthly", data.monthlyCents], [plan, "annual", data.annualCents]]);
    expect(shown).toEqual(apiPrices);
    for (const mode of ["test", "live"]) {
      expect(billingCatalogFor(mode).flatMap(plan => plan.prices.map(price => [plan.plan, price.cycle, price.amount]))).toEqual(apiPrices);
    }
    expect(billingCatalog).toEqual(billingCatalogFor("test"));
  });

  it.skipIf(!existsSync(apiCatalog))("confere o espelho com SubscriptionCatalog.cs quando a API está ao lado", () => {
    const source = readFileSync(apiCatalog, "utf8");
    const declared = [...source.matchAll(/new\("(\w+)", "(\w+)", (\d+)\)/g)].map(([, plan, cycle, cents]) => [plan, cycle, Number(cents)]);
    expect(declared).toEqual(apiPrices);
  });
});
