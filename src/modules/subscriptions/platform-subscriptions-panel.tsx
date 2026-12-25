"use client";

import { useLayoutEffect, useId, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExpiredTrialFilters, defaultExpiredFilter } from "./expired-trial-filters";
import { TrialHistory } from "./trial-history";
import { TrialReminderHistory } from "./trial-reminder-history";
import { LocalTrialForm, type TrialNotice } from "./local-trial-form";
import type { ExpiringTrialsResponse, PlatformSubscriptionItem } from "@/generated";
import { PlatformSubscriptionsService } from "@/services/api";
import styles from "./platform-subscriptions-panel.module.css";

const PAGE_SIZE = 20;
type StageFilter = "all" | "pending" | "registered";
type PlanFilter = "" | "essencial" | "profissional" | "clinica";
type CycleFilter = "" | "monthly" | "annual";
type StatusFilter = "" | "active" | "trialing" | "past_due" | "canceled" | "unpaid" | "incomplete" | "incomplete_expired" | "paused" | "unknown";

type FilterState = {
  stage: StageFilter;
  page: number;
  search: string;
  plan: PlanFilter;
  status: StatusFilter;
  cycle: CycleFilter;
};

const emptyFilters = { search: "", plan: "", status: "", cycle: "" } as const;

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

function dateLabel(value: string | null | undefined, withTime = false) {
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

function DateValue({ value, withTime = false }: { value: string | null | undefined; withTime?: boolean }) {
  return value && Number.isFinite(Date.parse(value))
    ? <time dateTime={value}>{dateLabel(value, withTime)}</time>
    : <span className={styles.muted}>Não informado</span>;
}

function statusBadge(item: PlatformSubscriptionItem) {
  if (item.status === "trialing" && item.trialManagement?.action === "reactivate") {
    return { label: "Teste vencido", tone: "warning" } as const;
  }
  if (item.stripeTrial) return { label: "Teste com cartão", tone: "success" } as const;
  return lookup(subscriptionStatuses, item.status, unknownStatus);
}

function itemKey(item: PlatformSubscriptionItem) {
  return `${item.stage}:${item.id}`;
}

function SubscriptionDetails({ item, onClose, opener, onResult, userId }: {
  userId: string;
  item: PlatformSubscriptionItem;
  onClose: () => void;
  opener: HTMLButtonElement;
  onResult: (notice: TrialNotice) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [section, setSection] = useState<"subscription" | "reminders" | "changes">("subscription");
  const local = item.stage === "registered" && !!item.trialManagement;
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const pending = item.stage === "pending";
  const invitation = item.invitationStatus ? lookup(invitations, item.invitationStatus, unknownStatus) : null;

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    closeButton.current?.focus();
    return () => {
      if (element.open) element.close();
      if (opener.isConnected) opener.focus();
    };
  }, [opener]);

  return <dialog ref={dialog} className={`modal-panel modal-panel-md ${styles.detailsDialog}`} aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); if (!saving) onClose(); }}>
    <header className="modal-header">
      <h2 id={titleId} className="modal-title">Detalhes da assinatura</h2>
      <button ref={closeButton} className="modal-close" type="button" aria-label="Fechar" disabled={saving} onClick={onClose}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
      </button>
    </header>
    <div className={`modal-body ${styles.detailsBody}`}>
      <div className={styles.detailsIdentity}>
        <span className={styles.detailsLabel}>{pending ? "Contato" : "Clínica"}</span>
        <strong>{(pending ? item.maskedEmail : item.clinicName) || "Não informado"}</strong>
      </div>
      {local && <div role="group" aria-label="Seções da assinatura" className={styles.detailSections}>
        <button type="button" disabled={saving} aria-pressed={section === "subscription"} onClick={() => setSection("subscription")}>Assinatura</button>
        <button type="button" disabled={saving} aria-pressed={section === "reminders"} onClick={() => setSection("reminders")}>Histórico de avisos</button>
        <button type="button" disabled={saving} aria-pressed={section === "changes"} onClick={() => setSection("changes")}>Histórico de prazos</button>
      </div>}
      {local && section === "changes" ? <TrialHistory key={item.id} subscriptionId={item.id} userId={userId}/> :
        local && section === "reminders" ? <TrialReminderHistory key={item.id} id={item.id} saving={saving} onSaving={setSaving}/> : <>
      <dl className={styles.detailsGrid}>
        <div><dt>Plano</dt><dd>{lookup(plans, item.plan, "Não informado")}</dd></div>
        <div><dt>Ciclo</dt><dd>{lookup(cycles, item.cycle, "Não informado")}</dd></div>
        <div><dt>Status da assinatura</dt><dd><Badge {...statusBadge(item)}/></dd></div>
        <div><dt>Etapa</dt><dd><Badge {...lookup(stages, item.stage, unknownStatus)}/></dd></div>
      </dl>
      <section className={styles.detailsHistory}>
        <div className={styles.detailsHistoryHeader}>
          <h3>{pending ? "Inscrição e convite" : "Cadastro e vigência"}</h3>
          <span>Horário de São Paulo</span>
        </div>
        <dl className={styles.milestones}>
          {pending ? <>
            <div><dt>Início da inscrição</dt><dd><DateValue value={item.signupCreatedAt} withTime/></dd></div>
            <div><dt>Contratação confirmada</dt><dd><DateValue value={item.recordedAt} withTime/></dd></div>
            <div><dt>Último envio bem-sucedido</dt><dd><DateValue value={item.invitationSentAt} withTime/></dd></div>
            <div><dt>Validade do convite</dt><dd><DateValue value={item.invitationExpiresAt} withTime/></dd></div>
            <div><dt>Status do convite</dt><dd>{invitation ? <Badge {...invitation}/> : <span className={styles.muted}>Não informado</span>}</dd></div>
          </> : <>
            <div><dt>Assinatura cadastrada</dt><dd><DateValue value={item.recordedAt} withTime/></dd></div>
            <div><dt>Vigência até</dt><dd><DateValue value={item.currentPeriodEnd} withTime/></dd></div>
            {item.cancelAtPeriodEnd && item.trialManagement?.action !== "reactivate" && <div><dt>Cancelamento</dt><dd><span className={styles.cancelNote}>Cancelamento agendado</span></dd></div>}
          </>}
        </dl>
      </section>
      <LocalTrialForm key={item.trialManagement?.revision} item={item} saving={saving} onSaving={setSaving} onResult={onResult}/>
      </>}
    </div>
  </dialog>;
}

function Row({ item, onDetails }: { item: PlatformSubscriptionItem; onDetails: (item: PlatformSubscriptionItem, opener: HTMLButtonElement) => void }) {
  const identityId = useId();
  const contactId = useId();
  const status = statusBadge(item);
  const stage = lookup(stages, item.stage, unknownStatus);
  const invitation = item.invitationStatus ? lookup(invitations, item.invitationStatus, unknownStatus) : null;
  return <tr role="row">
    <td role="cell" className={styles.clinicCell}>
      <span className={styles.mobileLabel} aria-hidden="true">Clínica / contato</span>
      <strong id={identityId}>{item.clinicName ?? (item.stage === "pending" ? "Cadastro pendente" : "Clínica não informada")}</strong>
      {item.stage === "pending" && item.maskedEmail && <span id={contactId} className={styles.contact}>{item.maskedEmail}</span>}
      <button type="button" className={styles.detailsButton} aria-haspopup="dialog" aria-describedby={item.stage === "pending" && item.maskedEmail ? `${identityId} ${contactId}` : identityId} onClick={event => onDetails(item, event.currentTarget)}>Ver detalhes<Chevron next/></button>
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
      {item.cancelAtPeriodEnd && item.trialManagement?.action !== "reactivate" && <span className={styles.cancelNote}>Cancelamento agendado</span>}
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

function SearchIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>;
}

function Metric({ label, value, tone = "neutral" }: { label: string; value?: number; tone?: Tone }) {
  return <div className={styles.metricCard}>
    <dt><span className={`${styles.metricDot} ${styles[tone]}`} aria-hidden="true"/>{label}</dt>
    <dd>{typeof value === "number" && Number.isFinite(value) ? value.toLocaleString("pt-BR")
      : <><span aria-hidden="true">—</span><span className={styles.srOnly}>Indisponível</span></>}</dd>
  </div>;
}

async function listSubscriptions(filter: FilterState, signal: AbortSignal) {
  const { stage, page, search, plan, status, cycle } = filter;
  const request = PlatformSubscriptionsService.listPlatformSubscriptions(
    stage === "all" ? undefined : stage, page, PAGE_SIZE,
    search || undefined, plan || undefined, status || undefined, cycle || undefined,
  );
  const cancel = () => request.cancel?.();
  if (signal.aborted) cancel();
  signal.addEventListener("abort", cancel, { once: true });
  try { return await request; }
  finally { signal.removeEventListener("abort", cancel); }
}

const deadlines = [
  [1, "Até 24 horas", "within24Hours"],
  [3, "Até 3 dias", "within3Days"],
  [7, "Até 7 dias", "within7Days"],
  [15, "Até 15 dias", "within15Days"],
  [30, "Até 30 dias", "within30Days"],
] as const;

type Deadline = typeof deadlines[number][0];

function DeadlineFilters({ days, data, select }: {
  days: Deadline;
  data?: ExpiringTrialsResponse;
  select: (days: Deadline) => void;
}) {
  return <section className={styles.metrics} aria-label="Testes por prazo de vencimento">
    <div className={styles.deadlines} role="group" aria-label="Filtrar por prazo">
      {deadlines.map(([value, label, key]) =>
        <button key={value} type="button" aria-pressed={days === value} onClick={() => select(value)}
          aria-label={data ? `${label}, ${data.summary[key]} ${data.summary[key] === 1 ? "teste" : "testes"}` : label}>
          <span>{label}</span>
          <strong>{data?.summary[key].toLocaleString("pt-BR") ?? "—"}</strong>
        </button>)}
    </div>
    <p className={styles.metricsHint}>Cada prazo inclui os mais curtos. Os totais consideram todas as páginas da busca.
      {data && <> Consulta em <DateValue value={data.checkedAt} withTime/> (São Paulo).</>}</p>
  </section>;
}

function RemainingTime({ end, checkedAt }: { end?: string | null; checkedAt: string }) {
  const hours = end ? (Date.parse(end) - Date.parse(checkedAt)) / 3600000 : NaN;
  if (!Number.isFinite(hours) || hours <= 0) return <span className={styles.muted}>Indisponível</span>;
  const label = hours < 1 ? "Menos de 1 hora" : hours === 1 ? "1 hora"
    : hours <= 24 ? Math.ceil(hours) + " horas" : Math.ceil(hours / 24) + " dias";
  return <Badge label={label} tone={hours <= 24 ? "danger" : hours <= 72 ? "warning" : "neutral"}/>;
}

function TrialRow({ item, checkedAt, onDetails, expired }: {
  expired: boolean;
  item: PlatformSubscriptionItem;
  checkedAt: string;
  onDetails: (item: PlatformSubscriptionItem, opener: HTMLButtonElement) => void;
}) {
  const identity = useId();
  return <tr role="row">
    <td role="cell" className={styles.clinicCell}>
      <strong id={identity}>{item.clinicName}</strong>
      {expired ? <span className={styles.muted}>Teste vencido</span> :
        <button type="button" className={styles.detailsButton} aria-haspopup="dialog" aria-describedby={identity}
          onClick={event => onDetails(item, event.currentTarget)}>Ver detalhes<Chevron next/></button>}
    </td>
    <td role="cell">
      <span className={styles.mobileLabel} aria-hidden="true">Plano</span>
      {lookup(plans, item.plan, "Não informado")}
      <span className={styles.muted}>{lookup(cycles, item.cycle, "Não informado")}</span>
    </td>
    <td role="cell">
      <span className={styles.mobileLabel} aria-hidden="true">Vencimento</span>
      <DateValue value={item.currentPeriodEnd} withTime/>
    </td>
    <td role="cell">
      {expired ? <button type="button" className="btn btn-brand-outline btn-sm" aria-haspopup="dialog" aria-describedby={identity}
        onClick={event => onDetails(item, event.currentTarget)}>
        {item.trialManagement?.action === "reactivate" ? "Reativar teste" : "Ver detalhes"}
      </button> : <>
        <span className={styles.mobileLabel} aria-hidden="true">Tempo restante</span>
        <RemainingTime end={item.currentPeriodEnd} checkedAt={checkedAt}/>
      </>}
    </td>
  </tr>;
}

export function PlatformSubscriptionsPanel({ userId }: { userId?: string }) {
  const [view, setView] = useState<"inventory" | "expiring" | "expired" | "changes">("inventory");
  const [days, setDays] = useState<Deadline>(30);
  const [expiredFilter, setExpiredFilter] = useState(defaultExpiredFilter);
  const expiring = view === "expiring";
  const expired = view === "expired";
  const [filter, setFilter] = useState<FilterState>({ stage: "all", page: 1, ...emptyFilters });
  const [searchDraft, setSearchDraft] = useState("");
  const client = useQueryClient();
  const [notice, setNotice] = useState<TrialNotice | null>(null);
  const [selection, setSelection] = useState<{ key: string; userId?: string; opener: HTMLButtonElement } | null>(null);
  const { stage, page, search, plan, status, cycle } = filter;
  const inventory = useQuery({
    queryKey: ["platform-subscriptions", userId, stage, page, search, plan, status, cycle],
    queryFn: ({ signal }) => listSubscriptions(filter, signal),
    enabled: !!userId && view === "inventory",
    retry: false,
  });
  const trials = useQuery({
    queryKey: ["platform-subscriptions", userId, "expiring-trials", days, search, page],
    queryFn: async ({ signal }) => {
      const request = PlatformSubscriptionsService.listExpiringTrials(days, search || undefined, page, PAGE_SIZE);
      const cancel = () => request.cancel?.();
      signal.addEventListener("abort", cancel, { once: true });
      try { return await request; }
      finally { signal.removeEventListener("abort", cancel); }
    },
    enabled: !!userId && expiring,
    refetchInterval: selection ? false : 60_000,
    refetchOnWindowFocus: !selection,
    retry: false,
  });
  const pastTrials = useQuery({
    queryKey: ["platform-subscriptions", userId, "expired-trials", expiredFilter, page],
    queryFn: async ({ signal }) => {
      const { period, from, to, search } = expiredFilter;
      const request = PlatformSubscriptionsService.listExpiredTrials(
        period === "custom" ? undefined : period, from || undefined, to || undefined, search || undefined, page, PAGE_SIZE,
      );
      const cancel = () => request.cancel?.();
      signal.addEventListener("abort", cancel, { once: true });
      try { return await request; }
      finally { signal.removeEventListener("abort", cancel); }
    },
    enabled: !!userId && expired,
    refetchInterval: selection ? false : 60_000,
    refetchOnWindowFocus: !selection,
    retry: false,
  });
  const trialData = expired ? pastTrials.data : expiring ? trials.data : undefined;
  const query = expired ? pastTrials : expiring ? trials : inventory;
  const data = query.data;
  const total = data?.totalCount;
  const summary = inventory.data?.summary;
  const items = data?.items ?? [];
  const selectedItem = selection?.userId === userId && selection
    ? items.find(item => itemKey(item) === selection.key) : undefined;
  if (selection && !selectedItem) setSelection(null);

  function showDetails(item: PlatformSubscriptionItem, opener: HTMLButtonElement) {
    setNotice(null);
    setSelection({ key: itemKey(item), userId, opener });
  }

  function finishTrialChange(result: TrialNotice) {
    setSelection(null);
    setNotice(result);
    if (expired && !result.error && page > 1 && items.length === 1)
      setFilter(current => ({ ...current, page: current.page - 1 }));
    void client.invalidateQueries({ queryKey: ["platform-subscriptions", userId] });
  }
  const pageCount = data ? Math.max(1, Math.ceil(data.totalCount / data.pageSize)) : undefined;
  const canPrev = page > 1 && !query.isFetching;
  const canNext = pageCount !== undefined && page < pageCount && !query.isFetching;
  const first = items.length && data ? (data.page - 1) * data.pageSize + 1 : 0;
  const end = first ? first + items.length - 1 : 0;
  const hasFilters = !!(searchDraft || search || plan || status || cycle || (expiring && days !== 30));
  const searchDisabled = stage === "pending";
  const searchChanged = searchDraft.trim() !== search;

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (searchDisabled) return;
    const value = searchDraft.trim();
    setSearchDraft(value);
    setFilter(current => ({ ...current, search: value, page: 1 }));
  }

  function selectStage(value: StageFilter) {
    if (value === "pending") setSearchDraft("");
    setFilter(current => ({ ...current, stage: value, search: value === "pending" ? "" : current.search, page: 1 }));
  }

  function switchView(next: typeof view) {
    if (view === next) return;
    setView(next);
    setDays(30);
    setExpiredFilter(defaultExpiredFilter);
    setSearchDraft("");
    setFilter({ stage: "all", page: 1, ...emptyFilters });
  }

  function clearFilters() {
    if (expiring) setDays(30);
    setSearchDraft("");
    setFilter(current => ({ ...current, ...emptyFilters, page: 1 }));
  }

  const views = <div className={styles.views} role="group" aria-label="Visão de assinaturas">
      <button type="button" aria-pressed={view === "inventory"} onClick={() => switchView("inventory")}>Visão geral</button>
      <button type="button" aria-pressed={expiring} onClick={() => switchView("expiring")}>Testes a vencer</button>
      <button type="button" aria-pressed={expired} onClick={() => switchView("expired")}>Testes vencidos</button>
      <button type="button" aria-pressed={view === "changes"} onClick={() => switchView("changes")}>Histórico de prazos</button>
    </div>;

  if (view === "changes") return <section className={styles.shell} aria-label="Acompanhamento de assinaturas">
    {views}
    {userId ? <TrialHistory key={userId} userId={userId}/> :
      <p className={styles.error} role="alert">Entre novamente para consultar o histórico.</p>}
  </section>;

  return <section className={styles.shell} aria-label="Acompanhamento de assinaturas">
    {views}
    {notice && <div className={styles.trialNotice} role={notice.error ? "alert" : "status"}>
      <span>{notice.message}</span>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNotice(null)}>Dispensar</button>
    </div>}
    {expired ? null : expiring ? <DeadlineFilters days={days} data={trials.data} select={value => {
      setDays(value);
      setFilter(current => ({ ...current, page: 1 }));
    }}/> : <section className={styles.metrics} aria-label="Indicadores filtrados" aria-busy={query.isFetching}>
      <dl className={styles.metricGrid} aria-live="polite">
        <Metric label="Total filtrado" value={total}/>
        <Metric label="Ativas" value={summary?.activeCount} tone="success"/>
        <Metric label="Aguardando cadastro" value={summary?.pendingRegistrationCount} tone="warning"/>
        <Metric label="Pendências de pagamento" value={summary?.paymentIssueCount} tone="danger"/>
      </dl>
      <p className={styles.metricsHint}>{data && !summary
        ? "Indicadores detalhados indisponíveis nesta versão do serviço. O total corresponde ao filtro atual."
        : "Os indicadores consideram todos os registros do filtro atual, em todas as páginas. Uma assinatura pode entrar em mais de um indicador."}</p>
    </section>}
    <div className={styles.controls}>
      <div className={styles.controlActions}>
        {expired ? <div className={styles.trialHeading}>
          <h2>Testes vencidos <span className={styles.expiredCount} aria-live="polite">{total !== undefined && `(${total.toLocaleString("pt-BR")})`}</span></h2>
          <p>Clínicas ativas, do vencimento mais recente ao mais antigo. A reativação exige confirmação e não gera cobrança.</p>
        </div> : expiring ? <div className={styles.trialHeading}>
          <h2>Próximos vencimentos</h2>
          <p>Testes de clínicas ativas, do vencimento mais próximo ao mais distante.</p>
        </div> : <fieldset className={styles.filters}>
          <legend className={styles.srOnly}>Filtrar por etapa do cadastro</legend>
          {filters.map(filterOption => <button type="button" key={filterOption.value}
            aria-pressed={stage === filterOption.value} className={stage === filterOption.value ? styles.filterActive : ""}
            onClick={() => selectStage(filterOption.value)}>
            {filterOption.label}
          </button>)}
        </fieldset>}
        <button className={`btn btn-brand-outline ${styles.refreshButton}`} type="button" disabled={!userId || query.isFetching} onClick={() => { void query.refetch({ cancelRefetch: false }); }}>
          <RefreshIcon/>{query.isFetching ? "Atualizando…" : "Atualizar"}
        </button>
      </div>
      {expired ? <ExpiredTrialFilters value={expiredFilter} onApply={next => {
        setExpiredFilter(next);
        setFilter(current => ({ ...current, page: 1 }));
      }}/> : <>
      <form className={expiring ? styles.trialForm : styles.filterForm} onSubmit={submitSearch} role="search" aria-label="Buscar e filtrar assinaturas">
        <div className={styles.searchField}>
          <label htmlFor="platform-subscription-search">Nome da clínica</label>
          <div className={styles.searchInputGroup}>
            <input id="platform-subscription-search" type="search" maxLength={100} value={searchDraft}
              disabled={searchDisabled} aria-describedby="platform-subscription-search-hint"
              placeholder="Buscar nome da clínica" onChange={event => setSearchDraft(event.target.value)}/>
            <button type="submit" disabled={searchDisabled} className={`btn btn-primary ${styles.searchButton}`}><SearchIcon/>Buscar</button>
          </div>
        </div>
        {!expiring && <><label className={styles.selectField}>Plano
          <select value={plan} onChange={event => setFilter(current => ({ ...current, plan: event.target.value as PlanFilter, page: 1 }))}>
            <option value="">Todos os planos</option>
            {Object.entries(plans).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className={styles.selectField}>Ciclo
          <select value={cycle} onChange={event => setFilter(current => ({ ...current, cycle: event.target.value as CycleFilter, page: 1 }))}>
            <option value="">Todos os ciclos</option>
            {Object.entries(cycles).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className={`${styles.selectField} ${styles.statusField}`}>Status
          <select value={status} onChange={event => setFilter(current => ({ ...current, status: event.target.value as StatusFilter, page: 1 }))}>
            <option value="">Todos os status</option>
            {Object.entries(subscriptionStatuses).map(([value, detail]) => <option key={value} value={value}>{detail.label}</option>)}
            <option value="unknown">Desconhecido</option>
          </select>
        </label></>}
        <button className={`btn btn-ghost ${styles.clearButton}`} type="button" disabled={!hasFilters} onClick={clearFilters}>Limpar filtros</button>
      </form>
      <p id="platform-subscription-search-hint" className={styles.filterHint} aria-live="polite">
        {searchDisabled ? "A busca por nome está indisponível porque o cadastro da clínica ainda não foi concluído." : "A busca considera somente o nome da clínica."}
        {!searchDisabled && searchChanged && <> {search ? `Busca aplicada: ${search}.` : "Nenhuma busca aplicada."} Envie para atualizar os resultados.</>}
        {expiring ? " Limpar filtros volta ao prazo de 30 dias." : " Limpar filtros preserva a etapa selecionada."}
      </p>
      </>}
    </div>

    {!userId && <p className={styles.error} role="alert">Não foi possível identificar a sessão atual. Entre novamente para consultar as assinaturas.</p>}
    {query.isError && <p className={styles.error} role="alert">
      {data ? "Não foi possível atualizar as assinaturas. O último resultado carregado continua disponível." : "Não foi possível carregar as assinaturas. Tente atualizar novamente."}
    </p>}

    <div className={styles.results} aria-busy={query.isFetching}>
      {userId && query.isPending && <p className={styles.empty} role="status">Carregando assinaturas…</p>}
      {data && !items.length && <div className={styles.empty}>
        <strong>{expired ? "Nenhum teste vencido neste período" : expiring ? "Nenhum teste a vencer neste prazo" : "Nenhuma assinatura encontrada"}</strong>
        <p>{page > 1 ? "Não há registros nesta página. Volte à página anterior." : "Ainda não há registros para o filtro selecionado."}</p>
      </div>}
      {items.length > 0 && trialData && <table className={`${styles.table} ${styles.trialTable}`} role="table">
        <caption className={styles.srOnly}>{expired ? "Testes vencidos" : "Testes a vencer"} no horário de São Paulo</caption>
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col" role="columnheader">Clínica</th>
            <th scope="col" role="columnheader">Plano</th>
            <th scope="col" role="columnheader" aria-sort={expired ? "descending" : "ascending"}>Vencimento (São Paulo)</th>
            <th scope="col" role="columnheader">{expired ? "Ação" : "Tempo restante"}</th>
          </tr>
        </thead>
        <tbody role="rowgroup">{trialData.items.map(item =>
          <TrialRow key={item.id} item={item} expired={expired} checkedAt={trialData.checkedAt} onDetails={showDetails}/>)}</tbody>
      </table>}
      {items.length > 0 && view === "inventory" && <table className={styles.table} role="table">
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
        <tbody role="rowgroup">{items.map(item => <Row key={itemKey(item)} item={item} onDetails={showDetails}/>)}</tbody>
      </table>}
      <footer className={styles.pagination}>
        <span aria-live="polite">{total !== undefined && items.length ? `Mostrando ${first}–${end} de ${total.toLocaleString("pt-BR")}` : total === 0 ? "0 registros" : ""}</span>
        <nav className={styles.pageActions} aria-label="Paginação das assinaturas">
          <button type="button" disabled={!canPrev} onClick={() => setFilter(current => ({ ...current, page: current.page - 1 }))}><Chevron/>Anterior</button>
          <span aria-live="polite">Página {page}{pageCount !== undefined && page <= pageCount ? ` de ${pageCount}` : ""}</span>
          <button type="button" disabled={!canNext} onClick={() => setFilter(current => ({ ...current, page: current.page + 1 }))}>Próxima<Chevron next/></button>
        </nav>
      </footer>
    </div>
    {userId && selection && selectedItem && <SubscriptionDetails userId={userId} item={selectedItem} opener={selection.opener} onResult={finishTrialChange} onClose={() => setSelection(null)}/>}
  </section>;
}
