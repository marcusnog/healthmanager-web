import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InstitutionalPage } from "./institutional-page";

beforeEach(() => { window.history.replaceState(null, "", "/institucional"); });
afterEach(() => { vi.unstubAllGlobals(); window.history.replaceState(null, "", "/"); });

describe("página institucional de produção", () => {
  it.each(["sucesso", "cancelada"])("mantém apenas demonstração e preços ilustrativos mesmo com parâmetros de checkout (%s)", status => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    window.history.replaceState(null, "", `/institucional?assinatura=${status}#planos`);
    render(<InstitutionalPage/>);
    expect(screen.getByText(/Planos e valores ilustrativos/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Conhecer Essencial" })).toBeVisible();
    expect(screen.queryByRole("button", { name: /^Assinar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Testar assinatura|Recuperar convite/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Checkout Stripe|Checkout cancelado|Verifique seu e-mail/)).not.toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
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
    fireEvent.click(screen.getByRole("button", { name: "Demo interativa" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: "Consultas de hoje" })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: /^Atendimento/ }));
    expect(within(dialog).getByRole("heading", { name: "Conversas recentes" })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Financeiro" }));
    expect(within(dialog).getByRole("heading", { name: "Contas a receber" })).toBeInTheDocument();
  });

  it("agenda, confirma via atendimento, registra evolução, recebe e reinicia sem duplicar valores", () => {
    render(<InstitutionalPage />);
    fireEvent.click(screen.getByRole("button", { name: "Demo interativa" }));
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
});
