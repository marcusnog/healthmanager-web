"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { PlatformSubscriptionItem } from "@/generated";
import { PlatformSubscriptionsService } from "@/services/api";
import styles from "./platform-subscriptions-panel.module.css";

const PAGE_SIZE = 20;
type StageFilter = "all" | "pending" | "registered";

const filters: { value: StageFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "pending", label: "Aguardando cadastro" },
  { value: "registered", label: "Cadastradas" },
];

type Tone = "success" | "warning" | "danger" | "neutral";

const subscriptionStatuses: Record<string, { label: string; tone: Tone }> = {
  active: { label: "Ativa", tone: "success" },
  trialing: { label: "Em período de teste", tone: "success" },
  past_due: { label: "Pagamento pendente", tone: "warning" },
  canceled: { label: "Cancelada", tone: "neutral" },
  unpaid: { label: "Não paga", tone: "danger" },
  incomplete: { label: "Aguardando confirmação", tone: "warning" },
  incomplete_expired: { label: "Checkout expirado", tone: "neutral" },
  paused: { label: "Pausada", tone: "warning" },
};

const stages: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "Aguardando cadastro", tone: "warning" },
  registered: { label: "Cadastrada", tone: "success" },
};

const plans: Record<string, string> = { essencial: "Essencial", profissional: "Profissional", clinica: "Clínica" };
const cycles: Record<string, string> = { monthly: "Mensal", annual: "Anual" };
const invitations: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "Aguardando envio", tone: "warning" },
  sent: { label: "Enviado", tone: "success" },
  expired: { label: "Expirado", tone: "neutral" },
};

const unknownStatus = { label: "Desconhecido", tone: "neutral" } as const;
const dateFormatter = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });
const dateTimeFormatter = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

function dateLabel(value: string | null, withTime = false) {
  if (!value) return "Não informado";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Não informado";
  return (withTime ? dateTimeFormatter : dateFormatter).format(date);
}

function lookup<T>(values: Record<string, T>, key: string, fallback: T): T {
  return Object.hasOwn(values, key) ? values[key] : fallback;
}

function Badge({ label, tone }: { label: string; tone: Tone }) {
  return <span className={`${styles.badge} ${styles[tone]}`}><span aria-hidden="true"/>{label}</span>;
}

function DateValue({ value, withTime = false }: { value: string | null; withTime?: boolean }) {
  return value && Number.isFinite(Date.parse(value))
    ? <time dateTime={value}>{dateLabel(value, withTime)}</time>
    : <span className={styles.muted}>Não informado</span>;
}

function Row({ item }: { item: PlatformSubscriptionItem }) {
  const status = lookup(subscriptionStatuses, item.status, unknownStatus);
  const stage = lookup(stages, item.stage, unknownStatus);
  const invitation = item.invitationStatus ? lookup(invitations, item.invitationStatus, unknownStatus) : null;
  return <tr role="row">
    <td role="cell" className={styles.clinicCell}>
      <span className={styles.mobileLabel} aria-hidden="true">Clínica / contato</span>
      <strong>{item.clinicName ?? (item.stage === "pending" ? "Cadastro pendente" : "Clínica não informada")}</strong>
      {item.stage === "pending" && item.maskedEmail && <span className={styles.contact}>{item.maskedEmail}</span>}
    </td>
    <td role="cell">
      <span className={styles.mobileLabel} aria-hidden="true">Etapa</span>
      <Badge {...stage}/>
    </td>
    <td role="cell">
      <span className={styles.mobileLabel} aria-hidden="true">Plano</span>
      <strong>{lookup(plans, item.plan, "Não informado")}</strong>
      <span className={styles.muted}>{lookup(cycles, item.cycle, "Não informado")}</span>
    </td>
    <td role="cell">
      <span className={styles.mobileLabel} aria-hidden="true">Status da assinatura</span>
      <Badge {...status}/>
      {item.cancelAtPeriodEnd && <span className={styles.cancelNote}>Cancelamento agendado</span>}
    </td>
    <td role="cell">
      <span className={styles.mobileLabel} aria-hidden="true">Datas</span>
      <span className={styles.dateLabel}>Registro</span>
      <DateValue value={item.recordedAt} withTime/>
      <span className={styles.dateLabel}>Vigência até</span>
      <DateValue value={item.currentPeriodEnd}/>
    </td>
    <td role="cell">
      <span className={styles.mobileLabel} aria-hidden="true">Convite</span>
      {invitation ? <Badge {...invitation}/> : <span className={styles.muted}>{item.stage === "registered" ? "Não se aplica" : "Não informado"}</span>}
    </td>
  </tr>;
}

function RefreshIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5M5 9a8 8 0 0 1 13-4l2 3M4 16l2 3a8 8 0 0 0 13-4"/></svg>;
}

function Chevron({ next = false }: { next?: boolean }) {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={next ? "m9 18 6-6-6-6" : "m15 18-6-6 6-6"}/></svg>;
}

async function listSubscriptions(stage: StageFilter, page: number, signal: AbortSignal) {
  const request = PlatformSubscriptionsService.listPlatformSubscriptions(stage === "all" ? undefined : stage, page, PAGE_SIZE);
  const cancel = () => request.cancel?.();
  if (signal.aborted) cancel();
  signal.addEventListener("abort", cancel, { once: true });
  try { return await request; }
  finally { signal.removeEventListener("abort", cancel); }
}

export function PlatformSubscriptionsPanel({ userId }: { userId?: string }) {
  const [filter, setFilter] = useState<{ stage: StageFilter; page: number }>({ stage: "all", page: 1 });
  const { stage, page } = filter;
  const query = useQuery({
    queryKey: ["platform-subscriptions", userId, stage, page],
    queryFn: ({ signal }) => listSubscriptions(stage, page, signal),
    enabled: !!userId,
    retry: false,
  });
  const data = query.data;
  const total = data?.totalCount;
  const items = data?.items ?? [];
  const pageCount = data ? Math.max(1, Math.ceil(data.totalCount / data.pageSize)) : undefined;
  const canPrev = page > 1 && !query.isFetching;
  const canNext = pageCount !== undefined && page < pageCount && !query.isFetching;
  const first = items.length && data ? (data.page - 1) * data.pageSize + 1 : 0;
  const end = first ? first + items.length - 1 : 0;

  return <section className={styles.shell} aria-label="Acompanhamento de assinaturas">
    <div className={styles.controls}>
      <div className={styles.total} aria-live="polite">
        <span className={styles.totalLabel}>Total filtrado</span>
        <strong>{total === undefined ? "—" : total.toLocaleString("pt-BR")}</strong>
        <span className={styles.totalHint}>Registros encontrados</span>
      </div>
      <div className={styles.controlActions}>
        <fieldset className={styles.filters}>
          <legend className={styles.srOnly}>Filtrar por etapa do cadastro</legend>
          {filters.map(filterOption => <button type="button" key={filterOption.value}
            aria-pressed={stage === filterOption.value} className={stage === filterOption.value ? styles.filterActive : ""}
            onClick={() => setFilter({ stage: filterOption.value, page: 1 })}>
            {filterOption.label}
          </button>)}
        </fieldset>
        <button className={`btn btn-brand-outline ${styles.refreshButton}`} type="button" disabled={!userId || query.isFetching} onClick={() => { void query.refetch({ cancelRefetch: false }); }}>
          <RefreshIcon/>{query.isFetching ? "Atualizando…" : "Atualizar"}
        </button>
      </div>
    </div>

    {!userId && <p className={styles.error} role="alert">Não foi possível identificar a sessão atual. Entre novamente para consultar as assinaturas.</p>}
    {query.isError && <p className={styles.error} role="alert">
      {data ? "Não foi possível atualizar as assinaturas. O último resultado carregado continua disponível." : "Não foi possível carregar as assinaturas. Tente atualizar novamente."}
    </p>}

    <div className={styles.results} aria-busy={query.isFetching}>
      {userId && query.isPending && <p className={styles.empty} role="status">Carregando assinaturas…</p>}
      {data && !items.length && <div className={styles.empty}>
        <strong>Nenhuma assinatura encontrada</strong>
        <p>{page > 1 ? "Não há registros nesta página. Volte à página anterior." : "Ainda não há registros para o filtro selecionado."}</p>
      </div>}
      {items.length > 0 && <table className={styles.table} role="table">
        <caption className={styles.srOnly}>Lista de assinaturas</caption>
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col" role="columnheader">Clínica / contato</th>
            <th scope="col" role="columnheader">Etapa</th>
            <th scope="col" role="columnheader">Plano</th>
            <th scope="col" role="columnheader">Status da assinatura</th>
            <th scope="col" role="columnheader">Datas</th>
            <th scope="col" role="columnheader">Convite</th>
          </tr>
        </thead>
        <tbody role="rowgroup">{items.map(item => <Row key={item.id} item={item}/>)}</tbody>
      </table>}
      <footer className={styles.pagination}>
        <span aria-live="polite">{total !== undefined && items.length ? `Mostrando ${first}–${end} de ${total.toLocaleString("pt-BR")}` : total === 0 ? "0 registros" : ""}</span>
        <nav className={styles.pageActions} aria-label="Paginação das assinaturas">
          <button type="button" disabled={!canPrev} onClick={() => setFilter({ stage, page: page - 1 })}><Chevron/>Anterior</button>
          <span aria-live="polite">Página {page}{pageCount !== undefined && page <= pageCount ? ` de ${pageCount}` : ""}</span>
          <button type="button" disabled={!canNext} onClick={() => setFilter({ stage, page: page + 1 })}>Próxima<Chevron next/></button>
        </nav>
      </footer>
    </div>
  </section>;
}
