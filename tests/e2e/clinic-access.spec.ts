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
