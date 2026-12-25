import { StrictMode } from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { vi } from "vitest";
import { Permissions } from "@/lib/permissions";
import { CrmWorkspace } from "@/components/crm-workspace";
import { renderWithProviders } from "@/test/render";

const {
  authClinicAccess,
  dashboardSummary,
  patientsList,
  appointmentsList,
  receivablesList,
  doctorsList,
  expensesList,
  expenseCategoriesList,
  financialSummary,
  professionalSettlementsList,
  expenseSave,
  expenseDelete,
  checkoutCreate,
  professionalSettlementCreate,
  ownerSettlementCreate,
  healthInsurancesList,
  listPlatformSubscriptions,
  subscriptionCurrent,
  subscriptionSync,
  authLogin,
  tenantSettingsGet,
  authChangePassword,
} =
  vi.hoisted(() => ({
    authClinicAccess: vi.fn(),
    dashboardSummary: vi.fn(),
    patientsList: vi.fn(),
    appointmentsList: vi.fn(),
    receivablesList: vi.fn(),
    doctorsList: vi.fn(),
    expensesList: vi.fn(),
    expenseCategoriesList: vi.fn(),
    financialSummary: vi.fn(),
    professionalSettlementsList: vi.fn(),
    expenseSave: vi.fn(),
    expenseDelete: vi.fn(),
    checkoutCreate: vi.fn(),
    professionalSettlementCreate: vi.fn(),
    ownerSettlementCreate: vi.fn(),
    healthInsurancesList: vi.fn(),
    listPlatformSubscriptions: vi.fn(),
    subscriptionCurrent: vi.fn(),
    subscriptionSync: vi.fn(),
    authLogin: vi.fn(),
    tenantSettingsGet: vi.fn(),
    authChangePassword: vi.fn(),
  }));

vi.mock("@/services/api", () => ({
  DefaultService: {
    authClinicAccess,
    authLogin,
    dashboardSummary,
    patientsList,
    appointmentsList,
    receivablesList,
    doctorsList,
    appointmentTypesList: async () => ({ items: [] }),
    paymentsList: async () => ({ items: [] }),
    paymentIntentList: async () => ({ items: [] }),
    tenantSettingsGet,
    authChangePassword,
  },
  PlatformSubscriptionsService: { listPlatformSubscriptions },
  SubscriptionsService: { subscriptionCurrent, subscriptionSync },
  healthInsurancesList,
  specialtiesList: async () => ({ items: [] }),
  availabilitiesList: async () => ({ items: [] }),
  expensesList,
  expenseCategoriesList,
  financialSummary,
  professionalSettlementsList,
  expenseSave,
  expenseDelete,
  checkoutCreate,
  professionalSettlementCreate,
  ownerSettlementCreate,
}));

function mockFinancialQueries() {
  expensesList.mockResolvedValue({ items: [], page: 1, pageSize: 20, total: 0 });
  expenseCategoriesList.mockResolvedValue({ items: [], page: 1, pageSize: 100, total: 0 });
  financialSummary.mockResolvedValue({
    totalReceived: 0,
    totalExpenses: 0,
    balance: 0,
    grossReceived: 0,
    professionalLiability: 0,
    ownerReceivable: 0,
  });
  professionalSettlementsList.mockResolvedValue([]);
}

describe("CrmWorkspace", () => {
  function seedSession(session?: Record<string, unknown>, clinicId: string | null = "clinic-1") {
    window.localStorage.setItem(
      "healthmanager.auth",
      JSON.stringify({
        accessToken: "test-access-token",
        refreshToken: "test-refresh-token",
        expiresAt: "2099-01-01T00:00:00.000Z",
        userId: "user-1",
        clinicId: clinicId ?? undefined,
        email: "admin@clinicaaurora.com",
        session: {
          name: "Admin Local",
          role: "Admin",
          clinicName: "Clinica Aurora",
          permissions: Object.values(Permissions),
          ...session,
        },
      }),
    );
  }

  beforeEach(() => {
    authClinicAccess.mockReset().mockResolvedValue({ blocked: false, checkedAt: "2026-12-21T20:24:00Z" });
    dashboardSummary.mockReset().mockResolvedValue({});
    patientsList.mockReset().mockResolvedValue({ items: [] });
    appointmentsList.mockReset().mockResolvedValue({ items: [] });
    receivablesList.mockReset().mockResolvedValue({ items: [] });
    doctorsList.mockReset().mockResolvedValue({ items: [] });
    healthInsurancesList.mockReset().mockResolvedValue({ items: [] });
    expensesList.mockReset();
    expenseCategoriesList.mockReset();
    financialSummary.mockReset();
    professionalSettlementsList.mockReset();
    listPlatformSubscriptions.mockReset().mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 20 });
    subscriptionCurrent.mockReset().mockResolvedValue({ status: "none", plan: null, cycle: null, currentPeriodEnd: null, cancelAtPeriodEnd: false, portalAvailable: false });
    subscriptionSync.mockReset();
    authLogin.mockReset();
    window.history.replaceState(null, "", "/");
    tenantSettingsGet.mockReset();
    authChangePassword.mockReset().mockResolvedValue(undefined);
    mockFinancialQueries();
    window.localStorage.clear();
  });

  it("abre somente o painel de plataforma para PlatformAdmin sem consultar operações clínicas", async () => {
    seedSession({ role: "PlatformAdmin", permissions: [] }, null);
    renderWithProviders(<CrmWorkspace/>);
    expect(await screen.findByRole("heading", { name: "Assinaturas" })).toBeVisible();
    await waitFor(() => expect(listPlatformSubscriptions).toHaveBeenCalledWith(undefined, 1, 20, undefined, undefined, undefined, undefined));
    expect(authClinicAccess).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Assinaturas" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Minha conta" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Minha assinatura" })).not.toBeInTheDocument();
    expect(subscriptionCurrent).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Pacientes" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Dashboard" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Nova consulta" })).not.toBeInTheDocument();
    expect(patientsList).not.toHaveBeenCalled();
    expect(dashboardSummary).not.toHaveBeenCalled();
    expect(appointmentsList).not.toHaveBeenCalled();
    expect(doctorsList).not.toHaveBeenCalled();
    expect(receivablesList).not.toHaveBeenCalled();
    expect(financialSummary).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Minha conta" }));
    expect(await screen.findByRole("heading", { name: "Minha conta" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Alterar senha" })).toBeVisible();
    expect(tenantSettingsGet).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Senha atual"), { target: { value: "AntigaTeste123" } });
    fireEvent.change(screen.getByLabelText("Nova senha"), { target: { value: "NovaTeste123" } });
    fireEvent.change(screen.getByLabelText("Confirmar nova senha"), { target: { value: "NovaTeste123" } });
    fireEvent.click(screen.getByRole("button", { name: "Alterar senha" }));
    await waitFor(() => expect(authChangePassword).toHaveBeenCalledWith({ currentPassword: "AntigaTeste123", newPassword: "NovaTeste123" }));
    expect(tenantSettingsGet).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Encerrar sessão" })).toBeVisible();
  });

  it.each([7, 3, 1])("avisa a equipe com o prazo de %i dia(s) pelo relógio do servidor", async days => {
    seedSession({ role: "Secretary" });
    const trialEndsAt = "2027-01-20T20:24:00Z";
    authClinicAccess.mockResolvedValue({
      blocked: false, trialEndsAt, trialReminderDays: days,
      checkedAt: new Date(Date.parse(trialEndsAt) - days * 86_400_000).toISOString(),
    });
    renderWithProviders(<CrmWorkspace />);
    const title = days === 1 ? "O teste termina nas próximas 24 horas" : `O teste termina em ${days} dias`;
    expect(await screen.findByText(title)).toBeVisible();
    expect(screen.getByText(/20\/01\/2027.*17:24/)).toHaveAttribute("datetime", "2027-01-20T20:24:00.000Z");
    expect(screen.getByRole("button", { name: "Dashboard" })).toBeVisible();
  });

  it("abre o aviso automaticamente na virada para sete dias sem recarregar a página", async () => {
    seedSession();
    const trialEndsAt = "2027-01-20T20:24:00Z";
    authClinicAccess
      .mockResolvedValueOnce({ blocked: false, trialEndsAt, checkedAt: "2027-01-13T20:23:59.500Z" })
      .mockResolvedValue({ blocked: false, trialEndsAt, checkedAt: "2027-01-13T20:24:00Z", trialReminderDays: 7 });
    renderWithProviders(<CrmWorkspace />);
    expect(await screen.findByRole("button", { name: "Dashboard" })).toBeVisible();
    expect(screen.queryByText(/O teste termina/)).not.toBeInTheDocument();
    expect(await screen.findByText("O teste termina em 7 dias", {}, { timeout: 3000 })).toBeVisible();
    expect(dashboardSummary).toHaveBeenCalledTimes(1);
  });

  it("bloqueia o teste vencido antes de carregar dados e permite revalidar", async () => {
    seedSession();
    authClinicAccess.mockResolvedValueOnce({
      blocked: true, trialEndsAt: "2027-01-20T20:24:00Z", checkedAt: "2027-01-20T20:25:00Z",
    });
    const { queryClient } = renderWithProviders(<CrmWorkspace />);
    expect(await screen.findByText("O período de teste terminou")).toBeVisible();
    expect(screen.getByText(/20\/01\/2027.*17:24/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Dashboard" })).not.toBeInTheDocument();
    expect(dashboardSummary).not.toHaveBeenCalled();
    expect(patientsList).not.toHaveBeenCalled();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Verificar acesso" }));
    expect(await screen.findByRole("button", { name: "Dashboard" })).toBeVisible();
  });

  it("retira o painel da sessão aberta ao vencer, pelo relógio do servidor", async () => {
    seedSession();
    const trialEndsAt = "2032-01-20T20:24:00.000Z";
    authClinicAccess
      .mockResolvedValueOnce({ blocked: false, trialEndsAt, checkedAt: "2032-01-20T20:23:59.400Z" })
      .mockResolvedValue({ blocked: true, trialEndsAt, checkedAt: trialEndsAt });
    const { queryClient } = renderWithProviders(<CrmWorkspace />);
    expect(await screen.findByRole("button", { name: "Dashboard" })).toBeVisible();
    queryClient.setQueryData(["cached-patient"], { name: "Teste" });
    expect(await screen.findByText("O período de teste terminou", {}, { timeout: 3000 })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Dashboard" })).not.toBeInTheDocument();
    await waitFor(() => expect(queryClient.getQueryData(["cached-patient"])).toBeUndefined());
    expect(authClinicAccess).toHaveBeenCalledTimes(2);
  });

  const suspended = { blocked: true, trialEndsAt: null, checkedAt: "2027-01-20T20:25:00Z" };
  const released = { blocked: false, trialEndsAt: null, checkedAt: "2027-01-20T20:26:00Z" };
  const unpaid = { status: "unpaid", plan: "essencial", cycle: "monthly", currentPeriodEnd: null, cancelAtPeriodEnd: false, portalAvailable: true };
  const suspendedTitle = "Acesso suspenso pela assinatura da clínica";

  it("mostra a assinatura ao Admin suspenso sem montar o CRM nem repetir a verificação", async () => {
    seedSession();
    authClinicAccess.mockResolvedValue(suspended);
    subscriptionCurrent.mockResolvedValue(unpaid);
    const { queryClient } = renderWithProviders(<CrmWorkspace />);
    expect(await screen.findByRole("heading", { name: suspendedTitle })).toBeVisible();
    expect(await screen.findByText("Não paga")).toBeVisible();
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(screen.getByText("Não paga")).toBeVisible();
    expect(queryClient.getQueryData(["clinic-subscription", "clinic-1"])).toEqual(unpaid);
    expect(screen.queryByText("O período de teste terminou")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Dashboard" })).not.toBeInTheDocument();
    expect(dashboardSummary).not.toHaveBeenCalled();
    expect(patientsList).not.toHaveBeenCalled();
    expect(subscriptionCurrent).toHaveBeenCalledTimes(1);
    expect(authClinicAccess).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Verificar acesso" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Encerrar sessão" }));
    expect(await screen.findByRole("button", { name: "Entrar" })).toBeVisible();
  });

  it("carrega a assinatura quando o bloqueio chega com Minha assinatura já aberta", async () => {
    seedSession();
    authClinicAccess.mockResolvedValueOnce(released).mockResolvedValue(suspended);
    subscriptionCurrent.mockResolvedValue(unpaid);
    const { queryClient } = renderWithProviders(<CrmWorkspace />);
    fireEvent.click(await screen.findByRole("button", { name: "Minha assinatura" }));
    expect(await screen.findByText("Não paga")).toBeVisible();
    queryClient.setQueryData(["cached-patient"], { name: "Teste" });
    fireEvent(window, new Event("auth:clinic-access"));
    expect(await screen.findByRole("heading", { name: suspendedTitle })).toBeVisible();
    expect(await screen.findByText("Não paga")).toBeVisible();
    expect(queryClient.getQueryData(["cached-patient"])).toBeUndefined();
    expect(authClinicAccess).toHaveBeenCalledTimes(2);
  });

  it.each(["Secretary", "Doctor"])("orienta %s suspenso sem consultar a assinatura", async role => {
    seedSession({ role });
    authClinicAccess.mockResolvedValueOnce(suspended).mockResolvedValue(released);
    window.history.replaceState(null, "", "/#assinatura");
    renderWithProviders(<CrmWorkspace />);
    expect(await screen.findByText("Acesso suspenso pela assinatura da clínica. Fale com o administrador da clínica.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Encerrar sessão" })).toBeVisible();
    expect(subscriptionCurrent).not.toHaveBeenCalled();
    expect(dashboardSummary).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Verificar acesso" }));
    expect(await screen.findByRole("button", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
    expect(subscriptionCurrent).not.toHaveBeenCalled();
    expect(window.location.hash).toBe("");
  });

  it("libera o CRM quando a atualização do status reativa a assinatura", async () => {
    seedSession();
    authClinicAccess.mockResolvedValueOnce(suspended).mockResolvedValue(released);
    subscriptionCurrent.mockResolvedValue(unpaid);
    subscriptionSync.mockResolvedValue({ ...unpaid, status: "active" });
    renderWithProviders(<CrmWorkspace />);
    fireEvent.click(await screen.findByRole("button", { name: "Atualizar status" }));
    expect(await screen.findByRole("button", { name: "Dashboard" })).toBeVisible();
    await waitFor(() => expect(dashboardSummary).toHaveBeenCalled());
    expect(authClinicAccess).toHaveBeenCalledTimes(2);
  });

  it("abre Minha assinatura para o Admin pelo endereço de retorno e limpa o fragmento", async () => {
    seedSession();
    window.history.replaceState(null, "", "/#assinatura");
    renderWithProviders(<CrmWorkspace />);
    expect(await screen.findByRole("button", { name: "Minha assinatura" })).toHaveAttribute("aria-current", "page");
    expect(window.location.hash).toBe("");
  });

  it("preserva o retorno do portal durante o bloqueio", async () => {
    seedSession();
    window.history.replaceState(null, "", "/#assinatura");
    authClinicAccess.mockResolvedValueOnce(suspended).mockResolvedValue(released);
    subscriptionCurrent.mockResolvedValue(unpaid);
    renderWithProviders(<CrmWorkspace />);
    expect(await screen.findByRole("heading", { name: suspendedTitle })).toBeVisible();
    expect(window.location.hash).toBe("#assinatura");
    fireEvent.click(screen.getByRole("button", { name: "Verificar acesso" }));
    expect(await screen.findByRole("button", { name: "Minha assinatura" })).toHaveAttribute("aria-current", "page");
    expect(window.location.hash).toBe("");
  });

  it("preserva o retorno do portal através do login", async () => {
    window.history.replaceState(null, "", "/#assinatura");
    authLogin.mockResolvedValue({
      accessToken: "test-access-token", refreshToken: "test-refresh-token", expiresAt: "2099-01-01T00:00:00Z",
      user: { id: "user-1", clinicId: "clinic-1", name: "Admin Local", email: "admin@example.test", role: "Admin", permissions: [] },
    });
    renderWithProviders(<CrmWorkspace />);
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "admin@example.test" } });
    fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "SenhaTeste123" } });
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByRole("button", { name: "Minha assinatura" })).toHaveAttribute("aria-current", "page");
    expect(window.location.hash).toBe("");
  });

  const expiredAccess = { blocked: true, checkedAt: "2027-01-20T20:24:00Z", trialEndsAt: "2027-01-20T20:24:00Z" };
  const expiredTrial = {
    ...unpaid, status: "trialing", currentPeriodEnd: "2027-01-20T20:24:00Z",
    portalAvailable: false, checkoutAvailable: true, checkoutPending: false, mode: "test",
  };

  it("oferece a contratação ao Admin com o teste vencido, mantendo título e data", async () => {
    seedSession();
    authClinicAccess.mockResolvedValue({ ...expiredAccess, canManageSubscription: true });
    subscriptionCurrent.mockResolvedValue(expiredTrial);
    renderWithProviders(<CrmWorkspace />);
    expect(await screen.findByRole("button", { name: "Ir para o pagamento" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "O período de teste terminou" })).toBeVisible();
    expect(screen.getByText(/20\/01\/2027.*17:24/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Verificar acesso" })).toBeVisible();
    expect(dashboardSummary).not.toHaveBeenCalled();
  });

  it.each([false, undefined])("mantém o cartão de teste vencido com canManageSubscription %s", async canManageSubscription => {
    seedSession();
    window.history.replaceState(null, "", "/?checkout=retorno#assinatura");
    authClinicAccess.mockResolvedValue({ ...expiredAccess, canManageSubscription });
    renderWithProviders(<CrmWorkspace />);
    expect(await screen.findByRole("heading", { name: "O período de teste terminou" })).toBeVisible();
    expect(screen.getByText(/Entre em contato com a administração da plataforma/)).toBeVisible();
    expect(subscriptionCurrent).not.toHaveBeenCalled();
    expect(subscriptionSync).not.toHaveBeenCalled();
    window.history.replaceState(null, "", "/");
  });

  it("sincroniza no retorno bloqueado e abre Minha assinatura ao liberar", async () => {
    seedSession();
    window.history.replaceState(null, "", "/?checkout=retorno#assinatura");
    authClinicAccess.mockResolvedValueOnce({ ...expiredAccess, canManageSubscription: true }).mockResolvedValue(released);
    subscriptionCurrent.mockResolvedValue(expiredTrial);
    subscriptionSync.mockResolvedValue({ ...unpaid, status: "active" });
    renderWithProviders(<StrictMode><CrmWorkspace /></StrictMode>);
    expect(await screen.findByRole("button", { name: "Minha assinatura" })).toHaveAttribute("aria-current", "page");
    expect(window.location.search).toBe("");
    expect(window.location.hash).toBe("");
    expect(subscriptionSync).toHaveBeenCalledTimes(1);
  });

  it("permite sair sem expor o CRM se a verificação estiver indisponível", async () => {
    seedSession();
    authClinicAccess.mockRejectedValueOnce(new Error("offline"));
    renderWithProviders(<CrmWorkspace />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Confira sua conexão");
    expect(dashboardSummary).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Encerrar sessão" }));
    expect(await screen.findByRole("button", { name: "Entrar" })).toBeVisible();
    expect(localStorage.getItem("healthmanager.auth")).toBeNull();
  });

  it.each(["Secretary", "Doctor"])("não mostra o painel de plataforma à equipe %s", async role => {
    seedSession({ role });
    renderWithProviders(<CrmWorkspace/>);
    expect(await screen.findByRole("button", { name: "Dashboard" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Assinaturas" })).not.toBeInTheDocument();
    expect(listPlatformSubscriptions).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Minha assinatura" })).not.toBeInTheDocument();
    expect(subscriptionCurrent).not.toHaveBeenCalled();
  });

  it.each([{ permissions: [] }, { permissions: ["screen.pacientes"] }])("oferece Minha assinatura ao Admin com permissões %j", async ({ permissions }) => {
    seedSession({ role: "Admin", permissions });
    renderWithProviders(<CrmWorkspace />);
    const button = await screen.findByRole("button", { name: "Minha assinatura" });
    expect(subscriptionCurrent).not.toHaveBeenCalled();
    fireEvent.click(button);
    expect(await screen.findByText("Nenhuma assinatura vinculada")).toBeVisible();
    expect(button).toHaveAttribute("aria-current", "page");
    expect(subscriptionCurrent).toHaveBeenCalledTimes(1);
  });

  it.each(["Secretary", "Doctor"])("exclui Minha assinatura das permissões de tela para %s", async role => {
    seedSession({ role, permissions: ["screen.pacientes", "screen.clinic-subscription"] });
    renderWithProviders(<CrmWorkspace />);
    const menu = await screen.findByRole("navigation", { name: "Menu principal" });
    expect(within(menu).queryByRole("button", { name: "Minha assinatura" })).not.toBeInTheDocument();
    expect(subscriptionCurrent).not.toHaveBeenCalled();
  });

  it("shows a load failure with a retry while keeping the session signed in", async () => {
    seedSession();
    dashboardSummary.mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue({ appointmentsToday: 21 });

    renderWithProviders(<CrmWorkspace />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível carregar todos os dados");
    expect(screen.queryByText("Consultas hoje")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Encerrar sessão" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));

    expect(await screen.findByText("21")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("preserves the last dashboard figures after a failed refetch", async () => {
    seedSession();
    dashboardSummary.mockResolvedValueOnce({ appointmentsToday: 21 })
      .mockRejectedValueOnce(new Error("offline"));

    const { queryClient } = renderWithProviders(<CrmWorkspace />);
    expect(await screen.findByText("21")).toBeVisible();

    await queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });

    expect(await screen.findByRole("alert")).toHaveTextContent("última versão carregada");
    expect(screen.getByText("21")).toBeVisible();
  });

  it("shows the patient list to a doctor, who cannot read health insurances", async () => {
    seedSession({ role: "Doctor", name: "Dr. Henrique", permissions: [] });
    healthInsurancesList.mockRejectedValue(new Error("Forbidden"));
    patientsList.mockResolvedValue({
      items: [{ id: "patient-1", name: "Marina Souza" }], page: 1, pageSize: 10, total: 1,
    });

    renderWithProviders(<CrmWorkspace />);
    fireEvent.click(await screen.findByRole("button", { name: "Pacientes" }));

    expect(await screen.findByPlaceholderText("Buscar por nome, CPF ou telefone")).toBeVisible();
    expect(screen.getAllByText("Marina Souza")[0]).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("denies every screen for an explicit empty screen selection", async () => {
    seedSession({ role: "Secretary", permissions: ["screen.restricted"] });
    renderWithProviders(<CrmWorkspace />);
    expect(await screen.findByRole("status")).toHaveTextContent("Nenhuma tela liberada");
    expect(patientsList).not.toHaveBeenCalled();
    expect(dashboardSummary).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Agenda" })).not.toBeInTheDocument();
  });

  it("opens the first granted screen instead of a forbidden dashboard", async () => {
    seedSession({ role: "Secretary", permissions: ["screen.restricted", "screen.pacientes"] });
    patientsList.mockResolvedValue({ items: [], total: 0 });
    renderWithProviders(<CrmWorkspace />);
    expect(await screen.findByRole("button", { name: "Pacientes" })).toHaveClass("active");
    expect(dashboardSummary).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Dashboard" })).not.toBeInTheDocument();
  });

  it("renders API-backed operational data when the endpoints respond", async () => {
    seedSession();
    dashboardSummary.mockResolvedValueOnce({
      appointmentsToday: 21,
      confirmedToday: 16,
      cancelledToday: 1,
      monthlyRevenue: 45120.5,
      noShowRate: 0.05,
      confirmationRate: 0.81,
    });
    patientsList.mockImplementation(async (page = 1, pageSize = 20, search) => ({
      items: [
        {
          id: "patient-1",
          name: search ? `Marina Souza ${search}` : "Marina Souza",
          cpf: "12345678901",
          phone: "(11) 98888-0000",
          email: "marina@email.com",
          healthInsurance: "Particular",
        },
      ],
      page,
      pageSize,
      total: 1,
    }));
    appointmentsList.mockResolvedValueOnce({
      items: [
        {
          id: "appointment-1",
          patientId: "patient-1",
          doctorId: "doctor-1",
          startAt: "2026-05-07T11:00:00Z",
          endAt: "2026-05-07T11:30:00Z",
          status: "Scheduled",
          confirmationStatus: "Pending",
          type: "Primeira consulta",
          amount: 250,
          notes: "Paciente novo",
        },
      ],
      page: 1,
      pageSize: 10,
      total: 1,
    });
    receivablesList.mockResolvedValueOnce({
      items: [
        {
          id: "receivable-1",
          appointmentId: "appointment-1",
          originalAmount: 250,
          receivedAmount: 100,
          outstandingAmount: 150,
          status: "Partial",
          dueDate: "2026-05-07T00:00:00Z",
        },
      ],
      page: 1,
      pageSize: 5,
      total: 1,
    });
    doctorsList.mockResolvedValueOnce([
      {
        id: "doctor-1",
        name: "Dra. Luciana Costa",
        crm: "CRM-SP-987654",
        specialty: "Dermatologia",
        phone: "11997776655",
        email: "luciana@clinica.com",
        isActive: true,
      },
    ]);

    renderWithProviders(<CrmWorkspace />);

    await waitFor(() => expect(screen.getAllByText("Marina Souza")[0]).toBeVisible());
    expect(screen.getByText("21")).toBeVisible();
    expect(screen.getAllByText("R$ 45.120,50")[0]).toBeVisible();
    expect(screen.getByText("81% de confirmação")).toBeVisible();
    expect(patientsList).toHaveBeenCalledWith(1, 10, undefined, "name", "asc", undefined, undefined);
    expect(patientsList).toHaveBeenCalledWith(1, 100, "");
    expect(appointmentsList).toHaveBeenCalledWith(1, 10, expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), undefined, undefined);
  });

  it("falls back to the blocked session state after logout", async () => {
    seedSession();
    dashboardSummary.mockRejectedValue(new Error("offline"));
    patientsList.mockRejectedValue(new Error("offline"));
    appointmentsList.mockRejectedValue(new Error("offline"));
    receivablesList.mockRejectedValue(new Error("offline"));
    doctorsList.mockRejectedValue(new Error("offline"));

    renderWithProviders(<CrmWorkspace />);

    await waitFor(() => expect(screen.queryByText("Encerrar sessão")).toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: "Encerrar sessão" }));

    expect(await screen.findByText("Bem-vindo de volta")).toBeVisible();
    expect(screen.getByRole("button", { name: "Entrar" })).toBeVisible();
  });

  it("updates the patient query when search and pagination change", async () => {
    seedSession();
    dashboardSummary.mockResolvedValue({
      appointmentsToday: 21,
      confirmedToday: 16,
      cancelledToday: 1,
      monthlyRevenue: 45120.5,
      noShowRate: 0.05,
      confirmationRate: 0.81,
    });
    appointmentsList.mockResolvedValue({ items: [], page: 1, pageSize: 10, total: 0 });
    receivablesList.mockResolvedValue({ items: [], page: 1, pageSize: 5, total: 0 });
    doctorsList.mockResolvedValue([]);
    patientsList.mockImplementation(async (page = 1, pageSize = 20, search) => {
      if (pageSize === 100) {
        return {
          items: [
            {
              id: "patient-catalog-1",
              name: "Ana Catalogo",
              cpf: "11111111111",
              phone: "11999990000",
              email: "catalogo@email.com",
              healthInsurance: "Particular",
            },
          ],
          page: 1,
          pageSize,
          total: 1,
        };
      }

      if (search === "Bruna") {
        return {
          items: [
            {
              id: "patient-search-1",
              name: "Bruna Lopes",
              cpf: "22222222222",
              phone: "11999991111",
              email: "bruna@email.com",
              healthInsurance: "Premium",
            },
          ],
          page,
          pageSize,
          total: 11,
        };
      }

      if (page === 2) {
        return {
          items: [
            {
              id: "patient-page-2",
              name: "Carlos Pagina 2",
              cpf: "33333333333",
              phone: "11999992222",
              email: "carlos@email.com",
              healthInsurance: "Particular",
            },
          ],
          page,
          pageSize,
          total: 11,
        };
      }

      return {
        items: [
          {
            id: "patient-default-1",
            name: "Ana Martins",
            cpf: "12345678900",
            phone: "11999998888",
            email: "ana@email.com",
            healthInsurance: "Particular",
          },
        ],
        page,
        pageSize,
        total: 11,
      };
    });

    renderWithProviders(<CrmWorkspace />);

    expect(await screen.findByText("Ana Martins")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Pacientes" }));
    expect(
      await screen.findByPlaceholderText("Buscar por nome, CPF ou telefone"),
    ).toBeVisible();

    fireEvent.change(
      screen.getByPlaceholderText("Buscar por nome, CPF ou telefone"),
      {
        target: { value: "Bruna" },
      },
    );

    expect(await screen.findByText("Bruna Lopes")).toBeVisible();
    expect(patientsList).toHaveBeenCalledWith(1, 10, "Bruna", "name", "asc", undefined, undefined);

    fireEvent.change(
      screen.getByPlaceholderText("Buscar por nome, CPF ou telefone"),
      {
        target: { value: "" },
      },
    );

    await screen.findByText("Ana Martins");
    fireEvent.click(screen.getByRole("button", { name: "Proxima" }));

    expect(await screen.findByText("Carlos Pagina 2")).toBeVisible();
    expect(patientsList).toHaveBeenCalledWith(2, 10, undefined, "name", "asc", undefined, undefined);
  });

  it("updates the appointment query when the agenda date changes", async () => {
    seedSession();
    dashboardSummary.mockResolvedValue({
      appointmentsToday: 21,
      confirmedToday: 16,
      cancelledToday: 1,
      monthlyRevenue: 45120.5,
      noShowRate: 0.05,
      confirmationRate: 0.81,
    });
    receivablesList.mockResolvedValue({ items: [], page: 1, pageSize: 5, total: 0 });
    doctorsList.mockResolvedValue([]);
    patientsList.mockResolvedValue({
      items: [
        {
          id: "patient-default-1",
          name: "Ana Martins",
          cpf: "12345678900",
          phone: "11999998888",
          email: "ana@email.com",
          healthInsurance: "Particular",
        },
      ],
      page: 1,
      pageSize: 10,
      total: 1,
    });
    appointmentsList.mockImplementation(async (_page, _pageSize, date) => {
      if (date === "2026-05-08") {
        return {
          items: [
            {
              id: "appointment-2",
              patientId: "patient-default-1",
              doctorId: "doctor-1",
              startAt: "2026-05-08T11:00:00Z",
              endAt: "2026-05-08T11:30:00Z",
              status: "Scheduled",
              confirmationStatus: "Pending",
              type: "Retorno 08",
              amount: 180,
              notes: "Agenda de amanha",
            },
          ],
          page: 1,
          pageSize: 10,
          total: 1,
        };
      }

      return {
        items: [
          {
            id: "appointment-1",
            patientId: "patient-default-1",
            doctorId: "doctor-1",
            startAt: "2026-05-07T11:00:00Z",
            endAt: "2026-05-07T11:30:00Z",
            status: "Scheduled",
            confirmationStatus: "Pending",
            type: "Retorno 07",
            amount: 180,
            notes: "Agenda de hoje",
          },
        ],
        page: 1,
        pageSize: 10,
        total: 1,
      };
    });

    renderWithProviders(<CrmWorkspace />);

    expect(await screen.findByText("Agenda de hoje", { selector: "article .agenda-notes span" })).toBeVisible();

    fireEvent.change(screen.getByLabelText("Data da agenda"), {
      target: { value: "2026-05-08" },
    });

    expect(await screen.findByText("Agenda de amanha", { selector: "article .agenda-notes span" })).toBeVisible();
    expect(appointmentsList).toHaveBeenCalledWith(1, 10, "2026-05-08", undefined, undefined);
  });

  it("shows reports for an administrator whose session predates the reports screen", async () => {
    seedSession({ role: "Admin", permissions: ["screen.pacientes"] });
    patientsList.mockResolvedValue({ items: [], page: 1, pageSize: 10, total: 0 });

    renderWithProviders(<CrmWorkspace />);
    expect(await screen.findByRole("button", { name: "Relatórios" })).toBeVisible();
  });

  it("renders the finance sub-navigation only for granted permissions", async () => {
    seedSession({
      role: "Admin",
      permissions: [
        "finance.categories.view",
        "finance.categories.manage",
        "finance.receivables.view",
        "finance.receivables.manage",
        "finance.payables.view",
        "finance.summary.view",
        "finance.settlements",
      ],
    });
    mockFinancialQueries();
    dashboardSummary.mockResolvedValue({ appointmentsToday: 0, confirmedToday: 0, cancelledToday: 0, monthlyRevenue: 0, noShowRate: 0, confirmationRate: 0 });
    patientsList.mockResolvedValue({ items: [], page: 1, pageSize: 10, total: 0 });
    appointmentsList.mockResolvedValue({ items: [], page: 1, pageSize: 10, total: 0 });
    receivablesList.mockResolvedValue({ items: [], page: 1, pageSize: 5, total: 0 });
    doctorsList.mockResolvedValue([]);

    renderWithProviders(<CrmWorkspace />);

    const menu = await screen.findByRole("navigation", { name: "Menu principal" });
    const finance = within(within(menu).getByRole("group", { name: "Financeiro" }));
    expect(finance.getByRole("button", { name: "Contas a receber" })).toBeVisible();
    expect(within(menu).getAllByRole("group").map(group => group.getAttribute("aria-label")))
      .toEqual(["Rotina", "Financeiro", "Cadastros", "Administração"]);
    expect(within(within(menu).getByRole("group", { name: "Rotina" })).getAllByRole("button").map(button => button.textContent))
      .toEqual(["Dashboard", "Agenda", "Pacientes", "Atendimento", "Disponibilidade"]);
    expect(within(menu).getByRole("button", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
    expect(finance.getByRole("button", { name: "Contas a pagar" })).toBeVisible();
    expect(finance.getByRole("button", { name: "Repasses" })).toBeVisible();
    expect(finance.getByRole("button", { name: "Categorias de despesa" })).toBeVisible();

    fireEvent.click(finance.getByRole("button", { name: "Contas a receber" }));
    expect((await screen.findAllByRole("heading", { name: "Contas a receber" })).length).toBeGreaterThan(0);
    expect(await screen.findByText("Recebido dos pacientes")).toBeVisible();
    fireEvent.click(screen.getAllByRole("button", { name: "Repasses" })[1]);
    expect(await screen.findByRole("heading", { name: "Repasses aos profissionais" })).toBeVisible();
    fireEvent.click(finance.getByRole("button", { name: "Contas a pagar" }));
    expect(await screen.findByRole("heading", { name: "Despesas" })).toBeVisible();
  });

  it("combines and clears the payable category and status filters", async () => {
    seedSession({ permissions: ["screen.financeiro-pagar", Permissions.FinancePayablesView, Permissions.FinanceCategoriesView] });
    mockFinancialQueries();
    expenseCategoriesList.mockResolvedValue({
      items: [{ id: "rent", name: "Aluguel" }], page: 1, pageSize: 100, total: 1,
    });
    renderWithProviders(<CrmWorkspace />);
    await screen.findByText("Aluguel", { selector: "option" });
    const category = screen.getByRole("combobox", { name: "Categoria" });
    const status = screen.getByRole("combobox", { name: "Status" });
    fireEvent.change(category, { target: { value: "rent" } });
    fireEvent.change(status, { target: { value: "Pending" } });
    await waitFor(() => expect(expensesList).toHaveBeenLastCalledWith(1, 20, "rent", "Pending", undefined, undefined));
    fireEvent.change(category, { target: { value: "" } });
    await waitFor(() => expect(expensesList).toHaveBeenLastCalledWith(1, 20, undefined, "Pending", undefined, undefined));
    fireEvent.change(status, { target: { value: "" } });
    await waitFor(() => expect(expensesList).toHaveBeenLastCalledWith(1, 20, undefined, undefined, undefined, undefined));
  });

  it("hides finance sub-navigation the role lacks permission for", async () => {
    seedSession({
      role: "Secretary",
      permissions: [
        "finance.categories.view",
        "finance.categories.manage",
        "finance.receivables.view",
        "finance.receivables.manage",
        "finance.payables.view",
        "finance.summary.view",
      ],
    });
    mockFinancialQueries();
    dashboardSummary.mockResolvedValue({ appointmentsToday: 0, confirmedToday: 0, cancelledToday: 0, monthlyRevenue: 0, noShowRate: 0, confirmationRate: 0 });
    patientsList.mockResolvedValue({ items: [], page: 1, pageSize: 10, total: 0 });
    appointmentsList.mockResolvedValue({ items: [], page: 1, pageSize: 10, total: 0 });
    receivablesList.mockResolvedValue({ items: [], page: 1, pageSize: 5, total: 0 });
    doctorsList.mockResolvedValue([]);

    renderWithProviders(<CrmWorkspace />);

    const menu = await screen.findByRole("navigation", { name: "Menu principal" });
    const finance = within(within(menu).getByRole("group", { name: "Financeiro" }));
    expect(finance.getByRole("button", { name: "Contas a receber" })).toBeVisible();
    expect(finance.getByRole("button", { name: "Contas a pagar" })).toBeVisible();
    expect(finance.getByRole("button", { name: "Categorias de despesa" })).toBeVisible();
    expect(finance.queryByRole("button", { name: "Repasses" })).not.toBeInTheDocument();
    expect(screen.queryByText("Receita mensal")).not.toBeInTheDocument();
    fireEvent.click(finance.getByRole("button", { name: "Contas a receber" }));
    expect(await screen.findByPlaceholderText("Todos os bancos")).toBeVisible();
    for (const label of ["Recebido dos pacientes", "Receitas do mes", "Passivo profissionais", "A receber do CEO", "Despesas pagas no mes", "Resultado do mes"]) {
      expect(screen.queryByText(label)).not.toBeInTheDocument();
    }
    expect(financialSummary).not.toHaveBeenCalled();
  });

  it("gates finance screens for a doctor with a partial permission set", async () => {
    seedSession({
      role: "Doctor",
      name: "Dr. Henrique",
      permissions: ["finance.receivables.view", "finance.summary.view"],
    });
    mockFinancialQueries();
    dashboardSummary.mockResolvedValue({ appointmentsToday: 0, confirmedToday: 0, cancelledToday: 0, monthlyRevenue: 0, noShowRate: 0, confirmationRate: 0 });
    patientsList.mockResolvedValue({ items: [], page: 1, pageSize: 10, total: 0 });
    appointmentsList.mockResolvedValue({ items: [], page: 1, pageSize: 10, total: 0 });
    receivablesList.mockResolvedValue({ items: [], page: 1, pageSize: 5, total: 0 });
    doctorsList.mockResolvedValue([]);

    renderWithProviders(<CrmWorkspace />);

    expect(await screen.findByRole("button", { name: "Contas a receber" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Contas a pagar" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cadastro de receituários" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Config. clínicas" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Usuários" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Repasses" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Categorias de despesa" })).not.toBeInTheDocument();
  });

  it("opens the doctor's accounts on the clinic month and keeps the other date when editing the period", async () => {
    seedSession({ role: "Doctor", permissions: ["finance.receivables.view", "screen.financeiro", "screen.restricted"] });
    receivablesList.mockImplementation(async (_page, _size, _status, from, to, _name, period) => ({
      items: [], total: 0, page: 1, pageSize: 5,
      periodTotals: period === "CurrentMonth"
        ? { dateFrom: "2026-12-01", dateTo: "2026-12-31", billed: 450, received: 120, outstanding: 310, receivedFromDueAccounts: 140, professionalPayoutOutstanding: 45 }
        : { dateFrom: from, dateTo: to, billed: 200, received: 60, outstanding: 80, receivedFromDueAccounts: 120, professionalPayoutOutstanding: 25 },
    }));
    renderWithProviders(<CrmWorkspace />);
    const totals = await screen.findByLabelText("Totais do período");
    await waitFor(() => expect(totals).toHaveTextContent(/R\$\s*450,00/));
    expect(screen.getByText("Faturamento do período").parentElement).toHaveTextContent(/R\$\s*450,00/);
    expect(screen.getByText("Recebido das contas do período").parentElement).toHaveTextContent(/R\$\s*140,00/);
    expect(screen.getByText("A receber dos pacientes").parentElement).toHaveTextContent(/R\$\s*310,00/);
    expect(screen.getByText("Entradas de caixa no período").parentElement).toHaveTextContent(/R\$\s*120,00/);
    expect(screen.getByText("Repasse do período").parentElement).toHaveTextContent(/R\$\s*45,00/);
    expect(screen.queryByText("Resultado do mes")).not.toBeInTheDocument();
    expect(financialSummary).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Fim do período")).toHaveValue("2026-12-31");
    fireEvent.change(screen.getByLabelText("Início do período"), { target: { value: "2026-12-10" } });
    await waitFor(() => expect(totals).toHaveTextContent(/R\$\s*200,00/));
    expect(screen.getByText("Repasse do período").parentElement).toHaveTextContent(/R\$\s*25,00/);
    expect(receivablesList).toHaveBeenCalledWith(1, 5, undefined, "2026-12-10", "2026-12-31", undefined, "Custom");
    fireEvent.click(screen.getByRole("button", { name: "Limpar datas" }));
    await waitFor(() => expect(receivablesList).toHaveBeenCalledWith(1, 5, undefined, undefined, undefined, undefined, "Custom"));
    fireEvent.click(screen.getByRole("button", { name: "Mês atual" }));
    await waitFor(() => expect(screen.getByLabelText("Início do período")).toHaveValue("2026-12-01"));
  });
});
