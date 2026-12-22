"use client";

import { useQuery } from "@tanstack/react-query";
import catalog from "@/app/institucional/plan-catalog.json";
import type { CurrentSubscriptionResponse } from "@/generated";
import { SubscriptionsService } from "@/services/api";
import styles from "./clinic-subscription-panel.module.css";

const statuses = {
  active: { label: "Ativa", tone: "success" },
  trialing: { label: "Em período de teste", tone: "success" },
  past_due: { label: "Pagamento pendente", tone: "warning" },
  canceled: { label: "Cancelada", tone: "neutral" },
  unpaid: { label: "Não paga", tone: "warning" },
  incomplete: { label: "Aguardando confirmação", tone: "warning" },
  incomplete_expired: { label: "Checkout expirado", tone: "neutral" },
  paused: { label: "Pausada", tone: "warning" },
} as const;

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "long", timeZone: "America/Sao_Paulo",
});

function statusInfo(status: string) {
  return Object.hasOwn(statuses, status)
    ? statuses[status as keyof typeof statuses]
    : { label: "Desconhecido", tone: "neutral" };
}

function SubscriptionDetails({ subscription, checkedAt }: {
  subscription: CurrentSubscriptionResponse;
  checkedAt: number;
}) {
  const plan = subscription.plan && Object.hasOwn(catalog.plans, subscription.plan)
    ? catalog.plans[subscription.plan as keyof typeof catalog.plans]
    : undefined;
  const cycle = subscription.cycle === "annual" ? "Anual" : subscription.cycle === "monthly" ? "Mensal" : null;
  const cents = cycle && plan ? (subscription.cycle === "annual" ? plan.annualCents : plan.monthlyCents) : null;
  const periodEnd = subscription.currentPeriodEnd ? new Date(subscription.currentPeriodEnd) : null;
  const validEnd = periodEnd && Number.isFinite(periodEnd.getTime()) ? periodEnd : null;
  const renewal = subscription.status === "active" && subscription.cancelAtPeriodEnd === false &&
    validEnd && validEnd.getTime() > checkedAt;
  const status = statusInfo(subscription.status);
  const trialing = subscription.status === "trialing";
  const scheduledCancellation = subscription.cancelAtPeriodEnd === true && subscription.status !== "canceled" && !trialing;

  return <article className={styles.card}>
    <header className={styles.cardHeader}>
      <div>
        <p className={styles.label}>{trialing ? "Plano em teste" : "Plano contratado"}</p>
        <h2 className={styles.plan}>{plan?.name ?? "Não informado"}</h2>
      </div>
      <div className={styles.status}>
        <span className={styles.label}>Status da assinatura</span>
        <span className={styles[status.tone]}>{status.label}</span>
      </div>
    </header>
    <dl className={styles.details}>
      <div>
        <dt>Valor do plano</dt>
        <dd><span className={styles.price}>{cents !== null ? currency.format(cents / 100) : "Não informado"}</span>
        {cycle && <p className={styles.muted}>{subscription.cycle === "annual" ? "Total de 12 meses" : "Por mês"}</p>}
        <p className={styles.muted}>Valor ilustrativo do catálogo</p></dd>
      </div>
      <div>
        <dt>{trialing ? "Ciclo de referência" : "Ciclo contratado"}</dt>
        <dd>{cycle ?? "Não informado"}</dd>
      </div>
      <div>
        <dt>{trialing ? "Fim do teste" : renewal ? "Próxima renovação" : "Fim do período informado"}</dt>
        <dd>{validEnd
          ? <time dateTime={validEnd.toISOString()}>{dateFormat.format(validEnd)}</time>
          : "Não informado"}
        {!renewal && <p className={styles.muted}>{trialing ? "Sem renovação automática do teste" : "Sem renovação confirmada"}</p>}</dd>
      </div>
    </dl>
    {scheduledCancellation && <div className={styles.notice} role="status">
      <strong>Cancelamento programado para o fim do período.</strong>
    </div>}
  </article>;
}

export function ClinicSubscriptionPanel({ clinicId }: { clinicId?: string }) {
  const query = useQuery({
    queryKey: ["clinic-subscription", clinicId],
    queryFn: () => SubscriptionsService.subscriptionCurrent(),
    enabled: Boolean(clinicId),
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });

  const unavailable = query.error && typeof query.error === "object" &&
    "status" in query.error && query.error.status === 404;

  return <section className={styles.shell} aria-label="Minha assinatura">
    <aside className={styles.sandbox}>
      <strong>Cobranças desativadas</strong>
      <span>{query.data?.portalAvailable === true ? "Assinatura simulada. Nenhuma cobrança real é realizada." : "Nenhuma cobrança real é realizada."}</span>
    </aside>
    {!clinicId ? <div className={styles.card} role="alert">
      Não foi possível identificar a clínica da sessão. Entre novamente para consultar a assinatura.
    </div> : query.isPending ? <div className={styles.card} role="status">Carregando assinatura…</div>
      : query.isError ? <div className={styles.card}>
        <p role="alert">{unavailable
          ? "A consulta de assinatura está indisponível neste ambiente."
          : "Não foi possível consultar a assinatura. Confira sua conexão e tente novamente."}</p>
        <button type="button" className="btn btn-ghost mt-4" disabled={query.isFetching} onClick={() => void query.refetch()}>Tentar novamente</button>
      </div> : query.data.status === "none" ? <div className={styles.card}>
        <h2>Nenhuma assinatura vinculada</h2>
        <p className={styles.muted}>Esta clínica ainda não possui um plano vinculado.</p>
      </div> : <SubscriptionDetails subscription={query.data} checkedAt={query.dataUpdatedAt} />}
  </section>;
}
