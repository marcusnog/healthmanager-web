import { fireEvent, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { vi } from "vitest";
import { ClinicSubscriptionPanel } from "./clinic-subscription-panel";
import { renderWithProviders } from "@/test/render";

const { subscriptionCurrent, subscriptionPortal, subscriptionSync, subscriptionCheckout, navigateToStripe, subscriptionAvailability } = vi.hoisted(() => ({
  subscriptionAvailability: vi.fn(),
  subscriptionCurrent: vi.fn(), subscriptionPortal: vi.fn(), subscriptionSync: vi.fn(), subscriptionCheckout: vi.fn(),
  navigateToStripe: vi.fn(),
}));
vi.mock("@/services/api", () => ({
  SubscriptionsService: { subscriptionCurrent, subscriptionPortal, subscriptionSync, subscriptionCheckout },
}));
vi.mock("@/services/subscriptions-api", async importOriginal => ({
  ...await importOriginal<typeof import("@/services/subscriptions-api")>(), navigateToStripe, subscriptionAvailability,
}));

const active = {
  status: "active", plan: "essencial", cycle: "monthly",
  currentPeriodEnd: "2099-01-10T01:30:00Z", cancelAtPeriodEnd: false, portalAvailable: true,
};

function show() {
  return renderWithProviders(<ClinicSubscriptionPanel clinicId="clinic-1" />);
}

beforeEach(() => {
  subscriptionCurrent.mockReset();
  subscriptionPortal.mockReset();
  subscriptionSync.mockReset();
  subscriptionCheckout.mockReset();
  navigateToStripe.mockReset();
  subscriptionAvailability.mockReset().mockResolvedValue({ enabled: true, registrationByEmail: true, mode: "test" });
  window.history.replaceState(null, "", "/");
});

const portalUrl = "https://billing.stripe.com/p/session/test_opaque";
const manage = () => screen.getByRole("button", { name: "Gerenciar assinatura" });
const update = () => screen.getByRole("button", { name: "Atualizar status" });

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
  expect(manage()).toBeEnabled();
  expect(update()).toBeEnabled();
});

it.each([
  ["test", "Ambiente de teste", "Cobranças desativadas"],
  [undefined, "Cobranças desativadas", "Ambiente de teste"],
])("com a assinatura ativa, a faixa segue o modo informado pela API (%s)", async (mode, shown, hidden) => {
  subscriptionCurrent.mockResolvedValue({ ...active, mode });
  show();
  expect(await screen.findByText(shown)).toBeVisible();
  expect(screen.queryByText(hidden)).not.toBeInTheDocument();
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

it("não apresenta um teste já vencido como em andamento", async () => {
  subscriptionCurrent.mockResolvedValue({
    ...active, status: "trialing", portalAvailable: false, currentPeriodEnd: "2020-01-10T01:30:00Z",
  });
  show();
  expect(await screen.findByText("Teste encerrado")).toBeVisible();
  expect(screen.queryByText("Em período de teste")).not.toBeInTheDocument();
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

it.each([false, undefined])("não oferece ações nem orientações de portal com portalAvailable %s", async portalAvailable => {
  for (const status of ["active", "canceled", "unpaid"]) {
    subscriptionCurrent.mockResolvedValue({ ...active, status, portalAvailable });
    const view = show();
    expect(await screen.findByText("Status da assinatura")).toBeVisible();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByText(/portal/i)).not.toBeInTheDocument();
    view.unmount();
  }
});

it("abre o portal validado na mesma aba", async () => {
  subscriptionCurrent.mockResolvedValue(active);
  subscriptionPortal.mockResolvedValue({ url: portalUrl });
  show();
  await screen.findByText("Ativa");
  fireEvent.click(manage());
  await waitFor(() => expect(navigateToStripe).toHaveBeenCalledWith(portalUrl));
  expect(subscriptionPortal).toHaveBeenCalledTimes(1);
});

it("não navega para uma URL de portal inválida", async () => {
  subscriptionCurrent.mockResolvedValue(active);
  subscriptionPortal.mockResolvedValue({ url: "https://evil.example/p/session" });
  show();
  await screen.findByText("Ativa");
  fireEvent.click(manage());
  expect(await screen.findByRole("alert")).toHaveTextContent("página segura da Stripe");
  expect(navigateToStripe).not.toHaveBeenCalled();
});

it("atualiza o status, grava no cache da clínica e revalida o acesso", async () => {
  subscriptionCurrent.mockResolvedValue({ ...active, status: "unpaid" });
  subscriptionSync.mockResolvedValue(active);
  const { queryClient } = show();
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  await screen.findByText("Não paga");
  fireEvent.click(update());
  expect(await screen.findByText("Ativa")).toBeVisible();
  expect(queryClient.getQueryData(["clinic-subscription", "clinic-1"])).toEqual(active);
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["clinic-access"] });
  expect(subscriptionCurrent).toHaveBeenCalledTimes(1);
});

const errors = [
  [404, "não está disponível neste ambiente"],
  [409, "alterada ao mesmo tempo"],
  [429, "Muitas tentativas"],
  [502, "Stripe não respondeu corretamente"],
  [504, "Stripe demorou para responder"],
] as const;

describe.each([
  ["Gerenciar assinatura", subscriptionPortal],
  ["Atualizar status", subscriptionSync],
] as const)("erros em %s", (name, service) => {
  it.each(errors)("explica o erro %i sem expor o corpo da API", async (status, message) => {
    subscriptionCurrent.mockResolvedValue(active);
    service.mockRejectedValue({ status, message: "segredo", body: { detail: "segredo" } });
    show();
    await screen.findByText("Ativa");
    fireEvent.click(screen.getByRole("button", { name }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.queryByText(/segredo/)).not.toBeInTheDocument();
    expect(navigateToStripe).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole("button", { name })).toBeEnabled());
    expect(subscriptionCurrent).toHaveBeenCalledTimes(status === 409 ? 2 : 1);
  });
});

it.each([
  ["Gerenciar assinatura", subscriptionPortal],
  ["Atualizar status", subscriptionSync],
] as const)("ignora clique duplo e desabilita as ações durante %s", async (name, service) => {
  subscriptionCurrent.mockResolvedValue(active);
  service.mockReturnValue(new Promise(() => {}));
  show();
  await screen.findByText("Ativa");
  const button = screen.getByRole("button", { name });
  fireEvent.click(button);
  fireEvent.click(button);
  await waitFor(() => expect(screen.getAllByRole("button")[0]).toBeDisabled());
  for (const action of screen.getAllByRole("button")) expect(action).toBeDisabled();
  expect(screen.getAllByRole("button")).toHaveLength(2);
  expect(service).toHaveBeenCalledTimes(1);
});

it("avisa que o portal não reativa uma assinatura cancelada", async () => {
  subscriptionCurrent.mockResolvedValue({ ...active, status: "canceled" });
  show();
  expect(await screen.findByText(/O portal não reativa uma assinatura cancelada/)).toBeVisible();
  expect(screen.getByText(/administração da plataforma/)).toBeVisible();
  expect(screen.getByText("Assinatura simulada. Nenhuma cobrança real é realizada.")).toBeVisible();
});

it("orienta verificar as faturas e atualizar o status quando não paga", async () => {
  subscriptionCurrent.mockResolvedValue({ ...active, status: "unpaid" });
  show();
  expect(await screen.findByText(/Verifique as faturas no portal.*atualize o status/)).toBeVisible();
});

const checkoutUrl = "https://checkout.stripe.com/c/pay/cs_test_opaque";
const expiredTrial = {
  status: "trialing", plan: "profissional", cycle: "annual", currentPeriodEnd: "2000-01-10T15:00:00Z",
  cancelAtPeriodEnd: false, portalAvailable: false, checkoutAvailable: true, checkoutPending: false, mode: "test",
};
const canceled = { ...active, status: "canceled", checkoutAvailable: true, checkoutPending: false, mode: "test" };
const pay = () => screen.getByRole("button", { name: "Ir para o pagamento" });

describe("contratação", () => {
  it.each([false, undefined])("não oferece o formulário com checkoutAvailable %s", async checkoutAvailable => {
    subscriptionCurrent.mockResolvedValue({ ...active, checkoutAvailable });
    show();
    await screen.findByText("Ativa");
    expect(screen.queryByRole("button", { name: "Ir para o pagamento" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Plano")).not.toBeInTheDocument();
  });

  it("mostra plano, ciclo, total do catálogo e cobrança imediata", async () => {
    subscriptionCurrent.mockResolvedValue(expiredTrial);
    show();
    expect(await screen.findByLabelText("Plano")).toHaveValue("profissional");
    expect(screen.getByLabelText("Ciclo")).toHaveValue("annual");
    const form = screen.getByRole("form", { name: "Contratar um plano" });
    expect(form).toHaveTextContent(/R\$\s*1\.910,40/);
    expect(form).toHaveTextContent("12 meses");
    expect(form).toHaveTextContent("A cobrança é feita agora e o plano começa após a confirmação.");
    expect(form).toHaveTextContent(/não há cobrança real/i);
    expect(form).not.toHaveTextContent("não serão somados");
    fireEvent.change(screen.getByLabelText("Plano"), { target: { value: "clinica" } });
    fireEvent.change(screen.getByLabelText("Ciclo"), { target: { value: "monthly" } });
    expect(form).toHaveTextContent(/R\$\s*399,00/);
    expect(screen.queryByRole("button", { name: "Gerenciar assinatura" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Atualizar status" })).not.toBeInTheDocument();
  });

  it("avisa que os dias restantes do teste não são somados, com a data", async () => {
    subscriptionCurrent.mockResolvedValue({ ...expiredTrial, currentPeriodEnd: "2099-01-10T15:00:00Z" });
    show();
    expect(await screen.findByRole("form", { name: "Contratar um plano" })).toHaveTextContent(
      "A cobrança é feita agora e o plano começa após a confirmação. Os dias restantes do teste, até 10 de janeiro de 2099, não serão somados.");
  });

  it("orienta contratar quando a assinatura foi cancelada", async () => {
    subscriptionCurrent.mockResolvedValue(canceled);
    show();
    expect(await screen.findByText(/O portal não reativa uma assinatura cancelada.*contrate um plano/)).toBeVisible();
    expect(screen.queryByText(/administração da plataforma/)).not.toBeInTheDocument();
    expect(manage()).toBeEnabled();
    expect(pay()).toBeEnabled();
  });

  it("envia a escolha uma única vez no clique duplo e navega para a URL validada", async () => {
    subscriptionCurrent.mockResolvedValue(canceled);
    let resolve!: (value: unknown) => void;
    subscriptionCheckout.mockImplementation(() => new Promise(done => { resolve = done; }));
    show();
    await screen.findByLabelText("Plano");
    const button = pay();
    fireEvent.click(button);
    fireEvent.click(button);
    fireEvent.click(manage());
    fireEvent.click(update());
    expect(subscriptionCheckout).toHaveBeenCalledTimes(1);
    expect(subscriptionCheckout).toHaveBeenCalledWith({ plan: "essencial", cycle: "monthly", expectedAmountCents: 9900, expectedTrialDays: 0 });
    expect(subscriptionPortal).not.toHaveBeenCalled();
    expect(subscriptionSync).not.toHaveBeenCalled();
    expect(manage()).toBeDisabled();
    resolve({ checkoutUrl });
    await waitFor(() => expect(navigateToStripe).toHaveBeenCalledWith(checkoutUrl));
  });

  it("não navega para uma URL de pagamento inválida", async () => {
    subscriptionCurrent.mockResolvedValue(expiredTrial);
    subscriptionCheckout.mockResolvedValue({ checkoutUrl: "https://evil.example/c/pay" });
    show();
    await screen.findByLabelText("Plano");
    fireEvent.click(pay());
    expect(await screen.findByRole("alert")).toHaveTextContent("página segura da Stripe");
    expect(navigateToStripe).not.toHaveBeenCalled();
  });

  it.each([
    [400, "apenas e-mails autorizados"],
    [403, "administrador da clínica"],
    [404, "contratação não está disponível"],
    [409, "Recarregamos os dados"],
    [429, "Muitas tentativas"],
    [502, "Stripe não respondeu corretamente"],
    [504, "Stripe demorou para responder"],
  ])("explica o erro %i da contratação", async (status, message) => {
    subscriptionCurrent.mockResolvedValue(expiredTrial);
    subscriptionCheckout.mockRejectedValue({ status, body: { detail: "segredo" } });
    const { queryClient } = show();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    await screen.findByLabelText("Plano");
    fireEvent.click(pay());
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.queryByText(/segredo/)).not.toBeInTheDocument();
    await waitFor(() => expect(pay()).toBeEnabled());
    expect(subscriptionCurrent).toHaveBeenCalledTimes(status === 409 ? 2 : 1);
    if (status === 409) expect(invalidate).toHaveBeenCalledWith({ queryKey: ["clinic-access"] });
    else expect(invalidate).not.toHaveBeenCalled();
  });

  it("oferece Atualizar status com pagamento pendente, sem afirmar confirmação", async () => {
    subscriptionCurrent.mockResolvedValue({ ...expiredTrial, checkoutPending: true });
    show();
    await screen.findByLabelText("Plano");
    expect(update()).toBeEnabled();
    expect(screen.getByText(/pagamento iniciado e ainda não confirmado/)).toBeVisible();
    expect(screen.queryByText("Pagamento ainda em confirmação")).not.toBeInTheDocument();
    expect(subscriptionSync).not.toHaveBeenCalled();
  });
});

describe("retorno do pagamento", () => {
  const back = () => window.history.replaceState(null, "", "/?origem=a&checkout=retorno#assinatura");

  function showStrict() {
    return renderWithProviders(<StrictMode><ClinicSubscriptionPanel clinicId="clinic-1" /></StrictMode>);
  }

  it("sincroniza uma única vez, limpa só o parâmetro checkout e revalida o acesso", async () => {
    back();
    subscriptionCurrent.mockResolvedValue({ ...expiredTrial, checkoutPending: true });
    subscriptionSync.mockResolvedValue(active);
    const view = showStrict();
    const invalidate = vi.spyOn(view.queryClient, "invalidateQueries");
    expect(await screen.findByText("Ativa")).toBeVisible();
    expect(window.location.search).toBe("?origem=a");
    expect(window.location.hash).toBe("#assinatura");
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ["clinic-access"] }));
    await waitFor(() => expect(update()).toBeEnabled());
    expect(screen.queryByText("Pagamento ainda em confirmação")).not.toBeInTheDocument();
    view.unmount();
    show();
    await screen.findByText("Status da assinatura");
    expect(subscriptionSync).toHaveBeenCalledTimes(1);
  });

  it("não deixa uma consulta atrasada sobrescrever o resultado do sync", async () => {
    back();
    let resolve!: (value: unknown) => void;
    subscriptionCurrent.mockImplementation(() => new Promise(done => { resolve = done; }));
    subscriptionSync.mockResolvedValue(active);
    showStrict();
    expect(await screen.findByText("Ativa")).toBeVisible();
    resolve(expiredTrial);
    await new Promise(done => setTimeout(done, 0));
    expect(screen.getByText("Ativa")).toBeVisible();
  });

  it("mostra pagamento em confirmação enquanto continuar pendente", async () => {
    back();
    subscriptionCurrent.mockResolvedValue({ ...expiredTrial, checkoutPending: true });
    subscriptionSync.mockResolvedValue({ ...expiredTrial, checkoutPending: true });
    showStrict();
    expect(await screen.findByText("Pagamento ainda em confirmação")).toBeVisible();
    await waitFor(() => expect(update()).toBeEnabled());
    expect(screen.queryByText(/confirmado com sucesso|Pagamento confirmado/i)).not.toBeInTheDocument();
    expect(subscriptionSync).toHaveBeenCalledTimes(1);
  });

  it("explica a falha do sync, libera as ações e recarrega os dados", async () => {
    back();
    subscriptionCurrent.mockResolvedValue({ ...expiredTrial, checkoutPending: true });
    subscriptionSync.mockRejectedValue({ status: 502 });
    showStrict();
    expect(await screen.findByRole("alert")).toHaveTextContent("Stripe não respondeu corretamente");
    await waitFor(() => expect(update()).toBeEnabled());
    expect(subscriptionSync).toHaveBeenCalledTimes(1);
  });
});

describe("modos de cobrança", () => {
  const testClaims = /ilustrativo|simulada|ambiente de teste|não há cobrança|nenhuma cobrança|cobranças desativadas/i;
  const price = "O valor do plano foi atualizado. Recarregue a página.";

  it.each<[string, object]>([
    ["ativa", active],
    ["contratável", { ...canceled, portalAvailable: true }],
    ["com pagamento pendente", { ...expiredTrial, checkoutPending: true }],
    ["sem vínculo", { ...active, status: "none" }],
  ])("em live não mostra faixa nem textos de teste (%s)", async (_, data) => {
    subscriptionCurrent.mockResolvedValue({ ...data, mode: "live" });
    const { container } = show();
    await waitFor(() => expect(screen.queryByText("Carregando assinatura…")).not.toBeInTheDocument());
    expect(container.textContent).not.toMatch(testClaims);
  });

  it("não afirma que não há cobrança antes de conhecer o modo", () => {
    subscriptionCurrent.mockReturnValue(new Promise(() => {}));
    const { container } = show();
    expect(container.textContent).not.toMatch(testClaims);
  });

  it("em live avisa a cobrança real, envia o valor exibido e aceita somente checkout live", async () => {
    subscriptionCurrent.mockResolvedValue({ ...expiredTrial, mode: "live" });
    subscriptionCheckout.mockResolvedValueOnce({ checkoutUrl })
      .mockResolvedValue({ checkoutUrl: "https://checkout.stripe.com/c/pay/cs_live_opaque" });
    show();
    const form = await screen.findByRole("form", { name: "Contratar um plano" });
    expect(form).toHaveTextContent("Cobrança real no cartão, renovada automaticamente até o cancelamento.");
    fireEvent.click(pay());
    expect(await screen.findByRole("alert")).toHaveTextContent("página segura da Stripe");
    expect(navigateToStripe).not.toHaveBeenCalled();
    await waitFor(() => expect(pay()).toBeEnabled());
    fireEvent.click(pay());
    await waitFor(() => expect(navigateToStripe).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/cs_live_opaque"));
    expect(subscriptionCheckout).toHaveBeenLastCalledWith({ plan: "profissional", cycle: "annual", expectedAmountCents: 191040, expectedTrialDays: 0 });
  });

  it("não cita ambiente de teste no erro 400 em live", async () => {
    subscriptionCurrent.mockResolvedValue({ ...expiredTrial, mode: "live" });
    subscriptionCheckout.mockRejectedValue({ status: 400 });
    show();
    await screen.findByLabelText("Plano");
    fireEvent.click(pay());
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Confira o plano e o ciclo e tente novamente.");
    expect(alert).not.toHaveTextContent("teste");
  });

  it.each([400, 409])("mostra o valor atualizado (%i) sem reenviar", async status => {
    subscriptionCurrent.mockResolvedValue({ ...expiredTrial, mode: "live" });
    subscriptionCheckout.mockRejectedValue({ status, body: { detail: price } });
    show();
    await screen.findByLabelText("Plano");
    fireEvent.click(pay());
    expect(await screen.findByRole("alert")).toHaveTextContent(price);
    await waitFor(() => expect(pay()).toBeEnabled());
    expect(subscriptionCheckout).toHaveBeenCalledTimes(1);
  });

  it.each([undefined, "off"])("não oferece contratação sem modo válido (%s)", async mode => {
    subscriptionCurrent.mockResolvedValue({ ...expiredTrial, mode });
    show();
    expect(await screen.findByText("Status da assinatura")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Ir para o pagamento" })).not.toBeInTheDocument();
    expect(screen.getByText("Nenhuma cobrança real é realizada.")).toBeVisible();
    expect(screen.getByText("Valor ilustrativo do catálogo")).toBeVisible();
    expect(subscriptionAvailability).not.toHaveBeenCalled();
  });

  it.each(["test", "live"])("avisa as vendas pausadas em %s e mantém o portal", async mode => {
    subscriptionCurrent.mockResolvedValue({ ...canceled, checkoutAvailable: false, mode });
    subscriptionAvailability.mockResolvedValue({ enabled: false, registrationByEmail: true, mode });
    show();
    expect(await screen.findByText("Novas contratações estão pausadas.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Ir para o pagamento" })).not.toBeInTheDocument();
    expect(manage()).toBeEnabled();
  });

  it("não fala em pausa quando as vendas seguem abertas ou a consulta falha", async () => {
    subscriptionCurrent.mockResolvedValue({ ...canceled, checkoutAvailable: false, mode: "live" });
    subscriptionAvailability.mockRejectedValue(new Error("offline"));
    show();
    await screen.findByText("Cancelada");
    await waitFor(() => expect(subscriptionAvailability).toHaveBeenCalled());
    expect(screen.queryByText("Novas contratações estão pausadas.")).not.toBeInTheDocument();
  });
});

describe("teste gratuito com cartão", () => {
  const card = {
    ...active, status: "trialing", mode: "live", stripeTrial: true, checkoutAvailable: false,
    currentPeriodEnd: "2099-01-10T15:00:00Z",
  };
  const eligible = { ...active, status: "canceled", mode: "live", checkoutAvailable: true, trialDays: 7 };

  it("avisa valor e data da primeira cobrança, sem contratação nem vendas pausadas", async () => {
    subscriptionCurrent.mockResolvedValue(card);
    subscriptionAvailability.mockResolvedValue({ enabled: false, registrationByEmail: true, mode: "live" });
    show();
    expect(await screen.findByText("Teste gratuito")).toBeVisible();
    expect(screen.getByText("Primeira cobrança")).toBeVisible();
    expect(screen.getByText(/R\$\s99,00 será cobrado no cartão em 10 de janeiro de 2099\./)).toBeVisible();
    expect(screen.getByText("Para não pagar, cancele antes em Gerenciar assinatura.")).toBeVisible();
    expect(screen.queryByText("Sem renovação automática do teste")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Contratar um plano" })).toBeNull();
    expect(screen.queryByText("Novas contratações estão pausadas.")).toBeNull();
    expect(subscriptionAvailability).not.toHaveBeenCalled();
  });

  it("diz que nada será cobrado no teste cancelado", async () => {
    subscriptionCurrent.mockResolvedValue({ ...card, cancelAtPeriodEnd: true });
    show();
    expect(await screen.findByText("Teste cancelado. Nada será cobrado e o acesso termina em 10 de janeiro de 2099.")).toBeVisible();
    expect(screen.queryByText("Primeira cobrança")).toBeNull();
    expect(screen.queryByText(/será cobrado no cartão/)).toBeNull();
  });

  it("em modo test apresenta a cobrança como simulada", async () => {
    subscriptionCurrent.mockResolvedValue({ ...card, mode: "test" });
    show();
    expect(await screen.findByText(/Cobrança simulada: R\$\s99,00/)).toBeVisible();
    expect(screen.getByText("Ambiente de teste")).toBeVisible();
    expect(screen.queryByText(/será cobrado/)).toBeNull();
  });

  it("orienta a pagar ou confirmar a fatura em past_due", async () => {
    subscriptionCurrent.mockResolvedValue({ ...card, status: "past_due", stripeTrial: undefined });
    show();
    expect(await screen.findByText("Não conseguimos confirmar o pagamento. Abra Gerenciar assinatura para pagar ou confirmar a fatura.")).toBeVisible();
  });

  it("mostra zero hoje e a data, com total de 12 meses no anual, e envia os dias exibidos", async () => {
    subscriptionCurrent.mockResolvedValue({ ...eligible, cycle: "annual" });
    subscriptionCheckout.mockResolvedValue({ checkoutUrl: "https://checkout.stripe.com/c/pay/cs_live_mock" });
    show();
    expect(await screen.findByText(/Total cobrado hoje/)).toHaveTextContent(/R\$\s0,00/);
    expect(screen.getByText(/Primeira cobrança: R\$\s950,40 \(total de 12 meses\) em \d/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Começar teste grátis" }));
    await waitFor(() => expect(navigateToStripe).toHaveBeenCalledOnce());
    expect(subscriptionCheckout).toHaveBeenCalledWith({ plan: "essencial", cycle: "annual", expectedAmountCents: 95040, expectedTrialDays: 7 });
  });

  it("sem direito mostra o total cobrado hoje", async () => {
    subscriptionCurrent.mockResolvedValue({ ...eligible, trialDays: 0 });
    show();
    expect(await screen.findByText(/Esta contratação não inclui teste gratuito/)).toBeVisible();
    expect(screen.getByText(/Total cobrado hoje/)).toHaveTextContent(/R\$\s99,00/);
    expect(screen.getByRole("button", { name: "Ir para o pagamento" })).toBeEnabled();
  });

  it("após trial_changed troca a condição, avisa com foco e espera um novo clique", async () => {
    subscriptionCurrent.mockResolvedValueOnce(eligible).mockResolvedValue({ ...eligible, trialDays: 0 });
    subscriptionCheckout.mockRejectedValueOnce({ status: 409, body: { code: "trial_changed", trialDays: 0 } })
      .mockResolvedValue({ checkoutUrl: "https://checkout.stripe.com/c/pay/cs_live_mock" });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Começar teste grátis" }));
    const notice = await screen.findByText("As condições desta contratação mudaram. Confira o valor cobrado hoje antes de continuar.");
    await waitFor(() => expect(notice).toHaveFocus());
    const pay = await screen.findByRole("button", { name: /Continuar e pagar R\$\s99,00 hoje/ });
    await waitFor(() => expect(pay).toBeEnabled());
    expect(subscriptionCheckout).toHaveBeenCalledTimes(1);
    expect(navigateToStripe).not.toHaveBeenCalled();
    fireEvent.click(pay);
    await waitFor(() => expect(navigateToStripe).toHaveBeenCalledOnce());
    expect(subscriptionCheckout.mock.calls.map(([request]) => request.expectedTrialDays)).toEqual([7, 0]);
  });

  it("não reapresenta a condição antiga quando a recarga falha após trial_changed", async () => {
    subscriptionCurrent.mockResolvedValueOnce(eligible).mockRejectedValue(new Error("fora"));
    subscriptionCheckout.mockRejectedValueOnce({ status: 409, body: { code: "trial_changed", trialDays: 0 } });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Começar teste grátis" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Começar teste grátis" })).toBeNull());
  });
});
