import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import catalog from "../src/app/institucional/plan-catalog.json" with { type: "json" };

const catalogTag = "healthmanager-saas-test-v1";
const cycles = [["monthly", "month", "monthlyCents"], ["annual", "year", "annualCents"]];

export const billingCatalog = Object.entries(catalog.plans).map(([plan, data]) => ({
  plan,
  name: `HealthManager - ${data.name}`,
  productId: `prod_hm_saas_test_${plan}`,
  prices: cycles.map(([cycle, interval, amountField]) => ({
    cycle,
    interval,
    currency: catalog.currency,
    amount: data[amountField],
    lookupKey: `hm_saas_test_v1_${plan}_${cycle}`,
  })),
}));

function fail(message) {
  throw new Error(message);
}

function requireTestKey(credential) {
  if (typeof credential !== "string" || !/^(sk|rk)_test_[A-Za-z0-9]+$/.test(credential) || credential !== credential.trim()) {
    fail("Use somente uma chave secreta ou restrita de teste da Stripe. Chaves live e publishable são recusadas.");
  }
}

function stripeClient(credential, fetchImpl) {
  requireTestKey(credential);
  return async function request(path, { method = "GET", params = {}, idempotencyKey, allowMissing = false } = {}) {
    const url = new URL(`https://api.stripe.com/v1/${path}`);
    const headers = { Authorization: `Bearer ${credential}`, Accept: "application/json", "Stripe-Version": "2025-03-31.basil" };
    const encoded = new URLSearchParams(params);
    const options = { method, headers, redirect: "error", signal: AbortSignal.timeout(30_000) };
    if (method === "POST") {
      headers["Content-Type"] = "application/x-www-form-urlencoded";
      headers["Idempotency-Key"] = idempotencyKey;
      options.body = encoded;
    } else {
      url.search = encoded.toString();
    }
    let response;
    try {
      response = await fetchImpl(url, options);
    } catch {
      fail("Falha de conexão com a API Stripe de teste.");
    }
    if (allowMissing && response.status === 404) return null;
    if (!response.ok) fail(`A API Stripe de teste recusou a operação (HTTP ${response.status}).`);
    try {
      return await response.json();
    } catch {
      fail("Resposta inválida da API Stripe de teste.");
    }
  };
}

async function listAll(request, path, params = {}) {
  const result = [];
  let cursor;
  const seen = new Set();
  do {
    const page = await request(path, { params: { ...params, limit: "100", ...(cursor ? { starting_after: cursor } : {}) } });
    if (!Array.isArray(page?.data) || typeof page.has_more !== "boolean") fail("Lista inválida da API Stripe.");
    result.push(...page.data);
    if (!page.has_more) return result;
    cursor = page.data.at(-1)?.id;
    if (!cursor || seen.has(cursor)) fail("Paginação inválida da API Stripe.");
    seen.add(cursor);
  } while (cursor);
  return result;
}

const tagged = (metadata) => Object.fromEntries(Object.entries(metadata).map(([key, value]) => [`metadata[${key}]`, value]));
const productMetadata = (plan) => ({ hm_catalog: catalogTag, hm_plan: plan.plan });
const priceMetadata = (plan, price) => ({ ...productMetadata(plan), hm_cycle: price.cycle, hm_lookup: price.lookupKey });
const owns = (resource, metadata) => Object.entries(metadata).every(([key, value]) => resource?.metadata?.[key] === value);
const productId = (resource) => typeof resource === "string" ? resource : resource?.id;
const conflict = (name) => fail(`Conflito no catálogo Stripe de teste: ${name}. Revise os objetos existentes antes de executar novamente.`);

function validateProduct(product, plan) {
  if (product?.object !== "product" || product.id !== plan.productId || product.name !== plan.name ||
      product.active !== true || product.livemode !== false || !owns(product, productMetadata(plan))) {
    conflict(plan.plan);
  }
}

function validatePrice(price, plan, definition) {
  if (price?.object !== "price" || typeof price.id !== "string" || price.active !== true ||
      price.livemode !== false || price.lookup_key !== definition.lookupKey ||
      price.currency !== definition.currency || price.unit_amount !== definition.amount ||
      price.type !== "recurring" || price.billing_scheme !== "per_unit" ||
      productId(price.product) !== plan.productId ||
      price.recurring?.interval !== definition.interval || price.recurring?.interval_count !== 1 ||
      price.recurring?.usage_type !== "licensed" || !owns(price, priceMetadata(plan, definition))) {
    conflict(definition.lookupKey);
  }
}

async function lookupPrice(request, plan, definition) {
  const matches = [
    ...await listAll(request, "prices", { "lookup_keys[]": definition.lookupKey, active: "true" }),
    ...await listAll(request, "prices", { "lookup_keys[]": definition.lookupKey, active: "false" }),
  ];
  if (matches.length > 1) conflict(definition.lookupKey);
  if (matches.length) validatePrice(matches[0], plan, definition);
  return matches[0] ?? null;
}

export async function configureStripeSandbox({ credential, fetchImpl = fetch } = {}) {
  const request = stripeClient(credential, fetchImpl);
  const entries = [];
  for (const plan of billingCatalog) {
    const product = await request(`products/${encodeURIComponent(plan.productId)}`, { allowMissing: true });
    if (product) validateProduct(product, plan);
    const entry = { plan, product, prices: [] };
    for (const definition of plan.prices) {
      const price = await lookupPrice(request, plan, definition);
      if (!product && price) conflict(definition.lookupKey);
      entry.prices.push({ definition, price });
    }
    entries.push(entry);
  }

  const result = {};
  for (const { plan, product, prices } of entries) {
    const actualProduct = product ?? await request("products", {
      method: "POST", idempotencyKey: `${catalogTag}:product:${plan.plan}`,
      params: { id: plan.productId, name: plan.name, active: "true", ...tagged(productMetadata(plan)) },
    });
    validateProduct(actualProduct, plan);
    result[plan.plan] = {};
    for (const { definition, price } of prices) {
      const actualPrice = price ?? await request("prices", {
        method: "POST", idempotencyKey: `${catalogTag}:price:${definition.lookupKey}`,
        params: {
          product: actualProduct.id, currency: definition.currency, unit_amount: String(definition.amount),
          "recurring[interval]": definition.interval, "recurring[interval_count]": "1",
          "recurring[usage_type]": "licensed", lookup_key: definition.lookupKey, active: "true",
          ...tagged(priceMetadata(plan, definition)),
        },
      });
      validatePrice(actualPrice, plan, definition);
      result[plan.plan][definition.cycle] = actualPrice.id;
    }
  }
  return result;
}

async function main(args) {
  if (args.length === 0 || (args.length === 1 && args[0] === "--dry-run")) {
    console.log("DRY-RUN: nenhuma chamada à Stripe, nenhuma leitura de chave e nenhum arquivo gravado.");
    console.table(billingCatalog.flatMap(plan => plan.prices.map(price => ({
      plano: plan.plan, ciclo: price.cycle, intervalo: price.interval, moeda: price.currency.toUpperCase(), centavos: price.amount, lookup_key: price.lookupKey,
    }))));
    return;
  }
  if (args.length !== 1 || args[0] !== "--apply") fail("Use --dry-run (padrão) ou --apply para o sandbox Stripe.");
  const credential = process.env.STRIPE_SANDBOX_SECRET_KEY;
  requireTestKey(credential);
  await configureStripeSandbox({ credential });
  console.log("Produtos e preços de teste do HealthManager validados.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
