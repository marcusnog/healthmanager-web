import { expect, test, type Page } from "@playwright/test";

const records = [
  {
    id: "00000000-0000-4000-8000-000000000001", stage: "pending", recordedAt: "2026-12-20T15:30:00Z",
    plan: "profissional", cycle: "annual", status: "active", clinicName: null, maskedEmail: "c***@e***",
    currentPeriodEnd: null, cancelAtPeriodEnd: false, invitationStatus: "sent",
  },
  {
    id: "00000000-0000-4000-8000-000000000002", stage: "registered", recordedAt: "2026-12-19T12:00:00Z",
    plan: "clinica", cycle: "monthly", status: "past_due", clinicName: "Clínica Demonstração", maskedEmail: null,
    currentPeriodEnd: "2027-01-19T12:00:00Z", cancelAtPeriodEnd: true, invitationStatus: null,
  },
] as const;

async function mockPlatformApi(page: Page) {
  const requests: { method: string; path: string; stage?: string }[] = [];
  const unexpected: string[] = [];
  await page.route("**/backend/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/backend/, "");
    const method = request.method();
    requests.push({ method, path, stage: url.searchParams.get("stage") ?? undefined });
    if (path === "/auth/login" && method === "POST") {
      return route.fulfill({ json: {
        accessToken: "platform-mock-access", refreshToken: "platform-mock-refresh", expiresAt: "2099-01-01T00:00:00Z",
        user: { id: "00000000-0000-4000-8000-000000000010", name: "Admin Demonstração", email: "admin@example.test", role: "PlatformAdmin", permissions: [] },
      } });
    }
    if (path === "/auth/logout" && method === "POST") return route.fulfill({ status: 204 });
    if (path === "/platform/subscriptions" && method === "GET") {
      if (request.headers()["authorization"] !== "Bearer platform-mock-access") unexpected.push("GET sem autenticação");
      const stage = url.searchParams.get("stage");
      const pageNumber = Number(url.searchParams.get("page") ?? "1");
      const pageSize = Number(url.searchParams.get("pageSize") ?? "20");
      const filtered = stage ? records.filter(record => record.stage === stage) : records;
      return route.fulfill({ json: {
        items: filtered.slice((pageNumber - 1) * pageSize, pageNumber * pageSize),
        totalCount: filtered.length, page: pageNumber, pageSize,
      } });
    }
    unexpected.push(`${method} ${path}`);
    return route.fulfill({ status: 403, json: { detail: "Endpoint não previsto no mock." } });
  });
  return { requests, unexpected };
}

for (const viewport of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
]) {
  test(`PlatformAdmin acompanha assinaturas sem consultas clínicas em ${viewport.name}`, async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const { requests, unexpected } = await mockPlatformApi(page);
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const loginButton = page.getByRole("button", { name: "Entrar", exact: true });
    // The SSR form is visible before React Hook Form is hydrated.
    await expect(loginButton).toBeEnabled({ timeout: 120_000 });
    await page.getByPlaceholder("seu@email.com").fill("admin@example.test");
    await page.locator('input[name="password"]').fill("SenhaFicticia123");
    await loginButton.click();
    await expect(page.getByRole("heading", { name: "Assinaturas", exact: true })).toBeVisible({ timeout: 120_000 });
    const table = page.getByRole("table", { name: "Lista de assinaturas" });
    await expect(table.getByText("c***@e***")).toBeVisible();
    await expect(table.getByText("Clínica Demonstração")).toBeVisible();
    await expect(table.getByText("Anual")).toBeVisible();
    await expect(table.getByText("Mensal")).toBeVisible();
    await expect(table.getByText("Cancelamento agendado")).toBeVisible();
    await expect(table.getByText("Enviado")).toBeVisible();
    await expect(table.getByText("Não informado")).toBeVisible();
    await expect(page.getByText("Mostrando 1–2 de 2")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({
      path: testInfo.outputPath(`assinaturas-${viewport.name}.png`),
      fullPage: true,
      style: "nextjs-portal { display: none !important; }",
    });

    await page.getByRole("button", { name: "Aguardando cadastro", exact: true }).click();
    await expect(page.getByRole("button", { name: "Aguardando cadastro", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(table.getByText("c***@e***")).toBeVisible();
    await expect(table.getByText("Clínica Demonstração")).toHaveCount(0);
    await expect(page.getByText("Mostrando 1–1 de 1")).toBeVisible();
    await page.getByRole("button", { name: "Cadastradas", exact: true }).click();
    await expect(table.getByText("Clínica Demonstração")).toBeVisible();
    await expect(table.getByText("c***@e***")).toHaveCount(0);
    const countBeforeUpdate = requests.filter(request => request.path === "/platform/subscriptions").length;
    await page.getByRole("button", { name: "Atualizar", exact: true }).click();
    await expect.poll(() => requests.filter(request => request.path === "/platform/subscriptions").length).toBe(countBeforeUpdate + 1);
    expect(requests.at(-1)?.stage).toBe("registered");

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Assinaturas", exact: true })).toBeVisible({ timeout: 120_000 });
    await expect(page.getByRole("button", { name: "Todas", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(table.getByText("Clínica Demonstração")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);

    if (viewport.name === "mobile") await page.getByRole("button", { name: "Menu", exact: true }).click();
    await page.getByRole("button", { name: "Minha conta" }).click();
    await expect(page.getByRole("heading", { name: "Minha conta" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Alterar senha" })).toBeVisible();
    if (viewport.name === "mobile") await page.getByRole("button", { name: "Menu", exact: true }).click();
    await page.getByRole("button", { name: "Encerrar sessão" }).click();
    await expect(page.getByRole("heading", { name: "Bem-vindo de volta" })).toBeVisible();
    expect(unexpected).toEqual([]);
    expect(requests.some(request => request.path === "/auth/login")).toBe(true);
    await expect.poll(() => requests.some(request => request.path === "/auth/logout")).toBe(true);
  });
}
