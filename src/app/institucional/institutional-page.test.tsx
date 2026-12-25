import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InstitutionalPage } from "./institutional-page";
import { commercial } from "@/config/commercial";
import { navigateToStripe } from "@/services/subscriptions-api";

vi.mock("@/services/subscriptions-api", async importOriginal => ({
  ...await importOriginal<typeof import("@/services/subscriptions-api")>(),
  navigateToStripe: vi.fn(),
}));

const mockFetch = vi.fn();
const jsonResponse = (data: unknown, status = 200) => ({ ok: status < 400, status, json: async () => data });

beforeEach(() => {
  commercial.whatsappNumber = "";
  mockFetch.mockReset().mockResolvedValue(jsonResponse({ enabled: false }));
  vi.stubGlobal("fetch", mockFetch);
  vi.mocked(navigateToStripe).mockReset();
  window.history.replaceState(null, "", "/institucional");
});

afterEach(() => { vi.unstubAllGlobals(); window.history.replaceState(null, "", "/"); });

describe("página institucional", () => {
  it("mantém o protótipo sem checkout da Stripe quando não há configuração", () => {
    render(<InstitutionalPage />);
    expect(screen.queryByRole("link", { name: /Testar assinatura/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Stripe em ambiente de teste/)).not.toBeInTheDocument();
  });

  it("ignora um retorno sem confirmação e uma API sem suporte ao convite", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({ enabled: true }));
    window.history.replaceState(null, "", "/institucional?assinatura=sucesso");
    render(<InstitutionalPage/>);
    await waitFor(() => expect(mockFetch).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("button", { name: /Assinar Essencial/ })).toBeNull();
    expect(screen.queryByText("Verifique seu e-mail para concluir o cadastro")).toBeNull();
    expect(navigateToStripe).not.toHaveBeenCalled();
  });

  it("pede apenas e-mail antes do checkout com cadastro por convite", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({ enabled: true, registrationByEmail: true, mode: "test" })).mockResolvedValueOnce(jsonResponse({ checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_mock" }));
    render(<InstitutionalPage/>);
    fireEvent.click(await screen.findByRole("button", { name: "Assinar Essencial" }));
    const dialog = within(screen.getByRole("dialog", { name: "Assinar Essencial" }));
    expect(dialog.queryByLabelText("Nome da clínica")).not.toBeInTheDocument();
    expect(dialog.queryByLabelText("Senha de acesso")).not.toBeInTheDocument();
    fireEvent.change(dialog.getByLabelText("E-mail do administrador"), { target: { value: "admin@example.test" } });
    fireEvent.click(dialog.getByRole("button", { name: /Continuar para pagamento/ }));
    await waitFor(() => expect(navigateToStripe).toHaveBeenCalledOnce());
    const body = JSON.parse(mockFetch.mock.calls[1][1].body);
    expect(body).toEqual({ adminEmail: "admin@example.test", plan: "essencial", cycle: "monthly", attemptId: expect.stringMatching(/^[0-9a-f-]{36}$/), expectedAmountCents: 9900, expectedTrialDays: 0 });
  });

  it("disponibiliza recuperação do convite na seção de planos sem iniciar checkout", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({ enabled: true, registrationByEmail: true, mode: "test" }));
    window.history.replaceState(null, "", "/institucional#planos");
    render(<InstitutionalPage/>);
    const plans = screen.getByRole("region", { name: "Planos para cada fase da sua clínica" });
    expect(await within(plans).findByRole("link", { name: "Recuperar convite de cadastro" })).toHaveAttribute("href", "/institucional/cadastro");
    expect(navigateToStripe).not.toHaveBeenCalled();
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("não disponibiliza recuperação em planos quando o sandbox está desabilitado", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({ enabled: false, registrationByEmail: true }));
    render(<InstitutionalPage/>);
    await waitFor(() => expect(mockFetch).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("link", { name: "Recuperar convite de cadastro" })).not.toBeInTheDocument();
  });

  it("oferece recuperação no erro do checkout por e-mail sem colocar o endereço na URL", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({ enabled: true, registrationByEmail: true, mode: "test" }))
      .mockResolvedValueOnce(jsonResponse({ detail: "Não foi possível iniciar o checkout." }, 409));
    render(<InstitutionalPage/>);
    fireEvent.click(await screen.findByRole("button", { name: "Assinar Essencial" }));
    const dialog = within(screen.getByRole("dialog", { name: "Assinar Essencial" }));
    expect(dialog.queryByRole("link", { name: "Já pagou? Recupere o convite" })).not.toBeInTheDocument();
    fireEvent.change(dialog.getByLabelText("E-mail do administrador"), { target: { value: "admin@example.test" } });
    fireEvent.click(dialog.getByRole("button", { name: /Continuar para pagamento/ }));
    expect(await dialog.findByRole("alert")).toHaveTextContent("Não foi possível iniciar o checkout");
    expect(dialog.getByRole("link", { name: "Já pagou? Recupere o convite" })).toHaveAttribute("href", "/institucional/cadastro");
    expect(navigateToStripe).not.toHaveBeenCalled();
  });

  it("avisa que o acesso depende da confirmação após retorno do checkout", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({ enabled: true, registrationByEmail: true, mode: "test" }));
    window.history.replaceState(null, "", "/institucional?assinatura=sucesso");
    render(<InstitutionalPage/>);
    expect(await screen.findByText("Verifique seu e-mail para concluir o cadastro")).toBeInTheDocument();
    expect(screen.getByText(/Recebida a confirmação da Stripe, enviaremos o convite/)).toBeVisible();
    expect(screen.getByText(/vale por 24 horas/)).toBeInTheDocument();
    expect(screen.queryByText(/pagamento (confirmado|realizado|aprovado)/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Solicitar novo link" })).toBeInTheDocument();
  });

  it("informa cancelamento sem afirmar que a assinatura foi ativada", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({ enabled: true, registrationByEmail: true, mode: "test" }));
    window.history.replaceState(null, "", "/institucional?assinatura=cancelada#planos");
    render(<InstitutionalPage/>);
    expect(await screen.findByText("Checkout cancelado")).toBeInTheDocument();
    expect(screen.getByText(/mesmo e-mail, plano e ciclo/)).toBeInTheDocument();
  });
  it("carrega e reproduz o vídeo somente após abertura, e libera a mídia ao abrir a demo interativa", () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
    const load = vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => undefined);
    try {
      const { container } = render(<InstitutionalPage />);
      const video = container.querySelector("video")!;
      expect(video).not.toHaveAttribute("src");
      expect(video).toHaveAttribute("preload", "none");
      fireEvent.click(screen.getByRole("button", { name: /Assistir vídeo/ }));
      const videoDialog = screen.getByRole("dialog", { name: /Conheça o HealthManager em 28 segundos/ });
      expect(video).toHaveAttribute("src", "/institucional/demo-video.webm");
      expect(play).toHaveBeenCalledOnce();
      fireEvent.click(within(videoDialog).getByRole("button", { name: "Testar sistema" }));
      expect(pause).toHaveBeenCalled();
      expect(load).toHaveBeenCalled();
      expect(video).not.toHaveAttribute("src");
      expect(screen.getByRole("dialog", { name: "Conheça o HealthManager" })).toHaveAttribute("open");
    } finally {
      play.mockRestore(); pause.mockRestore(); load.mockRestore();
    }
  });
  it("calcula e exibe valores mensais e anuais e abre detalhes do plano selecionado", () => {
    render(<InstitutionalPage />);
    expect(screen.getByText("R$ 199")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Anual -20%" }));
    expect(screen.getByText("R$ 159,20")).toBeInTheDocument();
    expect(screen.getByText("R$ 1.910,40 a cada 12 meses")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Conhecer Profissional" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: "Conheça o plano Profissional" })).toBeInTheDocument();
    expect(within(dialog).getByText(/R\$ 159,20\/mês · R\$ 1.910,40 por ano/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Fechar demonstração" }));
    expect(dialog).not.toHaveAttribute("open");
  });

  it("alterna exemplos locais na demonstração", () => {
    render(<InstitutionalPage />);
    fireEvent.click(screen.getByRole("button", { name: "Iniciar demonstração" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: "Consultas de hoje" })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: /^Atendimento/ }));
    expect(within(dialog).getByRole("heading", { name: "Conversas recentes" })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Financeiro" }));
    expect(within(dialog).getByRole("heading", { name: "Contas a receber" })).toBeInTheDocument();
  });

  it("agenda, confirma via atendimento, registra evolução, recebe e reinicia sem duplicar valores", () => {
    render(<InstitutionalPage />);
    fireEvent.click(screen.getByRole("button", { name: "Iniciar demonstração" }));
    const demo = within(screen.getByRole("dialog"));
    fireEvent.click(demo.getByRole("button", { name: "Nova consulta" }));
    fireEvent.change(demo.getByLabelText("Horário livre"), { target: { value: "09:30" } });
    fireEvent.click(demo.getByRole("button", { name: "Agendar consulta" }));
    fireEvent.click(demo.getByRole("button", { name: /^Atendimento/ }));
    fireEvent.click(demo.getByRole("button", { name: /Lucas Ferreira/ }));
    fireEvent.click(demo.getByRole("button", { name: "Simular confirmação" }));
    fireEvent.click(demo.getByRole("button", { name: "Confirmar na agenda" }));
    fireEvent.click(demo.getByRole("button", { name: "Agenda" }));
    fireEvent.click(demo.getByRole("button", { name: "Iniciar atendimento consulta de Lucas Ferreira" }));
    fireEvent.click(demo.getByRole("button", { name: "Concluir consulta de Lucas Ferreira" }));
    fireEvent.change(demo.getByLabelText("Registrar evolução"), { target: { value: "Retorno recomendado para acompanhamento." } });
    fireEvent.click(demo.getByRole("button", { name: "Salvar evolução e concluir" }));
    fireEvent.click(demo.getByRole("button", { name: "Pacientes" }));
    fireEvent.change(demo.getByLabelText("Buscar paciente"), { target: { value: "Lucas" } });
    fireEvent.click(demo.getByRole("button", { name: /Lucas Ferreira/ }));
    expect(demo.getByText("Retorno recomendado para acompanhamento.")).toBeInTheDocument();
    expect(demo.getByText("Evolução anterior (exemplo)")).toBeInTheDocument();
    fireEvent.click(demo.getByRole("button", { name: "Financeiro" }));
    expect(demo.getByText("R$ 900,00")).toBeInTheDocument();
    fireEvent.click(demo.getByRole("button", { name: "Registrar recebimento de Lucas Ferreira" }));
    expect(demo.queryByRole("button", { name: "Registrar recebimento de Lucas Ferreira" })).not.toBeInTheDocument();
    expect(demo.getByText("R$ 900,00")).toBeInTheDocument();
    fireEvent.click(demo.getByRole("button", { name: "Reiniciar demo" }));
    expect(demo.queryByText("Lucas Ferreira")).not.toBeInTheDocument();
    fireEvent.click(demo.getByRole("button", { name: "Financeiro" }));
    expect(demo.queryByText("R$ 900,00")).not.toBeInTheDocument();
  }, 20_000);

  it("abre o menu móvel e fecha ao navegar", () => {
    render(<InstitutionalPage />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir menu", hidden: true }));
    const mobileNav = screen.getByRole("navigation", { name: "Navegação móvel" });
    fireEvent.click(within(mobileNav).getByRole("link", { name: "Planos", hidden: true }));
    expect(screen.queryByRole("navigation", { name: "Navegação móvel" })).not.toBeInTheDocument();
  });

  it("não mostra contato nem resposta que dependa dele sem um número configurado", () => {
    render(<InstitutionalPage />);
    expect(document.querySelector('a[href*="wa.me"]')).toBeNull();
    expect(screen.queryByText("Como trago os dados do meu sistema atual?")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Conhecer Profissional" })).toBeInTheDocument();
  });

  it("leva o plano e o ciclo escolhidos para a mensagem do WhatsApp", async () => {
    commercial.whatsappNumber = "5511900000000";
    render(<InstitutionalPage />);
    fireEvent.click(screen.getByRole("button", { name: "Anual -20%" }));
    const link = screen.getByRole("link", { name: /^Contratar o Profissional/ });
    const url = new URL(link.getAttribute("href")!);
    expect(url.origin + url.pathname).toBe("https://wa.me/5511900000000");
    expect(url.searchParams.get("text")).toBe("Olá! Conheci o HealthManager e gostaria de saber mais sobre o plano Profissional (anual) para minha clínica.");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByText("Como trago os dados do meu sistema atual?")).toBeInTheDocument();
  });

  it("troca o contato pela assinatura quando a contratação on-line está ativa", async () => {
    commercial.whatsappNumber = "5511900000000";
    mockFetch.mockResolvedValueOnce(available("test"));
    render(<InstitutionalPage />);
    expect(await screen.findByRole("button", { name: "Assinar Profissional" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Contratar o/ })).not.toBeInTheDocument();
  });

  it("fecha a demonstração ao seguir para os planos", () => {
    render(<InstitutionalPage />);
    fireEvent.click(screen.getByRole("button", { name: "Iniciar demonstração" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("link", { name: "Ver planos" }));
    expect(dialog).not.toHaveAttribute("open");
  });

  it("aponta todos os links internos para seções que existem", () => {
    const { container } = render(<InstitutionalPage />);
    const anchors = [...container.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')].map(link => link.getAttribute("href")!.slice(1));
    expect(anchors.length).toBeGreaterThan(5);
    for (const id of anchors) expect(container.querySelector(`[id="${id}"]`), id).not.toBeNull();
  });

  it("mantém um único título principal e a comparação coerente com os planos", () => {
    render(<InstitutionalPage />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const row = screen.getByRole("row", { name: /^Atendimento via WhatsApp/ });
    expect(within(row).getAllByRole("cell").map(cell => cell.textContent)).toEqual(["Não", "Sim", "Sim"]);
    const payouts = screen.getByRole("row", { name: /^Repasses e comissões/ });
    expect(within(payouts).getAllByRole("cell").map(cell => cell.textContent)).toEqual(["Não", "Sim", "Sim"]);
    const plansRegion = within(screen.getByRole("region", { name: "Planos para cada fase da sua clínica" }));
    expect(within(plansRegion.getByText("Repasses e comissões").closest("article")!).getByRole("heading", { name: "Profissional" })).toBeInTheDocument();
    const professionals = screen.getByRole("row", { name: /^Profissionais/ });
    expect(within(professionals).getAllByRole("cell").map(cell => cell.textContent)).toEqual(["1", "Até 3", "Até 10"]);
  });
});

const testClaims = /ilustr|ambiente de teste|sem cobrança|não há cobrança|pagamento de teste/i;
const available = (mode: "test" | "live", enabled = true) => jsonResponse({ enabled, registrationByEmail: true, mode });

describe("modos de cobrança", () => {
  it("com a cobrança desligada mantém o contato e não fala em assinatura", async () => {
    commercial.whatsappNumber = "5511900000000";
    mockFetch.mockResolvedValue(jsonResponse({ enabled: false, registrationByEmail: true }));
    window.history.replaceState(null, "", "/institucional?assinatura=sucesso");
    const { container } = render(<InstitutionalPage/>);
    await act(async () => { await mockFetch.mock.results[0].value; });
    expect(screen.getAllByRole("link", { name: /^Contratar o/ })).toHaveLength(3);
    expect(container.textContent).not.toMatch(testClaims);
    expect(screen.queryByText("Novas contratações estão pausadas.")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Assinar/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Verifique seu e-mail para concluir o cadastro")).not.toBeInTheDocument();
  });

  it.each([undefined, "production"])("não oferece contratação com enabled sem modo válido (%s)", async mode => {
    mockFetch.mockResolvedValue(jsonResponse({ enabled: true, registrationByEmail: true, mode }));
    render(<InstitutionalPage/>);
    await act(async () => { await mockFetch.mock.results[0].value; });
    expect(screen.queryByRole("button", { name: /^Assinar/ })).not.toBeInTheDocument();
  });

  it("em live não fala em teste nem em valor ilustrativo e envia o valor exibido", async () => {
    mockFetch.mockResolvedValueOnce(available("live"))
      .mockResolvedValueOnce(jsonResponse({ checkoutUrl: "https://checkout.stripe.com/c/pay/cs_live_mock" }));
    const { container } = render(<InstitutionalPage/>);
    expect(await screen.findByText(/Cobrança real no cartão, renovada automaticamente até o cancelamento\./)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Anual -20%" }));
    fireEvent.click(screen.getByRole("button", { name: "Conhecer Essencial" }));
    expect(container.textContent).not.toMatch(testClaims);
    fireEvent.click(screen.getByRole("button", { name: "Fechar demonstração" }));
    fireEvent.click(screen.getByRole("button", { name: "Assinar Essencial" }));
    const dialog = within(screen.getByRole("dialog", { name: "Assinar Essencial" }));
    expect(dialog.getByText("R$ 950,40 por ano")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(testClaims);
    fireEvent.change(dialog.getByLabelText("E-mail do administrador"), { target: { value: "admin@example.test" } });
    fireEvent.click(dialog.getByRole("button", { name: "Continuar para pagamento" }));
    await waitFor(() => expect(navigateToStripe).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/cs_live_mock"));
    expect(JSON.parse(mockFetch.mock.calls[1][1].body)).toMatchObject({ cycle: "annual", expectedAmountCents: 95040 });
  });

  it("em teste recusa um checkout live", async () => {
    mockFetch.mockResolvedValueOnce(available("test"))
      .mockResolvedValueOnce(jsonResponse({ checkoutUrl: "https://checkout.stripe.com/c/pay/cs_live_mock" }));
    render(<InstitutionalPage/>);
    fireEvent.click(await screen.findByRole("button", { name: "Assinar Essencial" }));
    const dialog = within(screen.getByRole("dialog", { name: "Assinar Essencial" }));
    fireEvent.change(dialog.getByLabelText("E-mail do administrador"), { target: { value: "admin@example.test" } });
    fireEvent.click(dialog.getByRole("button", { name: /Continuar para pagamento de teste/ }));
    expect(await dialog.findByRole("alert")).toHaveTextContent("página segura da Stripe");
    expect(navigateToStripe).not.toHaveBeenCalled();
  });

  it("mostra a mensagem de valor atualizado sem reenviar", async () => {
    mockFetch.mockResolvedValueOnce(available("live"))
      .mockResolvedValueOnce(jsonResponse({ detail: "O valor do plano foi atualizado. Recarregue a página." }, 400));
    render(<InstitutionalPage/>);
    fireEvent.click(await screen.findByRole("button", { name: "Assinar Essencial" }));
    const dialog = within(screen.getByRole("dialog", { name: "Assinar Essencial" }));
    fireEvent.change(dialog.getByLabelText("E-mail do administrador"), { target: { value: "admin@example.test" } });
    fireEvent.click(dialog.getByRole("button", { name: "Continuar para pagamento" }));
    expect(await dialog.findByRole("alert")).toHaveTextContent("O valor do plano foi atualizado. Recarregue a página.");
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it.each(["test", "live"] as const)("com vendas pausadas em %s avisa, mantém o retorno e a recuperação", async mode => {
    commercial.whatsappNumber = "5511900000000";
    mockFetch.mockResolvedValue(available(mode, false));
    window.history.replaceState(null, "", "/institucional?assinatura=sucesso");
    render(<InstitutionalPage/>);
    expect(await screen.findByText("Novas contratações estão pausadas.")).toBeInTheDocument();
    expect(screen.getByText("Verifique seu e-mail para concluir o cadastro")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Recuperar convite de cadastro" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Assinar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Contratar o/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Cobrança real no cartão|Ambiente de teste da Stripe/)).not.toBeInTheDocument();
  });

  it("com vendas pausadas não convida a retomar um checkout cancelado", async () => {
    mockFetch.mockResolvedValue(available("live", false));
    window.history.replaceState(null, "", "/institucional?assinatura=cancelada#planos");
    render(<InstitutionalPage/>);
    expect(await screen.findByText("Checkout cancelado")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Retomar assinatura" })).not.toBeInTheDocument();
  });
});

describe("teste gratuito", () => {
  const offer = (mode: "test" | "live", trialDays?: number, enabled = true) =>
    jsonResponse({ enabled, registrationByEmail: true, mode, ...(trialDays !== undefined && { trialDays }) });
  const changed = (trialDays: number) => jsonResponse({ status: 409, code: "trial_changed", trialDays, detail: "Mudou." }, 409);
  const body = (call: number) => JSON.parse(mockFetch.mock.calls[call][1].body);
  async function openDialog(button: string) {
    render(<InstitutionalPage/>);
    fireEvent.click(await screen.findByRole("button", { name: button }));
    const dialog = within(screen.getByRole("dialog", { name: /^Assinar / }));
    fireEvent.change(dialog.getByLabelText("E-mail do administrador"), { target: { value: "admin@example.test" } });
    return dialog;
  }

  it("usa os dias da API nos cards, na nota e na FAQ, com o total anual", async () => {
    mockFetch.mockResolvedValueOnce(offer("live", 14));
    render(<InstitutionalPage/>);
    expect(await screen.findByRole("button", { name: "Testar Essencial por 14 dias" })).toBeInTheDocument();
    expect(screen.getAllByText("14 dias grátis.")).toHaveLength(3);
    expect(screen.getByText(/ao fim dos 14 dias, renovada/)).toBeInTheDocument();
    expect(screen.getByText("Como funciona o teste gratuito?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Anual -20%" }));
    expect(screen.getAllByText("14 dias grátis.")[0].closest("p")).toHaveTextContent(/R\$\s950,40 por ano/);
    expect(document.body).not.toHaveTextContent(/ambiente de teste|7 dias/i);
  });

  it.each([offer("live"), offer("live", 0), offer("live", 7, false), offer("live", 99)])("não oferece teste sem dias válidos ou com vendas pausadas (%#)", async response => {
    mockFetch.mockResolvedValueOnce(response);
    render(<InstitutionalPage/>);
    await screen.findByRole("link", { name: "Recuperar convite de cadastro" });
    expect(screen.queryByRole("button", { name: /Testar .* por/ })).toBeNull();
    expect(screen.queryByText(/grátis|teste gratuito/i)).toBeNull();
  });

  it("mostra valor e data antes da confirmação e envia os dias exibidos", async () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2030-03-01T01:00:00Z"));
    mockFetch.mockResolvedValueOnce(offer("live", 7)).mockResolvedValueOnce(jsonResponse({ checkoutUrl: "https://checkout.stripe.com/c/pay/cs_live_mock" }));
    const dialog = await openDialog("Testar Essencial por 7 dias");
    expect(dialog.getByText(/Hoje: R\$\s0,00/)).toBeInTheDocument();
    // 01:00 UTC de 1º de março ainda é 28 de fevereiro em São Paulo.
    expect(dialog.getByText(/Primeira cobrança: R\$\s99,00 em 7 de março de 2030, se você confirmar o cartão hoje/)).toBeInTheDocument();
    expect(dialog.getByText("Próxima etapa: checkout seguro da Stripe, com cadastro do cartão.")).toBeInTheDocument();
    fireEvent.click(dialog.getByRole("button", { name: /Começar teste grátis/ }));
    await waitFor(() => expect(navigateToStripe).toHaveBeenCalledOnce());
    expect(body(1).expectedTrialDays).toBe(7);
    vi.mocked(Date.now).mockRestore();
  });

  it("após trial_changed mostra o valor de hoje, não reenvia sozinho e volta à oferta ao trocar o e-mail", async () => {
    mockFetch.mockResolvedValueOnce(offer("live", 7)).mockResolvedValueOnce(changed(0))
      .mockResolvedValueOnce(jsonResponse({ checkoutUrl: "https://checkout.stripe.com/c/pay/cs_live_mock" }));
    const dialog = await openDialog("Testar Essencial por 7 dias");
    fireEvent.click(dialog.getByRole("button", { name: /Começar teste grátis/ }));
    const notice = await dialog.findByText(/O teste gratuito não está disponível para este cadastro. Se continuar, R\$\s99,00 será cobrado hoje/);
    await waitFor(() => expect(notice).toHaveFocus());
    expect(notice.closest("[aria-live]")).toHaveAttribute("aria-live", "polite");
    expect(dialog.queryByText(/Hoje: R\$/)).toBeNull();
    expect(dialog.queryByRole("alert")).toBeNull();
    const pay = await dialog.findByRole("button", { name: /Continuar e pagar R\$\s99,00 hoje/ });
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(navigateToStripe).not.toHaveBeenCalled();

    fireEvent.change(dialog.getByLabelText("E-mail do administrador"), { target: { value: "other@example.test" } });
    expect(await dialog.findByRole("button", { name: /Começar teste grátis/ })).toBeInTheDocument();
    expect(dialog.queryByText(/não está disponível/)).toBeNull();
    expect(pay).toBeInTheDocument();
  });

  it("confirma a cobrança imediata somente no segundo clique", async () => {
    mockFetch.mockResolvedValueOnce(offer("live", 7)).mockResolvedValueOnce(changed(0))
      .mockResolvedValueOnce(jsonResponse({ checkoutUrl: "https://checkout.stripe.com/c/pay/cs_live_mock" }));
    const dialog = await openDialog("Testar Essencial por 7 dias");
    fireEvent.click(dialog.getByRole("button", { name: /Começar teste grátis/ }));
    fireEvent.click(await dialog.findByRole("button", { name: /Continuar e pagar/ }));
    await waitFor(() => expect(navigateToStripe).toHaveBeenCalledOnce());
    expect([body(1).expectedTrialDays, body(2).expectedTrialDays]).toEqual([7, 0]);
  });

  it("em modo test não sugere cobrança real, inclusive após a mudança", async () => {
    mockFetch.mockResolvedValueOnce(offer("test", 7)).mockResolvedValueOnce(changed(0));
    const dialog = await openDialog("Testar Essencial por 7 dias");
    expect(dialog.getByText(/Primeira cobrança simulada/)).toBeInTheDocument();
    expect(screen.getByRole("dialog")).not.toHaveTextContent(/para não pagar|será cobrado/);
    fireEvent.click(dialog.getByRole("button", { name: /Começar teste grátis/ }));
    expect(await dialog.findByText(/pagamento de teste de R\$\s99,00 é feito hoje, sem cobrança real/)).toBeInTheDocument();
    expect(screen.getByRole("dialog")).not.toHaveTextContent(/será cobrado/);
  });
});
