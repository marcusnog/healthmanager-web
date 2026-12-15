import { fireEvent, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { ReportsPanel } from "./reports-panel";

vi.mock("@/lib/auth-session", () => ({ readAuthSession: () => ({ clinicId: "clinic", email: "admin" }) }));
vi.mock("@/services/api", () => ({}));
vi.mock("./evidence-search", () => ({ EvidenceSearch: () => null }));
vi.mock("@/generated", () => ({ ReportsService: {
  reportsDirectory: vi.fn().mockResolvedValue({ today: "2026-11-26", sources: [], reports: [
    { id: "novos-agendamentos", group: "Agenda", title: "Novos agendamentos", purpose: "Agenda", calculation: "Consultas criadas no período" },
    { id: "vendas-injetaveis", group: "Injetáveis e protocolos", title: "Vendas de injetáveis", purpose: "Vendas", calculation: "Vendas no período" },
  ] }),
  reportsRun: vi.fn().mockResolvedValue({ rows: [
    { label: "Total", metrics: [{ label: "Consultas criadas", value: 1, unit: "numero" }] },
    { label: "Maria · 26/11/2026", doctorName: "Dra. Ana", metrics: [{ label: "Consultas criadas", value: 1, unit: "numero" }] },
  ] }),
} }));

it("oferece a venda no grupo de injetáveis e protocolos para quem tem permissão", async () => {
  renderWithProviders(<ReportsPanel canSellInjectable />);
  const group = await screen.findByRole("combobox", { name: "Grupo" });
  expect(screen.queryByRole("button", { name: "Vender injetável" })).not.toBeInTheDocument();
  fireEvent.change(group, { target: { value: "Injetáveis e protocolos" } });
  expect(screen.getByRole("button", { name: "Vender injetável" })).toBeVisible();
});

it("mostra o paciente e oferece exportação do relatório", async () => {
  renderWithProviders(<ReportsPanel />);
  expect(await screen.findByText("Maria")).toBeVisible();
  expect(screen.getByRole("heading", { name: /26\/11\/2026/ })).toBeVisible();
  expect(screen.getByText("Dra. Ana")).toBeVisible();
  expect(screen.getByRole("button", { name: "Exportar PDF" })).toBeEnabled();
  expect(screen.getByRole("button", { name: "Exportar Excel" })).toBeEnabled();
});
