import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { historyFor, Reply, ReportAssistant } from "./report-assistant";

const { assistantStatus, assistantChat } = vi.hoisted(() => ({ assistantStatus: vi.fn(), assistantChat: vi.fn() }));

vi.mock("@/lib/auth-session", () => ({ readAuthSession: () => ({ clinicId: "clinic" }) }));
vi.mock("@/services/api", () => ({}));
vi.mock("@/modules/reports/reports-panel", () => ({ metricText: (m: { value: number | null }) => String(m.value ?? "Indefinido") }));
vi.mock("@/generated", () => ({
  AssistantService: { assistantStatus, assistantChat },
  AssistantChatMessage: { role: { USER: "user", ASSISTANT: "assistant" } },
}));

beforeEach(() => {
  assistantStatus.mockReset();
  assistantChat.mockReset();
});

it("fica oculto quando o assistente não está habilitado", async () => {
  assistantStatus.mockResolvedValue({ enabled: false });
  renderWithProviders(<ReportAssistant />);
  await waitFor(() => expect(assistantStatus).toHaveBeenCalled());
  expect(screen.queryByRole("button", { name: /assistente/ })).not.toBeInTheDocument();
});

it("envia a pergunta e mostra resposta, relatório e sugestões", async () => {
  const user = userEvent.setup();
  assistantStatus.mockResolvedValue({ enabled: true });
  assistantChat.mockResolvedValueOnce({
    reply: "A ocupação foi de 72%.",
    reports: [{ reportId: "ocupacao", title: "Taxa de ocupação", from: "2026-12-01", to: "2026-12-09",
      rows: [{ label: "Dra. Ana", metrics: [{ label: "Ocupação", value: 72, unit: "percentual" }] }] }],
    suggestions: [{ reportId: "no-show", title: "Taxa de no-show", reason: "Faltas" }],
  }).mockResolvedValueOnce({ reply: "No-show de 5%.", reports: [], suggestions: [] });

  renderWithProviders(<ReportAssistant />);
  await user.click(await screen.findByRole("button", { name: "Abrir assistente de relatórios" }));
  await user.type(screen.getByLabelText("Mensagem para o assistente"), "Como está a ocupação?{Enter}");

  expect(await screen.findByText("A ocupação foi de 72%.")).toBeVisible();
  expect(screen.getByRole("region", { name: "Relatório Taxa de ocupação" })).toHaveTextContent("Dra. Ana");
  expect(screen.getByText("01/12/2026 a 09/12/2026")).toBeVisible();
  expect(assistantChat).toHaveBeenCalledWith({ messages: [{ role: "user", content: "Como está a ocupação?" }] });

  await user.click(screen.getByRole("button", { name: "Taxa de no-show" }));
  expect(await screen.findByText("No-show de 5%.")).toBeVisible();
  expect(assistantChat).toHaveBeenLastCalledWith({ messages: [
    { role: "user", content: "Como está a ocupação?" },
    { role: "assistant", content: "A ocupação foi de 72%." },
    { role: "user", content: 'Execute o relatório "Taxa de no-show".' },
  ] });
});

it("devolve a pergunta ao campo quando a chamada falha", async () => {
  const user = userEvent.setup();
  assistantStatus.mockResolvedValue({ enabled: true });
  assistantChat.mockRejectedValue({ body: { detail: "O assistente está indisponível no momento." } });

  renderWithProviders(<ReportAssistant />);
  await user.click(await screen.findByRole("button", { name: "Abrir assistente de relatórios" }));
  await user.type(screen.getByLabelText("Mensagem para o assistente"), "Receita do mês{Enter}");

  expect(await screen.findByRole("alert")).toHaveTextContent("O assistente está indisponível no momento.");
  expect(screen.getByLabelText("Mensagem para o assistente")).toHaveValue("Receita do mês");
});

it("formata negrito e listas da resposta sem interpretar HTML", () => {
  renderWithProviders(<Reply text={"**Ocupação**\n- Faltas: 0\n- Taxa <b>indefinida</b>\n\n1. Conferir agenda"} />);
  expect(screen.getByText("Ocupação").tagName).toBe("STRONG");
  expect(screen.getAllByRole("listitem")).toHaveLength(3);
  expect(screen.getByText("Taxa <b>indefinida</b>")).toBeInTheDocument();
});

it("limita o histórico às mensagens mais recentes começando pelo administrador", () => {
  const messages = Array.from({ length: 23 }, (_, i) => i % 2 === 0
    ? { role: "user" as const, content: `p${i}` }
    : { role: "assistant" as const, content: `r${i}`, reports: [], suggestions: [] });
  const history = historyFor(messages);
  expect(history).toHaveLength(19);
  expect(history[0]).toEqual({ role: "user", content: "p4" });
  expect(history.at(-1)).toEqual({ role: "user", content: "p22" });
});
