import { expect, test } from "@playwright/test";
import { mockCrmApi } from "./fixtures/api-mocks";

test.use({ timezoneId: "America/Sao_Paulo" });

test.describe("CRM workspace", () => {
  test("renders the operational dashboard with mocked API data", async ({ page }) => {
    await mockCrmApi(page, { signedInAs: "Admin" });
    await page.goto("/");

    const card = (label: string) => page.locator(".metric-card").filter({ hasText: label });
    await expect(card("Consultas hoje")).toContainText("21");
    await expect(card("Confirmadas")).toContainText("81% de confirmação");
    await expect(card("Receita mensal")).toContainText("R$ 45.120,50");
    await expect(page.locator(".rail-patient-name")).toHaveText("Marina Souza");
    await expect(page.getByText("Paciente novo").first()).toBeVisible();
    await expect(page.getByText("R$ 150,00 a receber")).toBeVisible();
  });

  test("allows logout and login as secretaria through the mocked auth endpoint", async ({ page }) => {
    await mockCrmApi(page, { signedInAs: "Admin" });
    await page.goto("/");
    await expect(page.locator(".metric-card").filter({ hasText: "Receita mensal" })).toBeVisible();

    const logout = page.waitForRequest("**/backend/auth/logout");
    await page.getByRole("button", { name: "Encerrar sessão" }).click();
    expect((await logout).postDataJSON()).toEqual({ refreshToken: "mock-refresh" });
    await expect(page.getByRole("heading", { name: "Bem-vindo de volta" })).toBeVisible();

    await page.getByLabel("E-mail").fill("secretaria@clinicaaurora.com");
    await page.getByLabel("Senha").fill("12345678");
    await page.getByRole("button", { name: "Entrar", exact: true }).click();

    await expect(page.locator(".sidebar-user-name")).toHaveText("Recepcao Teste");
    await expect(page.locator(".sidebar-user-role")).toHaveText("Recepção");
    await expect(page.getByText("Clinica Aurora")).toBeVisible();
    // A recepção vê a operação do dia, mas não o faturamento.
    await expect(page.locator(".metric-card").filter({ hasText: "Consultas hoje" })).toBeVisible();
    await expect(page.locator(".metric-card").filter({ hasText: "Receita mensal" })).toHaveCount(0);
  });
});
