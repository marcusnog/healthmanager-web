import { createServer } from "node:http";
import { expect, test } from "@playwright/test";
import type { TrialReminderEntry } from "../../src/generated/models/TrialReminderEntry";

// Run with API_PROXY_TARGET=http://127.0.0.1:18081, NEXT_PUBLIC_API_BASE_URL=/backend
// and CI=true so Playwright launches its own Next server instead of reusing one.
const fakeOrigin = "http://127.0.0.1:18081";
const subscriptionId = "00000000-0000-4000-8000-000000000001";
const deliveryId = "00000000-0000-4000-8000-000000000002";
const revision = "00000000-0000-4000-8000-000000000003";
const queuedId = "00000000-0000-4000-8000-000000000004";
const reminders = `/platform/subscriptions/${subscriptionId}/reminders`;
const resend = `${reminders}/${deliveryId}/resend`;
const platformToken = "Bearer local-fake-platform";
const clinicToken = "Bearer local-fake-clinic";
const sent: TrialReminderEntry = {
  id: deliveryId, revision, maskedEmail: "a***@e***", trialEndsAt: "2027-01-14T14:30:00Z",
  daysBefore: 3, manual: false, recordedAt: "2027-01-11T14:30:00Z", attempts: 1,
  lastAttemptAt: "2027-01-11T14:30:00Z", sentAt: "2027-01-11T14:30:00Z",
  status: "sent", nextAttemptAt: null, canResend: true, resendAfter: null,
};

test.use({ channel: process.env.TRIAL_REMINDER_BROWSER_CHANNEL });

test("histórico de avisos e reenvio passam pelo proxy real do Next", async ({ page, request }) => {
  test.skip(process.env.API_PROXY_TARGET !== fakeOrigin || process.env.NEXT_PUBLIC_API_BASE_URL !== "/backend" || !process.env.CI,
    "Requires the dedicated local API target and a fresh Next server (see file header).");
  test.setTimeout(180_000);
  let entries = [sent];
  const calls: { method?: string; path: string; auth?: string; search: string; body: string }[] = [];
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", fakeOrigin);
    let body = "";
    for await (const chunk of req) body += chunk;
    const auth = req.headers.authorization;
    calls.push({ method: req.method, path: url.pathname, auth, search: url.search, body });
    const reply = (status: number, data: unknown) => {
      res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify(data));
    };
    // This unique marker also makes the test fail safely if the proxy points elsewhere.
    if (url.pathname === reminders && req.headers["x-local-proxy-probe"] === revision) {
      return reply(403, { marker: revision });
    }
    if (url.pathname === "/auth/clinic-access") {
      return reply(200, { blocked: false, checkedAt: "2027-01-11T14:30:00Z", trialEndsAt: null });
    }
    if (url.pathname === "/dashboard/summary") return reply(200, { appointmentsToday: 0 });
    if (url.pathname === "/platform/subscriptions" || url.pathname === reminders || url.pathname === resend) {
      if (!auth) return reply(401, {});
      if (auth !== platformToken) return reply(403, {});
    }
    if (url.pathname === "/platform/subscriptions" && req.method === "GET") {
      return reply(200, {
        items: [{
          id: subscriptionId, stage: "registered", recordedAt: "2027-01-01T14:30:00Z",
          plan: "profissional", cycle: "monthly", status: "trialing", clinicName: "Clínica fictícia",
          maskedEmail: null, currentPeriodEnd: sent.trialEndsAt, cancelAtPeriodEnd: true,
          invitationStatus: null, trialManagement: { action: "extend", revision, checkedAt: sent.recordedAt },
        }],
        totalCount: 1, page: 1, pageSize: 20,
        summary: { activeCount: 0, pendingRegistrationCount: 0, paymentIssueCount: 0 },
      });
    }
    if (url.pathname === reminders && req.method === "GET") {
      return reply(200, { items: entries, totalCount: entries.length, page: 1, pageSize: 10, resendAvailable: true });
    }
    if (url.pathname === resend && req.method === "POST") {
      if (body !== JSON.stringify({ revision }) || !entries.some(entry => entry.id === deliveryId && entry.canResend)) {
        return reply(409, {});
      }
      entries = [
        { ...sent, id: queuedId, manual: true, recordedAt: "2027-01-11T15:00:00Z",
          status: "queued", canResend: false, attempts: 0, sentAt: null, lastAttemptAt: null },
        { ...sent, canResend: false },
      ];
      return reply(202, { id: queuedId });
    }
    return reply(404, {});
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(18081, "127.0.0.1", resolve);
  });

  try {
    const probe = await request.get(`/backend${reminders}`, { headers: { "x-local-proxy-probe": revision } });
    expect(probe.status()).toBe(403);
    expect(await probe.json()).toEqual({ marker: revision });

    // The simulated API owns authorization. The Next proxy must forward the role's credentials.
    for (const [authorization, status] of [[undefined, 401], [clinicToken, 403]] as const) {
      const headers: Record<string, string> = authorization ? { authorization } : {};
      expect((await request.get(`/backend${reminders}?page=1`, { headers })).status()).toBe(status);
      expect((await request.post(`/backend${resend}`, { headers, data: { revision } })).status()).toBe(status);
    }
    const beforeDeniedMethod = calls.length;
    expect((await request.get(`/backend${resend}`, { headers: { authorization: platformToken } })).status()).toBe(404);
    expect(calls).toHaveLength(beforeDeniedMethod);

    await page.addInitScript(() => {
      localStorage.setItem("healthmanager.auth", JSON.stringify({
        accessToken: "local-fake-platform", refreshToken: "local-fake-refresh", expiresAt: "2099-01-01T00:00:00Z",
        userId: "fake-admin", email: "admin@example.test",
        session: { name: "Admin fictício", role: "PlatformAdmin", clinicName: "Plataforma", permissions: [] },
      }));
    });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Assinaturas", exact: true })).toBeVisible({ timeout: 120_000 });
    await page.getByRole("row", { name: /Clínica fictícia/ }).getByRole("button", { name: "Ver detalhes" }).click();
    await page.getByRole("button", { name: "Histórico de avisos" }).click();
    const history = page.getByRole("region", { name: "Histórico de avisos" });
    await expect(history.getByText("Aviso de 3 dias")).toBeVisible();
    await expect(history.getByText("Automático · a***@e***")).toBeVisible();
    await expect(history.getByText("Enviado", { exact: true })).toBeVisible();
    await expect(history.getByText(/14\/01\/2027.*11:30/)).toBeVisible();

    const platformResends = () => calls.filter(call => call.path === resend && call.auth === platformToken);
    await history.getByRole("button", { name: "Reenviar aviso" }).click();
    await expect(history.getByText("Reenviar o aviso para a***@e***?")).toBeVisible();
    await history.getByRole("button", { name: "Cancelar" }).click();
    await expect(history.getByRole("button", { name: "Confirmar reenvio" })).toHaveCount(0);
    expect(platformResends()).toHaveLength(0);

    await history.getByRole("button", { name: "Reenviar aviso" }).click();
    await history.getByRole("button", { name: "Confirmar reenvio" }).click();
    await expect(history.getByText("Reenvio na fila. Acompanhe o status no histórico.")).toBeVisible();
    await expect(history.getByText("Reenvio manual · a***@e***")).toBeVisible();
    await expect(history.getByText("Na fila", { exact: true })).toBeVisible();
    await expect(history.getByRole("button", { name: "Reenviar aviso" })).toHaveCount(0);
    expect(platformResends()).toEqual([{ method: "POST", path: resend, auth: platformToken,
      search: "", body: JSON.stringify({ revision }) }]);
    expect(calls.filter(call => call.path === reminders && call.auth === platformToken && call.search === "?page=1").length).toBeGreaterThanOrEqual(2);

    // Simulate a completed worker delivery without any mail transport.
    entries = [{ ...entries[0], status: "sent", sentAt: "2027-01-11T15:01:00Z", attempts: 1 }, entries[1]];
    await history.getByRole("button", { name: "Atualizar histórico" }).click();
    await expect(history.getByText("Enviado", { exact: true })).toHaveCount(2);
    await expect(history.getByText("Na fila", { exact: true })).toHaveCount(0);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
