"use client";

import { useEffect, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DefaultService } from "@/services/api";
import { clearEvidenceSearch } from "@/modules/reports/evidence-search";
import styles from "./clinic-access-gate.module.css";

const accessKey = ["clinic-access"] as const;
const formatEnd = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo",
});

async function checkAccess() {
  const state = await DefaultService.authClinicAccess();
  const checked = Date.parse(state.checkedAt);
  const end = state.trialEndsAt == null ? null : Date.parse(state.trialEndsAt);
  if (typeof state.blocked !== "boolean" || !Number.isFinite(checked) ||
      (end !== null && !Number.isFinite(end))) {
    throw new Error("Resposta de acesso inválida.");
  }
  return { blocked: state.blocked || (end !== null && end <= checked), checked, end };
}

export function ClinicAccessGate({ children, onLogout }: { children: ReactNode; onLogout: () => void }) {
  const client = useQueryClient();
  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: accessKey,
    queryFn: checkAccess,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: true,
    networkMode: "always",
  });

  useEffect(() => {
    const verify = () => { void client.resetQueries({ queryKey: accessKey, exact: true }); };
    window.addEventListener("auth:clinic-access", verify);
    // Use the API's clock. Recheck long trials before the browser's timer limit.
    const remaining = data && data.end !== null && !data.blocked ? data.end - data.checked : null;
    const timer = remaining === null ? undefined : window.setTimeout(
      remaining > 86_400_000 ? () => { void refetch(); } : verify,
      Math.min(remaining, 86_400_000),
    );
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("auth:clinic-access", verify);
    };
  }, [client, data, refetch]);

  useEffect(() => {
    if (data?.blocked || isError) {
      clearEvidenceSearch();
      client.removeQueries({ predicate: q => q.queryKey[0] !== accessKey[0] });
      client.getMutationCache().clear();
    }
  }, [client, data?.blocked, isError]);

  if (!isError && data && !data.blocked) return children;
  const checking = !data && !isError;
  const title = checking ? "Verificando acesso…" : isError ? "Não foi possível verificar o acesso" : "O período de teste terminou";

  return <main className={styles.shell}>
    <section className={styles.card} aria-labelledby="access-title">
      <div className={styles.brand}><span aria-hidden="true">HM</span> Health Manager</div>
      <h1 id="access-title">{title}</h1>
      {!checking && <>
        {isError ? <p role="alert">Confira sua conexão e tente novamente para abrir o painel.</p> :
          <>
            {data?.end != null && <p className={styles.date}>Fim do teste em {formatEnd.format(data.end)} (horário de São Paulo)</p>}
            <p>O acesso da equipe ao painel está bloqueado. Entre em contato com a administração da plataforma para reativar o acesso da clínica.</p>
          </>}
        <button className="btn btn-primary w-full" disabled={isFetching} onClick={() => void refetch()} type="button">
          {isFetching ? "Verificando…" : isError ? "Tentar novamente" : "Verificar acesso"}
        </button>
      </>}
      <button className="btn btn-ghost w-full" type="button" onClick={onLogout}>Encerrar sessão</button>
    </section>
  </main>;
}
