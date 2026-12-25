import type { Page } from "@playwright/test";

const permissions = ["finance.summary.view", "finance.receivables.view"];

function list(...items: unknown[]) {
  return { items, page: 1, pageSize: 20, total: items.length };
}

/** Simula a API do painel. Com `signedInAs`, a página já abre com sessão válida. */
export async function mockCrmApi(page: Page, { signedInAs }: { signedInAs?: "Admin" } = {}) {
  const expiresAt = new Date(Date.now() + 3600_000).toISOString();
  // A agenda abre no dia atual da clínica.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

  if (signedInAs) {
    const session = JSON.stringify({
      accessToken: "mock-token", refreshToken: "mock-refresh", expiresAt,
      clinicId: "clinic-1", userId: "user-1", email: "gestao@example.test",
      session: { name: "Gestao Teste", role: signedInAs, clinicName: "Clinica Teste", permissions },
    });
    // Grava uma única vez: recarregar após o logout não pode recriar a sessão.
    await page.addInitScript(value => {
      if (window.name === "session-seeded") return;
      window.name = "session-seeded";
      localStorage.setItem("healthmanager.auth", value);
    }, session);
  }

  const responses: Record<string, unknown> = {
    "GET /auth/clinic-access": { blocked: false, checkedAt: new Date().toISOString(), trialEndsAt: null },
    "GET /dashboard/summary": {
      appointmentsToday: 21, confirmedToday: 16, cancelledToday: 1,
      monthlyRevenue: 45120.5, noShowRate: 0.05, confirmationRate: 0.81,
    },
    "GET /patients": list({ id: "patient-1", name: "Marina Souza", healthInsurance: "Particular" }),
    "GET /doctors": list({ id: "doctor-1", name: "Dra. Luciana Costa", specialty: "Dermatologia", isActive: true }),
    "GET /appointments": list({
      id: "appointment-1", patientId: "patient-1", doctorId: "doctor-1",
      startAt: `${today}T14:00:00Z`, endAt: `${today}T14:30:00Z`,
      status: "Scheduled", type: "Primeira consulta", amount: 250, notes: "Paciente novo",
    }),
    "GET /financial/receivables": list({
      id: "receivable-1", appointmentId: "appointment-1", originalAmount: 250,
      receivedAmount: 100, outstandingAmount: 150, status: "Partial", dueDate: `${today}T00:00:00Z`,
    }),
    "POST /auth/login": {
      accessToken: "mock-access-token", refreshToken: "mock-refresh-token", expiresAt,
      user: {
        id: "user-2", clinicId: "clinic-1", name: "Recepcao Teste",
        email: "secretaria@clinicaaurora.com", role: "Secretary", permissions,
      },
    },
    "POST /auth/logout": {},
  };

  await page.route("**/backend/**", async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/backend/, "");
    await route.fulfill({ json: responses[`${request.method()} ${path}`] ?? list() });
  });
}
