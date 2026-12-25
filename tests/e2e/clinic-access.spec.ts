import { expect, test } from "@playwright/test";

test("interrompe o painel de uma sessão aberta e permite verificar a reativação", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("healthmanager.auth", JSON.stringify({
      accessToken: "mock-access", refreshToken: "mock-refresh", expiresAt: "2099-01-01T00:00:00Z",
      clinicId: "mock-clinic", userId: "mock-user", email: "teste@example.test",
      session: { name: "Equipe de teste", role: "Admin", clinicName: "Clínica de teste", permissions: ["screen.dashboard"] },
    }));
  });
  let blocked = false;
  const requests: string[] = [];
  await page.route("**/backend/**", async route => {
    const path = new URL(route.request().url()).pathname;
    requests.push(path);
    if (path === "/backend/auth/clinic-access") {
      return route.fulfill({ json: {
        blocked, checkedAt: "2027-01-20T20:24:00Z", trialEndsAt: blocked ? "2027-01-20T20:24:00Z" : null,
      } });
    }
    if (path === "/backend/auth/logout") return route.fulfill({ status: 204 });
    if (path === "/backend/dashboard/summary") {
      return route.fulfill({ json: { appointmentsToday: 3 } });
    }
    return route.fulfill({ json: { items: [], page: 1, pageSize: 20, total: 0 } });
  });
  await page.goto("/");
  const dashboard = page.getByRole("button", { name: "Dashboard", exact: true });
  await expect(dashboard).toBeVisible();
  expect(requests[0]).toBe("/backend/auth/clinic-access");
  blocked = true;
  await page.evaluate(() => window.dispatchEvent(new Event("auth:clinic-access")));
  await expect(page.getByRole("heading", { name: "O período de teste terminou" })).toBeVisible();
  await expect(dashboard).toHaveCount(0);
  await expect(page.getByText(/20\/01\/2027.*17:24/)).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("button", { name: "Encerrar sessão" })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1366, height: 900 });
  blocked = false;
  await page.getByRole("button", { name: "Verificar acesso" }).click();
  await expect(dashboard).toBeVisible();
  await page.getByRole("button", { name: "Encerrar sessão" }).click();
  await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
  expect(requests.some(path => /billing|checkout|stripe|subscriptions/.test(path))).toBe(false);
});

test("Admin com assinatura não paga atualiza o status e volta ao CRM sem loop", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("healthmanager.auth", JSON.stringify({
      accessToken: "mock-access", refreshToken: "mock-refresh", expiresAt: "2099-01-01T00:00:00Z",
      clinicId: "mock-clinic", userId: "mock-user", email: "teste@example.test",
      session: { name: "Equipe de teste", role: "Admin", clinicName: "Clínica de teste", permissions: ["screen.dashboard"] },
    }));
  });
  const subscription = { status: "unpaid", plan: "essencial", cycle: "monthly", currentPeriodEnd: null, cancelAtPeriodEnd: false, portalAvailable: true };
  let blocked = true;
  const requests: string[] = [];
  await page.route("**/backend/**", async route => {
    const path = new URL(route.request().url()).pathname;
    requests.push(`${route.request().method()} ${path}`);
    if (path === "/backend/auth/clinic-access") {
      return route.fulfill({ json: { blocked, checkedAt: "2027-01-20T20:24:00Z", trialEndsAt: null } });
    }
    if (path === "/backend/subscriptions/current") return route.fulfill({ json: subscription });
    if (path === "/backend/subscriptions/sync") {
      blocked = false;
      return route.fulfill({ json: { ...subscription, status: "active" } });
    }
    if (blocked) return route.fulfill({ status: 403, json: { code: "subscription_required" } });
    if (path === "/backend/dashboard/summary") return route.fulfill({ json: { appointmentsToday: 3 } });
    return route.fulfill({ json: { items: [], page: 1, pageSize: 20, total: 0 } });
  });
  await page.goto("/#assinatura");
  await expect(page.getByRole("heading", { name: "Acesso suspenso pela assinatura da clínica" })).toBeVisible();
  await expect(page.getByText("Não paga")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1366, height: 900 });
  expect(requests).toEqual(["GET /backend/auth/clinic-access", "GET /backend/subscriptions/current"]);
  await page.getByRole("button", { name: "Atualizar status" }).click();
  await expect(page.getByRole("button", { name: "Minha assinatura" })).toHaveAttribute("aria-current", "page");
  expect(new URL(page.url()).hash).toBe("");
  expect(requests.filter(request => request.endsWith("/auth/clinic-access"))).toHaveLength(2);
});

test("Admin com teste vencido contrata, retorna do pagamento e volta ao CRM", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("healthmanager.auth", JSON.stringify({
      accessToken: "mock-access", refreshToken: "mock-refresh", expiresAt: "2099-01-01T00:00:00Z",
      clinicId: "mock-clinic", userId: "mock-user", email: "teste@example.test",
      session: { name: "Equipe de teste", role: "Admin", clinicName: "Clínica de teste", permissions: ["screen.dashboard"] },
    }));
  });
  const trial = {
    status: "trialing", plan: "essencial", cycle: "monthly", currentPeriodEnd: "2027-01-20T20:24:00Z",
    cancelAtPeriodEnd: false, portalAvailable: false, checkoutAvailable: true, checkoutPending: false, mode: "test",
  };
  let blocked = true;
  let choice: unknown;
  const requests: string[] = [];
  await page.route("https://checkout.stripe.com/**", route =>
    route.fulfill({ contentType: "text/html", body: "<h1>Checkout simulado</h1>" }));
  await page.route("**/backend/**", async route => {
    const path = new URL(route.request().url()).pathname;
    requests.push(`${route.request().method()} ${path}`);
    if (path === "/backend/auth/clinic-access") {
      return route.fulfill({ json: {
        blocked, checkedAt: "2027-01-21T20:24:00Z", trialEndsAt: blocked ? trial.currentPeriodEnd : null,
        canManageSubscription: blocked,
      } });
    }
    const activated = { ...trial, status: "active", portalAvailable: true, checkoutAvailable: false };
    if (path === "/backend/subscriptions/current") return route.fulfill({ json: blocked ? trial : activated });
    if (path === "/backend/subscriptions/checkout") {
      choice = route.request().postDataJSON();
      return route.fulfill({ json: { checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_opaque" } });
    }
    if (path === "/backend/subscriptions/sync") {
      blocked = false;
      return route.fulfill({ json: activated });
    }
    if (blocked) return route.fulfill({ status: 403, json: { code: "trial_expired" } });
    if (path === "/backend/dashboard/summary") return route.fulfill({ json: { appointmentsToday: 3 } });
    return route.fulfill({ json: { items: [], page: 1, pageSize: 20, total: 0 } });
  });

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "O período de teste terminou" })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel("Plano", { exact: true }).selectOption("profissional");
  await page.getByLabel("Ciclo", { exact: true }).selectOption("annual");
  await expect(page.getByRole("form", { name: "Contratar um plano" })).toContainText(/R\$\s*1\.910,40/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.getByRole("button", { name: "Ir para o pagamento" }).click();
  await expect(page.getByRole("heading", { name: "Checkout simulado" })).toBeVisible();
  expect(choice).toEqual({ plan: "profissional", cycle: "annual", expectedAmountCents: 191040, expectedTrialDays: 0 });

  await page.goto("/?checkout=retorno#assinatura");
  await expect(page.getByRole("button", { name: "Minha assinatura" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Ativa", { exact: true })).toBeVisible();
  expect(new URL(page.url()).search).toBe("");
  expect(requests.filter(request => request === "POST /backend/subscriptions/sync")).toHaveLength(1);
});
