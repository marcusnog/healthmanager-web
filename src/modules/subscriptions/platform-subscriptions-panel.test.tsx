import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PlatformSubscriptionItem } from "@/generated";
import { renderWithProviders } from "@/test/render";
import { PlatformSubscriptionsPanel } from "./platform-subscriptions-panel";

const { listTrialHistory, listExpiredTrials, listExpiringTrials, listPlatformSubscriptions, manageLocalTrial, listTrialReminders, resendTrialReminder } = vi.hoisted(() => ({
  listTrialHistory: vi.fn(), listExpiredTrials: vi.fn(), listExpiringTrials: vi.fn(), listPlatformSubscriptions: vi.fn(), manageLocalTrial: vi.fn(), listTrialReminders: vi.fn(), resendTrialReminder: vi.fn(),
}));
vi.mock("@/services/api", () => ({ PlatformSubscriptionsService: { listTrialHistory, listExpiredTrials, listExpiringTrials, listPlatformSubscriptions, manageLocalTrial, listTrialReminders, resendTrialReminder } }));

const awaiting: PlatformSubscriptionItem = {
  id: "00000000-0000-4000-8000-000000000001", stage: "pending", recordedAt: "2026-12-20T15:30:00Z",
  plan: "profissional", cycle: "annual", status: "active", clinicName: null, maskedEmail: "a***@e***.test",
  currentPeriodEnd: "2027-12-20T15:30:00Z", cancelAtPeriodEnd: false, invitationStatus: "sent",
};
const registered: PlatformSubscriptionItem = {
  id: "00000000-0000-4000-8000-000000000002", stage: "registered", recordedAt: "2026-12-19T12:00:00Z",
  plan: "clinica", cycle: "monthly", status: "past_due", clinicName: "Clínica fictícia", maskedEmail: "nao-mostrar@example.test",
  currentPeriodEnd: "2027-01-19T12:00:00Z", cancelAtPeriodEnd: true, invitationStatus: null,
};

function metricValue(label: string) {
  const indicators = screen.getByRole("region", { name: "Indicadores filtrados" });
  return within(indicators).getByText(label, { exact: true }).closest("div")?.querySelector("dd");
}

describe("painel de assinaturas da plataforma", () => {
  beforeEach(() => { listTrialHistory.mockReset(); listExpiredTrials.mockReset(); listExpiringTrials.mockReset(); listPlatformSubscriptions.mockReset(); manageLocalTrial.mockReset(); listTrialReminders.mockReset(); resendTrialReminder.mockReset(); });

  it("consulta o histórico de prazos por clínica e tipo sem alterar assinaturas", async () => {
    listPlatformSubscriptions.mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 20 });
    const record = { id: "a", clinicName: "Clínica Aurora", action: "reactivate", days: 12,
      recordedAt: "2027-01-01T12:15:00Z", performedBy: "Ana Martins",
      previousEnd: "2026-12-31T00:20:00Z", newEnd: "2027-01-13T12:15:00Z" };
    listTrialHistory.mockResolvedValueOnce({ items: [record], totalCount: 11, page: 1, pageSize: 10 })
      .mockResolvedValueOnce({ items: [{ ...record, action: "extend", days: 1 }], totalCount: 11, page: 2, pageSize: 10 })
      .mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 10 });
    renderWithProviders(<PlatformSubscriptionsPanel userId="platform-1"/>);
    expect(listTrialHistory).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Histórico de prazos" }));
    expect(await screen.findByText("Reativação")).toBeVisible();
    expect(listTrialHistory).toHaveBeenCalledWith(undefined, undefined, undefined, 1);
    expect(screen.getByText("12 dias")).toBeVisible();
    expect(screen.getByText("Clínica Aurora")).toBeVisible();
    expect(screen.getByText("Por Ana Martins")).toBeVisible();
    expect(screen.getByText(/30\/12\/2026.*21:20/)).toBeVisible();
    expect(screen.getByText(/13\/01\/2027.*09:15/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    expect(await screen.findByText("Prorrogação")).toBeVisible();
    expect(screen.getByText("1 dia")).toBeVisible();
    expect(listTrialHistory).toHaveBeenLastCalledWith(undefined, undefined, undefined, 2);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "  Aurora  " } });
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "extend" } });
    await screen.findByText(/Nenhuma alteração encontrada/);
    expect(listTrialHistory).toHaveBeenLastCalledWith(undefined, "extend", "Aurora", 1);
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    await screen.findByText(/Nenhuma reativação ou prorrogação registrada/);
    expect(listTrialHistory).toHaveBeenLastCalledWith(undefined, undefined, undefined, 1);
    expect(manageLocalTrial).not.toHaveBeenCalled();
    expect(resendTrialReminder).not.toHaveBeenCalled();
  });

  it("isola a consulta nos detalhes do teste e permite recuperar falhas", async () => {
    const item = { ...registered, status: "trialing", trialManagement: { action: "extend", revision: "v1" } };
    listPlatformSubscriptions.mockResolvedValue({ items: [item], totalCount: 1, page: 1, pageSize: 20 });
    listTrialHistory.mockRejectedValueOnce(new Error("internal")).mockResolvedValue({
      items: [{ id: "b", action: "extend", days: null, performedBy: null, recordedAt: "2027-01-02T11:15:00Z",
        previousEnd: null, newEnd: null }], totalCount: 1, page: 1, pageSize: 10,
    });
    renderWithProviders(<PlatformSubscriptionsPanel userId="platform-2"/>);
    fireEvent.click(await screen.findByRole("button", { name: "Ver detalhes" }));
    const dialog = within(screen.getByRole("dialog"));
    expect(listTrialHistory).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole("button", { name: "Histórico de prazos" }));
    expect(await dialog.findByRole("alert")).toHaveTextContent("Não foi possível carregar");
    expect(dialog.queryByRole("searchbox")).not.toBeInTheDocument();
    fireEvent.click(dialog.getByRole("button", { name: "Atualizar histórico" }));
    expect(await dialog.findByText("Prorrogação")).toBeVisible();
    expect(listTrialHistory).toHaveBeenLastCalledWith(item.id, undefined, undefined, 1);
    expect(dialog.getByText(/administrador não identificado/)).toBeVisible();
    expect(dialog.getAllByText("Não informado")).toHaveLength(2);
    expect(dialog.queryByRole("spinbutton")).not.toBeInTheDocument();
    expect(listTrialReminders).not.toHaveBeenCalled();
  });

  it("filtra vencidos por clínica, período e datas inclusivas", async () => {
    const empty = { items: [], totalCount: 0, page: 1, pageSize: 20 };
    listPlatformSubscriptions.mockResolvedValue(empty);
    listExpiredTrials.mockResolvedValue({ ...empty, checkedAt: "2027-01-21T12:00:00Z" });
    renderWithProviders(<PlatformSubscriptionsPanel userId="platform-1"/>);
    expect(listExpiredTrials).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Testes vencidos" }));
    await screen.findByText("Nenhum teste vencido neste período");
    expect(listExpiredTrials).toHaveBeenCalledWith(30, undefined, undefined, undefined, 1, 20);
    const period = screen.getByRole("combobox", { name: "Período de vencimento" });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: " Aurora " } });
    for (const days of [7, 90, 0]) {
      fireEvent.change(period, { target: { value: String(days) } });
      await waitFor(() => expect(listExpiredTrials).toHaveBeenLastCalledWith(days, undefined, undefined, "Aurora", 1, 20));
    }
    fireEvent.change(period, { target: { value: "custom" } });
    fireEvent.change(screen.getByLabelText("Data inicial"), { target: { value: "2027-01-10" } });
    fireEvent.change(screen.getByLabelText("Data final"), { target: { value: "2027-01-09" } });
    expect(screen.getByRole("alert")).toHaveTextContent("data final");
    expect(screen.getByRole("button", { name: "Aplicar filtros" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Data final"), { target: { value: "2027-01-10" } });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar filtros" }));
    await waitFor(() => expect(listExpiredTrials).toHaveBeenLastCalledWith(undefined, "2027-01-10", "2027-01-10", "Aurora", 1, 20));
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(period).toHaveValue("30");
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(manageLocalTrial).not.toHaveBeenCalled();
  });

  it("reativa um vencido só após confirmação e atualiza a lista", async () => {
    const checkedAt = "2027-01-21T12:00:00Z";
    const empty = { items: [], totalCount: 0, page: 1, pageSize: 20, checkedAt };
    const item = { ...registered, status: "canceled", trialManagement: { action: "reactivate", revision: "v1", checkedAt } };
    listPlatformSubscriptions.mockResolvedValue(empty);
    listExpiredTrials.mockResolvedValueOnce({ ...empty, items: [item], totalCount: 1 }).mockResolvedValue(empty);
    manageLocalTrial.mockResolvedValue({ currentPeriodEnd: "2027-02-02T12:00:00Z" });
    renderWithProviders(<PlatformSubscriptionsPanel userId="platform-1"/>);
    fireEvent.click(screen.getByRole("button", { name: "Testes vencidos" }));
    fireEvent.click(await screen.findByRole("button", { name: "Reativar teste" }));
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.change(dialog.getByRole("spinbutton"), { target: { value: "12" } });
    fireEvent.click(dialog.getByRole("button", { name: "Reativar teste" }));
    expect(manageLocalTrial).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole("button", { name: "Confirmar reativação" }));
    await screen.findByText("Nenhum teste vencido neste período");
    expect(await screen.findByText(/Teste reativado para Clínica fictícia/)).toBeVisible();
    expect(manageLocalTrial).toHaveBeenCalledTimes(1);
    expect(manageLocalTrial).toHaveBeenCalledWith(item.id, { action: "reactivate", days: 12, revision: "v1" });
    expect(resendTrialReminder).not.toHaveBeenCalled();
  });

  it("mostra prazos cumulativos, volta à primeira página e abre os detalhes do teste", async () => {
    listPlatformSubscriptions.mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 20 });
    const item = { ...registered, status: "trialing", trialManagement: { action: "extend", revision: "v1" } };
    listExpiringTrials.mockImplementation(async (days: number, search: string, page: number) => ({
      items: search === "ausente" ? [] : [item], page, pageSize: 20, totalCount: search ? 0 : days === 30 ? 21 : 1,
      checkedAt: "2027-01-18T17:00:00Z",
      summary: { within24Hours: 1, within3Days: 3, within7Days: 7, within15Days: 15, within30Days: 21 },
    }));
    renderWithProviders(<PlatformSubscriptionsPanel userId="platform-1"/>);
    expect(listExpiringTrials).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Testes a vencer" }));
    expect(await screen.findByText("19 horas")).toBeVisible();
    expect(screen.getByText(/19\/01\/2027.*09:00/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Até 30 dias, 21 testes" })).toHaveAttribute("aria-pressed", "true");
    expect(listExpiringTrials).toHaveBeenCalledWith(30, undefined, 1, 20);
    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    await screen.findByText("Página 2 de 2");
    for (const days of [15, 7, 3, 1]) {
      fireEvent.click(screen.getByRole("button", { name: days === 1 ? /Até 24 horas/ : new RegExp("Até " + days + " dias") }));
      await screen.findByText("19 horas");
      expect(listExpiringTrials).toHaveBeenLastCalledWith(days, undefined, 1, 20);
    }
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: " ausente " } });
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
    await screen.findByText("Nenhum teste a vencer neste prazo");
    expect(listExpiringTrials).toHaveBeenLastCalledWith(1, "ausente", 1, 20);
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    fireEvent.click(await screen.findByRole("button", { name: "Ver detalhes" }));
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(listTrialReminders).not.toHaveBeenCalled();
    expect(manageLocalTrial).not.toHaveBeenCalled();
    expect(resendTrialReminder).not.toHaveBeenCalled();
  });

  it("consulta o histórico apenas sob demanda e confirma o reenvio uma única vez", async () => {
    const item = { ...registered, status: "trialing", trialManagement: { action: "extend", revision: "v1" } };
    listPlatformSubscriptions.mockResolvedValue({ items: [item], totalCount: 1, page: 1, pageSize: 20 });
    const sent = { id: "entry", revision: "r1", daysBefore: 3, trialEndsAt: "2027-01-19T12:00:00Z",
      attempts: 1, sentAt: "2027-01-16T12:00:00Z", status: "sent", maskedEmail: "a***@c***", canResend: true };
    const result = { items: [sent], totalCount: 1, page: 1, pageSize: 10, resendAvailable: true };
    listTrialReminders.mockResolvedValueOnce(result).mockResolvedValue({ ...result, totalCount: 2, items: [
      { ...sent, manual: true, status: "queued", id: "new", attempts: 0, sentAt: null, recordedAt: sent.sentAt, canResend: false },
      { ...sent, canResend: false },
    ] });
    resendTrialReminder.mockResolvedValue({ id: "new" });
    renderWithProviders(<PlatformSubscriptionsPanel userId="platform-1"/>);
    fireEvent.click(await screen.findByRole("button", { name: "Ver detalhes" }));
    expect(listTrialReminders).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Histórico de avisos" }));
    expect(await screen.findByText("Enviado")).toBeVisible();
    expect(listTrialReminders).toHaveBeenCalledWith(item.id, 1);
    expect(screen.getByText(/Automático · a\*\*\*@c/)).toBeVisible();
    expect(screen.getByText(/Enviado em 16\/01\/2027.*09:00/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Reenviar aviso" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(resendTrialReminder).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Reenviar aviso" }));
    const submit = screen.getByRole("button", { name: "Confirmar reenvio" });
    fireEvent.click(submit);
    fireEvent.click(submit);
    expect(await screen.findByText("Na fila")).toBeVisible();
    expect(resendTrialReminder).toHaveBeenCalledTimes(1);
    expect(resendTrialReminder).toHaveBeenCalledWith(item.id, "entry", { revision: "r1" });
    expect(screen.queryByRole("button", { name: "Reenviar aviso" })).not.toBeInTheDocument();
  });

  it.each([[true, false], [false, false], [false, undefined]] as const)("mantém o histórico acessível (vazio: %s, disponibilidade: %s)", async (empty, resendAvailable) => {
    const item = { ...registered, status: "trialing", trialManagement: { action: "extend", revision: "v1" } };
    listPlatformSubscriptions.mockResolvedValue({ items: [item], totalCount: 1, page: 1, pageSize: 20 });
    const entry = { id: "entry", revision: "r1", daysBefore: 3, trialEndsAt: "2027-01-19T12:00:00Z",
      attempts: 1, sentAt: "2027-01-16T12:00:00Z", status: "sent", maskedEmail: "a***@c***",
      canResend: true, resendAfter: "2027-01-16T12:15:00Z" };
    listTrialReminders.mockResolvedValue({ items: empty ? [] : [entry], totalCount: empty ? 0 : 1,
      page: 1, pageSize: 10, ...(resendAvailable === undefined ? {} : { resendAvailable }) });
    renderWithProviders(<PlatformSubscriptionsPanel userId="platform-1"/>);
    fireEvent.click(await screen.findByRole("button", { name: "Ver detalhes" }));
    fireEvent.click(screen.getByRole("button", { name: "Histórico de avisos" }));
    expect(await screen.findByText(/reenvio de avisos está temporariamente indisponível/)).toBeVisible();
    expect(screen.getByText(empty ? "Nenhum aviso registrado" : "Enviado")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Reenviar aviso" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirmar reenvio" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Reenvio disponível a partir de/)).not.toBeInTheDocument();
  });

  it("descarta confirmações quando muda a disponibilidade ou a revisão e permite nova confirmação", async () => {
    const item = { ...registered, status: "trialing", trialManagement: { action: "extend", revision: "v1" } };
    listPlatformSubscriptions.mockResolvedValue({ items: [item], totalCount: 1, page: 1, pageSize: 20 });
    const entry = { id: "entry", revision: "r1", daysBefore: 3, trialEndsAt: "2027-01-19T12:00:00Z",
      attempts: 1, sentAt: "2027-01-16T12:00:00Z", status: "sent", maskedEmail: "a***@c***", canResend: true,
      resendAfter: "2027-01-16T12:15:00Z" };
    const result = { items: [entry], totalCount: 1, page: 1, pageSize: 10, resendAvailable: true };
    listTrialReminders.mockResolvedValue(result);
    const { queryClient } = renderWithProviders(<PlatformSubscriptionsPanel userId="platform-1"/>);
    fireEvent.click(await screen.findByRole("button", { name: "Ver detalhes" }));
    fireEvent.click(screen.getByRole("button", { name: "Histórico de avisos" }));
    fireEvent.click(await screen.findByRole("button", { name: "Reenviar aviso" }));
    expect(screen.getByRole("button", { name: "Confirmar reenvio" })).toBeVisible();
    const key = ["trial-reminders", item.id, 1];
    act(() => queryClient.setQueryData(key, { ...result, resendAvailable: false }));
    expect(await screen.findByText(/reenvio de avisos está temporariamente indisponível/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Confirmar reenvio" })).not.toBeInTheDocument();
    act(() => queryClient.setQueryData(key, result));
    fireEvent.click(await screen.findByRole("button", { name: "Reenviar aviso" }));
    act(() => queryClient.setQueryData(key, { ...result, items: [{ ...entry, revision: "r2" }] }));
    expect(await screen.findByRole("button", { name: "Reenviar aviso" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Confirmar reenvio" })).not.toBeInTheDocument();
    act(() => queryClient.setQueryData(key, result));
    expect(await screen.findByRole("button", { name: "Reenviar aviso" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Confirmar reenvio" })).not.toBeInTheDocument();
    expect(resendTrialReminder).not.toHaveBeenCalled();
  });

  it("informa conflitos e recarrega o aviso sem repetir a solicitação", async () => {
    const item = { ...registered, status: "trialing", trialManagement: { action: "extend", revision: "v1" } };
    listPlatformSubscriptions.mockResolvedValue({ items: [item], totalCount: 1, page: 1, pageSize: 20 });
    const entry = { id: "entry", revision: "old", daysBefore: 1,
      recordedAt: item.recordedAt, trialEndsAt: item.currentPeriodEnd, status: "failed", attempts: 5,
      maskedEmail: "a***@c***", canResend: true };
    const result = { items: [entry], totalCount: 1, page: 1, pageSize: 10, resendAvailable: true };
    listTrialReminders.mockResolvedValueOnce(result)
      .mockResolvedValueOnce({ ...result, resendAvailable: false })
      .mockResolvedValue(result);
    resendTrialReminder.mockRejectedValue({ status: 409, body: { error: "SMTP diagnostic interna" } });
    renderWithProviders(<PlatformSubscriptionsPanel userId="platform-1"/>);
    fireEvent.click(await screen.findByRole("button", { name: "Ver detalhes" }));
    fireEvent.click(screen.getByRole("button", { name: "Histórico de avisos" }));
    fireEvent.click(await screen.findByRole("button", { name: "Reenviar aviso" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar reenvio" }));
    expect(await screen.findByText(/não está mais disponível para reenvio/)).toBeVisible();
    expect(await screen.findByText(/reenvio de avisos está temporariamente indisponível/)).toBeVisible();
    expect(screen.getByText("Falha")).toBeVisible();
    expect(screen.queryByText(/SMTP diagnostic interna/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reenviar aviso" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Atualizar histórico" }));
    expect(await screen.findByRole("button", { name: "Reenviar aviso" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Confirmar reenvio" })).not.toBeInTheDocument();
    expect(resendTrialReminder).toHaveBeenCalledTimes(1);
  });

  it.each(["extend", "reactivate"])("confirma a alteração %s uma vez e recarrega a lista", async action => {
    const reopening = action === "reactivate";
    const trialManagement = { action, revision: "version", checkedAt: "2027-01-25T12:00:00Z" };
    const item = { ...registered, status: "trialing", cancelAtPeriodEnd: true,
      currentPeriodEnd: reopening ? "2027-01-19T12:00:00Z" : "2027-02-01T12:00:00Z", trialManagement };
    listPlatformSubscriptions.mockResolvedValue({ items: [item], totalCount: 1, page: 1, pageSize: 20 });
    manageLocalTrial.mockResolvedValue({ currentPeriodEnd: "2027-02-08T12:00:00Z" });
    renderWithProviders(<PlatformSubscriptionsPanel userId="platform-1"/>);
    fireEvent.click(await screen.findByRole("button", { name: "Ver detalhes" }));
    const dialog = within(screen.getByRole("dialog"));
    if (reopening) {
      expect(dialog.getByText("Teste vencido")).toBeVisible();
      expect(dialog.queryByText("Cancelamento agendado")).not.toBeInTheDocument();
    }
    const input = dialog.getByRole("spinbutton");
    const change = dialog.getByRole("button", { name: reopening ? "Reativar teste" : "Prorrogar teste" });
    for (const value of ["", "0", "1.5", "366"]) {
      fireEvent.change(input, { target: { value } });
      expect(change).toBeDisabled();
    }
    fireEvent.change(input, { target: { value: "7" } });
    expect(dialog.getByText(reopening ? /01\/02\/2027.*09:00/ : /08\/02\/2027.*09:00/)).toBeVisible();
    fireEvent.click(change);
    expect(manageLocalTrial).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole("button", { name: "Voltar" }));
    fireEvent.click(dialog.getByRole("button", { name: reopening ? "Reativar teste" : "Prorrogar teste" }));
    const confirm = dialog.getByRole("button", { name: /Confirmar (prorrogação|reativação)/ });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(() => expect(listPlatformSubscriptions).toHaveBeenCalledTimes(2));
    expect(manageLocalTrial).toHaveBeenCalledTimes(1);
    expect(manageLocalTrial).toHaveBeenCalledWith(registered.id, { action, days: 7, revision: "version" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText(/Teste (reativado|prorrogado) para Clínica fictícia até/)).toBeVisible();
  });

  it("impede alterações em dados externos e atualiza uma versão desatualizada", async () => {
    const trial = { ...registered, status: "trialing", trialManagement: {
      action: "extend", revision: "stale", checkedAt: "2026-12-19T12:00:00Z",
    } };
    listPlatformSubscriptions.mockResolvedValue({ items: [registered, { ...trial, id: "local" }], totalCount: 2, page: 1, pageSize: 20 });
    manageLocalTrial.mockRejectedValueOnce({ status: 409 });
    renderWithProviders(<PlatformSubscriptionsPanel userId="platform-1"/>);
    const buttons = await screen.findAllByRole("button", { name: "Ver detalhes" });
    fireEvent.click(buttons[0]);
    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    fireEvent.click(buttons[1]);
    fireEvent.click(screen.getByRole("button", { name: "Prorrogar teste" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar prorrogação" }));
    expect(await screen.findByText(/A assinatura mudou/)).toBeVisible();
    await waitFor(() => expect(listPlatformSubscriptions).toHaveBeenCalledTimes(2));
  });

  it("exibe dados do servidor, total filtrado, planos, ciclos, datas e convite", async () => {
    listPlatformSubscriptions.mockResolvedValue({
      items: [awaiting, registered], totalCount: 26, page: 1, pageSize: 20,
      summary: { activeCount: 12, pendingRegistrationCount: 8, paymentIssueCount: 6 },
    });
    const { queryClient } = renderWithProviders(<PlatformSubscriptionsPanel userId="platform-1"/>);
    const table = await screen.findByRole("table", { name: "Lista de assinaturas" });
    expect(within(table).getByText("a***@e***.test")).toBeVisible();
    expect(within(table).getByText("Clínica fictícia")).toBeVisible();
    expect(within(table).getByText("Profissional")).toBeVisible();
    expect(within(table).getByText("Anual")).toBeVisible();
    expect(within(table).getByText("Mensal")).toBeVisible();
    expect(within(table).getByText("Pagamento pendente")).toBeVisible();
    expect(within(table).getByText("Cancelamento agendado")).toBeVisible();
    expect(within(table).getByText("Enviado")).toBeVisible();
    expect(within(table).getByText("Não se aplica")).toBeVisible();
    expect(within(table).queryByText("nao-mostrar@example.test")).not.toBeInTheDocument();
    expect(table.querySelector('time[datetime="2026-12-20T15:30:00Z"]')).toBeVisible();
    expect(metricValue("Total filtrado")).toHaveTextContent("26");
    expect(metricValue("Ativas")).toHaveTextContent("12");
    expect(metricValue("Aguardando cadastro")).toHaveTextContent("8");
    expect(metricValue("Pendências de pagamento")).toHaveTextContent("6");
    expect(screen.getByText(/Uma assinatura pode entrar em mais de um indicador/)).toBeVisible();
    expect(screen.getByText("Mostrando 1–2 de 26")).toBeVisible();
    expect(queryClient.getQueryData(["platform-subscriptions", "platform-1", "all", 1, "", "", "", ""])).toBeDefined();
  });

  it("abre os detalhes por etapa e ID, exibe marcos de São Paulo e devolve o foco sem consultar novamente", async () => {
    const pending = { ...awaiting, id: registered.id, signupCreatedAt: "2026-12-19T02:00:00Z", invitationSentAt: "2026-12-20T16:45:00Z", invitationExpiresAt: "2026-12-22T02:15:00Z" };
    listPlatformSubscriptions.mockResolvedValue({ items: [pending, registered], totalCount: 2, page: 1, pageSize: 20 });
    renderWithProviders(<PlatformSubscriptionsPanel userId="platform-1"/>);
    const table = await screen.findByRole("table");
    const pendingButton = within(table).getAllByRole("button", { name: "Ver detalhes" })[0];
    const registeredButton = within(table).getAllByRole("button", { name: "Ver detalhes" })[1];
    fireEvent.click(pendingButton);
    const details = screen.getByRole("dialog", { name: "Detalhes da assinatura" });
    expect(within(details).getByRole("button", { name: "Fechar" })).toHaveFocus();
    expect(details).toHaveTextContent("a***@e***.test");
    expect(details).toHaveTextContent("Profissional");
    expect(details).toHaveTextContent("Anual");
    expect(details).toHaveTextContent("Ativa");
    expect(details).toHaveTextContent("Aguardando cadastro");
    expect(within(details).getByText("Início da inscrição").closest("div")).toHaveTextContent("18/12/2026, 23:00");
    expect(within(details).getByText("Contratação confirmada").closest("div")).toHaveTextContent("20/12/2026, 12:30");
    expect(within(details).getByText("Último envio bem-sucedido").closest("div")).toHaveTextContent("20/12/2026, 13:45");
    expect(within(details).getByText("Validade do convite").closest("div")).toHaveTextContent("21/12/2026, 23:15");
    expect(within(details).getByText("Status do convite").closest("div")).toHaveTextContent("Enviado");
    expect(details).not.toHaveTextContent(registered.id);
    fireEvent(details, new Event("cancel", { cancelable: true }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(pendingButton).toHaveFocus();
    fireEvent.click(registeredButton);
    const clinicDetails = screen.getByRole("dialog", { name: "Detalhes da assinatura" });
    expect(clinicDetails).toHaveTextContent("Clínica fictícia");
    expect(clinicDetails).not.toHaveTextContent("nao-mostrar@example.test");
    expect(clinicDetails).not.toHaveTextContent("Status do convite");
    expect(clinicDetails).toHaveTextContent("Assinatura cadastrada");
    expect(clinicDetails).toHaveTextContent("Vigência até");
    expect(clinicDetails).toHaveTextContent("Cancelamento agendado");
    fireEvent.click(within(clinicDetails).getByRole("button", { name: "Fechar" }));
    expect(registeredButton).toHaveFocus();
    expect(listPlatformSubscriptions).toHaveBeenCalledOnce();
  });

  it("trata campos antigos ausentes e fecha os detalhes quando o registro desaparece", async () => {
    const queryKey = ["platform-subscriptions", "platform-1", "all", 1, "", "", "", ""];
    const oldResponse = { items: [awaiting], totalCount: 1, page: 1, pageSize: 20 };
    listPlatformSubscriptions.mockResolvedValue(oldResponse);
    const { queryClient } = renderWithProviders(<PlatformSubscriptionsPanel userId="platform-1"/>);
    const button = await screen.findByRole("button", { name: "Ver detalhes" });
    fireEvent.click(button);
    const details = screen.getByRole("dialog", { name: "Detalhes da assinatura" });
    expect(within(details).getAllByText("Não informado")).toHaveLength(3);
    act(() => queryClient.setQueryData(queryKey, { ...oldResponse, items: [], totalCount: 0 }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    act(() => queryClient.setQueryData(queryKey, oldResponse));
    expect(await screen.findByRole("button", { name: "Ver detalhes" })).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("reinicia página ao filtrar, consulta novamente ao atualizar e pagina o resultado", async () => {
    listPlatformSubscriptions
      .mockResolvedValueOnce({ items: [awaiting], totalCount: 21, page: 1, pageSize: 20 })
      .mockResolvedValueOnce({ items: [registered], totalCount: 21, page: 2, pageSize: 20 })
      .mockResolvedValue({ items: [awaiting], totalCount: 1, page: 1, pageSize: 20 });
    renderWithProviders(<PlatformSubscriptionsPanel userId="platform-1"/>);
    await screen.findByText("Cadastro pendente");
    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    expect(await screen.findByText("Clínica fictícia")).toBeVisible();
    expect(screen.getByText("Página 2 de 2")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Aguardando cadastro" }));
    expect(await screen.findByText("Cadastro pendente")).toBeVisible();
    expect(screen.getByRole("button", { name: "Aguardando cadastro" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Página 1 de 1")).toBeVisible();
    expect(screen.getByRole("button", { name: "Próxima" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Atualizar" }));
    await waitFor(() => expect(listPlatformSubscriptions).toHaveBeenCalledTimes(4));
    expect(listPlatformSubscriptions.mock.calls).toEqual([
      [undefined, 1, 20, undefined, undefined, undefined, undefined],
      [undefined, 2, 20, undefined, undefined, undefined, undefined],
      ["pending", 1, 20, undefined, undefined, undefined, undefined],
      ["pending", 1, 20, undefined, undefined, undefined, undefined],
    ]);
  });

  it("aplica busca somente ao enviar, combina filtros, reinicia paginação e preserva a etapa ao limpar", async () => {
    listPlatformSubscriptions.mockImplementation((_stage, page) => Promise.resolve({
      items: [registered], totalCount: 21, page, pageSize: 20,
      summary: { activeCount: 0, pendingRegistrationCount: 0, paymentIssueCount: 21 },
    }));
    const { queryClient } = renderWithProviders(<PlatformSubscriptionsPanel userId="platform-1"/>);
    await screen.findByText("Clínica fictícia");
    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    expect(await screen.findByText("Página 2 de 2")).toBeVisible();
    const input = screen.getByRole("searchbox", { name: "Nome da clínica" });
    expect(input).toHaveAttribute("maxlength", "100");
    fireEvent.change(input, { target: { value: " Clínica fictícia " } });
    expect(listPlatformSubscriptions).toHaveBeenCalledTimes(2);
    expect(screen.getByText("Página 2 de 2")).toBeVisible();
    fireEvent.submit(screen.getByRole("search", { name: "Buscar e filtrar assinaturas" }));
    await waitFor(() => expect(listPlatformSubscriptions).toHaveBeenLastCalledWith(undefined, 1, 20, "Clínica fictícia", undefined, undefined, undefined));
    expect(input).toHaveValue("Clínica fictícia");
    fireEvent.change(screen.getByLabelText("Plano", { exact: true }), { target: { value: "clinica" } });
    await waitFor(() => expect(listPlatformSubscriptions).toHaveBeenLastCalledWith(undefined, 1, 20, "Clínica fictícia", "clinica", undefined, undefined));
    fireEvent.change(screen.getByLabelText("Ciclo"), { target: { value: "monthly" } });
    await waitFor(() => expect(listPlatformSubscriptions).toHaveBeenLastCalledWith(undefined, 1, 20, "Clínica fictícia", "clinica", undefined, "monthly"));
    fireEvent.change(screen.getByLabelText("Status", { exact: true }), { target: { value: "past_due" } });
    await waitFor(() => expect(listPlatformSubscriptions).toHaveBeenLastCalledWith(undefined, 1, 20, "Clínica fictícia", "clinica", "past_due", "monthly"));
    expect(queryClient.getQueryData(["platform-subscriptions", "platform-1", "all", 1, "Clínica fictícia", "clinica", "past_due", "monthly"])).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Cadastradas" }));
    await waitFor(() => expect(listPlatformSubscriptions).toHaveBeenLastCalledWith("registered", 1, 20, "Clínica fictícia", "clinica", "past_due", "monthly"));
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    await waitFor(() => expect(listPlatformSubscriptions).toHaveBeenLastCalledWith("registered", 1, 20, undefined, undefined, undefined, undefined));
    expect(input).toHaveValue("");
    expect(screen.getByRole("button", { name: "Cadastradas" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Plano", { exact: true })).toHaveValue("");
    expect(screen.getByLabelText("Ciclo")).toHaveValue("");
    expect(screen.getByLabelText("Status", { exact: true })).toHaveValue("");
  });

  it("preserva resposta antiga sem summary e não calcula contadores a partir dos registros da página", async () => {
    listPlatformSubscriptions.mockResolvedValue({ items: [awaiting, registered], totalCount: 30, page: 1, pageSize: 20 });
    renderWithProviders(<PlatformSubscriptionsPanel userId="platform-1"/>);
    expect(await screen.findByText("Cadastro pendente")).toBeVisible();
    expect(metricValue("Total filtrado")).toHaveTextContent("30");
    expect(metricValue("Ativas")).toHaveTextContent("Indisponível");
    expect(metricValue("Aguardando cadastro")).toHaveTextContent("Indisponível");
    expect(metricValue("Pendências de pagamento")).toHaveTextContent("Indisponível");
    expect(screen.getByText(/Indicadores detalhados indisponíveis/)).toBeVisible();
  });

  it("mostra a busca aplicada e limpa busca e rascunho ao entrar na etapa pendente", async () => {
    listPlatformSubscriptions.mockImplementation((stage, page) => Promise.resolve({
      items: stage === "pending" ? [awaiting] : [registered], totalCount: 1, page, pageSize: 20,
      summary: { activeCount: 0, pendingRegistrationCount: 0, paymentIssueCount: 1 },
    }));
    renderWithProviders(<PlatformSubscriptionsPanel userId="platform-1"/>);
    await screen.findByText("Clínica fictícia");
    const input = screen.getByRole("searchbox", { name: "Nome da clínica" });
    fireEvent.change(input, { target: { value: "Fictícia" } });
    expect(screen.getByText(/Nenhuma busca aplicada/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
    await waitFor(() => expect(listPlatformSubscriptions).toHaveBeenLastCalledWith(undefined, 1, 20, "Fictícia", undefined, undefined, undefined));
    fireEvent.change(input, { target: { value: "Aurora" } });
    expect(screen.getByText(/Busca aplicada: Fictícia/)).toBeVisible();
    fireEvent.change(screen.getByLabelText("Plano", { exact: true }), { target: { value: "profissional" } });
    fireEvent.change(screen.getByLabelText("Ciclo"), { target: { value: "annual" } });
    fireEvent.change(screen.getByLabelText("Status", { exact: true }), { target: { value: "active" } });
    await waitFor(() => expect(listPlatformSubscriptions).toHaveBeenLastCalledWith(undefined, 1, 20, "Fictícia", "profissional", "active", "annual"));
    fireEvent.click(screen.getByRole("button", { name: "Aguardando cadastro" }));
    await waitFor(() => expect(listPlatformSubscriptions).toHaveBeenLastCalledWith("pending", 1, 20, undefined, "profissional", "active", "annual"));
    expect(await screen.findByText("Cadastro pendente")).toBeVisible();
    expect(input).toBeDisabled();
    expect(input).toHaveValue("");
    expect(screen.getByRole("button", { name: "Buscar" })).toBeDisabled();
    expect(screen.getByText(/A busca por nome está indisponível/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Todas" }));
    await waitFor(() => expect(listPlatformSubscriptions).toHaveBeenLastCalledWith(undefined, 1, 20, undefined, "profissional", "active", "annual"));
    expect(input).toBeEnabled();
    expect(input).toHaveValue("");
  });

  it("mostra carregamento, erro recuperável, estado vazio e status desconhecido", async () => {
    let reject!: (reason: Error) => void;
    listPlatformSubscriptions.mockReturnValueOnce(new Promise((_resolve, onReject) => { reject = onReject; }))
      .mockResolvedValueOnce({ items: [], totalCount: 0, page: 1, pageSize: 20, summary: { activeCount: 0, pendingRegistrationCount: 0, paymentIssueCount: 0 } })
      .mockResolvedValueOnce({ items: [{ ...registered, status: "unknown" }], totalCount: 1, page: 1, pageSize: 20 });
    renderWithProviders(<PlatformSubscriptionsPanel userId="platform-1"/>);
    expect(screen.getByRole("status")).toHaveTextContent("Carregando assinaturas");
    await waitFor(() => expect(listPlatformSubscriptions).toHaveBeenCalledOnce());
    reject(new Error("offline"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível carregar");
    fireEvent.click(screen.getByRole("button", { name: "Atualizar" }));
    expect(await screen.findByText("Nenhuma assinatura encontrada")).toBeVisible();
    expect(metricValue("Ativas")).toHaveTextContent("0");
    fireEvent.click(screen.getByRole("button", { name: "Cadastradas" }));
    const table = await screen.findByRole("table", { name: "Lista de assinaturas" });
    expect(within(table).getByText("Desconhecido")).toBeVisible();
    expect(listPlatformSubscriptions).toHaveBeenLastCalledWith("registered", 1, 20, undefined, undefined, undefined, undefined);
  });

  it("protege o cache por usuário e não consulta sem uma identidade de sessão", async () => {
    listPlatformSubscriptions.mockResolvedValue({ items: [awaiting], totalCount: 1, page: 1, pageSize: 20 });
    const { rerender, queryClient } = renderWithProviders(<PlatformSubscriptionsPanel/>);
    expect(screen.getByRole("alert")).toHaveTextContent("identificar a sessão");
    expect(listPlatformSubscriptions).not.toHaveBeenCalled();
    rerender(<PlatformSubscriptionsPanel userId="platform-1"/>);
    expect(await screen.findByText("Cadastro pendente")).toBeVisible();
    listPlatformSubscriptions.mockResolvedValue({ items: [registered], totalCount: 1, page: 1, pageSize: 20 });
    rerender(<PlatformSubscriptionsPanel userId="platform-2"/>);
    expect(await screen.findByText("Clínica fictícia")).toBeVisible();
    expect(queryClient.getQueryData(["platform-subscriptions", "platform-2", "all", 1, "", "", "", ""])).toMatchObject({ items: [registered] });
  });
});

describe("teste com cartão no inventário", () => {
  it("diferencia o selo do teste com cartão do teste local", async () => {
    listPlatformSubscriptions.mockResolvedValue({ items: [
      { ...awaiting, status: "trialing", stripeTrial: true },
      { ...registered, status: "trialing" },
    ], totalCount: 2, page: 1, pageSize: 20 });
    renderWithProviders(<PlatformSubscriptionsPanel userId="platform-1"/>);
    const table = within(await screen.findByRole("table"));
    expect(table.getAllByText("Teste com cartão")).toHaveLength(1);
    expect(table.getAllByText("Em período de teste")).toHaveLength(1);
  });
});
