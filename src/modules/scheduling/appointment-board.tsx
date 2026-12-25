import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { formatCurrency, formatTime } from "@/lib/formatters";
import { DefaultService } from "@/services/api";
import { resolveAppointmentStatus } from "@/components/ui/status-badge";
import { Modal } from "@/components/ui/modal";
import { Field } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import { apiErrorMessage } from "@/lib/api-error";
import { BookingPayment } from "@/generated/models/BookingPayment";
import type {
  AppointmentResponse,
  AppointmentTypeResponse,
  UpdateAppointmentStatusRequest,
  CreatePaymentRequest,
  DoctorResponse,
  PatientResponse,
  ReceivableResponse,
} from "@/generated";
import { ClinicalWorkspace } from "@/modules/clinical/clinical-workspace";
import { PatientCreateModal } from "../patients/patient-list";
import { PatientSearch } from "./patient-search";
import { PrintDailyAgenda } from "./print-daily-agenda";
import { CommitmentCreateModal, CommitmentDetailModal } from "./commitment-modals";
import type { DoctorScheduleBlock } from "@/services/api";

const schema = z.object({
  patientId: z.string().min(1, "Selecione um paciente."),
  doctorId: z.string().min(1, "Selecione um medico."),
  startAt: z.string().min(1, "Informe a data e horario."),
  durationMinutes: z.coerce.number().min(15).max(180),
  appointmentTypeId: z.string().min(1, "Selecione o tipo da consulta."),
  amount: z.coerce.number().min(0, "O valor da consulta nao pode ser negativo."),
  notes: z.string().optional(),
});

const paymentSchema = z.object({
  amount: z.coerce.number().positive("Informe um valor valido."),
  paymentMethod: z.enum(["Cash", "Pix", "CreditCard", "DebitCard", "Insurance"]),
});

type FormValues = z.infer<typeof schema>;
type FormInput = z.input<typeof schema>;

function formatDay(isoDate: string) {
  return isoDate.split("-").reverse().join("/");
}

function shiftDate(value: string, amount: number) {
  const d = new Date(value);
  d.setDate(d.getDate() + amount);
  return d.toISOString().slice(0, 10);
}

function shiftMonth(value: string, amount: number) {
  const d = new Date(`${value.slice(0, 7)}-01T12:00:00`);
  d.setMonth(d.getMonth() + amount);
  return d.toISOString().slice(0, 10);
}

function toLocalDateTime(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

const STATUS_FILTERS = [
  { key: undefined, label: "Todos" },
  { key: "Scheduled" as const, label: "Agendado" },
  { key: "Confirmed" as const, label: "Confirmado" },
  { key: "InProgress" as const, label: "Em atendimento" },
  { key: "Completed" as const, label: "Concluído" },
  { key: "Cancelled" as const, label: "Cancelado" },
  { key: "NoShow" as const, label: "Faltou" },
];

const WEEKDAY_NAMES = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MONTH_NAMES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function appointmentStatusLabel(status?: string) {
  return STATUS_FILTERS.find(({ key }) => key && key.toLowerCase() === status?.toLowerCase())?.label ?? "Agendado";
}

function getWeekDays(from: string): string[] {
  const days: string[] = [];
  const d = new Date(from + "T12:00:00");
  for (let i = 0; i < 7; i++) {
    days.push(d.toISOString().slice(0, 10));
    d.setDate(d.getDate() + 1);
  }
  return days;
}

function getMonthDays(value: string): string[] {
  const cursor = new Date(`${value.slice(0, 7)}-01T12:00:00`);
  const month = cursor.getMonth();
  const days: string[] = [];
  while (cursor.getMonth() === month) {
    days.push(cursor.toISOString().slice(0, 10));
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

const MINUTES_PER_DAY = 1440;
const NO_BLOCKS: DoctorScheduleBlock[] = [];

function formatMinutes(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** Part of a commitment that falls on `day` (browser-local wall clock, like the rest of the agenda grids). */
function commitmentSegment(block: DoctorScheduleBlock, day: string) {
  const dayStart = new Date(`${day}T00:00:00`).getTime();
  const begin = Math.max(new Date(block.startAt).getTime(), dayStart);
  const finish = Math.min(new Date(block.endAt).getTime(), dayStart + MINUTES_PER_DAY * 60_000);
  if (!Number.isFinite(begin) || !Number.isFinite(finish) || finish <= begin) return null;
  const startMinute = Math.round((begin - dayStart) / 60_000);
  const endMinute = Math.min(MINUTES_PER_DAY, Math.round((finish - dayStart) / 60_000));
  return { startMinute, endMinute, allDay: startMinute === 0 && endMinute >= MINUTES_PER_DAY };
}

function commitmentTitle(block: DoctorScheduleBlock) {
  return block.reason || "Compromisso";
}

type AgendaEvent =
  | { kind: "appointment"; appointment: AppointmentResponse; start: number; end: number; doctorId?: string }
  | { kind: "commitment"; block: DoctorScheduleBlock; segment: NonNullable<ReturnType<typeof commitmentSegment>>; start: number; end: number; doctorId: string };

function appointmentEvent(appointment: AppointmentResponse): AgendaEvent {
  const start = new Date(appointment.startAt ?? "").getTime();
  const end = appointment.endAt ? new Date(appointment.endAt).getTime() : start + 30 * 60_000;
  return { kind: "appointment", appointment, start, end, doctorId: appointment.doctorId };
}

function commitmentEvents(blocks: DoctorScheduleBlock[], day: string): AgendaEvent[] {
  return blocks.flatMap(block => {
    const segment = commitmentSegment(block, day);
    return segment ? [{ kind: "commitment", block, segment, start: new Date(block.startAt).getTime(), end: new Date(block.endAt).getTime(), doctorId: block.doctorId }] : [];
  });
}

function dailyGroups(events: AgendaEvent[]) {
  const groups: AgendaEvent[][] = [];
  let groupEnd = -Infinity;
  for (const event of events.sort((a, b) => a.start - b.start)) {
    if (!groups.length || event.start >= groupEnd) {
      groups.push([]);
      groupEnd = event.end;
    }
    groups[groups.length - 1].push(event);
    groupEnd = Math.max(groupEnd, event.end);
  }
  return groups;
}

function weeklyGroups(events: AgendaEvent[]) {
  const groups: AgendaEvent[][] = [];
  for (const event of events.sort((a, b) => a.start - b.start)) {
    const connected = groups.filter(group => group.some(other =>
      (event.kind === "appointment" && other.kind === "appointment" && event.start === other.start) ||
      (event.doctorId === other.doctorId && (event.kind === "commitment" || other.kind === "commitment") && event.start < other.end && other.start < event.end)
    ));
    if (connected.length === 0) {
      groups.push([event]);
    } else {
      connected[0].push(...connected.slice(1).flat(), event);
      for (const group of connected.slice(1)) groups.splice(groups.indexOf(group), 1);
    }
  }
  const rowStart = (group: AgendaEvent[]) => group.find(event => event.kind === "appointment")?.start ?? group[0].start;
  return groups.map(group => group.sort((a, b) => a.start - b.start)).sort((a, b) => rowStart(a) - rowStart(b));
}

function assignLanes(group: AgendaEvent[]) {
  const laneEnds: number[] = [];
  const placements = group.map(event => {
    let lane = laneEnds.findIndex(end => end <= event.start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = event.end;
    return { event, lane };
  });
  return { lanes: laneEnds.length, placements };
}

function weeklyPlacements(group: AgendaEvent[]) {
  if (group.every(event => event.kind === "appointment")) {
    return { lanes: group.length, placements: group.map(event => ({ event, style: {} })) };
  }
  const boundaries = [...new Set(group.flatMap(event => [event.start, event.end]))].sort((a, b) => a - b);
  const { lanes, placements } = assignLanes(group);
  return {
    lanes,
    placements: placements.map(({ event, lane }) => ({
      event,
      style: {
        gridColumn: lane + 1,
        gridRow: `${boundaries.indexOf(event.start) + 1} / ${boundaries.indexOf(event.end) + 1}`,
      },
    })),
  };
}

function appointmentColorStyle(status?: string, filled = false) {
  const variant = resolveAppointmentStatus(status);
  const color = `var(--agenda-${variant})`;
  if (filled) {
    return {
      backgroundColor: color,
      borderColor: color,
      color: "var(--surface)",
    };
  }
  return {
    backgroundColor: `color-mix(in srgb, ${color} 16%, var(--surface))`,
    borderColor: color,
    color: "var(--ink)",
  };
}

function AppointmentNotes({ notes, className, textId }: { notes?: string | null; className: string; textId?: string }) {
  const content = notes?.trim();
  if (!content) return null;
  return (
    <span className={cn("agenda-notes", className)} title={content}>
      <strong>Observações: </strong><span id={textId}>{content}</span>
    </span>
  );
}

function AppointmentStatus({ status }: { status?: string }) {
  const label = appointmentStatusLabel(status);
  return <span className="status-badge agenda-status" style={appointmentColorStyle(status, true)} title={label}>{label}</span>;
}

export function AppointmentBoard({
  appointments,
  scheduleBlocks = NO_BLOCKS,
  receivables = [],
  patients,
  doctors,
  appointmentTypes = [],
  canRegisterPayments = false,
  canWriteClinicalRecord = false,
  canFinalizeClinicalRecord = canWriteClinicalRecord,
  appointmentDate,
  appointmentViewMode = "day",
  appointmentDateFrom,
  appointmentDateTo,
  appointmentDoctorId,
  appointmentStatus,
  isLoading,
  onAppointmentDateChange,
  onAppointmentViewModeChange,
  onDoctorChange,
  onStatusChange,
  page,
  pageSize,
  total,
  onPageChange,
}: {
  appointments: AppointmentResponse[];
  /** Commitments of a doctor overlapping the visible range. */
  scheduleBlocks?: DoctorScheduleBlock[];
  receivables?: ReceivableResponse[];
  patients: PatientResponse[];
  doctors: DoctorResponse[];
  appointmentTypes?: AppointmentTypeResponse[];
  canRegisterPayments?: boolean;
  canWriteClinicalRecord?: boolean;
  canFinalizeClinicalRecord?: boolean;
  appointmentDate: string;
  appointmentViewMode?: "day" | "week" | "month";
  appointmentDateFrom?: string;
  appointmentDateTo?: string;
  appointmentDoctorId: string | undefined;
  appointmentStatus: "Scheduled" | "Confirmed" | "Cancelled" | "Completed" | "NoShow" | "InProgress" | undefined;
  isLoading: boolean;
  onAppointmentDateChange: (value: string) => void;
  onAppointmentViewModeChange?: (value: "day" | "week" | "month") => void;
  onDoctorChange: (value: string | undefined) => void;
  onStatusChange: (value: "Scheduled" | "Confirmed" | "Cancelled" | "Completed" | "NoShow" | "InProgress" | undefined) => void;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isCommitmentFormOpen, setIsCommitmentFormOpen] = useState(false);
  const [selectedCommitment, setSelectedCommitment] = useState<DoctorScheduleBlock | null>(null);
  const [isPatientFormOpen, setIsPatientFormOpen] = useState(false);
  const [createdPatient, setCreatedPatient] = useState<PatientResponse | null>(null);
  const [editingAppointment, setEditingAppointment] = useState<AppointmentResponse | null>(null);
  const [contextAppointment, setContextAppointment] = useState<AppointmentResponse | null>(null);
  const [contextPosition, setContextPosition] = useState({ x: 0, y: 0 });
  const [viewingPatientId, setViewingPatientId] = useState<string>();
  const [clinicalRecordAppointment, setClinicalRecordAppointment] = useState<AppointmentResponse | null>(null);
  const [paymentReceivable, setPaymentReceivable] = useState<ReceivableResponse | null>(null);
  const [deletingAppointment, setDeletingAppointment] = useState<AppointmentResponse | null>(null);
  const [deleteFeedback, setDeleteFeedback] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [processingAppointmentId, setProcessingAppointmentId] = useState<
    string | null
  >(null);
  const todayDate = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const defaultStartAt = `${appointmentDate}T15:00`;
  const queryClient = useQueryClient();
  const totalPages = Math.max(1, Math.ceil(total / Math.max(pageSize, 1)));

  const patientMap = useMemo(
    () => Object.fromEntries(patients.map((patient) => [patient.id, patient])),
    [patients],
  );
  const doctorMap = useMemo(
    () => Object.fromEntries(doctors.map((doctor) => [doctor.id, doctor])),
    [doctors],
  );
  const receivableMap = useMemo(
    () => Object.fromEntries(receivables.filter((item) => item.appointmentId).map((item) => [item.appointmentId, item])),
    [receivables],
  );

  const {
    register: registerPayment,
    handleSubmit: handlePaymentSubmit,
    reset: resetPayment,
    formState: { errors: paymentErrors },
  } = useForm<z.input<typeof paymentSchema>, undefined, z.infer<typeof paymentSchema>>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { amount: 0, paymentMethod: "Pix" },
  });

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<FormInput, undefined, FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      patientId: patients[0]?.id ?? "",
      doctorId: doctors[0]?.id ?? "",
      startAt: defaultStartAt,
      durationMinutes: 30,
      appointmentTypeId: appointmentTypes[0]?.id ?? "",
      amount: 180,
      notes: "",
    },
  });

  const [bookingPayments, setBookingPayments] = useState<BookingPayment[]>([]);
  const totalAmount = Number(useWatch({ control, name: "amount" })) || 0;
  const receivedCents = bookingPayments.reduce((sum, payment) => sum + Math.round(payment.amount * 100), 0);
  const remaining = (Math.round(totalAmount * 100) - receivedCents) / 100;
  function updatePayment(index: number, changes: Partial<BookingPayment>) {
    setBookingPayments(rows => rows.map((row, i) => i === index ? { ...row, ...changes } : row));
  }
  const selectedPatientId = useWatch({ control, name: "patientId" });

  const createAppointment = useMutation({
    mutationFn: async (values: FormValues) =>
      DefaultService.appointmentsCreate({
        patientId: values.patientId,
        doctorId: values.doctorId,
        startAt: new Date(values.startAt).toISOString(),
        durationMinutes: values.durationMinutes,
        appointmentTypeId: values.appointmentTypeId,
        amount: values.amount,
        notes: values.notes || undefined,
        payments: canRegisterPayments && bookingPayments.length ? bookingPayments : undefined,
      }),
    onSuccess: async () => {
      setFeedback("Consulta agendada com sucesso.");
      reset({
        patientId: patients[0]?.id ?? "",
        doctorId: doctors[0]?.id ?? "",
        startAt: defaultStartAt,
        durationMinutes: 30,
        appointmentTypeId: appointmentTypes[0]?.id ?? "",
        amount: 180,
        notes: "",
      });
      setIsFormOpen(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["appointment-receivables"] }),
        queryClient.invalidateQueries({ queryKey: ["report-result"] }),
        queryClient.invalidateQueries({ queryKey: ["appointments"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["receivables"] }),
      ]);
    },
    onError: (error) => {
      setFeedback(apiErrorMessage(error, "Nao foi possivel agendar a consulta agora."));
    },
  });

  const confirmAppointment = useMutation({
    mutationFn: async (appointment: AppointmentResponse) => {
      if (!appointment.id) {
        throw new Error("Consulta sem identificador.");
      }

      setProcessingAppointmentId(appointment.id);
      return DefaultService.appointmentsConfirm(appointment.id);
    },
    onSuccess: async (appointment) => {
      setFeedback(`${appointment.type ?? "Consulta"} confirmada com sucesso.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["appointments"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] }),
      ]);
    },
    onError: () => {
      setFeedback("Nao foi possivel confirmar a consulta agora.");
    },
    onSettled: () => {
      setProcessingAppointmentId(null);
    },
  });

  const changeStatus = useMutation({
    mutationFn: async ({ appointment, status }: { appointment: AppointmentResponse; status: NonNullable<AppointmentResponse["status"]> }) => {
      if (!appointment.id) throw new Error("Consulta sem identificador.");
      setProcessingAppointmentId(appointment.id);
      return DefaultService.appointmentsUpdateStatus(appointment.id, { status: status as UpdateAppointmentStatusRequest.status });
    },
    onSuccess: async () => {
      setFeedback("Status atualizado. Se marcou por engano, selecione o status correto.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["appointments"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["receivables"] }),
        queryClient.invalidateQueries({ queryKey: ["appointment-receivables"] }),
        queryClient.invalidateQueries({ queryKey: ["financial-summary"] }),
      ]);
    },
    onError: (error) => setFeedback(apiErrorMessage(error, "Nao foi possivel atualizar o status.")),
    onSettled: () => setProcessingAppointmentId(null),
  });

  const deleteAppointment = useMutation({
    mutationFn: async (appointment: AppointmentResponse) => {
      if (!appointment.id) throw new Error("Agendamento sem identificador.");
      setProcessingAppointmentId(appointment.id);
      return DefaultService.appointmentsDelete(appointment.id);
    },
    onSuccess: async () => {
      setDeletingAppointment(null);
      setEditingAppointment(null);
      setFeedback("Agendamento excluido com sucesso.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["appointments"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["receivables"] }),
        queryClient.invalidateQueries({ queryKey: ["appointment-receivables"] }),
        queryClient.invalidateQueries({ queryKey: ["financial-summary"] }),
      ]);
    },
    onError: (error) => setDeleteFeedback(apiErrorMessage(error, "Nao foi possivel excluir o agendamento.")),
    onSettled: () => setProcessingAppointmentId(null),
  });

  const openDelete = (appointment: AppointmentResponse) => {
    setDeleteFeedback(null);
    setDeletingAppointment(appointment);
  };

  const updateAppointment = useMutation({
    mutationFn: async ({
      appointmentId,
      values,
    }: {
      appointmentId: string;
      values: {
        doctorId?: string;
        startAt?: string;
        durationMinutes?: number;
        notes?: string;
        appointmentTypeId?: string;
        amount?: number;
      };
    }) => DefaultService.appointmentsUpdate(appointmentId, values),
    onSuccess: async () => {
      setFeedback("Consulta atualizada com sucesso.");
      setEditingAppointment(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["appointments"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["receivables"] }),
      ]);
    },
  });

  useEffect(() => {
    if (createdPatient?.id) setValue("patientId", createdPatient.id, { shouldValidate: true });
  }, [createdPatient, setValue]);

  const registerPaymentMutation = useMutation({
    mutationFn: (values: z.infer<typeof paymentSchema>) => DefaultService.paymentsCreate({
      receivableId: paymentReceivable!.id!,
      amount: values.amount,
      paymentMethod: values.paymentMethod,
      paidAt: new Date().toISOString(),
      fundsRecipient: (values.paymentMethod === "CreditCard" || values.paymentMethod === "DebitCard" ? "Owner" : "Clinic") as CreatePaymentRequest.fundsRecipient,
    }),
    onSuccess: async () => {
      setPaymentReceivable(null);
      setFeedback("Pagamento restante registrado com sucesso.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["appointment-receivables"] }),
        queryClient.invalidateQueries({ queryKey: ["receivables"] }),
        queryClient.invalidateQueries({ queryKey: ["payments"] }),
        queryClient.invalidateQueries({ queryKey: ["financial-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] }),
      ]);
    },
    onError: (error) => setFeedback(apiErrorMessage(error, "Nao foi possivel registrar o pagamento agora.")),
  });

  const openPayment = (receivable: ReceivableResponse) => {
    setFeedback(null);
    setPaymentReceivable(receivable);
    resetPayment({ amount: receivable.outstandingAmount ?? 0, paymentMethod: "Pix" });
  };

  const onSubmit = handleSubmit((values) => {
    setFeedback(null);
    createAppointment.mutate(values);
  });

  return (
    <div onContextMenu={event => {
      const id = (event.target as HTMLElement).closest<HTMLElement>("[data-appointment-id]")?.dataset.appointmentId;
      const appointment = appointments.find(item => item.id === id);
      if (!appointment) return;
      event.preventDefault();
      setContextPosition({ x: Math.max(8, Math.min(event.clientX, window.innerWidth - 288)), y: Math.max(8, Math.min(event.clientY, window.innerHeight - 360)) });
      setContextAppointment(appointment);
    }}>
      {contextAppointment && <AppointmentContextMenu position={contextPosition} onClose={() => setContextAppointment(null)}>
        <div className="grid gap-2">
          <p className="mb-2 font-medium">{patientMap[contextAppointment.patientId ?? ""]?.name ?? contextAppointment.patientName}</p>
          <button className="btn btn-ghost justify-start" onClick={() => { setEditingAppointment(contextAppointment); setContextAppointment(null); }}>Mudar status</button>
          <button className="btn btn-ghost justify-start" onClick={() => { setEditingAppointment(contextAppointment); setContextAppointment(null); }}>Editar agendamento</button>
          <button className="btn btn-primary justify-start" onClick={() => { setClinicalRecordAppointment(contextAppointment); setContextAppointment(null); }}>Abrir prontuário</button>
          <button className="btn btn-ghost justify-start" disabled={!contextAppointment.patientId} onClick={() => {
            setViewingPatientId(contextAppointment.patientId);
            setContextAppointment(null);
          }}>Abrir ficha cadastral</button>
        </div>
      </AppointmentContextMenu>}
      {viewingPatientId && <PatientRegistrationModal patientId={viewingPatientId} onClose={() => setViewingPatientId(undefined)} />}
      {deletingAppointment ? (
        <Modal title="Excluir agendamento" onClose={() => { if (!deleteAppointment.isPending) setDeletingAppointment(null); }}>
          <p className="text-sm">
            Excluir o agendamento de <strong>{patientMap[deletingAppointment.patientId ?? ""]?.name ?? deletingAppointment.patientName ?? "Paciente"}</strong>
            {deletingAppointment.startAt ? ` em ${new Date(deletingAppointment.startAt).toLocaleString("pt-BR")}` : ""}?
          </p>
          <p className="mt-3 text-sm text-[var(--muted)]">O agendamento sera removido da agenda e a cobranca sem pagamento sera cancelada. Agendamentos com pagamento, prontuario ou cobranca em andamento nao podem ser excluidos.</p>
          {deleteFeedback ? <p role="alert" className="mt-3 text-sm">{deleteFeedback}</p> : null}
          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <button className="btn btn-ghost min-h-11" disabled={deleteAppointment.isPending} onClick={() => setDeletingAppointment(null)} type="button">Manter agendamento</button>
            <button className="btn btn-danger min-h-11" disabled={deleteAppointment.isPending} onClick={() => deleteAppointment.mutate(deletingAppointment)} type="button">{deleteAppointment.isPending ? "Excluindo..." : "Confirmar exclusao"}</button>
          </div>
        </Modal>
      ) : null}
      {isCommitmentFormOpen ? (
        <CommitmentCreateModal
          doctors={doctors.filter((doctor) => doctor.id && doctor.isActive !== false).map((doctor) => ({ id: doctor.id as string, name: doctor.name ?? "Médico" }))}
          doctorId={appointmentDoctorId ?? (doctors.length === 1 ? doctors[0]?.id : undefined)}
          defaultDate={appointmentDate}
          onClose={() => setIsCommitmentFormOpen(false)}
          onCreated={(created) => {
            const conflicts = created.conflictingAppointments ?? 0;
            setFeedback(conflicts > 0
              ? `Compromisso salvo. ${conflicts === 1 ? "A consulta nesse período continua agendada." : `As ${conflicts} consultas nesse período continuam agendadas.`}`
              : "Compromisso salvo. É possível marcar consultas no mesmo período.");
            setIsCommitmentFormOpen(false);
          }}
        />
      ) : null}
      {selectedCommitment ? (
        <CommitmentDetailModal
          block={selectedCommitment}
          doctorName={doctorMap[selectedCommitment.doctorId]?.name}
          onClose={() => setSelectedCommitment(null)}
          onRemoved={() => { setFeedback("Compromisso removido."); setSelectedCommitment(null); }}
        />
      ) : null}
      {isFormOpen ? (
        <Modal title="Agendar consulta" onClose={() => setIsFormOpen(false)}>
          <form className="grid gap-4 md:grid-cols-2" onSubmit={onSubmit}>
            <Field error={errors.patientId?.message} label="Paciente" className="md:col-span-2">
              <div className="flex gap-2">
              <PatientSearch
                patients={[...patients, ...(createdPatient && !patients.some(patient => patient.id === createdPatient.id) ? [createdPatient] : [])]}
                value={selectedPatientId}
                onChange={patient => setValue("patientId", patient?.id ?? "", { shouldValidate: true })}
              />
              <button className="btn btn-ghost btn-sm shrink-0" onClick={() => setIsPatientFormOpen(true)} type="button">Cadastrar paciente</button>
              </div>
            </Field>
            <Field error={errors.doctorId?.message} label="Médico">
              <select className="input-field" {...register("doctorId")}>
                <option value="">Selecione</option>
                {doctors.map((doctor) => (
                  <option key={doctor.id ?? doctor.crm} value={doctor.id}>
                    {doctor.name}
                    {(doctor.specialties ?? []).length > 0 ? ` - ${doctor.specialties!.map((s) => s.name).join(", ")}` : ""}
                  </option>
                ))}
              </select>
            </Field>
            <Field error={errors.startAt?.message} label="Inicio">
              <input className="input-field" type="datetime-local" {...register("startAt")} />
            </Field>
            <Field error={errors.durationMinutes?.message} label="Duracao (min)">
              <input
                className="input-field"
                min={15}
                step={15}
                type="number"
                {...register("durationMinutes")}
              />
            </Field>
            <Field error={errors.appointmentTypeId?.message} label="Tipo">
              <select className="input-field" {...register("appointmentTypeId")}>
                <option value="">Selecione</option>
                {appointmentTypes.map(type => <option key={type.id} value={type.id}>{type.name}</option>)}
              </select>
            </Field>
            <Field error={errors.amount?.message} label="Valor">
              <input
                className="input-field"
                min={0}
                step="0.01"
                type="number"
                {...register("amount")}
              />
            </Field>
            {canRegisterPayments && <fieldset className="md:col-span-2 grid gap-3">
              <legend className="font-medium">Pagamentos recebidos</legend>
              {bookingPayments.map((payment, index) => <div key={index} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-2">
                <Field label="Finalidade"><select className="input-field" value={payment.isReservationDeposit ? "deposit" : "regular"}
                  onChange={e => updatePayment(index, e.target.value === "deposit" ? { isReservationDeposit: true, amount: 60 } : { isReservationDeposit: false })}>
                  <option value="regular">Pagamento da consulta</option>
                  <option value="deposit" disabled={totalAmount < 60 || bookingPayments.some((row, i) => i !== index && row.isReservationDeposit)}>Confirmação de consulta</option>
                </select></Field>
                <Field label="Valor recebido (R$)"><input className="input-field" type="number" step="0.01" min="0.01" required
                  readOnly={payment.isReservationDeposit} value={payment.amount || ""} onChange={e => updatePayment(index, { amount: Number(e.target.value) })} /></Field>
                <Field label="Forma de pagamento"><select className="input-field" value={payment.paymentMethod}
                  onChange={e => updatePayment(index, { paymentMethod: e.target.value as BookingPayment.paymentMethod })}>
                  <option value="Pix">Pix</option><option value="Cash">Dinheiro</option><option value="CreditCard">Cartão de crédito</option>
                  <option value="DebitCard">Cartão de débito</option><option value="Insurance">Convênio</option>
                </select></Field>
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => setBookingPayments(rows => rows.filter((_, i) => i !== index))}>Remover pagamento</button>
              </div>)}
              <button className="btn btn-ghost btn-sm" type="button" disabled={remaining <= 0}
                onClick={() => setBookingPayments(rows => [...rows, { amount: remaining, paymentMethod: BookingPayment.paymentMethod.PIX }])}>Adicionar pagamento</button>
              <span>{remaining < 0 ? "Os pagamentos excedem o valor da consulta." : `Saldo a receber: ${formatCurrency(remaining)}`}</span>
            </fieldset>}
            <Field className="md:col-span-2" error={errors.notes?.message} label="Observacoes">
              <textarea className="input-field min-h-24" {...register("notes")} />
            </Field>
            {feedback ? <p role="alert" className="md:col-span-2 text-sm">{feedback}</p> : null}
            <div className="md:col-span-2 flex justify-end gap-3">
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setIsFormOpen(false)}
                type="button"
              >
                Cancelar
              </button>
              <button
                className="btn btn-primary"
                disabled={createAppointment.isPending || (canRegisterPayments && remaining < 0)}
                type="submit"
              >
                {createAppointment.isPending ? "Salvando..." : "Salvar consulta"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {editingAppointment ? (
        <Modal title="Editar consulta" onClose={() => setEditingAppointment(null)}>
          <section className="mb-4 rounded-lg border border-[var(--border)] p-4" aria-label="Dados do paciente">
            <h3 className="mb-2 font-semibold">Dados do paciente</h3>
            {editingAppointment.patientId ? (
              <PatientRegistrationDetails patientId={editingAppointment.patientId} patient={patientMap[editingAppointment.patientId]} fallbackName={editingAppointment.patientName} />
            ) : <p>{editingAppointment.patientName || "Paciente não informado"}</p>}
          </section>
          <button className="btn btn-primary mb-4" type="button" onClick={() => { setClinicalRecordAppointment(editingAppointment); setEditingAppointment(null); }}>Abrir prontuário</button>
          <label className="mb-4 flex flex-wrap items-center gap-2 text-sm font-medium">
            Alterar status
            <select className="input-field min-h-11 w-auto" aria-label="Alterar status da consulta selecionada"
              disabled={changeStatus.isPending || deleteAppointment.isPending}
              value={(appointments.find(item => item.id === editingAppointment.id) ?? editingAppointment).status ?? "Scheduled"}
              onChange={(event) => changeStatus.mutate({ appointment: editingAppointment, status: event.target.value as NonNullable<AppointmentResponse["status"]> })}>
              {STATUS_FILTERS.filter(status => status.key).map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          {feedback ? <p role="status" className="mb-4 text-sm">{feedback}</p> : null}
          <button className="btn btn-danger mb-4 min-h-11" disabled={changeStatus.isPending || deleteAppointment.isPending} onClick={() => openDelete(editingAppointment)} type="button">Excluir agendamento</button>
          <AppointmentEditForm
            appointment={appointments.find(item => item.id === editingAppointment.id) ?? editingAppointment}
            doctors={doctors}
            appointmentTypes={appointmentTypes}
            onSaved={async (values) => {
              if (!editingAppointment.id) return;
              setFeedback(null);
              await updateAppointment.mutateAsync({
                appointmentId: editingAppointment.id,
                values,
              });
            }}
            onCancel={() => setEditingAppointment(null)}
          />
        </Modal>
      ) : null}

      {clinicalRecordAppointment ? (
        <ClinicalWorkspace
          appointment={clinicalRecordAppointment}
          canWrite={canWriteClinicalRecord}
          canFinalize={canFinalizeClinicalRecord}
          onClose={() => setClinicalRecordAppointment(null)}
        />
      ) : null}

      {isPatientFormOpen ? (
        <PatientCreateModal
          onClose={() => setIsPatientFormOpen(false)}
          onCreated={(patient) => {
            setCreatedPatient(patient);
            setValue("patientId", patient.id ?? "", { shouldValidate: true });
            setIsPatientFormOpen(false);
          }}
        />
      ) : null}

      {paymentReceivable ? (
        <Modal title="Receber saldo da consulta" onClose={() => setPaymentReceivable(null)}>
          <form className="grid gap-4 md:grid-cols-2" onSubmit={handlePaymentSubmit((values) => registerPaymentMutation.mutateAsync(values))}>
            <p className="md:col-span-2 text-sm text-[var(--muted)]">
              Saldo em aberto: {formatCurrency(paymentReceivable.outstandingAmount ?? 0)}
            </p>
            <Field error={paymentErrors.amount?.message} label="Valor recebido">
              <input className="input-field" max={paymentReceivable.outstandingAmount ?? undefined} min={0.01} step="0.01" type="number" {...registerPayment("amount")} />
            </Field>
            <Field error={paymentErrors.paymentMethod?.message} label="Forma de pagamento">
              <select className="input-field" {...registerPayment("paymentMethod")}>
                <option value="Pix">Pix</option>
                <option value="Cash">Dinheiro</option>
                <option value="CreditCard">Cartao de credito</option>
                <option value="DebitCard">Cartao de debito</option>
                <option value="Insurance">Convenio</option>
              </select>
            </Field>
            <div className="md:col-span-2 flex justify-end gap-3">
              <button className="btn btn-ghost btn-sm" onClick={() => setPaymentReceivable(null)} type="button">Cancelar</button>
              <button className="btn btn-primary" disabled={registerPaymentMutation.isPending} type="submit">
                {registerPaymentMutation.isPending ? <span className="spinner" /> : "Confirmar recebimento"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      <section className={cn("@container panel min-w-0 p-5 md:p-6", isExpanded && "fixed inset-0 z-40 overflow-auto rounded-none")} aria-label="Quadro de atendimentos" onKeyDown={(event) => { if (isExpanded && event.key === "Escape") setIsExpanded(false); }}>
        <div className="section-heading">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="text-base font-semibold text-[var(--ink)]">Agenda</h3>
              {appointmentViewMode === "day" && <PrintDailyAgenda date={appointmentDate} doctorId={appointmentDoctorId} doctorName={doctorMap[appointmentDoctorId ?? ""]?.name} status={appointmentStatus} disabled={isLoading} />}
              <button className="btn btn-ghost min-h-11" type="button" aria-pressed={isExpanded} onClick={() => setIsExpanded(!isExpanded)}>{isExpanded ? "Sair da tela ampliada" : "Ampliar quadro"}</button>
            </div>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {total} consulta{total === 1 ? "" : "s"}
              {appointmentViewMode !== "day" && appointmentDateFrom && appointmentDateTo
                ? ` de ${formatDay(appointmentDateFrom)} a ${formatDay(appointmentDateTo)}`
                : ` para ${formatDay(appointmentDate)}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setFeedback(null);
                setIsCommitmentFormOpen(true);
              }}
              type="button"
            >
              Novo compromisso
            </button>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => {
                setFeedback(null);
                setBookingPayments([]);
                setIsFormOpen(true);
              }}
              type="button"
            >
              Agendar consulta
            </button>
          </div>
        </div>

        {feedback ? (
          <div className="mb-4 rounded-md border border-[var(--border)] bg-[var(--brand-wash)] px-4 py-3 text-sm text-[var(--muted)]">
            {feedback}
          </div>
        ) : null}

        <div className="toolbar mt-4">
          <div className="toolbar-stack">
            <div className="toolbar-inline flex-wrap gap-3">
              <Field className="min-w-0 flex-1" label="Data da agenda">
                <input
                  className="input-field"
                  onChange={(event) => onAppointmentDateChange(event.target.value)}
                  type="date"
                  value={appointmentViewMode === "day" ? appointmentDate : appointmentDateFrom ?? appointmentDate}
                />
              </Field>
              <Field className="min-w-0 flex-1" label="Médico">
                <select
                  className="input-field"
                  onChange={(event) => onDoctorChange(event.target.value || undefined)}
                  value={appointmentDoctorId ?? ""}
                >
                  <option value="">Todos</option>
                  {doctors.map((doctor) => (
                    <option key={doctor.id ?? doctor.crm} value={doctor.id}>
                    {doctor.name}
                    {(doctor.specialties ?? []).length > 0 ? ` - ${doctor.specialties!.map((s) => s.name).join(", ")}` : ""}
                  </option>
                ))}
              </select>
            </Field>
          </div>
            <div className="toolbar-inline flex-wrap gap-3">
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => onAppointmentDateChange(appointmentViewMode === "month" ? shiftMonth(appointmentDate, -1) : shiftDate(appointmentDate, appointmentViewMode === "week" ? -7 : -1))}
                type="button"
              >
                {appointmentViewMode === "week" ? "Semana anterior" : appointmentViewMode === "month" ? "Mês anterior" : "Dia anterior"}
              </button>
              <button
                className="btn btn-ghost btn-sm"
                disabled={appointmentDate === todayDate}
                onClick={() => onAppointmentDateChange(todayDate)}
                type="button"
              >
                Hoje
              </button>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => onAppointmentDateChange(appointmentViewMode === "month" ? shiftMonth(appointmentDate, 1) : shiftDate(appointmentDate, appointmentViewMode === "week" ? 7 : 1))}
                type="button"
              >
                {appointmentViewMode === "week" ? "Próxima semana" : appointmentViewMode === "month" ? "Próximo mês" : "Próximo dia"}
              </button>
              {onAppointmentViewModeChange && (
                <div className="ml-2 flex rounded-md border border-[var(--border)] overflow-hidden">
                  <button
                    className={cn("btn btn-sm px-3 rounded-none", appointmentViewMode === "day" ? "btn-brand-outline" : "btn-ghost")}
                    onClick={() => onAppointmentViewModeChange("day")}
                    type="button"
                  >
                    Dia
                  </button>
                  <button
                    className={cn("btn btn-sm px-3 rounded-none border-l border-[var(--border)]", appointmentViewMode === "week" ? "btn-brand-outline" : "btn-ghost")}
                    onClick={() => onAppointmentViewModeChange("week")}
                    type="button"
                  >
                    Semana
                  </button>
                  <button
                    className={cn("btn btn-sm px-3 rounded-none border-l border-[var(--border)]", appointmentViewMode === "month" ? "btn-brand-outline" : "btn-ghost")}
                    onClick={() => onAppointmentViewModeChange("month")}
                    type="button"
                  >
                    Mês
                  </button>
                </div>
              )}
            </div>
          </div>
          <div className="toolbar-inline flex-wrap mt-3">
            {STATUS_FILTERS.map(({ key, label }) => (
              <button
                key={label}
                className={cn(
                  "btn btn-sm",
                  appointmentStatus === key ? "btn-brand-outline" : "btn-ghost",
                )}
                onClick={() => onStatusChange(key)}
                type="button"
              >
                {key ? <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: appointmentColorStyle(key).borderColor }} /> : null}
                {label}
              </button>
            ))}
          </div>
        </div>

        {appointmentViewMode === "week" && appointmentDateFrom ? (
          <WeekGrid
            appointments={appointments}
            patientMap={patientMap}
            doctorMap={doctorMap}
            weekDays={getWeekDays(appointmentDateFrom)}
            todayDate={todayDate}
            isLoading={isLoading}
            onEdit={setEditingAppointment}
            onConfirm={(appointment) => {
              setFeedback(null);
              confirmAppointment.mutate(appointment);
            }}
            processingAppointmentId={processingAppointmentId}
            blocks={scheduleBlocks}
            onBlockClick={setSelectedCommitment}
            onDayClick={(day) => { onAppointmentDateChange(day); onAppointmentViewModeChange?.("day"); }}
          />
        ) : appointmentViewMode === "month" ? (
          <MonthGrid appointments={appointments} blocks={scheduleBlocks} patientMap={patientMap} doctorMap={doctorMap} monthDays={getMonthDays(appointmentDate)} todayDate={todayDate} isLoading={isLoading} onDayClick={(day) => { onAppointmentDateChange(day); onAppointmentViewModeChange?.("day"); }} />
        ) : (
          <>

          <DailyTimeRuler appointments={appointments} blocks={scheduleBlocks} onBlockClick={setSelectedCommitment} appointmentDate={appointmentDate} patientMap={patientMap} doctors={doctors.filter(doctor => !appointmentDoctorId || doctor.id === appointmentDoctorId)} isLoading={isLoading} onEdit={setEditingAppointment} />
          <div className="mt-5 grid gap-4 xl:grid-cols-2">
            {isLoading ? (
              <AppointmentSkeleton />
            ) : appointments.length ? (
              appointments.map((appointment) => {
                const patient = patientMap[appointment.patientId ?? ""];
                const doctor = doctorMap[appointment.doctorId ?? ""];
                const isProcessing = processingAppointmentId === appointment.id;
                const receivable = receivableMap[appointment.id ?? ""];

                return (
                  <article
                    className="data-card appt-card"
                    style={appointmentColorStyle(appointment.status, true)}
                    key={appointment.id ?? appointment.startAt ?? appointment.notes}
                    data-appointment-id={appointment.id}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex items-baseline gap-3">
                        <span className="tabular-nums text-base font-semibold shrink-0">
                          {formatTime(appointment.startAt ?? new Date().toISOString())}
                        </span>
                        <div className="min-w-0">
                          <span className="font-semibold text-sm">
                            {patient?.name ?? appointment.patientName ?? "Paciente"}
                          </span>
                          <div className="meta-row mt-0.5" style={{ color: "inherit" }}>
                            {doctor?.name ? <span>{doctor.name}</span> : null}
                            {appointment.type ? <span>{appointment.type}</span> : null}
                            <span>{formatCurrency(appointment.amount ?? 0)}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-start gap-2 rounded-md bg-[var(--surface)] p-1">
                        {appointment.source && appointment.source !== "Internal" && (
                          <span className="inline-flex items-center rounded-full bg-[var(--brand-wash)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand)] whitespace-nowrap">
                            {appointment.source}
                          </span>
                        )}
                        <AppointmentStatus status={appointment.status} />
                      </div>
                    </div>

                    <AppointmentNotes notes={appointment.notes} className="agenda-notes-detail" />
                    <div className="toolbar-inline mt-3 rounded-md bg-[var(--surface)] p-2 text-[var(--ink)]">
                      <label className="flex flex-wrap items-center gap-2 text-sm font-medium">
                        Alterar status
                        <select
                          aria-label={`Alterar status de ${patient?.name ?? appointment.patientName ?? "Paciente"}`}
                          className="input-field min-h-11 w-auto"
                          disabled={isProcessing || changeStatus.isPending || deleteAppointment.isPending}
                          value={appointment.status ?? "Scheduled"}
                          onChange={(event) => {
                            setFeedback(null);
                            changeStatus.mutate({ appointment, status: event.target.value as NonNullable<AppointmentResponse["status"]> });
                          }}
                        >
                          {STATUS_FILTERS.filter((status) => status.key).map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
                        </select>
                        {isProcessing ? <span role="status">Salvando...</span> : null}
                      </label>
                      <button className="btn btn-danger min-h-11" disabled={isProcessing || changeStatus.isPending || deleteAppointment.isPending} onClick={() => openDelete(appointment)} type="button">Excluir agendamento</button>
                      <details className="relative">
                        <summary className="btn btn-ghost btn-sm cursor-pointer list-none">Mais acoes</summary>
                        <div className="mt-2 flex flex-wrap gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] p-2">
                          <button className="btn btn-ghost btn-sm" disabled={isProcessing} onClick={() => { setFeedback(null); setEditingAppointment(appointment); }} type="button">Editar / Remarcar</button>
                          <button className="btn btn-ghost btn-sm" onClick={() => { setFeedback(null); setClinicalRecordAppointment(appointment); }} type="button">Prontuário / Receituário</button>
                          {(receivable?.receivedAmount ?? 0) > 0 && (receivable?.outstandingAmount ?? 0) > 0 ? <button className="btn btn-primary btn-sm" onClick={() => openPayment(receivable)} type="button">Receber saldo</button> : null}
                        </div>
                      </details>
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="empty-state">
                <svg width={32} height={32} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden>
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <path d="M16 2v4M8 2v4M3 10h18" />
                </svg>
                <p className="text-sm font-semibold">
                  Nenhuma consulta encontrada para a data selecionada.
                </p>
              </div>
            )}
          </div>
          </>
        )}

        <div className="toolbar-inline mt-5 justify-between">
          <button
            className="btn btn-ghost btn-sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            type="button"
          >
            Página anterior
          </button>
          <span className="text-sm font-medium text-[var(--muted)]">
            Página {page} de {totalPages}
          </span>
          <button
            className="btn btn-ghost btn-sm"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            type="button"
          >
            Próxima página
          </button>
        </div>
      </section>
    </div>
  );
}

function DailyTimeRuler({ appointments, blocks, onBlockClick, appointmentDate, patientMap, doctors, isLoading, onEdit }: {
  appointments: AppointmentResponse[];
  blocks: DoctorScheduleBlock[];
  onBlockClick: (block: DoctorScheduleBlock) => void;
  appointmentDate: string;
  patientMap: Record<string, PatientResponse>;
  doctors: DoctorResponse[];
  isLoading: boolean;
  onEdit: (appointment: AppointmentResponse) => void;
}) {
  const [now, setNow] = useState(() => new Date());
  const notesIdPrefix = useId();
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const minutes = (value: string) => {
    const date = new Date(value);
    return date.getHours() * 60 + date.getMinutes();
  };
  const valid = appointments.filter(apt => apt.startAt && Number.isFinite(new Date(apt.startAt).getTime()));
  const commitments = commitmentEvents(blocks, appointmentDate).filter(event => event.kind === "commitment");
  const timedCommitments = commitments.filter(event => !event.segment.allDay);
  const start = Math.min(480, ...valid.map(apt => Math.floor(minutes(apt.startAt!) / 60) * 60), ...timedCommitments.map(event => Math.floor(event.segment.startMinute / 60) * 60));
  const end = Math.max(1080, ...valid.map(apt => {
    const finish = minutes(apt.startAt!) + (apt.endAt ? (new Date(apt.endAt).getTime() - new Date(apt.startAt!).getTime()) / 60_000 : 30);
    return Math.ceil(finish / 60) * 60;
  }), ...timedCommitments.map(event => Math.ceil(event.segment.endMinute / 60) * 60));
  const height = "clamp(320px, 52dvh, 600px)";
  const position = (minute: number) => `${(minute - start) / (end - start) * 100}%`;
  const columns = [...doctors.map(doctor => ({ id: doctor.id, name: doctor.name ?? "Médico" }))];
  for (const apt of valid) {
    if (!columns.some(column => column.id === apt.doctorId)) columns.push({ id: apt.doctorId, name: "Médico não informado" });
  }
  for (const event of commitments) {
    if (!columns.some(column => column.id === event.doctorId)) columns.push({ id: event.doctorId, name: event.block.doctorName });
  }
  if (!columns.length) columns.push({ id: undefined, name: "Consultas" });
  const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  if (isLoading) return <AppointmentSkeleton />;
  return (
    <div aria-label="Regua de horarios do dia" className="mt-5 rounded-md border border-[var(--border)] bg-[var(--surface)]">
      <div className="grid min-w-0" style={{ gridTemplateColumns: `52px repeat(${columns.length}, minmax(0, 1fr))` }}>
        <div className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface)] px-2 py-4 text-xs text-[var(--muted)]">Horário</div>
        {columns.map(column => <div key={column.id ?? "unknown"} title={column.name} className="min-w-0 border-b border-l border-[var(--border)] bg-[var(--surface)] px-2 py-3 text-xs font-semibold"><span className="line-clamp-2 break-words">{column.name}</span></div>)}
        <div aria-hidden className="relative text-xs text-[var(--muted)]" style={{ height }}>
          {Array.from({ length: Math.ceil((end - start) / 60) + 1 }, (_, index) => {
            const time = start + index * 60;
            return <span key={time} className="absolute right-2" style={time === end ? { bottom: 0 } : { top: position(time) }}>{String(Math.floor(time / 60)).padStart(2, "0")}:{String(time % 60).padStart(2, "0")}</span>;
          })}
        </div>
        {columns.map(column => {
          const groups = dailyGroups([
            ...valid.filter(apt => apt.doctorId === column.id).map(appointmentEvent),
            ...commitments.filter(event => event.doctorId === column.id),
          ]);
          return <div key={column.id ?? "unknown"} className="relative min-w-0 border-l border-[var(--border)]" style={{ height, backgroundImage: `repeating-linear-gradient(to bottom, var(--border) 0px, var(--border) 1px, transparent 1px, transparent ${60 / (end - start) * 100}%)` }}>
            {groups.flatMap(group => {
              const { lanes, placements } = assignLanes(group);
              return placements.map(({ event, lane }) => {
                const laneStyle = {
                  left: `calc(${lane / lanes * 100}% + 3px)`,
                  width: `calc(${100 / lanes}% - 6px)`,
                };
                if (event.kind === "commitment") {
                  const { block, segment } = event;
                  const from = Math.max(segment.startMinute, start);
                  const to = Math.min(segment.endMinute, end);
                  if (to <= from) return null;
                  const label = `${commitmentTitle(block)}, ${segment.allDay ? "dia inteiro" : `${formatMinutes(segment.startMinute)} - ${formatMinutes(segment.endMinute)}`}`;
                  return <button type="button" key={block.id} data-commitment-id={block.id} aria-label={`Compromisso: ${label}`} title={label} onClick={() => onBlockClick(block)} className="absolute overflow-hidden rounded-sm border border-dashed border-[var(--border-strong)] bg-[var(--bg)] px-1.5 py-0 text-left text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]" style={{ ...laneStyle, fontSize: "12px", lineHeight: "12px", top: position(from), height: `calc(${(to - from) / (end - start) * 100}% - 2px)` }}>
                    <strong className="block truncate font-semibold text-[var(--ink)]">{commitmentTitle(block)}</strong>
                    {to - from >= 60 ? <span className="block truncate">{segment.allDay ? "Dia inteiro" : `${formatMinutes(segment.startMinute)}–${formatMinutes(segment.endMinute)}`}</span> : null}
                  </button>;
                }
                const apt = event.appointment;
                const duration = (event.end - event.start) / 60_000;
                const patient = patientMap[apt.patientId ?? ""];
                const statusLabel = appointmentStatusLabel(apt.status);
                const notesId = apt.notes?.trim() ? `${notesIdPrefix}-${apt.id ?? `${column.id}-${apt.startAt}-${lane}`}` : undefined;
                const label = `${patient?.name ?? apt.patientName ?? "Paciente"}, ${formatTime(apt.startAt!)}${apt.endAt ? ` - ${formatTime(apt.endAt)}` : ""}, ${statusLabel}`;
                return <button type="button" key={apt.id} data-appointment-id={apt.id} aria-label={`Editar consulta: ${label}`} aria-describedby={notesId} title={[label, apt.notes?.trim()].filter(Boolean).join("\n")} onClick={() => onEdit(apt)} className="agenda-time-card absolute overflow-hidden rounded-sm border px-1.5 text-left text-xs leading-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]" style={{ ...appointmentColorStyle(apt.status, true), fontSize: "12px", lineHeight: "12px", top: position(minutes(apt.startAt!)), height: `calc(${duration / (end - start) * 100}% - 2px)`, ...laneStyle }}>
                  <span className="agenda-time-content">
                    <span className="agenda-time-patient">
                      <strong className="min-w-0 flex-1 truncate">{patient?.name ?? apt.patientName ?? "Paciente"}</strong>
                      <span className="agenda-time-start shrink-0 tabular-nums">{formatTime(apt.startAt!)}</span>
                    </span>
                    <AppointmentNotes notes={apt.notes} className="agenda-time-notes" textId={notesId} />
                    <span className="agenda-time-status truncate">{apt.endAt ? `Ate ${formatTime(apt.endAt)} / ` : ""}{statusLabel}</span>
                  </span>
                </button>;
              });
            })}
            {appointmentDate === localToday && nowMinutes >= start && nowMinutes < end ? <div aria-label="Horario atual" className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-red-500" style={{ top: position(nowMinutes) }} /> : null}
          </div>;
        })}
      </div>
    </div>
  );
}

function AppointmentEditForm({
  appointment,
  doctors,
  appointmentTypes,
  onSaved,
  onCancel,
}: {
  appointment: AppointmentResponse;
  doctors: DoctorResponse[];
  appointmentTypes: AppointmentTypeResponse[];
  onSaved: (values: { doctorId?: string; startAt?: string; durationMinutes?: number; notes?: string; appointmentTypeId?: string; amount?: number }) => Promise<void>;
  onCancel: () => void;
}) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: {
      doctorId: appointment.doctorId ?? doctors[0]?.id ?? "",
      startAt: appointment.startAt
        ? toLocalDateTime(appointment.startAt)
        : new Date().toISOString().slice(0, 16),
      durationMinutes: appointment.endAt && appointment.startAt
        ? Math.round((new Date(appointment.endAt).getTime() - new Date(appointment.startAt).getTime()) / 60000)
        : 30,
      appointmentTypeId: appointment.appointmentTypeId ?? appointmentTypes[0]?.id ?? "",
      amount: appointment.amount ?? 0,
      notes: appointment.notes ?? "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFeedback(null);
    const patch: { doctorId?: string; startAt?: string; durationMinutes?: number; notes?: string; appointmentTypeId?: string; amount?: number } = {};
    if (values.doctorId !== appointment.doctorId) patch.doctorId = values.doctorId;
    if (values.appointmentTypeId && values.appointmentTypeId !== appointment.appointmentTypeId) patch.appointmentTypeId = values.appointmentTypeId;
    if (Number(values.amount) !== appointment.amount) patch.amount = Number(values.amount);
    if (values.notes !== (appointment.notes ?? "")) patch.notes = values.notes || undefined;

    const minutes = Number(values.durationMinutes);
    const originalMinutes = appointment.endAt && appointment.startAt
      ? Math.round((new Date(appointment.endAt).getTime() - new Date(appointment.startAt).getTime()) / 60000)
      : 30;
    if (minutes !== originalMinutes) patch.durationMinutes = minutes;

    const newStart = new Date(values.startAt).toISOString();
    if (new Date(newStart).getTime() !== new Date(appointment.startAt ?? 0).getTime()) {
      patch.startAt = newStart;
    }

    if (Object.keys(patch).length === 0) {
      onCancel();
      return;
    }
    try {
      await onSaved(patch);
    } catch (error) {
      setFeedback(apiErrorMessage(error, "Nao foi possivel atualizar a consulta agora."));
    }
  });

  return (
    <form className="grid gap-4 md:grid-cols-2" onSubmit={onSubmit}>
      <Field error={errors.doctorId?.message} label="Médico">
        <select className="input-field" {...register("doctorId")}>
          {doctors.map((doctor) => (
            <option key={doctor.id} value={doctor.id}>
              {doctor.name}
              {(doctor.specialties ?? []).length > 0 ? ` - ${doctor.specialties!.map((s) => s.name).join(", ")}` : ""}
            </option>
          ))}
        </select>
      </Field>
      <Field error={errors.startAt?.message} label="Inicio">
        <input className="input-field" type="datetime-local" {...register("startAt")} />
      </Field>
      <Field error={errors.durationMinutes?.message} label="Duracao (min)">
        <input className="input-field" min={15} step={15} type="number" {...register("durationMinutes")} />
      </Field>
      <Field error={errors.appointmentTypeId?.message} label="Tipo">
        <select className="input-field" {...register("appointmentTypeId")}>
          {appointmentTypes.map(type => <option key={type.id} value={type.id}>{type.name}</option>)}
        </select>
      </Field>
      <Field error={errors.amount?.message} label="Valor">
        <input className="input-field" min={0} step="0.01" type="number" {...register("amount")} />
      </Field>
      <Field className="md:col-span-2" error={errors.notes?.message} label="Observacoes">
        <textarea className="input-field min-h-24" {...register("notes")} />
      </Field>
      {feedback ? (
        <p className="md:col-span-2 text-sm text-[var(--muted)]">{feedback}</p>
      ) : null}
      <div className="md:col-span-2 flex justify-end gap-3">
        <button className="btn btn-ghost btn-sm" onClick={onCancel} type="button">Cancelar</button>
        <button className="btn btn-primary" type="submit">
          Salvar alteracoes
        </button>
      </div>
    </form>
  );
}

function MonthGrid({ appointments, blocks, patientMap, doctorMap, monthDays, todayDate, isLoading, onDayClick }: {
  appointments: AppointmentResponse[];
  blocks: DoctorScheduleBlock[];
  patientMap: Record<string, PatientResponse | undefined>;
  doctorMap: Record<string, DoctorResponse | undefined>;
  monthDays: string[];
  todayDate: string;
  isLoading: boolean;
  onDayClick: (day: string) => void;
}) {
  const byDay = useMemo(() => appointments.reduce<Record<string, AppointmentResponse[]>>((days, apt) => {
    const day = apt.startAt?.slice(0, 10) ?? "";
    (days[day] ??= []).push(apt);
    return days;
  }, {}), [appointments]);
  const offset = new Date(`${monthDays[0]}T12:00:00`).getDay();
  if (isLoading) return <AppointmentSkeleton />;
  return <div className="mt-5 grid grid-cols-7 gap-1 sm:gap-2" aria-label="Agenda mensal">
    {WEEKDAY_NAMES.map(day => <span className="py-2 text-center text-xs font-semibold text-[var(--muted)]" key={day}>{day}</span>)}
    {Array.from({ length: offset }, (_, index) => <span key={`empty-${index}`} />)}
    {monthDays.map(day => {
      const items = byDay[day] ?? [];
      const commitments = blocks.filter(block => commitmentSegment(block, day));
      return <button className={cn("flex min-w-0 flex-col items-stretch rounded-md border p-1.5 text-left min-h-20 sm:min-h-40 sm:p-2 transition-colors hover:border-[var(--brand)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-strong)]", day === todayDate ? "border-[var(--brand)] bg-[var(--brand-wash)]" : items.length ? "border-[var(--border-strong)] bg-[var(--surface)]" : "border-[var(--border)] bg-[var(--bg)]")} key={day} onClick={() => onDayClick(day)} type="button">
        <span className={cn("text-base font-bold", day === todayDate ? "text-[var(--brand-strong)]" : "text-[var(--ink)]")}>{Number(day.slice(-2))}</span>
        <span className={cn("mt-1 block min-w-0 truncate text-xs", items.length ? "font-semibold text-[var(--ink)]" : "text-[var(--muted)]")}>{items.length ? `${items.length} consulta${items.length === 1 ? "" : "s"}` : "Livre"}</span>
        {commitments.length ? <span className="mt-1 block min-w-0 truncate text-xs text-[var(--muted)]" data-commitment-count={commitments.length}>{commitments.length} compromisso{commitments.length === 1 ? "" : "s"}</span> : null}
        <span className="mt-2 block min-w-0 space-y-2">
          {items.slice(0, 2).map(apt => <span className="agenda-month-card block rounded-sm border-l-[3px] px-0.5 py-1 text-xs leading-4 sm:px-1.5" key={apt.id} data-appointment-id={apt.id} style={appointmentColorStyle(apt.status)} title={`${formatTime(apt.startAt ?? "")} - ${patientMap[apt.patientId ?? ""]?.name ?? apt.patientName ?? "Paciente"} - ${doctorMap[apt.doctorId ?? ""]?.name ?? "Medico"}`}>
            <span className="block truncate font-bold tabular-nums">{formatTime(apt.startAt ?? "")}</span>
            <span className="block truncate font-medium">{patientMap[apt.patientId ?? ""]?.name ?? apt.patientName ?? "Paciente"}</span>
            <AppointmentStatus status={apt.status} />
            <AppointmentNotes notes={apt.notes} className="agenda-notes-preview" />
          </span>)}
          {items.length > 2 ? <span className="block truncate text-xs font-semibold text-[var(--brand-strong)]">+{items.length - 2} mais</span> : null}
        </span>
      </button>;
    })}
  </div>;
}

function WeekGrid({
  appointments,
  blocks,
  onBlockClick,
  patientMap,
  doctorMap,
  weekDays,
  todayDate,
  isLoading,
  onEdit,
  onConfirm,
  processingAppointmentId,
  onDayClick,
}: {
  appointments: AppointmentResponse[];
  blocks: DoctorScheduleBlock[];
  onBlockClick: (block: DoctorScheduleBlock) => void;
  patientMap: Record<string, PatientResponse | undefined>;
  doctorMap: Record<string, DoctorResponse | undefined>;
  weekDays: string[];
  todayDate: string;
  isLoading: boolean;
  onEdit: (appointment: AppointmentResponse) => void;
  onConfirm: (appointment: AppointmentResponse) => void;
  processingAppointmentId: string | null;
  onDayClick: (day: string) => void;
}) {
  const dayAppointments = useMemo(() => {
    const map: Record<string, AppointmentResponse[]> = {};
    for (const day of weekDays) map[day] = [];
    for (const apt of appointments) {
      const day = apt.startAt ? toLocalDateTime(apt.startAt).slice(0, 10) : undefined;
      if (day && map[day]) map[day].push(apt);
    }
    return map;
  }, [appointments, weekDays]);

  if (isLoading) {
    return (
      <div className="mt-5 grid grid-cols-1 @md:grid-cols-2 @4xl:grid-cols-7 rounded-lg border border-[var(--border)]">
        {weekDays.map((_, i) => (
          <div key={i} className="min-w-0 border-r border-[var(--border)] p-2">
            <div className="skeleton h-14 rounded" />
            <div className="skeleton mt-3 h-20 rounded" />
            <div className="skeleton mt-2 h-16 rounded" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="mt-5 grid grid-cols-1 @md:grid-cols-2 @4xl:grid-cols-7 rounded-lg border border-[var(--border)] bg-[var(--surface)]" aria-label="Agenda semanal">
      {weekDays.map((day) => {
        const dateObj = new Date(day + "T12:00:00");
        const dayName = WEEKDAY_NAMES[dateObj.getDay()];
        const dayNum = dateObj.getDate();
        const month = MONTH_NAMES[dateObj.getMonth()];
        const isToday = day === todayDate;
        const apts = dayAppointments[day] ?? [];
        const dayBlocks = commitmentEvents(blocks, day);
        const timeGroups = weeklyGroups([...apts.map(appointmentEvent), ...dayBlocks]);

        return (
          <div key={day} className={cn("min-w-0 border-b border-r border-[var(--border)]", isToday && "bg-[var(--brand-wash)]/40")}>
            <button
              className={cn(
                "flex min-h-16 w-full flex-col items-center border-b border-[var(--border)] p-2 text-sm transition-colors",
                isToday
                  ? "text-[var(--brand)]"
                  : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--bg)]",
              )}
              onClick={() => onDayClick(day)}
              type="button"
            >
              <span className="text-[10px] uppercase tracking-wide font-semibold">{dayName}</span>
              <span className={cn("mt-0.5 grid size-8 place-items-center rounded-full text-lg font-semibold leading-tight", isToday && "bg-[var(--brand)] text-white")}>{dayNum}</span>
              <span className="text-[10px] uppercase">{month}</span>
            </button>
            <div className="flex flex-col gap-1.5 p-1.5">
              {apts.length === 0 && dayBlocks.length === 0 && !isLoading && (
                <p className="text-[11px] text-[var(--muted)] text-center py-2">—</p>
              )}
              {timeGroups.map(group => {
                const { lanes, placements } = weeklyPlacements(group);
                return (
                  <div key={group[0].kind === "appointment" ? `appointment-${group[0].appointment.id ?? group[0].start}` : `commitment-${group[0].block.id}`} className="grid min-w-0 gap-1.5" style={{ gridTemplateColumns: `repeat(${lanes}, minmax(0, 1fr))` }}>
                    {placements.map(({ event, style }) => {
                      if (event.kind === "commitment") {
                        const { block, segment } = event;
                        return (
                          <button
                            key={block.id}
                            type="button"
                            data-commitment-id={block.id}
                            onClick={() => onBlockClick(block)}
                            className="flex min-w-0 flex-col items-stretch rounded-md border border-dashed border-[var(--border-strong)] bg-[var(--bg)] p-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
                            title={`${commitmentTitle(block)} · ${doctorMap[block.doctorId]?.name ?? block.doctorName}`}
                            style={{ ...style, fontSize: "12px", lineHeight: "14px" }}
                          >
                            <div className="font-semibold tabular-nums text-[var(--ink)]">{segment.allDay ? "Dia inteiro" : <><span className="inline-block">{formatMinutes(segment.startMinute)}–</span><wbr /><span className="inline-block">{formatMinutes(segment.endMinute)}</span></>}</div>
                            <div className="line-clamp-4 [overflow-wrap:anywhere] text-[var(--ink)]">{commitmentTitle(block)}</div>
                            <div className="truncate text-[var(--muted)]">{doctorMap[block.doctorId]?.name ?? block.doctorName}</div>
                          </button>
                        );
                      }
                      const apt = event.appointment;
                      const patient = patientMap[apt.patientId ?? ""];
                      return (
                        <div
                          key={apt.id}
                          data-appointment-id={apt.id}
                          style={{ ...appointmentColorStyle(apt.status), ...style }}
                          className="week-appointment min-w-0 rounded-md border border-l-[3px] p-1.5 text-xs leading-tight"
                        >
                          <div className="truncate font-semibold tabular-nums text-[var(--ink)]">
                            {formatTime(apt.startAt ?? "")}
                          </div>
                          <div title={patient?.name ?? apt.patientName} className="truncate text-[var(--ink)]">
                            {patient?.name ?? apt.patientName ?? "—"}
                          </div>
                          <div title={doctorMap[apt.doctorId ?? ""]?.name} className="truncate text-[var(--muted)]">
                            {doctorMap[apt.doctorId ?? ""]?.name ?? "Médico não informado"}
                          </div>
                          <div className="flex min-w-0 flex-wrap items-center gap-1">
                            <AppointmentStatus status={apt.status} />
                            {apt.source && apt.source !== "Internal" && (
                              <span className="min-w-0 text-[9px] font-semibold text-[var(--brand)] [overflow-wrap:anywhere]">{apt.source}</span>
                            )}
                          </div>
                          <AppointmentNotes notes={apt.notes} className="agenda-notes-preview" />
                            <div className="mt-1 flex flex-wrap gap-2">
                              <button
                                aria-label={`Editar consulta de ${patient?.name ?? apt.patientName ?? "paciente"}`}
                                className="min-h-11 min-w-0 max-w-full truncate text-left text-[var(--brand)] underline"
                                onClick={() => onEdit(apt)}
                                type="button"
                              >
                                Editar
                              </button>
                              {apt.status === "Scheduled" ? (
                                <button
                                  aria-label={`Confirmar consulta de ${patient?.name ?? apt.patientName ?? "paciente"}`}
                                  className="min-h-11 min-w-0 max-w-full truncate text-left text-[var(--brand)] underline"
                                  disabled={processingAppointmentId === apt.id}
                                  onClick={() => onConfirm(apt)}
                                  type="button"
                                >
                                  Confirmar
                                </button>
                              ) : null}
                            </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function AppointmentSkeleton() {
  return (
    <div className="stack-list" aria-busy aria-label="Carregando agenda">
      {[1, 2, 3].map((index) => (
        <div key={index} className="data-card">
          <div className="flex items-center gap-3">
            <div className="skeleton h-4 w-12 rounded" />
            <div className="space-y-2">
              <div className="skeleton h-4 w-36 rounded" />
              <div className="skeleton h-3 w-28 rounded" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}


function PatientRegistrationModal({ patientId, onClose }: { patientId: string; onClose: () => void }) {
  return <Modal title="Ficha cadastral" onClose={onClose}><PatientRegistrationDetails patientId={patientId} /></Modal>;
}

function PatientRegistrationDetails({ patientId, patient, fallbackName }: { patientId: string; patient?: PatientResponse; fallbackName?: string }) {
  const { data: registration, isError, error } = useQuery({
    queryKey: ["patients-list", "registration", patientId],
    queryFn: () => DefaultService.patientsGetRegistration(patientId),
    enabled: !patient,
  });
  const data = patient ?? registration;
  if (!data) return <>{fallbackName && <p>{fallbackName}</p>}{isError
    ? <p role="alert">{apiErrorMessage(error, "Não foi possível carregar a ficha cadastral.")}</p>
    : <p role="status">Carregando ficha cadastral…</p>}</>;
  return <dl className="grid gap-3 sm:grid-cols-2">
    {[["Nome", data.name], ["CPF", data.cpf], ["Telefone", data.phone], ["E-mail", data.email]].map(([label, value]) => (
      <div key={label}><dt className="text-sm text-[var(--muted)]">{label}</dt><dd className="break-words">{value || "Não informado"}</dd></div>
    ))}
  </dl>;
}

function AppointmentContextMenu({ position, onClose, children }: { position: { x: number; y: number }; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} aria-label="Opções da consulta" onCancel={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }} className="fixed m-0 w-72 max-w-[calc(100vw-16px)] max-h-[calc(100vh-16px)] overflow-auto rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-[var(--ink)] shadow-lg backdrop:bg-transparent" style={{ left: position.x, top: position.y }}>
    {children}
    <button className="btn btn-ghost mt-2 w-full" onClick={onClose}>Fechar menu</button>
  </dialog>;
}
