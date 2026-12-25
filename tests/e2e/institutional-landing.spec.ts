import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/backend/subscriptions/availability", route => route.fulfill({ json: { enabled: false, registrationByEmail: false } }));
});

for (const width of [1440, 1280, 768, 390, 360]) {
  test(`página institucional cabe em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/institucional");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
}

test("menu do celular leva à seção e fecha", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/institucional");
  await page.getByRole("button", { name: "Abrir menu" }).click();
  await page.getByRole("navigation", { name: "Navegação móvel" }).getByRole("link", { name: "Planos" }).click();
  await expect(page.getByRole("navigation", { name: "Navegação móvel" })).toBeHidden();
  await expect(page.getByRole("heading", { name: "Planos para cada fase da sua clínica" })).toBeInViewport();
});

test("demonstração abre pelo topo e leva aos planos", async ({ page }) => {
  await page.goto("/institucional");
  await page.getByRole("banner").getByRole("button", { name: "Experimentar demonstração" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Consultas de hoje")).toBeVisible();
  await dialog.getByRole("link", { name: "Ver planos" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("heading", { name: "Planos para cada fase da sua clínica" })).toBeInViewport();
});

test("buscadores recebem os metadados certos e não indexam áreas privadas", async ({ page, request }) => {
  await page.goto("/institucional");
  await expect(page).toHaveTitle("HealthManager | Sistema de Gestão para Clínicas e Consultórios");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://healthmanager-app.com/institucional");
  const data = JSON.parse(await page.locator('script[type="application/ld+json"]').innerText());
  expect(data["@graph"].map((item: { "@type": string }) => item["@type"])).toEqual(["Organization", "SoftwareApplication"]);
  expect(await (await request.get("/robots.txt")).text()).toContain("Sitemap: https://healthmanager-app.com/sitemap.xml");
  expect(await (await request.get("/sitemap.xml")).text()).toContain("<loc>https://healthmanager-app.com/institucional</loc>");
  for (const path of ["/portal", "/institucional/cadastro"]) {
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  }
});

test("botões de contato abrem o WhatsApp comercial com a mensagem do plano", async ({ page }) => {
  await page.goto("/institucional");
  await expect(page.locator("#inicio").getByRole("link", { name: /^Falar com um especialista/ }).first()).toHaveAttribute("href", /^https:\/\/wa\.me\/\d{13}\?text=/);
  await page.getByRole("button", { name: /^Anual/ }).click();
  const href = await page.getByRole("link", { name: /^Contratar o Clínica/ }).getAttribute("href");
  expect(new URL(href!).searchParams.get("text")).toContain("plano Clínica (anual)");
});

test("rodapé leva à política de privacidade e ela volta para a página", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/institucional");
  await page.getByRole("link", { name: "Política de Privacidade" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Política de Privacidade" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole("link", { name: "Voltar ao site" }).click();
  await expect(page.locator("#hero-title")).toBeVisible();
});
