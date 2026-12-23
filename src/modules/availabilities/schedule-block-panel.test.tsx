import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { todayInZone, weekBounds, zonedToUtc } from "@/lib/zoned-time";

vi.mock("@/services/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/api")>()),
  scheduleBlocksList: vi.fn(),
  scheduleBlockCreate: vi.fn(),
  scheduleBlockDelete: vi.fn(),
}));

import { DefaultService, scheduleBlockCreate, scheduleBlockDelete, scheduleBlocksList } from "@/services/api";
import { describeBlock, ScheduleBlockPanel } from "./schedule-block-panel";

const TZ = "America/Sao_Paulo";
const doctorId = "cccccccc-cccc-cccc-cccc-cccccccccccc";

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(DefaultService, "tenantSettingsGet").mockResolvedValue({ timezone: TZ } as never);
  vi.mocked(scheduleBlocksList).mockResolvedValue({ items: [], page: 1, pageSize: 100, total: 0 });
});

describe("describeBlock", () => {
  it("describes whole days, periods and hour ranges in the clinic time zone", () => {
    expect(describeBlock({ startAt: "2026-12-10T03:00:00Z", endAt: "2026-12-11T03:00:00Z" }, TZ)).toBe("10/12/2026 · dia inteiro");
    expect(describeBlock({ startAt: "2026-12-10T03:00:00Z", endAt: "2026-12-13T03:00:00Z" }, TZ)).toBe("10/12/2026 a 12/12/2026 · dias inteiros");
    expect(describeBlock({ startAt: "2026-12-10T11:00:00Z", endAt: "2026-12-10T15:00:00Z" }, TZ)).toBe("10/12/2026 · 08:00–12:00");
  });
});

describe("ScheduleBlockPanel", () => {
  it("asks for a doctor before offering to close the agenda", () => {
    renderWithProviders(<ScheduleBlockPanel doctorId={undefined} />);
    expect(screen.getByText(/Selecione um médico acima/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Novo compromisso" })).toBeNull();
  });

  it("lists upcoming closures and reopens one", async () => {
    vi.mocked(scheduleBlocksList).mockResolvedValue({
      items: [{ id: "b1", doctorId, doctorName: "Dr. A", startAt: "2026-12-10T11:00:00Z", endAt: "2026-12-10T15:00:00Z", reason: "Cirurgia" }],
      page: 1, pageSize: 100, total: 1,
    });
    vi.mocked(scheduleBlockDelete).mockResolvedValue(undefined);
    renderWithProviders(<ScheduleBlockPanel doctorId={doctorId} doctorName="Dr. A" />);

    expect(await screen.findByText("10/12/2026 · 08:00–12:00")).toBeVisible();
    expect(screen.getByText("Cirurgia")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Remover" }));

    await waitFor(() => expect(scheduleBlockDelete).toHaveBeenCalledWith("b1"));
    expect(await screen.findByText("Compromisso removido.")).toBeVisible();
  });

  it("closes a whole week using clinic time zone bounds and warns about existing appointments", async () => {
    vi.mocked(scheduleBlockCreate).mockResolvedValue({ id: "b2", doctorId, doctorName: "Dr. A", startAt: "", endAt: "", conflictingAppointments: 2 });
    renderWithProviders(<ScheduleBlockPanel doctorId={doctorId} doctorName="Dr. A" />);

    fireEvent.click(await screen.findByRole("button", { name: "Novo compromisso" }));
    fireEvent.change(screen.getByLabelText("Período do compromisso"), { target: { value: "week" } });
    fireEvent.change(screen.getByLabelText("Compromisso ou motivo (opcional)"), { target: { value: "  Congresso  " } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar compromisso" }));

    await waitFor(() => expect(scheduleBlockCreate).toHaveBeenCalledTimes(1));
    const { first, last } = weekBounds(todayInZone(TZ));
    const nextMonday = new Date(zonedToUtc(last, "00:00", TZ).getTime() + 24 * 3_600_000);
    expect(vi.mocked(scheduleBlockCreate).mock.calls[0][0]).toEqual({
      doctorId,
      startAt: zonedToUtc(first, "00:00", TZ).toISOString(),
      endAt: expect.stringMatching(/Z$/),
      reason: "Congresso",
    });
    expect(Math.abs(new Date(vi.mocked(scheduleBlockCreate).mock.calls[0][0].endAt).getTime() - nextMonday.getTime())).toBeLessThanOrEqual(3_600_000);
    expect(await screen.findByText(/As 2 consultas nesse período continuam agendadas./)).toBeVisible();
  });

  it("validates the hour range before calling the API", async () => {
    renderWithProviders(<ScheduleBlockPanel doctorId={doctorId} doctorName="Dr. A" />);

    fireEvent.click(await screen.findByRole("button", { name: "Novo compromisso" }));
    fireEvent.change(screen.getByLabelText("Das"), { target: { value: "14:00" } });
    fireEvent.change(screen.getByLabelText("Até"), { target: { value: "09:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar compromisso" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("O horário final deve ser depois do inicial.");
    expect(scheduleBlockCreate).not.toHaveBeenCalled();
  });

  it("shows the server message when scheduling is rejected", async () => {
    vi.mocked(scheduleBlockCreate).mockRejectedValue(new Error(JSON.stringify({ detail: "Medicos so podem gerenciar o fechamento da propria agenda." })));
    renderWithProviders(<ScheduleBlockPanel doctorId={doctorId} doctorName="Dr. A" />);

    fireEvent.click(await screen.findByRole("button", { name: "Novo compromisso" }));
    fireEvent.change(screen.getByLabelText("Período do compromisso"), { target: { value: "week" } }); // never "already past"
    fireEvent.click(screen.getByRole("button", { name: "Salvar compromisso" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Medicos so podem gerenciar o fechamento da propria agenda.");
  });
});
