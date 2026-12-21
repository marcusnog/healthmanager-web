import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PlatformSubscriptionItem } from "@/generated";
import { renderWithProviders } from "@/test/render";
import { PlatformSubscriptionsPanel } from "./platform-subscriptions-panel";

const { listPlatformSubscriptions } = vi.hoisted(() => ({ listPlatformSubscriptions: vi.fn() }));
vi.mock("@/services/api", () => ({ PlatformSubscriptionsService: { listPlatformSubscriptions } }));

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

describe("painel de assinaturas da plataforma", () => {
  beforeEach(() => { listPlatformSubscriptions.mockReset(); });

  it("exibe dados do servidor, total filtrado, planos, ciclos, datas e convite", async () => {
    listPlatformSubscriptions.mockResolvedValue({ items: [awaiting, registered], totalCount: 26, page: 1, pageSize: 20 });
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
    expect(screen.getByText("26", { exact: true })).toBeVisible();
    expect(screen.getByText("Mostrando 1–2 de 26")).toBeVisible();
    expect(queryClient.getQueryData(["platform-subscriptions", "platform-1", "all", 1])).toBeDefined();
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
      [undefined, 1, 20], [undefined, 2, 20], ["pending", 1, 20], ["pending", 1, 20],
    ]);
  });

  it("mostra carregamento, erro recuperável, estado vazio e status desconhecido", async () => {
    let reject!: (reason: Error) => void;
    listPlatformSubscriptions.mockReturnValueOnce(new Promise((_resolve, onReject) => { reject = onReject; }))
      .mockResolvedValueOnce({ items: [], totalCount: 0, page: 1, pageSize: 20 })
      .mockResolvedValueOnce({ items: [{ ...registered, status: "unknown" }], totalCount: 1, page: 1, pageSize: 20 });
    renderWithProviders(<PlatformSubscriptionsPanel userId="platform-1"/>);
    expect(screen.getByRole("status")).toHaveTextContent("Carregando assinaturas");
    await waitFor(() => expect(listPlatformSubscriptions).toHaveBeenCalledOnce());
    reject(new Error("offline"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível carregar");
    fireEvent.click(screen.getByRole("button", { name: "Atualizar" }));
    expect(await screen.findByText("Nenhuma assinatura encontrada")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Cadastradas" }));
    expect(await screen.findByText("Desconhecido")).toBeVisible();
    expect(listPlatformSubscriptions).toHaveBeenLastCalledWith("registered", 1, 20);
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
    expect(queryClient.getQueryData(["platform-subscriptions", "platform-2", "all", 1])).toMatchObject({ items: [registered] });
  });
});
