import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { TrialReminderEntry } from "@/generated";
import { PlatformSubscriptionsService } from "@/services/api";
import styles from "./trial-reminder-history.module.css";

const dates = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo",
});
const labels: Record<string, string> = {
  queued: "Na fila", sending: "Enviando", retrying: "Nova tentativa",
  sent: "Enviado", failed: "Falha", skipped: "Sem envio", unknown: "Sem confirmação",
};

function time(value: string) {
  const date = Date.parse(value);
  return Number.isFinite(date) ? dates.format(date) : "Horário indisponível";
}

function milestone(days: number) {
  return days === 1 ? "Últimas 24 horas" : `Aviso de ${days} dias`;
}

type Props = { id: string; saving: boolean; onSaving: (busy: boolean) => void };

export function TrialReminderHistory({ id, saving, onSaving }: Props) {
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [confirm, setConfirm] = useState<TrialReminderEntry | null>(null);
  const [feedback, setFeedback] = useState<{ error: boolean; text: string } | null>(null);
  const lock = useRef(false);
  const key = ["trial-reminders", id];
  const { data, isError, isPending, isFetching, refetch } = useQuery({
    queryKey: [...key, page],
    queryFn: () => PlatformSubscriptionsService.listTrialReminders(id, page),
    retry: false, gcTime: 0, staleTime: 0,
    refetchInterval: saving ? false : 30_000,
  });

  const resendAvailable = data?.resendAvailable === true;
  if (confirm && (isError || !resendAvailable || !data?.items.some(entry =>
    entry.id === confirm.id && entry.revision === confirm.revision && entry.canResend
  ))) {
    setConfirm(null);
  }

  async function send(entry: TrialReminderEntry) {
    if (lock.current || saving || isFetching || isError || !resendAvailable || !entry.canResend) return;
    lock.current = true;
    onSaving(true);
    setFeedback(null);
    try {
      await PlatformSubscriptionsService.resendTrialReminder(id, entry.id, { revision: entry.revision });
      setFeedback({ error: false, text: "Reenvio na fila. Acompanhe o status no histórico." });
      setPage(1);
    } catch (error) {
      const status = (error as { status?: number } | null)?.status;
      setFeedback({ error: true, text: status === 409 || status === 404
        ? "Este aviso não está mais disponível para reenvio. Confira o histórico atualizado."
        : "Não foi possível confirmar o reenvio. Consulte o histórico antes de tentar novamente." });
    } finally {
      setConfirm(null);
      await client.invalidateQueries({ queryKey: key });
      onSaving(false);
      lock.current = false;
    }
  }

  const pages = data ? Math.ceil(data.totalCount / data.pageSize) : 0;
  return <section aria-label="Histórico de avisos" className={styles.history}>
    <div className={styles.line}>
      <h3>Avisos de vencimento</h3>
      <button type="button" disabled={saving || isFetching} onClick={() => {
        setConfirm(null); setFeedback(null); void refetch();
      }}>Atualizar histórico</button>
    </div>
    <p>Horário de São Paulo. “Enviado” indica que o servidor de e-mail aceitou a mensagem.</p>
    {data && !isError && !resendAvailable && <div className={styles.unavailable} role="status">
      O reenvio de avisos está temporariamente indisponível.
    </div>}
    {feedback && <div className={styles.feedback} role={feedback.error ? "alert" : "status"}>{feedback.text}</div>}
    {isPending ? <p role="status">Carregando avisos…</p> : isError ?
      <p role="alert">Não foi possível carregar os avisos. Atualize o histórico para tentar novamente.</p> :
      !data?.items.length ? <div className={styles.empty}>
        <strong>Nenhum aviso registrado</strong>
        <p>Os e-mails de 7, 3 e 1 dia antes do vencimento aparecerão aqui após a primeira tentativa.</p>
      </div> : <>
        <ol className={styles.list}>
          {data.items.map(entry => {
            const confirming = confirm?.id === entry.id && confirm.revision === entry.revision;
            return <li key={entry.id}>
              <div className={styles.line}>
                <strong>{milestone(entry.daysBefore)}</strong>
                <span className={styles.badge} data-state={entry.status}>
                  {Object.hasOwn(labels, entry.status) ? labels[entry.status] : "Indisponível"}
                </span>
              </div>
              <div className={styles.recipient}>
                {entry.manual ? "Reenvio manual" : "Automático"} · {entry.maskedEmail ?? "Destinatário indisponível"}
              </div>
              <p>Vencimento em {time(entry.trialEndsAt)}</p>
              <p>{entry.sentAt ? "Enviado em " + time(entry.sentAt) :
                entry.lastAttemptAt ? "Última tentativa em " + time(entry.lastAttemptAt) :
                  "Registro em " + time(entry.recordedAt)} · {entry.attempts} {entry.attempts === 1 ? "tentativa" : "tentativas"}</p>
              {entry.nextAttemptAt && <p>Nova tentativa a partir de {time(entry.nextAttemptAt)}</p>}
              {resendAvailable && entry.resendAfter && <p>Reenvio disponível a partir de {time(entry.resendAfter)}</p>}
              {resendAvailable && entry.canResend && (confirming ? <div className={styles.confirm}>
                <strong>Reenviar o aviso para {entry.maskedEmail ?? "este administrador"}?</strong>
                <p>O sistema enviará um único e-mail sobre o vencimento de {time(entry.trialEndsAt)}.</p>
                <div className={styles.actions}>
                  <button type="button" disabled={saving} onClick={() => setConfirm(null)}>Cancelar</button>
                  <button type="button" className={styles.primary} disabled={saving || isFetching} onClick={() => void send(entry)}>
                    {saving ? "Solicitando…" : "Confirmar reenvio"}
                  </button>
                </div>
              </div> : <button type="button" disabled={saving || isFetching} onClick={() => {
                setConfirm(entry); setFeedback(null);
              }}>Reenviar aviso</button>)}
            </li>;
          })}
        </ol>
        {pages > 1 && <div className={styles.line}>
          <button type="button" disabled={saving || page === 1} onClick={() => { setConfirm(null); setPage(page - 1); }}>Anterior</button>
          <span>Página {page} de {pages}</span>
          <button type="button" disabled={saving || page >= pages} onClick={() => { setConfirm(null); setPage(page + 1); }}>Próxima</button>
        </div>}
      </>}
  </section>;
}
