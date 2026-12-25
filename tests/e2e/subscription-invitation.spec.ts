import { expect, test, type Page } from "@playwright/test";

const registrationPath = "/institucional/cadastro";
const inviteToken = "fixture-invitation-token+without-credentials";
const password = "FixtureOnly!123";
const firstEmail = "first@example.invalid";
const secondEmail = "other@example.invalid";

async function mockSubscriptionApi(page: Page) {
  const completions: unknown[] = [];
  const resends: unknown[] = [];
  const unexpected: string[] = [];

  // Every subscriptions request is intercepted, including a mistakenly submitted signup.
  await page.route("**/subscriptions/**", async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/backend/, "");
    const method = request.method();
    if (method === "GET" && path === "/subscriptions/availability") {
      await route.fulfill({ status: 200, json: { enabled: true, registrationByEmail: true, mode: "test" } });
    } else if (method === "POST" && path === "/subscriptions/resend") {
      resends.push(request.postDataJSON());
      await route.fulfill({ status: 202 });
    } else if (method === "POST" && path === "/subscriptions/complete") {
      completions.push(request.postDataJSON());
      await route.fulfill({ status: 204 });
    } else {
      unexpected.push(`${method} ${path}`);
      await route.abort("blockedbyclient");
    }
  });
  await page.route(/^https:\/\/(?:checkout|buy|billing)\.stripe\.com\//, async route => {
    unexpected.push("Stripe navigation");
    await route.abort("blockedbyclient");
  });
  return { completions, resends, unexpected };
}

async function expectNoHorizontalOverflow(page: Page) {
  const { viewport, documentWidth, bodyWidth } = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    documentWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body.scrollWidth,
  }));
  expect(Math.max(documentWidth, bodyWidth)).toBeLessThanOrEqual(viewport + 1);
}

async function expectNoStoredCredentials(page: Page) {
  const state = await page.evaluate(() => JSON.stringify({
    local: Object.entries(localStorage),
    session: Object.entries(sessionStorage),
    history: history.state,
  }));
  expect(state).not.toContain(inviteToken);
  expect(state).not.toContain(encodeURIComponent(inviteToken));
  expect(state).not.toContain(password);
  expect(page.url()).not.toContain(inviteToken);
  expect(page.url()).not.toContain(encodeURIComponent(inviteToken));
  expect(page.url()).not.toContain(password);
  await expect(page.locator('input[name="token"]')).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(inviteToken);
  await expect(page.locator("body")).not.toContainText(password);
}

for (const layout of [
  { name: "desktop", viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false },
  { name: "mobile", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
]) {
  test.describe(`convite de assinatura – ${layout.name}`, () => {
    test.use({ viewport: layout.viewport, isMobile: layout.isMobile, hasTouch: layout.hasTouch, serviceWorkers: "block" });

    test("envia o ciclo anual para o Checkout e aguarda confirmação sem criar acesso no retorno", async ({ page }) => {
      const calls = await mockSubscriptionApi(page);
      const checkout = "https://checkout.stripe.com/c/pay/cs_test_mock";
      const signups: unknown[] = [];
      await page.route("**/subscriptions/signups", async route => {
        signups.push(route.request().postDataJSON());
        await route.fulfill({ json: { checkoutUrl: checkout } });
      });
      await page.route(checkout, route => route.fulfill({ contentType: "text/html", body: "<p>Stripe de teste</p>" }));
      await page.goto("/institucional#planos");
      await page.getByRole("button", { name: /^Anual/ }).click();
      await page.getByRole("button", { name: "Assinar Profissional" }).click();
      const modal = page.getByRole("dialog", { name: "Assinar Profissional" });
      await expect(modal).toContainText("sem cobrança real");
      await expect(modal).toContainText("1.910,40");
      await expectNoHorizontalOverflow(page);
      await modal.getByLabel("E-mail do administrador").fill(firstEmail);
      await modal.getByRole("button", { name: /Continuar para pagamento/ }).click();
      await expect(page).toHaveURL(checkout);
      expect(signups).toEqual([{ plan: "profissional", cycle: "annual", adminEmail: firstEmail, attemptId: expect.any(String), expectedAmountCents: 191040, expectedTrialDays: 0 }]);
      await page.goto("/institucional?assinatura=sucesso");
      await expect(page.getByText("Verifique seu e-mail para concluir o cadastro")).toBeVisible();
      await expectNoHorizontalOverflow(page);
      expect(calls).toEqual({ completions: [], resends: [], unexpected: [] });
    });

    test("recupera convite pelos planos com resposta neutra e permite corrigir o e-mail", async ({ page }) => {
      const calls = await mockSubscriptionApi(page);
      await page.goto("/institucional#planos");
      const plans = page.getByRole("region", { name: "Planos para cada fase da sua clínica" });
      const recoveryLink = plans.getByRole("link", { name: "Recuperar convite de cadastro" });
      await expect(recoveryLink).toBeVisible();
      await expect(recoveryLink).toHaveAttribute("href", registrationPath);
      await expectNoHorizontalOverflow(page);
      await recoveryLink.click();

      await expect(page).toHaveURL(new RegExp(`${registrationPath}$`));
      await expect(page.getByRole("heading", { name: "Recupere seu convite" })).toBeVisible();
      const email = page.getByLabel("E-mail da assinatura");
      const requestLink = page.getByRole("button", { name: "Solicitar novo link" });
      await email.fill(firstEmail);
      await requestLink.click();
      const neutral = page.getByRole("status").filter({ hasText: "Solicitação registrada" });
      await expect(neutral).toContainText("Se houver um cadastro elegível");
      const firstMessage = await neutral.innerText();
      await expect(requestLink).toBeDisabled();
      expect(calls.resends).toEqual([{ adminEmail: firstEmail }]);

      await email.fill(secondEmail);
      await expect(requestLink).toBeEnabled();
      await expect(neutral).not.toBeVisible();
      await requestLink.click();
      await expect(neutral).toHaveText(firstMessage);
      await expect(requestLink).toBeDisabled();
      expect(calls.resends).toEqual([{ adminEmail: firstEmail }, { adminEmail: secondEmail }]);
      expect(calls.completions).toEqual([]);
      expect(calls.unexpected).toEqual([]);
      await expectNoHorizontalOverflow(page);
    });

    test("consome convite apenas uma vez, mostra confirmação e não armazena token ou senha", async ({ page }) => {
      const calls = await mockSubscriptionApi(page);
      const consoleMessages: string[] = [];
      page.on("console", message => consoleMessages.push(message.text()));
      page.on("pageerror", error => consoleMessages.push(error.message));
      await page.goto(`${registrationPath}#token=${encodeURIComponent(inviteToken)}`);

      await expect(page.getByRole("heading", { name: "Conclua seu cadastro" })).toBeVisible();
      await expect(page).toHaveURL(new RegExp(`${registrationPath}$`));
      await expectNoStoredCredentials(page);
      await expectNoHorizontalOverflow(page);
      await page.getByLabel("Nome da clínica").fill("Clínica Fictícia E2E");
      await page.getByLabel("Nome do administrador").fill("Administrador Fictício");
      const passwordField = page.getByLabel("Senha de acesso");
      const confirmField = page.getByLabel("Confirmar senha");
      await expect(passwordField).toHaveAttribute("type", "password");
      await expect(confirmField).toHaveAttribute("type", "password");
      await passwordField.fill(password);
      await confirmField.fill(password);
      await expectNoStoredCredentials(page);
      await page.getByRole("button", { name: "Concluir cadastro" }).click();

      await expect(page.getByRole("heading", { name: "Clínica cadastrada" })).toBeVisible();
      await expect(page).toHaveURL(new RegExp(`${registrationPath}$`));
      await expect(page.getByRole("link", { name: "Entrar no sistema" })).toHaveAttribute("href", "/");
      await expect(page.getByLabel("Senha de acesso")).toHaveCount(0);
      expect(calls.completions).toEqual([{
        token: inviteToken,
        clinicName: "Clínica Fictícia E2E",
        adminName: "Administrador Fictício",
        adminPassword: password,
      }]);
      await expectNoStoredCredentials(page);
      await expectNoHorizontalOverflow(page);

      await page.reload();
      await expect(page.getByRole("heading", { name: "Recupere seu convite" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Concluir cadastro" })).toHaveCount(0);
      expect(calls.completions).toHaveLength(1);
      expect(calls.resends).toEqual([]);
      expect(calls.unexpected).toEqual([]);
      await expectNoStoredCredentials(page);
      await expectNoHorizontalOverflow(page);
      expect(consoleMessages.join("\n")).not.toContain(inviteToken);
      expect(consoleMessages.join("\n")).not.toContain(encodeURIComponent(inviteToken));
      expect(consoleMessages.join("\n")).not.toContain(password);
    });
  });
}
