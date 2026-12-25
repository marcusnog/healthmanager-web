import { expect, test, type Page } from "@playwright/test";

const records = [
  {
    id: "00000000-0000-4000-8000-000000000001", stage: "pending", recordedAt: "2026-12-20T15:30:00Z",
    plan: "profissional", cycle: "annual", status: "active", clinicName: null, maskedEmail: "c***@e***",
    currentPeriodEnd: null, cancelAtPeriodEnd: false, invitationStatus: "sent",
    signupCreatedAt: "2026-12-20T14:15:00Z", invitationSentAt: "2026-12-20T15:40:00Z", invitationExpiresAt: "2026-12-27T15:40:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000002", stage: "registered", recordedAt: "2026-12-19T12:00:00Z",
    plan: "clinica", cycle: "monthly", status: "past_due", clinicName: "Clínica Demonstração", maskedEmail: null,
    currentPeriodEnd: "2027-01-19T12:00:00Z", cancelAtPeriodEnd: true, invitationStatus: null,
    signupCreatedAt: null, invitationSentAt: null, invitationExpiresAt: null,
  },
] as const;

async function mockPlatformApi(page: Page) {
  const requests: { method: string; path: string; stage?: string; search?: string; plan?: string; status?: string; cycle?: string }[] = [];
  const unexpected: string[] = [];
  await page.route("**/backend/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/backend/, "");
    const method = request.method();
    const stage = url.searchParams.get("stage") ?? undefined;
    const search = url.searchParams.get("search") ?? undefined;
    const plan = url.searchParams.get("plan") ?? undefined;
    const status = url.searchParams.get("status") ?? undefined;
    const cycle = url.searchParams.get("cycle") ?? undefined;
    requests.push({ method, path, stage, search, plan, status, cycle });
    if (path === "/auth/login" && method === "POST") {
      return route.fulfill({ json: {
        accessToken: "platform-mock-access", refreshToken: "platform-mock-refresh", expiresAt: "2099-01-01T00:00:00Z",
        user: { id: "00000000-0000-4000-8000-000000000010", name: "Admin Demonstração", email: "admin@example.test", role: "PlatformAdmin", permissions: [] },
      } });
    }
    if (path === "/auth/logout" && method === "POST") return route.fulfill({ status: 204 });
    if (path === "/platform/subscriptions" && method === "GET") {
      if (request.headers()["authorization"] !== "Bearer platform-mock-access") unexpected.push("GET sem autenticação");
      const pageNumber = Number(url.searchParams.get("page") ?? "1");
      const pageSize = Number(url.searchParams.get("pageSize") ?? "20");
      const filtered = records.filter(record =>
        (!stage || record.stage === stage) && (!plan || record.plan === plan) &&
        (!status || record.status === status) && (!cycle || record.cycle === cycle) &&
        (!search || record.clinicName?.toLowerCase().includes(search.toLowerCase()))
      );
      return route.fulfill({ json: {
        items: filtered.slice((pageNumber - 1) * pageSize, pageNumber * pageSize),
        totalCount: filtered.length, page: pageNumber, pageSize,
        summary: {
          activeCount: filtered.filter(record => record.status === "active").length,
          pendingRegistrationCount: filtered.filter(record => record.stage === "pending").length,
          paymentIssueCount: filtered.filter(record => ["past_due", "unpaid"].includes(record.status)).length,
        },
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
    const metrics = page.getByRole("region", { name: "Indicadores filtrados" });
    const metric = (name: string) => metrics.getByText(name, { exact: true }).locator("..").locator("dd");
    await expect(metric("Total filtrado")).toHaveText("2");
    await expect(metric("Ativas")).toHaveText("1");
    await expect(metric("Aguardando cadastro")).toHaveText("1");
    await expect(metric("Pendências de pagamento")).toHaveText("1");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({
      path: testInfo.outputPath(`assinaturas-filtros-${viewport.name}.png`),
      fullPage: true,
      style: "nextjs-portal { display: none !important; }",
    });

    const pendingDetails = table.getByRole("row").filter({ hasText: "c***@e***" }).getByRole("button", { name: "Ver detalhes" });
    const dialog = page.getByRole("dialog", { name: "Detalhes da assinatura" });
    const pendingRequestCount = requests.length;
    await pendingDetails.focus();
    await pendingDetails.press("Enter");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("c***@e***")).toBeVisible();
    await expect(dialog.getByText("Início da inscrição", { exact: true })).toBeVisible();
    await expect(dialog.getByText("20/12/2026, 11:15", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Contratação confirmada", { exact: true })).toBeVisible();
    await expect(dialog.getByText("20/12/2026, 12:30", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Último envio bem-sucedido", { exact: true })).toBeVisible();
    await expect(dialog.getByText("20/12/2026, 12:40", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Validade do convite", { exact: true })).toBeVisible();
    await expect(dialog.getByText("27/12/2026, 12:40", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Status do convite", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Enviado", { exact: true })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Fechar", exact: true })).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    expect(await dialog.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({
      path: testInfo.outputPath(`assinatura-pendente-detalhes-${viewport.name}.png`),
      style: "nextjs-portal { display: none !important; }",
    });
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(pendingDetails).toBeFocused();
    expect(requests).toHaveLength(pendingRequestCount);

    const requestCount = requests.length;
    const searchInput = page.getByRole("searchbox", { name: "Nome da clínica" });
    await searchInput.fill("Demonstração");
    expect(requests).toHaveLength(requestCount);
    await searchInput.press("Enter");
    await expect.poll(() => requests.at(-1)?.search).toBe("Demonstração");
    await expect(table.getByText("c***@e***")).toHaveCount(0);
    await expect(table.getByText("Clínica Demonstração")).toBeVisible();
    await page.getByRole("combobox", { name: "Plano" }).selectOption("clinica");
    await expect.poll(() => requests.at(-1)?.plan).toBe("clinica");
    await page.getByRole("combobox", { name: "Ciclo" }).selectOption("monthly");
    await expect.poll(() => requests.at(-1)?.cycle).toBe("monthly");
    await page.getByRole("combobox", { name: "Status" }).selectOption("past_due");
    await expect.poll(() => requests.at(-1)).toMatchObject({ search: "Demonstração", plan: "clinica", cycle: "monthly", status: "past_due" });
    await expect(metric("Total filtrado")).toHaveText("1");
    await expect(metric("Ativas")).toHaveText("0");
    await expect(metric("Pendências de pagamento")).toHaveText("1");

    const registeredDetails = table.getByRole("row").filter({ hasText: "Clínica Demonstração" }).getByRole("button", { name: "Ver detalhes" });
    const registeredRequestCount = requests.length;
    await registeredDetails.click();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Clínica Demonstração", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Assinatura cadastrada", { exact: true })).toBeVisible();
    await expect(dialog.getByText("19/12/2026, 09:00", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Vigência até", { exact: true })).toBeVisible();
    await expect(dialog.getByText("19/01/2027, 09:00", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Cancelamento agendado", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Validade do convite", { exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    expect(await dialog.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({
      path: testInfo.outputPath(`assinatura-cadastrada-detalhes-${viewport.name}.png`),
      style: "nextjs-portal { display: none !important; }",
    });
    await dialog.getByRole("button", { name: "Fechar", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(registeredDetails).toBeFocused();
    await expect(searchInput).toHaveValue("Demonstração");
    await expect(page.getByRole("combobox", { name: "Plano" })).toHaveValue("clinica");
    await expect(page.getByRole("combobox", { name: "Ciclo" })).toHaveValue("monthly");
    await expect(page.getByRole("combobox", { name: "Status" })).toHaveValue("past_due");
    await expect(page.getByText("Mostrando 1–1 de 1")).toBeVisible();
    expect(requests).toHaveLength(registeredRequestCount);
    await page.getByRole("button", { name: "Aguardando cadastro", exact: true }).click();
    await expect(searchInput).toBeDisabled();
    await expect(searchInput).toHaveValue("");
    await expect(page.getByRole("button", { name: "Buscar", exact: true })).toBeDisabled();
    await expect.poll(() => requests.at(-1)).toMatchObject({ stage: "pending", search: undefined, plan: "clinica", cycle: "monthly", status: "past_due" });
    await expect(metric("Total filtrado")).toHaveText("0");
    await expect(page.getByText("Nenhuma assinatura encontrada")).toBeVisible();
    await page.getByRole("button", { name: "Limpar filtros" }).click();
    await expect(page.getByRole("button", { name: "Aguardando cadastro", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(table.getByText("c***@e***")).toBeVisible();

    await expect(searchInput).toBeDisabled();
    await expect(table.getByText("Clínica Demonstração")).toHaveCount(0);
    await expect(page.getByText("Mostrando 1–1 de 1")).toBeVisible();
    await page.getByRole("button", { name: "Cadastradas", exact: true }).click();
    await expect(searchInput).toBeEnabled();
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
