"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import catalog from "@/app/institucional/plan-catalog.json";
import type { CurrentSubscriptionResponse } from "@/generated";
import type { SubscriptionCheckoutRequest } from "@/generated/models/SubscriptionCheckoutRequest";
import { ClinicCheckoutForm } from "./clinic-checkout-form";
import { SubscriptionsService } from "@/services/api";
import { billingMode, navigateToStripe, subscriptionAvailability, validateCheckoutUrl, validatePortalUrl, type BillingMode } from "@/services/subscriptions-api";
import { normalizeTrialDays } from "@/lib/trial-offer";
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

type Action = "portal" | "sync" | "checkout";

const actionErrors: Record<number, string> = {
  403: "Você não tem permissão para esta ação. Entre com o usuário administrador da clínica.",
  404: "A gestão da assinatura não está disponível neste ambiente.",
  409: "A assinatura foi alterada ao mesmo tempo. Recarregamos o status; confira e tente novamente.",
  429: "Muitas tentativas em pouco tempo. Aguarde um instante e tente novamente.",
  502: "A Stripe não respondeu corretamente. Tente novamente em alguns minutos.",
  504: "A Stripe demorou para responder. Tente novamente em instantes.",
};

const checkoutErrors: Record<number, string> = {
  ...actionErrors,
  400: "Não foi possível iniciar o pagamento. Confira o plano e o ciclo. Neste ambiente de teste, apenas e-mails autorizados podem contratar.",
  404: "A contratação não está disponível neste ambiente.",
  409: "Não foi possível iniciar o pagamento: a assinatura mudou ou há um pagamento em andamento. Recarregamos os dados; confira antes de tentar novamente.",
};

const liveCheckoutErrors: Record<number, string> = {
  ...checkoutErrors,
  400: "Não foi possível iniciar o pagamento. Confira o plano e o ciclo e tente novamente.",
  404: "A contratação não está disponível no momento. Recarregue a página.",
};

// Única mensagem da API repassada na contratação: o valor exibido ficou desatualizado.
const priceChanged = "O valor do plano foi atualizado. Recarregue a página.";

const fallbackErrors: Record<Action, string> = {
  portal: "Não foi possível abrir a página segura da Stripe. Tente novamente.",
  checkout: "Não foi possível abrir a página segura da Stripe. Tente novamente.",
  sync: "Não foi possível atualizar o status. Tente novamente.",
};

const errorStatus = (error: unknown) =>
  error && typeof error === "object" && "status" in error ? Number(error.status) : 0;

const errorBody = (error: unknown) =>
  (error as { body?: { detail?: unknown; code?: unknown; trialDays?: unknown } } | null)?.body;

const trialChangedMessage = (days: number) => days > 0
  ? "As condições desta contratação mudaram. Confira o teste gratuito e a data da primeira cobrança antes de continuar."
  : "As condições desta contratação mudaram. Confira o valor cobrado hoje antes de continuar.";

const errorMessage = (kind: Action, status: number, mode?: BillingMode) =>
  (kind !== "checkout" ? actionErrors : mode === "live" ? liveCheckoutErrors : checkoutErrors)[status] ?? fallbackErrors[kind];

const isCheckoutReturn = () => new URLSearchParams(window.location.search).get("checkout") === "retorno";

// Estado próprio, e não useMutation: o bloqueio de acesso limpa o cache de mutações
// e o sync do retorno começa na montagem do painel.
function useSubscriptionActions(clinicId: string | undefined) {
  const client = useQueryClient();
  // O estado só chega à tela no próximo ciclo; a trava cobre o clique duplo.
  const busy = useRef(false);
  const [pending, setPending] = useState<Action | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [changed, setChanged] = useState<{ message: string } | null>(null);

  const run = useCallback(async (kind: Action, request?: SubscriptionCheckoutRequest, returning = false, mode?: BillingMode) => {
    if (busy.current) return;
    busy.current = true;
    setPending(kind);
    setFailure(null);
    setChanged(null);
    const key = ["clinic-subscription", clinicId];
    const reload = () => {
      void client.invalidateQueries({ queryKey: key });
      void client.invalidateQueries({ queryKey: ["clinic-access"] });
    };
    try {
      if (kind === "portal") {
        const { url } = await SubscriptionsService.subscriptionPortal();
        navigateToStripe(validatePortalUrl(url));
      } else if (kind === "checkout") {
        const { checkoutUrl } = await SubscriptionsService.subscriptionCheckout(request!);
        navigateToStripe(validateCheckoutUrl(checkoutUrl, mode));
      } else {
        const subscription = await SubscriptionsService.subscriptionSync();
        // Uma consulta ainda em andamento não pode sobrescrever o resultado.
        await client.cancelQueries({ queryKey: key });
        client.setQueryData(key, subscription);
        void client.invalidateQueries({ queryKey: ["clinic-access"] });
      }
    } catch (error) {
      const status = errorStatus(error);
      const body = errorBody(error);
      if (kind === "checkout" && status === 409 && body?.code === "trial_changed") {
        // A tela passa a mostrar a condição aplicada; só um novo clique a envia.
        const trialDays = normalizeTrialDays(body.trialDays);
        await client.cancelQueries({ queryKey: key });
        client.setQueryData<CurrentSubscriptionResponse>(key, current => current && { ...current, trialDays });
        setChanged({ message: trialChangedMessage(trialDays) });
      } else {
        setFailure(kind === "checkout" && body?.detail === priceChanged ? priceChanged : errorMessage(kind, status, mode));
      }
      if (status === 409 || returning) reload();
    } finally {
      busy.current = false;
      setPending(null);
    }
  }, [client, clinicId]);

  return { pending, failure, changed, run };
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
  const trialing = subscription.status === "trialing";
  const trialEnded = trialing && validEnd !== null && validEnd.getTime() <= checkedAt;
  // Teste com cartão (Stripe) cobra ao fim; o teste local nunca cobra.
  const cardTrial = trialing && subscription.stripeTrial === true;
  const live = billingMode(subscription.mode) === "live";
  const status = trialEnded ? { label: "Teste encerrado", tone: "neutral" } as const
    : cardTrial ? { label: "Teste gratuito", tone: "success" } as const : statusInfo(subscription.status);
  const endDate = validEnd ? dateFormat.format(validEnd) : null;
  const charge = cents !== null ? currency.format(cents / 100) : "O valor do plano";
  const pastDue = subscription.status === "past_due" && billingMode(subscription.mode) !== undefined && subscription.portalAvailable === true;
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
        {billingMode(subscription.mode) !== "live" && <p className={styles.muted}>Valor ilustrativo do catálogo</p>}</dd>
      </div>
      <div>
        <dt>{trialing && !cardTrial ? "Ciclo de referência" : "Ciclo contratado"}</dt>
        <dd>{cycle ?? "Não informado"}</dd>
      </div>
      <div>
        <dt>{cardTrial && !subscription.cancelAtPeriodEnd ? "Primeira cobrança" : trialing ? "Fim do teste" : renewal ? "Próxima renovação" : "Fim do período informado"}</dt>
        <dd>{validEnd
          ? <time dateTime={validEnd.toISOString()}>{dateFormat.format(validEnd)}</time>
          : "Não informado"}
        {!renewal && !cardTrial && <p className={styles.muted}>{trialing ? "Sem renovação automática do teste" : "Sem renovação confirmada"}</p>}</dd>
      </div>
    </dl>
    {cardTrial && <div className={styles.notice} role="status">
      {subscription.cancelAtPeriodEnd
        ? <strong>Teste cancelado. Nada será cobrado{endDate && ` e o acesso termina em ${endDate}`}.</strong>
        : trialEnded ? <strong>O teste terminou. Use Atualizar status para conferir a cobrança.</strong>
        : <>
          <strong>{live
            ? `${charge} será cobrado no cartão${endDate ? ` em ${endDate}` : " ao fim do teste"}.`
            : `Cobrança simulada: ${charge}${endDate ? ` em ${endDate}` : " ao fim do teste"}. Nenhuma cobrança real é feita.`}</strong>
          <p>{live ? "Para não pagar, cancele antes em Gerenciar assinatura." : "Para encerrar antes, cancele em Gerenciar assinatura."}</p>
        </>}
    </div>}
    {pastDue && <div className={styles.notice} role="status">
      <strong>Não conseguimos confirmar o pagamento. Abra Gerenciar assinatura para pagar ou confirmar a fatura.</strong>
    </div>}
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
  const { pending, failure, changed, run } = useSubscriptionActions(clinicId);
  const [returned] = useState(isCheckoutReturn);

  useEffect(() => {
    if (!clinicId || !isCheckoutReturn()) return;
    // Limpar antes de sincronizar impede repetir em remontagens e no StrictMode.
    const url = new URL(window.location.href);
    url.searchParams.delete("checkout");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    void run("sync", undefined, true);
  }, [clinicId, run]);

  const unavailable = query.error && typeof query.error === "object" &&
    "status" in query.error && query.error.status === 404;
  const data = clinicId && query.isSuccess ? query.data : undefined;
  const mode = billingMode(data?.mode);
  const portal = data?.portalAvailable === true;
  const cardTrial = data?.status === "trialing" && data.stripeTrial === true;
  const checkout = mode !== undefined && data?.checkoutAvailable === true && !cardTrial;
  const trialOffer = checkout && normalizeTrialDays(data?.trialDays) > 0;
  const awaiting = data?.checkoutPending === true;
  // Só quem precisaria contratar consulta se as vendas estão pausadas.
  const needsPlan = mode !== undefined && !checkout && !cardTrial &&
    (data?.status === "canceled" || data?.status === "incomplete_expired" || data?.status === "trialing");
  const sales = useQuery({
    // Sob o prefixo do painel, que o bloqueio de acesso preserva no cache.
    queryKey: ["clinic-subscription", "sales"],
    queryFn: ({ signal }) => subscriptionAvailability(signal),
    enabled: needsPlan,
    retry: false,
    staleTime: 0,
  });
  const paused = needsPlan && sales.data?.mode !== undefined && !sales.data.enabled;
  const busy = pending !== null;

  return <section className={styles.shell} aria-label="Minha assinatura">
    {/* Sem resposta da API o modo é desconhecido, e a faixa não pode afirmar que não há cobrança. */}
    {data && mode !== "live" && <aside className={styles.sandbox}>
      <strong>{mode || awaiting ? "Ambiente de teste" : "Cobranças desativadas"}</strong>
      <span>{portal ? "Assinatura simulada. Nenhuma cobrança real é realizada." : "Nenhuma cobrança real é realizada."}</span>
    </aside>}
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
    <div className={styles.live} aria-live="polite">
      {returned && pending === "sync" ? <p className={styles.pending}>{trialOffer || cardTrial ? "Verificando a contratação…" : "Verificando o pagamento…"}</p>
        : returned && awaiting ? <p className={styles.pending}>
          <strong>{trialOffer ? "Contratação ainda em confirmação" : "Pagamento ainda em confirmação"}</strong>
          Aguarde um instante e use Atualizar status.
        </p> : awaiting && <p className={styles.pending}>
          {trialOffer
            ? "Há uma contratação iniciada e ainda não confirmada. Se você já cadastrou o cartão, use Atualizar status."
            : "Há um pagamento iniciado e ainda não confirmado. Se você já pagou, use Atualizar status."}
          {checkout && (trialOffer ? " Para concluir, escolha o plano e continue." : " Para concluir o pagamento, escolha o plano e continue.")}
        </p>}
    </div>
    {data && (portal || checkout || awaiting || paused || failure) && <div className={styles.card}>
      {paused && <p className={styles.guidance} role="status">Novas contratações estão pausadas.</p>}
      {portal && data.status === "canceled" && <p className={styles.guidance}>{checkout
        ? "O portal não reativa uma assinatura cancelada. Para retomar o acesso, contrate um plano abaixo."
        : "O portal não reativa uma assinatura cancelada. Para retomar o acesso, fale com a administração da plataforma."}</p>}
      {portal && data.status === "unpaid" && <p className={styles.guidance}>Verifique as faturas no portal em Gerenciar assinatura e depois atualize o status.</p>}
      {checkout && <ClinicCheckoutForm mode={mode} subscription={data} checkedAt={query.dataUpdatedAt} disabled={busy}
        submitting={pending === "checkout"} changed={changed} onSubmit={request => void run("checkout", request, false, mode)} />}
      {(portal || awaiting) && <div className={styles.actions}>
        {portal && <button type="button" className={`btn ${checkout ? "btn-ghost" : "btn-primary"}`} disabled={busy} onClick={() => void run("portal")}>Gerenciar assinatura</button>}
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void run("sync")}>Atualizar status</button>
      </div>}
      {failure && <p className={styles.actionError} role="alert">{failure}</p>}
    </div>}
  </section>;
}
