import { expect, test, type Page } from "@playwright/test";

const checkoutUrl = "https://checkout.stripe.com/c/pay/cs_live_fixture";
const conflict = {
  status: 409, code: "trial_changed", trialDays: 0,
  detail: "As condições desta contratação mudaram. Confira o valor cobrado hoje antes de continuar.",
};

async function mockStripe(page: Page) {
  await page.route("https://checkout.stripe.com/**", route =>
    route.fulfill({ contentType: "text/html", body: "<h1>Checkout simulado</h1>" }));
}

const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

test("cadastro público só envia a cobrança imediata após um novo clique", async ({ page }) => {
  const signups: { expectedTrialDays?: number }[] = [];
  await mockStripe(page);
  await page.route("**/backend/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/backend/subscriptions/availability") {
      return route.fulfill({ json: { enabled: true, registrationByEmail: true, mode: "live", trialDays: 7 } });
    }
    if (path === "/backend/subscriptions/signups") {
      signups.push(route.request().postDataJSON());
      return signups.length === 1
        ? route.fulfill({ status: 409, contentType: "application/problem+json", body: JSON.stringify(conflict) })
        : route.fulfill({ json: { checkoutUrl } });
    }
    return route.abort("blockedbyclient");
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/institucional#planos");
  await page.getByRole("button", { name: "Testar Essencial por 7 dias" }).click();
  const dialog = page.getByRole("dialog", { name: "Assinar Essencial" });
  await expect(dialog).toContainText(/Hoje: R\$\s*0,00/);
  await expect(dialog).toContainText(/Primeira cobrança: R\$\s*99,00 em \d{1,2} de \S+ de \d{4}/);
  await dialog.getByLabel("E-mail do administrador").fill("admin@example.test");
  await dialog.getByRole("button", { name: "Começar teste grátis" }).click();

  const notice = dialog.getByText(/O teste gratuito não está disponível para este cadastro/);
  await expect(notice).toBeFocused();
  const pay = dialog.getByRole("button", { name: /Continuar e pagar R\$\s*99,00 hoje/ });
  await expect(pay).toBeEnabled();
  expect(signups).toHaveLength(1);
  expect(await noOverflow(page)).toBe(true);

  await pay.click();
  await expect(page.getByRole("heading", { name: "Checkout simulado" })).toBeVisible();
  expect(signups.map(signup => signup.expectedTrialDays)).toEqual([7, 0]);
});

test("Admin bloqueado confirma a nova condição antes de ir ao pagamento", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("healthmanager.auth", JSON.stringify({
      accessToken: "mock-access", refreshToken: "mock-refresh", expiresAt: "2099-01-01T00:00:00Z",
      clinicId: "mock-clinic", userId: "mock-user", email: "teste@example.test",
      session: { name: "Equipe de teste", role: "Admin", clinicName: "Clínica de teste", permissions: ["screen.dashboard"] },
    }));
  });
  const subscription = {
    status: "canceled", plan: "essencial", cycle: "monthly", currentPeriodEnd: null, cancelAtPeriodEnd: false,
    portalAvailable: true, checkoutAvailable: true, checkoutPending: false, mode: "live",
  };
  const checkouts: { expectedTrialDays?: number }[] = [];
  await mockStripe(page);
  await page.route("**/backend/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/backend/auth/clinic-access") {
      return route.fulfill({ json: { blocked: true, checkedAt: "2027-01-20T20:24:00Z", trialEndsAt: null, canManageSubscription: true } });
    }
    if (path === "/backend/subscriptions/current") {
      return route.fulfill({ json: { ...subscription, trialDays: checkouts.length ? 0 : 7 } });
    }
    if (path === "/backend/subscriptions/checkout") {
      checkouts.push(route.request().postDataJSON());
      return checkouts.length === 1
        ? route.fulfill({ status: 409, contentType: "application/problem+json", body: JSON.stringify(conflict) })
        : route.fulfill({ json: { checkoutUrl } });
    }
    return route.fulfill({ status: 403, json: { code: "subscription_required" } });
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#assinatura");
  await page.getByRole("button", { name: "Começar teste grátis" }).click();
  await expect(page.getByText("As condições desta contratação mudaram. Confira o valor cobrado hoje antes de continuar.")).toBeFocused();
  const pay = page.getByRole("button", { name: /Continuar e pagar R\$\s*99,00 hoje/ });
  await expect(pay).toBeEnabled();
  expect(checkouts).toHaveLength(1);
  expect(await noOverflow(page)).toBe(true);

  await pay.click();
  await expect(page.getByRole("heading", { name: "Checkout simulado" })).toBeVisible();
  expect(checkouts.map(checkout => checkout.expectedTrialDays)).toEqual([7, 0]);
});
