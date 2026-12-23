"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { scheduleBlockDelete, type DoctorScheduleBlock } from "@/services/api";
import { describeBlock, errorDetail, ScheduleBlockModal, useClinicTimeZone } from "@/modules/availabilities/schedule-block-modal";

/** Creates a commitment (a one-off closure of one doctor's agenda) straight from the Agenda screen. */
export function CommitmentCreateModal({
  doctors,
  doctorId,
  defaultDate,
  onClose,
  onCreated,
}: {
  doctors: { id: string; name: string }[];
  doctorId?: string;
  defaultDate: string;
  onClose: () => void;
  onCreated: (block: DoctorScheduleBlock) => void;
}) {
  const timeZone = useClinicTimeZone();
  return (
    <ScheduleBlockModal
      title="Novo compromisso"
      submitLabel="Salvar compromisso"
      doctors={doctors}
      doctorId={doctorId}
      defaultDate={defaultDate}
      timeZone={timeZone}
      onClose={onClose}
      onCreated={onCreated}
    />
  );
}

export function CommitmentDetailModal({
  block,
  doctorName,
  onClose,
  onRemoved,
}: {
  block: DoctorScheduleBlock;
  doctorName?: string;
  onClose: () => void;
  onRemoved: () => void;
}) {
  const timeZone = useClinicTimeZone();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const removeMut = useMutation({
    mutationFn: () => scheduleBlockDelete(block.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["schedule-blocks"] });
      onRemoved();
    },
    onError: (e) => setError(errorDetail(e, "Não foi possível remover o compromisso agora.")),
  });

  return (
    <Modal title="Compromisso" onClose={onClose}>
      <dl className="grid gap-3 text-sm">
        <div>
          <dt className="text-xs font-semibold text-[var(--muted)]">Médico</dt>
          <dd className="mt-0.5 text-[var(--ink)]">{doctorName ?? block.doctorName}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-[var(--muted)]">Período</dt>
          <dd className="mt-0.5 text-[var(--ink)]">{describeBlock(block, timeZone)}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-[var(--muted)]">Compromisso</dt>
          <dd className="mt-0.5 text-[var(--ink)]">{block.reason || "Sem descrição"}</dd>
        </div>
      </dl>
      <p className="mt-4 text-xs text-[var(--muted)]">Consultas podem ser marcadas ou remarcadas nesse período. O médico decide como lidar com a sobreposição.</p>
      {error ? <p className="field-error mt-3" role="alert">{error}</p> : null}
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn btn-ghost" onClick={onClose} type="button">Fechar</button>
        <button className="btn btn-danger" disabled={removeMut.isPending} onClick={() => { setError(null); removeMut.mutate(); }} type="button">
          {removeMut.isPending ? "Removendo..." : "Remover compromisso"}
        </button>
      </div>
    </Modal>
  );
}
