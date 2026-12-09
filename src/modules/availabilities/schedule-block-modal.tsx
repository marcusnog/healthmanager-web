"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { DefaultService, scheduleBlockCreate, type DoctorScheduleBlock } from "@/services/api";
import { addDays, formatDateBr, todayInZone, wallClock, weekBounds, zonedToUtc } from "@/lib/zoned-time";

export const DEFAULT_TIMEZONE = "America/Sao_Paulo";
const MAX_DAYS = 92;
const REASON_SUGGESTIONS = ["Cirurgia", "Reunião", "Congresso", "Plantão", "Compromisso pessoal", "Almoço", "Férias", "Licença"];

type Mode = "hours" | "days" | "week";

const MODE_LABELS: Record<Mode, string> = {
  hours: "Horário específico",
  days: "Dia ou período",
  week: "Semana inteira",
};

export function useClinicTimeZone() {
  const settingsQuery = useQuery({ queryKey: ["tenant-settings"], queryFn: () => DefaultService.tenantSettingsGet() });
  return settingsQuery.data?.timezone || DEFAULT_TIMEZONE;
}

export function errorDetail(error: unknown, fallback: string) {
  if (error instanceof Error) {
    try {
      const detail = (JSON.parse(error.message) as { detail?: unknown }).detail;
      if (typeof detail === "string" && detail) return detail;
    } catch {
      if (error.message) return error.message;
    }
  }
  return fallback;
}

export function describeBlock(block: Pick<DoctorScheduleBlock, "startAt" | "endAt">, timeZone: string) {
  const start = wallClock(block.startAt, timeZone);
  const end = wallClock(block.endAt, timeZone);
  if (start.time === "00:00" && end.time === "00:00") {
    const lastDay = addDays(end.date, -1);
    return lastDay === start.date
      ? `${formatDateBr(start.date)} · dia inteiro`
      : `${formatDateBr(start.date)} a ${formatDateBr(lastDay)} · dias inteiros`;
  }
  if (start.date === end.date) return `${formatDateBr(start.date)} · ${start.time}–${end.time}`;
  return `${formatDateBr(start.date)} ${start.time} até ${formatDateBr(end.date)} ${end.time}`;
}

export function ScheduleBlockModal({
  title,
  submitLabel,
  doctors,
  doctorId,
  lockDoctor = false,
  defaultDate,
  timeZone,
  onClose,
  onCreated,
}: {
  title: string;
  submitLabel: string;
  doctors: { id: string; name: string }[];
  doctorId?: string;
  /** Hides the doctor select (the caller already scoped the screen to one doctor). */
  lockDoctor?: boolean;
  defaultDate?: string;
  timeZone: string;
  onClose: () => void;
  onCreated: (block: DoctorScheduleBlock) => void;
}) {
  const queryClient = useQueryClient();
  const today = todayInZone(timeZone);
  const initialDate = defaultDate && defaultDate >= today ? defaultDate : today;

  const [doctor, setDoctor] = useState(doctorId ?? "");
  const [mode, setMode] = useState<Mode>("hours");
  const [date, setDate] = useState(initialDate);
  const [endDate, setEndDate] = useState(initialDate);
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("12:00");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const createMut = useMutation({
    mutationFn: (body: Parameters<typeof scheduleBlockCreate>[0]) => scheduleBlockCreate(body),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ["schedule-blocks"] });
      onCreated(created);
    },
    onError: (error) => setFormError(errorDetail(error, "Não foi possível salvar agora.")),
  });

  function buildInterval(): { startAt: string; endAt: string } | string {
    if (!date) return "Informe a data.";
    let start: Date;
    let end: Date;
    if (mode === "hours") {
      if (!startTime || !endTime) return "Informe o horário inicial e o final.";
      if (endTime <= startTime) return "O horário final deve ser depois do inicial.";
      start = zonedToUtc(date, startTime, timeZone);
      end = zonedToUtc(date, endTime, timeZone);
    } else if (mode === "days") {
      if (!endDate || endDate < date) return "A data final não pode ser anterior à inicial.";
      start = zonedToUtc(date, "00:00", timeZone);
      end = zonedToUtc(addDays(endDate, 1), "00:00", timeZone);
    } else {
      const { first, last } = weekBounds(date);
      start = zonedToUtc(first, "00:00", timeZone);
      end = zonedToUtc(addDays(last, 1), "00:00", timeZone);
    }
    if (end.getTime() <= Date.now()) return "Esse período já passou.";
    if ((end.getTime() - start.getTime()) / 86_400_000 > MAX_DAYS) return `O fechamento pode ter no máximo ${MAX_DAYS} dias.`;
    return { startAt: start.toISOString(), endAt: end.toISOString() };
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!doctor) {
      setFormError("Selecione o médico.");
      return;
    }
    const interval = buildInterval();
    if (typeof interval === "string") {
      setFormError(interval);
      return;
    }
    createMut.mutate({ doctorId: doctor, ...interval, reason: reason.trim() || undefined });
  }

  const week = weekBounds(date || today);
  const doctorName = doctors.find((item) => item.id === doctor)?.name;

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        {lockDoctor ? (
          <p className="text-sm text-[var(--muted)]">
            {doctorName}. Vale para qualquer compromisso, não só consultas. Consultas já marcadas no período não são canceladas; novos agendamentos ficam bloqueados.
          </p>
        ) : (
          <>
            <p className="text-sm text-[var(--muted)]">
              Vale para qualquer compromisso, não só consultas. Consultas já marcadas no período não são canceladas; novos agendamentos ficam bloqueados.
            </p>
            <div>
              <label className="label" htmlFor="block-doctor">Médico</label>
              <select id="block-doctor" className="input-field" value={doctor} onChange={(e) => setDoctor(e.target.value)}>
                <option value="">Selecione um médico...</option>
                {doctors.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </div>
          </>
        )}

        <div>
          <label className="label" htmlFor="block-mode">Tipo de fechamento</label>
          <select id="block-mode" className="input-field" value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
            {(Object.keys(MODE_LABELS) as Mode[]).map((key) => <option key={key} value={key}>{MODE_LABELS[key]}</option>)}
          </select>
        </div>

        {mode === "hours" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="block-date">Data</label>
              <input id="block-date" className="input-field" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="block-start">Das</label>
              <input id="block-start" className="input-field" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="block-end">Até</label>
              <input id="block-end" className="input-field" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </div>
          </div>
        ) : null}

        {mode === "days" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="block-date">De</label>
              <input id="block-date" className="input-field" type="date" min={today} value={date} onChange={(e) => { setDate(e.target.value); if (endDate < e.target.value) setEndDate(e.target.value); }} />
            </div>
            <div>
              <label className="label" htmlFor="block-end-date">Até (inclusive)</label>
              <input id="block-end-date" className="input-field" type="date" min={date || today} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
        ) : null}

        {mode === "week" ? (
          <div>
            <label className="label" htmlFor="block-date">Semana que contém o dia</label>
            <input id="block-date" className="input-field" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
            <p className="mt-2 text-sm text-[var(--muted)]">Fecha de segunda {formatDateBr(week.first)} a domingo {formatDateBr(week.last)}.</p>
          </div>
        ) : null}

        <div>
          <label className="label" htmlFor="block-reason">Compromisso ou motivo (opcional)</label>
          <input id="block-reason" className="input-field" list="block-reason-options" maxLength={200} placeholder="Ex.: cirurgia, reunião, congresso" value={reason} onChange={(e) => setReason(e.target.value)} />
          <datalist id="block-reason-options">
            {REASON_SUGGESTIONS.map((option) => <option key={option} value={option} />)}
          </datalist>
        </div>

        <p className="text-xs text-[var(--muted)]">Horários no fuso da clínica ({timeZone}).</p>
        {formError ? <p className="field-error" role="alert">{formError}</p> : null}

        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn btn-primary" disabled={createMut.isPending}>{submitLabel}</button>
        </div>
      </form>
    </Modal>
  );
}
