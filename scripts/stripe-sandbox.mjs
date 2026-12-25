import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import catalog from "../src/app/institucional/plan-catalog.json" with { type: "json" };

const cycles = [["monthly", "month", "monthlyCents"], ["annual", "year", "annualCents"]];

// Tudo o que separa teste de live. A API reconhece exatamente estes identificadores.
const accounts = {
  test: { livemode: false, catalogTag: "healthmanager-saas-test-v1", lookupPrefix: "hm_saas_test_v1_", productPrefix: "prod_hm_saas_test_", keyVariable: "STRIPE_SANDBOX_SECRET_KEY", label: "de teste" },
  live: { livemode: true, catalogTag: "healthmanager-saas-live-v1", lookupPrefix: "hm_saas_live_v1_", productPrefix: "prod_hm_saas_live_", keyVariable: "STRIPE_LIVE_CATALOG_KEY", label: "live" },
};

function accountFor(mode) {
  if (!Object.hasOwn(accounts, mode)) fail("Modo do catálogo Stripe inválido.");
  return accounts[mode];
}

export function billingCatalogFor(mode) {
  const account = accountFor(mode);
  return Object.entries(catalog.plans).map(([plan, data]) => ({
    plan,
    name: `HealthManager - ${data.name}`,
    productId: `${account.productPrefix}${plan}`,
    prices: cycles.map(([cycle, interval, amountField]) => ({
      cycle,
      interval,
      currency: catalog.currency,
      amount: data[amountField],
      lookupKey: `${account.lookupPrefix}${plan}_${cycle}`,
    })),
  }));
}

function fail(message) {
  throw new Error(message);
}

export const billingCatalog = billingCatalogFor("test");

function requireKey(credential, mode) {
  if (typeof credential !== "string" || !new RegExp(`^(sk|rk)_${mode}_[A-Za-z0-9]+$`).test(credential) || credential !== credential.trim()) {
    fail(mode === "live"
      ? "Use somente uma chave secreta ou restrita live da Stripe em STRIPE_LIVE_CATALOG_KEY. Chaves de teste e publishable são recusadas."
      : "Use somente uma chave secreta ou restrita de teste da Stripe. Chaves live e publishable são recusadas.");
  }
}

function stripeClient(credential, mode, fetchImpl) {
  const { label } = accountFor(mode);
  requireKey(credential, mode);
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
      fail(`Falha de conexão com a API Stripe ${label}.`);
    }
    if (allowMissing && response.status === 404) return null;
    if (!response.ok) fail(`A API Stripe ${label} recusou a operação (HTTP ${response.status}).`);
    try {
      return await response.json();
    } catch {
      fail(`Resposta inválida da API Stripe ${label}.`);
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
const productMetadata = (account, plan) => ({ hm_catalog: account.catalogTag, hm_plan: plan.plan });
const priceMetadata = (account, plan, price) => ({ ...productMetadata(account, plan), hm_cycle: price.cycle, hm_lookup: price.lookupKey });
const owns = (resource, metadata) => Object.entries(metadata).every(([key, value]) => resource?.metadata?.[key] === value);
const productId = (resource) => typeof resource === "string" ? resource : resource?.id;
const conflict = (account, name) => fail(`Conflito no catálogo Stripe ${account.label}: ${name}. Revise os objetos existentes antes de executar novamente.`);

function validateProduct(account, product, plan) {
  if (product?.object !== "product" || product.id !== plan.productId || product.name !== plan.name ||
      product.active !== true || product.livemode !== account.livemode || !owns(product, productMetadata(account, plan))) {
    conflict(account, plan.plan);
  }
}

function validatePrice(account, price, plan, definition) {
  if (price?.object !== "price" || typeof price.id !== "string" || price.active !== true ||
      price.livemode !== account.livemode || price.lookup_key !== definition.lookupKey ||
      price.currency !== definition.currency || price.unit_amount !== definition.amount ||
      price.type !== "recurring" || price.billing_scheme !== "per_unit" ||
      productId(price.product) !== plan.productId ||
      price.recurring?.interval !== definition.interval || price.recurring?.interval_count !== 1 ||
      price.recurring?.usage_type !== "licensed" || !owns(price, priceMetadata(account, plan, definition))) {
    conflict(account, definition.lookupKey);
  }
}

async function lookupPrice(account, request, plan, definition) {
  const matches = [
    ...await listAll(request, "prices", { "lookup_keys[]": definition.lookupKey, active: "true" }),
    ...await listAll(request, "prices", { "lookup_keys[]": definition.lookupKey, active: "false" }),
  ];
  if (matches.length > 1) conflict(account, definition.lookupKey);
  if (matches.length) validatePrice(account, matches[0], plan, definition);
  return matches[0] ?? null;
}

export async function configureStripeCatalog({ credential, mode = "test", fetchImpl = fetch } = {}) {
  const account = accountFor(mode);
  const { catalogTag } = account;
  const request = stripeClient(credential, mode, fetchImpl);
  const entries = [];
  for (const plan of billingCatalogFor(mode)) {
    const product = await request(`products/${encodeURIComponent(plan.productId)}`, { allowMissing: true });
    if (product) validateProduct(account, product, plan);
    const entry = { plan, product, prices: [] };
    for (const definition of plan.prices) {
      const price = await lookupPrice(account, request, plan, definition);
      if (!product && price) conflict(account, definition.lookupKey);
      entry.prices.push({ definition, price });
    }
    entries.push(entry);
  }

  const result = {};
  for (const { plan, product, prices } of entries) {
    const actualProduct = product ?? await request("products", {
      method: "POST", idempotencyKey: `${catalogTag}:product:${plan.plan}`,
      params: { id: plan.productId, name: plan.name, active: "true", ...tagged(productMetadata(account, plan)) },
    });
    validateProduct(account, actualProduct, plan);
    result[plan.plan] = {};
    for (const { definition, price } of prices) {
      const actualPrice = price ?? await request("prices", {
        method: "POST", idempotencyKey: `${catalogTag}:price:${definition.lookupKey}`,
        params: {
          product: actualProduct.id, currency: definition.currency, unit_amount: String(definition.amount),
          "recurring[interval]": definition.interval, "recurring[interval_count]": "1",
          "recurring[usage_type]": "licensed", lookup_key: definition.lookupKey, active: "true",
          ...tagged(priceMetadata(account, plan, definition)),
        },
      });
      validatePrice(account, actualPrice, plan, definition);
      result[plan.plan][definition.cycle] = actualPrice.id;
    }
  }
  return result;
}

export function configureStripeSandbox({ credential, fetchImpl = fetch } = {}) {
  return configureStripeCatalog({ credential, mode: "test", fetchImpl });
}

const usage = "Use --dry-run (padrão) ou --apply para o sandbox Stripe. Para a conta live: --live --dry-run ou --live --apply --confirm-live.";

export async function main(args, { env = process.env, fetchImpl = fetch } = {}) {
  const command = [...args].sort().join(" ");
  const mode = args.includes("--live") ? "live" : "test";
  if (["", "--dry-run", "--dry-run --live"].includes(command)) {
    console.log("DRY-RUN: nenhuma chamada à Stripe, nenhuma leitura de chave e nenhum arquivo gravado.");
    console.table(billingCatalogFor(mode).flatMap(plan => plan.prices.map(price => ({
      plano: plan.plan, ciclo: price.cycle, intervalo: price.interval, moeda: price.currency.toUpperCase(), centavos: price.amount, lookup_key: price.lookupKey,
    }))));
    return;
  }
  if (command !== (mode === "live" ? "--apply --confirm-live --live" : "--apply")) fail(usage);
  const credential = env[accountFor(mode).keyVariable];
  requireKey(credential, mode);
  await configureStripeCatalog({ credential, mode, fetchImpl });
  console.log(mode === "live" ? "Produtos e preços LIVE do HealthManager validados." : "Produtos e preços de teste do HealthManager validados.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
