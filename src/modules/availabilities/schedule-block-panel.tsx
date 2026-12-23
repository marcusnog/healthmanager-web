"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { scheduleBlockDelete, scheduleBlocksList } from "@/services/api";
import { todayInZone } from "@/lib/zoned-time";
import { describeBlock, errorDetail, ScheduleBlockModal, useClinicTimeZone } from "./schedule-block-modal";

export { describeBlock };

export function ScheduleBlockPanel({ doctorId, doctorName }: { doctorId: string | undefined; doctorName?: string }) {
  const queryClient = useQueryClient();
  const timeZone = useClinicTimeZone();
  const today = todayInZone(timeZone);

  const [isOpen, setIsOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "info" | "warning"; text: string } | null>(null);

  const blocksQuery = useQuery({
    queryKey: ["schedule-blocks", doctorId, today],
    queryFn: () => scheduleBlocksList(doctorId, today),
    enabled: Boolean(doctorId),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => scheduleBlockDelete(id),
    onSuccess: async () => {
      setFeedback({ tone: "info", text: "Compromisso removido." });
      await queryClient.invalidateQueries({ queryKey: ["schedule-blocks"] });
    },
    onError: (error) => setFeedback({ tone: "warning", text: errorDetail(error, "Não foi possível remover o compromisso agora.") }),
  });

  const blocks = blocksQuery.data?.items ?? [];

  return (
    <section className="panel rounded-lg p-5 md:p-6">
      <div className="section-heading">
        <div>
          <h3 className="text-base font-semibold text-[var(--ink)]">Compromissos da agenda</h3>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {doctorId ? `Períodos em que ${doctorName ?? "o médico"} tem compromissos registrados` : "Selecione um médico acima para ver e criar compromissos."}
          </p>
        </div>
        {doctorId ? <button className="btn btn-primary btn-sm" onClick={() => { setFeedback(null); setIsOpen(true); }} type="button">Novo compromisso</button> : null}
      </div>

      {feedback ? (
        <div role="status" className={`mt-4 rounded-md border px-4 py-3 text-sm ${feedback.tone === "warning" ? "border-[var(--danger)] text-[var(--danger)]" : "border-[var(--border)] bg-[var(--brand-wash)] text-[var(--muted)]"}`}>
          {feedback.text}
        </div>
      ) : null}

      {doctorId ? (
        blocksQuery.isLoading ? (
          <div className="skeleton mt-5 h-12 w-full rounded-lg" aria-busy aria-label="Carregando compromissos" />
        ) : blocks.length === 0 ? (
          <p className="mt-5 text-sm text-[var(--muted)]">Nenhum compromisso futuro.</p>
        ) : (
          <ul className="mt-5 divide-y divide-[var(--border)] rounded-lg border border-[var(--border)]">
            {blocks.map((block) => (
              <li key={block.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--ink)]">{describeBlock(block, timeZone)}</p>
                  {block.reason ? <p className="mt-0.5 truncate text-xs text-[var(--muted)]">{block.reason}</p> : null}
                </div>
                <button className="btn btn-ghost btn-sm" disabled={deleteMut.isPending} onClick={() => { setFeedback(null); deleteMut.mutate(block.id); }} type="button">
                  Remover
                </button>
              </li>
            ))}
          </ul>
        )
      ) : null}

      {isOpen && doctorId ? (
        <ScheduleBlockModal
          title="Novo compromisso"
          submitLabel="Salvar compromisso"
          doctors={[{ id: doctorId, name: doctorName ?? "Médico" }]}
          doctorId={doctorId}
          lockDoctor
          timeZone={timeZone}
          onClose={() => setIsOpen(false)}
          onCreated={(created) => {
            const conflicts = created.conflictingAppointments ?? 0;
            setFeedback(conflicts > 0
              ? { tone: "info", text: `Compromisso salvo. ${conflicts === 1 ? "A consulta nesse período continua agendada." : `As ${conflicts} consultas nesse período continuam agendadas.`}` }
              : { tone: "info", text: "Compromisso salvo. É possível marcar consultas no mesmo período." });
            setIsOpen(false);
          }}
        />
      ) : null}
    </section>
  );
}
