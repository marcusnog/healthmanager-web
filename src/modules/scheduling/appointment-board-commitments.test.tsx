import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";

const { scheduleBlockDelete, scheduleBlockCreate, tenantSettingsGet } = vi.hoisted(() => ({
  scheduleBlockDelete: vi.fn(),
  scheduleBlockCreate: vi.fn(),
  tenantSettingsGet: vi.fn(),
}));

vi.mock("@/services/api", () => ({
  DefaultService: { tenantSettingsGet },
  healthInsurancesList: vi.fn(),
  scheduleBlockDelete,
  scheduleBlockCreate,
}));

import { AppointmentBoard } from "@/modules/scheduling/appointment-board";
import type { DoctorScheduleBlock } from "@/services/api";

const doctor = { id: "doctor-1", name: "Dra. Luciana Costa", crm: "CRM-SP-987654", isActive: true };
async function dialogTitled(title: string) {
  const heading = await screen.findByText(title, { selector: "h2" });
  return within(heading.closest("dialog") as HTMLElement);
}
const local = (iso: string) => new Date(iso).toISOString(); // iso without offset = browser-local wall clock

const meeting: DoctorScheduleBlock = {
  id: "block-1",
  doctorId: "doctor-1",
  doctorName: "Dra. Luciana Costa",
  startAt: local("2026-05-07T10:00:00"),
  endAt: local("2026-05-07T12:00:00"),
  reason: "Cirurgia",
};
const congress: DoctorScheduleBlock = {
  id: "block-2",
  doctorId: "doctor-1",
  doctorName: "Dra. Luciana Costa",
  startAt: local("2026-05-07T00:00:00"),
  endAt: local("2026-05-08T00:00:00"),
  reason: "Congresso",
};

function renderBoard(props: Partial<React.ComponentProps<typeof AppointmentBoard>> = {}) {
  return renderWithProviders(
    <AppointmentBoard
      appointmentDate="2026-05-07"
      appointmentDoctorId={undefined}
      appointmentStatus={undefined}
      appointments={[]}
      doctors={[doctor] as never}
      isLoading={false}
      onAppointmentDateChange={vi.fn()}
      onDoctorChange={vi.fn()}
      onPageChange={vi.fn()}
      onStatusChange={vi.fn()}
      page={1}
      pageSize={20}
      patients={[]}
      total={0}
      {...props}
    />,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  tenantSettingsGet.mockResolvedValue({ timezone: "America/Sao_Paulo" });
  scheduleBlockDelete.mockResolvedValue(undefined);
});

describe("AppointmentBoard commitments", () => {
  it("draws the commitment in the doctor's column and removes it from the detail dialog", async () => {
    renderBoard({ scheduleBlocks: [meeting] });

    const block = await screen.findByRole("button", { name: /Compromisso: Cirurgia, 10:00 - 12:00/ });
    fireEvent.click(block);

    const dialog = await dialogTitled("Compromisso");
    expect(dialog.getByText("Dra. Luciana Costa")).toBeInTheDocument();
    expect(dialog.getByText("Cirurgia")).toBeInTheDocument();
    fireEvent.click(dialog.getByRole("button", { name: "Remover compromisso", hidden: true }));

    await waitFor(() => expect(scheduleBlockDelete).toHaveBeenCalledWith("block-1"));
    expect(await screen.findByText("Compromisso removido.")).toBeVisible();
  });

  it("shows whole-day commitments in the week view", async () => {
    renderBoard({
      appointmentViewMode: "week",
      appointmentDateFrom: "2026-05-04",
      appointmentDateTo: "2026-05-10",
      scheduleBlocks: [congress],
    });

    const chip = document.querySelector('[data-commitment-id="block-2"]') as HTMLElement;
    expect(chip).not.toBeNull();
    expect(chip).toHaveTextContent("Dia inteiro");
    expect(chip).toHaveTextContent("Congresso");
    expect(document.querySelectorAll('[data-commitment-id="block-2"]')).toHaveLength(1);
  });

  it("counts commitments per day in the month view", () => {
    renderBoard({ appointmentViewMode: "month", scheduleBlocks: [meeting, congress] });

    expect(document.querySelector("[data-commitment-count]")).toHaveTextContent("2 compromissos");
  });

  it("requires a doctor before saving a new commitment", async () => {
    renderBoard({ appointmentDoctorId: undefined, doctors: [doctor, { ...doctor, id: "doctor-2", name: "Dr. Outro" }] as never });

    fireEvent.click(screen.getByRole("button", { name: "Novo compromisso" }));
    const dialog = await dialogTitled("Novo compromisso");
    expect(dialog.getByLabelText("Médico")).toHaveValue("");
    fireEvent.click(dialog.getByRole("button", { name: "Salvar compromisso", hidden: true }));

    expect(await dialog.findByRole("alert", { hidden: true })).toHaveTextContent("Selecione o médico.");
    expect(scheduleBlockCreate).not.toHaveBeenCalled();
  });

  it("creates a commitment for the doctor already selected on the agenda and reports conflicts", async () => {
    scheduleBlockCreate.mockResolvedValue({ ...congress, conflictingAppointments: 3 });
    renderBoard({ appointmentDoctorId: "doctor-1" });

    fireEvent.click(screen.getByRole("button", { name: "Novo compromisso" }));
    const dialog = await dialogTitled("Novo compromisso");
    expect(dialog.getByLabelText("Médico")).toHaveValue("doctor-1");
    fireEvent.change(dialog.getByLabelText("Tipo de fechamento"), { target: { value: "week" } }); // never "already past"
    fireEvent.change(dialog.getByLabelText("Compromisso ou motivo (opcional)"), { target: { value: "Reunião" } });
    fireEvent.click(dialog.getByRole("button", { name: "Salvar compromisso", hidden: true }));

    await waitFor(() => expect(scheduleBlockCreate).toHaveBeenCalledTimes(1));
    expect(scheduleBlockCreate.mock.calls[0][0]).toMatchObject({ doctorId: "doctor-1", reason: "Reunião" });
    expect(await screen.findByText(/3 consulta\(s\) já marcada\(s\)/)).toBeVisible();
  });
});
