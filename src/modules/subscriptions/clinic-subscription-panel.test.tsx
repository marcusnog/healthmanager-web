import { fireEvent, screen } from "@testing-library/react";
import { vi } from "vitest";
import { ClinicSubscriptionPanel } from "./clinic-subscription-panel";
import { renderWithProviders } from "@/test/render";

const { subscriptionCurrent } = vi.hoisted(() => ({ subscriptionCurrent: vi.fn() }));
vi.mock("@/services/api", () => ({ SubscriptionsService: { subscriptionCurrent } }));

const active = {
  status: "active", plan: "essencial", cycle: "monthly",
  currentPeriodEnd: "2099-01-10T01:30:00Z", cancelAtPeriodEnd: false, portalAvailable: true,
};

function show() {
  return renderWithProviders(<ClinicSubscriptionPanel clinicId="clinic-1" />);
}

beforeEach(() => { subscriptionCurrent.mockReset(); });

it("mostra plano mensal, renovação no fuso de São Paulo e aviso de simulação", async () => {
  subscriptionCurrent.mockResolvedValue(active);
  show();
  expect(await screen.findByRole("heading", { name: "Essencial" })).toBeVisible();
  expect(screen.getByText("Ativa")).toBeVisible();
  expect(screen.getByText(/R\$\s*99,00/)).toBeVisible();
  expect(screen.getByText("Mensal")).toBeVisible();
  expect(screen.getByText("Próxima renovação")).toBeVisible();
  expect(screen.getByText("9 de janeiro de 2099")).toHaveAttribute("datetime", "2099-01-10T01:30:00.000Z");
  expect(screen.getByText("Assinatura simulada. Nenhuma cobrança real é realizada.")).toBeVisible();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

it("mostra o fim do teste local, o valor de referência e nenhuma renovação ou cobrança", async () => {
  subscriptionCurrent.mockResolvedValue({
    ...active, status: "trialing", plan: "profissional", portalAvailable: false, cancelAtPeriodEnd: true,
  });
  show();
  expect(await screen.findByRole("heading", { name: "Profissional" })).toBeVisible();
  expect(screen.getByText("Plano em teste")).toBeVisible();
  expect(screen.getByText("Em período de teste")).toBeVisible();
  expect(screen.getByText(/R\$\s*199,00/)).toBeVisible();
  expect(screen.getByText("Valor ilustrativo do catálogo")).toBeVisible();
  expect(screen.getByText("Ciclo de referência")).toBeVisible();
  expect(screen.getByText("Fim do teste")).toBeVisible();
  expect(screen.getByText("9 de janeiro de 2099")).toBeVisible();
  expect(screen.getByText("Sem renovação automática do teste")).toBeVisible();
  expect(screen.getByText("Nenhuma cobrança real é realizada.")).toBeVisible();
  expect(screen.queryByText("Próxima renovação")).not.toBeInTheDocument();
  expect(screen.queryByText("Cancelamento programado para o fim do período.")).not.toBeInTheDocument();
  expect(screen.queryByText("Ambiente de homologação")).not.toBeInTheDocument();
});

it("não infere período de teste somente pela indisponibilidade do portal", async () => {
  subscriptionCurrent.mockResolvedValue({ ...active, portalAvailable: false });
  show();
  expect(await screen.findByText("Ativa")).toBeVisible();
  expect(screen.getByText("Próxima renovação")).toBeVisible();
  expect(screen.queryByText("Fim do teste")).not.toBeInTheDocument();
});

it("exibe o total anual do catálogo em vez de uma parcela mensal", async () => {
  subscriptionCurrent.mockResolvedValue({ ...active, plan: "profissional", cycle: "annual" });
  show();
  expect(await screen.findByRole("heading", { name: "Profissional" })).toBeVisible();
  expect(screen.getByText(/R\$\s*1\.910,40/)).toBeVisible();
  expect(screen.getByText("Total de 12 meses")).toBeVisible();
  expect(screen.getByText("Anual")).toBeVisible();
});

it("indica cancelamento programado sem sugerir renovação", async () => {
  subscriptionCurrent.mockResolvedValue({ ...active, cancelAtPeriodEnd: true });
  show();
  expect(await screen.findByText("Cancelamento programado para o fim do período.")).toBeVisible();
  expect(screen.queryByText("Próxima renovação")).not.toBeInTheDocument();
  expect(screen.getByText("Fim do período informado")).toBeVisible();
});

it.each([
  { status: "canceled", currentPeriodEnd: active.currentPeriodEnd },
  { status: "past_due", currentPeriodEnd: active.currentPeriodEnd },
  { status: "active", currentPeriodEnd: null },
  { status: "active", currentPeriodEnd: "inválida" },
  { status: "active", currentPeriodEnd: "2000-01-01T00:00:00Z" },
])("não infere renovação em %j", async detail => {
  subscriptionCurrent.mockResolvedValue({ ...active, ...detail });
  show();
  expect(await screen.findByText("Sem renovação confirmada")).toBeVisible();
  expect(screen.queryByText("Próxima renovação")).not.toBeInTheDocument();
});

it("não inventa plano, valor, ciclo, status ou data quando ausentes", async () => {
  subscriptionCurrent.mockResolvedValue({ status: "", plan: null, cycle: null, currentPeriodEnd: null, cancelAtPeriodEnd: false });
  show();
  expect(await screen.findByText("Desconhecido")).toBeVisible();
  expect(screen.getAllByText("Não informado")).toHaveLength(4);
  expect(screen.queryByText(/R\$/)).not.toBeInTheDocument();
  expect(screen.queryByText("Próxima renovação")).not.toBeInTheDocument();
});

it("distingue clínica sem vínculo de assinatura cancelada", async () => {
  subscriptionCurrent.mockResolvedValue({ ...active, status: "none" });
  show();
  expect(await screen.findByText("Nenhuma assinatura vinculada")).toBeVisible();
  expect(screen.queryByText("Próxima renovação")).not.toBeInTheDocument();
});

it("trata 404 sem mostrar detalhes internos e permite tentar novamente", async () => {
  subscriptionCurrent.mockRejectedValueOnce({ status: 404, body: "privado" }).mockResolvedValue(active);
  show();
  expect(await screen.findByRole("alert")).toHaveTextContent("indisponível neste ambiente");
  expect(screen.queryByText("privado")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
  expect(await screen.findByText("Ativa")).toBeVisible();
});

it("mostra carregamento e erro genérico recuperável", async () => {
  let reject!: (reason: Error) => void;
  subscriptionCurrent.mockImplementationOnce(() => new Promise((_, fail) => { reject = fail; })).mockResolvedValue(active);
  show();
  expect(screen.getByRole("status")).toHaveTextContent("Carregando assinatura");
  reject(new Error("segredo"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível consultar a assinatura");
  expect(screen.queryByText("segredo")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
  expect(await screen.findByText("Ativa")).toBeVisible();
});

it("isola consultas por clínica e não solicita dados sem uma clínica identificada", async () => {
  subscriptionCurrent.mockResolvedValueOnce(active).mockResolvedValueOnce({ ...active, plan: "clinica" });
  const { rerender, queryClient } = show();
  expect(await screen.findByRole("heading", { name: "Essencial" })).toBeVisible();
  expect(queryClient.getQueryData(["clinic-subscription", "clinic-1"])).toEqual(active);
  rerender(<ClinicSubscriptionPanel clinicId="clinic-2" />);
  expect(await screen.findByRole("heading", { name: "Clínica" })).toBeVisible();
  expect(screen.queryByRole("heading", { name: "Essencial" })).not.toBeInTheDocument();
  rerender(<ClinicSubscriptionPanel />);
  expect(screen.getByRole("alert")).toBeVisible();
  expect(subscriptionCurrent).toHaveBeenCalledTimes(2);
});
