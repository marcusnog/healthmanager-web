"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DefaultService } from "@/services/api";
import { clearEvidenceSearch } from "@/modules/reports/evidence-search";
import styles from "./clinic-access-gate.module.css";

const accessKey = ["clinic-access"] as const;
const formatEnd = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo",
});

type Reminder = { days: number; end: number };
const TrialReminderContext = createContext<Reminder | null>(null);

export function TrialReminderBanner() {
  const reminder = useContext(TrialReminderContext);
  if (!reminder) return null;

  const { days, end } = reminder;
  return <aside className={styles.reminder} data-days={days} role="status" aria-live="polite">
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 6.8V12l3.6 2.2" />
    </svg>
    <div>
      <strong>{days === 1 ? "O teste termina nas próximas 24 horas" : `O teste termina em ${days} dias`}</strong>
      <p>O acesso da equipe será bloqueado em <time dateTime={new Date(end).toISOString()}>{formatEnd.format(end)}</time> (horário de São Paulo). Para prorrogar o teste, fale com a administração da plataforma.</p>
    </div>
  </aside>;
}

async function checkAccess() {
  const state = await DefaultService.authClinicAccess();
  const checked = Date.parse(state.checkedAt);
  const end = state.trialEndsAt == null ? null : Date.parse(state.trialEndsAt);
  if (typeof state.blocked !== "boolean" || !Number.isFinite(checked) ||
      (end !== null && !Number.isFinite(end))) {
    throw new Error("Resposta de acesso inválida.");
  }
  const days = state.trialReminderDays;
  const reminder = end !== null && (days === 1 || days === 3 || days === 7) ? { days, end } : null;
  const canManage = state.canManageSubscription === true;
  return { blocked: state.blocked || (end !== null && end <= checked), checked, end, reminder, canManage };
}

export function ClinicAccessGate({ children, onLogout, subscriptionPanel }: {
  children: ReactNode;
  onLogout: () => void;
  subscriptionPanel?: ReactNode;
}) {
  const client = useQueryClient();
  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: accessKey,
    queryFn: checkAccess,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: true,
    // Clear a superseded warning when the platform extends a trial in another session.
    refetchInterval: query => query.state.data?.reminder ? 5 * 60_000 : false,
    networkMode: "always",
  });

  useEffect(() => {
    const verify = () => { void client.resetQueries({ queryKey: accessKey, exact: true }); };
    window.addEventListener("auth:clinic-access", verify);
    // Check on whole days before the end, even when the tab opened mid-window.
    const day = 86_400_000;
    const remaining = data && data.end !== null && !data.blocked ? data.end - data.checked : null;
    const timer = remaining === null ? undefined : window.setTimeout(
      remaining > day ? () => { void refetch(); } : verify,
      ((remaining - 1) % day) + 1,
    );
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("auth:clinic-access", verify);
    };
  }, [client, data, refetch]);

  useEffect(() => {
    if (data?.blocked || isError) {
      clearEvidenceSearch();
      // O painel de assinatura já pode estar montado dentro do bloqueio.
      client.removeQueries({ predicate: q => q.queryKey[0] !== accessKey[0] && q.queryKey[0] !== "clinic-subscription" });
      client.getMutationCache().clear();
    }
  }, [client, data?.blocked, isError]);

  if (!isError && data && !data.blocked) {
    return <TrialReminderContext.Provider value={data.reminder}>{children}</TrialReminderContext.Provider>;
  }
  const checking = !data && !isError;
  // Bloqueio sem data de teste vem da assinatura cancelada ou não paga.
  const suspended = !isError && data?.blocked === true && data.end === null;
  const title = checking ? "Verificando acesso…" : isError ? "Não foi possível verificar o acesso"
    : !suspended ? "O período de teste terminou"
    : subscriptionPanel ? "Acesso suspenso pela assinatura da clínica" : "Acesso suspenso";

  if (!isError && subscriptionPanel && (suspended || data?.canManage)) {
    return <main className={styles.shell}>
      <section className={styles.suspended} aria-labelledby="access-title">
        <h1 id="access-title">{title}</h1>
        {data?.end != null && <div>
          <p>Fim do teste em {formatEnd.format(data.end)} (horário de São Paulo)</p>
          <p>O acesso da equipe ao painel está bloqueado. A reativação depende de uma assinatura ativa; confira abaixo a situação e as opções disponíveis.</p>
        </div>}
        {subscriptionPanel}
        <div className={styles.actions}>
          <button className="btn btn-ghost" disabled={isFetching} onClick={() => void refetch()} type="button">
            {isFetching ? "Verificando…" : "Verificar acesso"}
          </button>
          <button className="btn btn-ghost" type="button" onClick={onLogout}>Encerrar sessão</button>
        </div>
      </section>
    </main>;
  }

  return <main className={styles.shell}>
    <section className={styles.card} aria-labelledby="access-title">
      <div className={styles.brand}><span aria-hidden="true">HM</span> Health Manager</div>
      <h1 id="access-title">{title}</h1>
      {!checking && <>
        {isError ? <p role="alert">Confira sua conexão e tente novamente para abrir o painel.</p> :
          <>
            {data?.end != null && <p className={styles.date}>Fim do teste em {formatEnd.format(data.end)} (horário de São Paulo)</p>}
            <p>{suspended
              ? "Acesso suspenso pela assinatura da clínica. Fale com o administrador da clínica."
              : "O acesso da equipe ao painel está bloqueado. Entre em contato com a administração da plataforma para reativar o acesso da clínica."}</p>
          </>}
        <button className="btn btn-primary w-full" disabled={isFetching} onClick={() => void refetch()} type="button">
          {isFetching ? "Verificando…" : isError ? "Tentar novamente" : "Verificar acesso"}
        </button>
      </>}
      <button className="btn btn-ghost w-full" type="button" onClick={onLogout}>Encerrar sessão</button>
    </section>
  </main>;
}
