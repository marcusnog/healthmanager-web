import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import catalog from "@/app/institucional/plan-catalog.json";
import type { CurrentSubscriptionResponse } from "@/generated";
import { SubscriptionCheckoutRequest } from "@/generated/models/SubscriptionCheckoutRequest";
import type { BillingMode } from "@/services/subscriptions-api";
import { amountLabel, daysLabel, firstChargeDate, normalizeTrialDays } from "@/lib/trial-offer";
import styles from "./clinic-subscription-panel.module.css";

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "long", timeZone: "America/Sao_Paulo",
});

type Plan = keyof typeof catalog.plans;

export function ClinicCheckoutForm({ mode, subscription, checkedAt, disabled, submitting, changed, onSubmit }: {
  mode: BillingMode;
  subscription: CurrentSubscriptionResponse;
  checkedAt: number;
  disabled: boolean;
  submitting: boolean;
  /** Preenchido quando a API recusou a condição exibida; cada recusa é um objeto novo. */
  changed: { message: string } | null;
  onSubmit: (request: SubscriptionCheckoutRequest) => void;
}) {
  const id = useId();
  const [plan, setPlan] = useState<Plan>(() => subscription.plan && Object.hasOwn(catalog.plans, subscription.plan)
    ? subscription.plan as Plan : "essencial");
  const [cycle, setCycle] = useState(subscription.cycle === "annual" ? "annual" : "monthly");
  const annual = cycle === "annual";
  const cents = annual ? catalog.plans[plan].annualCents : catalog.plans[plan].monthlyCents;
  const end = subscription.currentPeriodEnd ? Date.parse(subscription.currentPeriodEnd) : NaN;
  const remaining = subscription.status === "trialing" && end > checkedAt;
  const live = mode === "live";
  const trialDays = normalizeTrialDays(subscription.trialDays);
  const trial = trialDays > 0;
  // Zero informado pela API é diferente de ausente: não há direito ao teste.
  const noTrial = subscription.trialDays === 0;
  const changedNotice = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (changed) changedNotice.current?.focus(); }, [changed]);

  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit({ plan: plan as SubscriptionCheckoutRequest.plan, cycle: cycle as SubscriptionCheckoutRequest.cycle, expectedAmountCents: cents, expectedTrialDays: trialDays });
  }

  return <form className={styles.checkout} aria-labelledby={`${id}-title`} onSubmit={submit}>
    <h2 id={`${id}-title`}>Contratar um plano</h2>
    <div className={styles.fields}>
      <div>
        <label className="field-label" htmlFor={`${id}-plan`}>Plano</label>
        <select id={`${id}-plan`} className="field-input" value={plan} disabled={disabled}
          onChange={event => setPlan(event.target.value as Plan)}>
          {Object.entries(catalog.plans).map(([key, item]) => <option key={key} value={key}>{item.name}</option>)}
        </select>
      </div>
      <div>
        <label className="field-label" htmlFor={`${id}-cycle`}>Ciclo</label>
        <select id={`${id}-cycle`} className="field-input" value={cycle} disabled={disabled}
          onChange={event => setCycle(event.target.value)}>
          <option value="monthly">Mensal</option>
          <option value="annual">Anual</option>
        </select>
      </div>
    </div>
    <div aria-live="polite">
      {changed && <p ref={changedNotice} tabIndex={-1} className={styles.changed}>{changed.message}</p>}
      {trial ? <p className={styles.total}>
        Total cobrado hoje: <strong>{amountLabel(0)}</strong>
        <span>{live ? "Primeira cobrança" : "Primeira cobrança simulada"}: {amountLabel(cents)}{annual && " (total de 12 meses)"} em {firstChargeDate(trialDays, checkedAt)}, se você confirmar o cartão hoje.</span>
      </p> : <p className={styles.total}>
        {noTrial ? "Total cobrado hoje: " : "Total cobrado agora: "}<strong>{currency.format(cents / 100)}</strong>
        <span>{annual ? "Total de 12 meses, em uma única cobrança anual." : "Valor de 1 mês, cobrado mensalmente."}</span>
      </p>}
    </div>
    {trial ? <p className={styles.guidance}>Teste gratuito de {daysLabel(trialDays)}, com cartão obrigatório, cadastrado no checkout seguro da Stripe.
      {remaining && " Os dias restantes do teste atual não serão somados."}</p>
      : <p className={styles.guidance}>{noTrial && "Esta contratação não inclui teste gratuito. "}A cobrança é feita agora e o plano começa após a confirmação.
      {remaining && ` Os dias restantes do teste, até ${dateFormat.format(end)}, não serão somados.`}</p>}
    <p className={styles.muted}>{trial
      ? live
        ? "A cobrança é automática ao fim do teste e renovada até o cancelamento. Cancele antes dessa data para não pagar."
        : "Ambiente de teste da Stripe. Não há cobrança real."
      : live
        ? "Cobrança real no cartão, renovada automaticamente até o cancelamento."
        : "Ambiente de teste da Stripe. Não há cobrança real."}</p>
    <button type="submit" className="btn btn-primary" disabled={disabled}>
      {submitting ? trial ? "Abrindo checkout…" : "Abrindo pagamento…"
        : trial ? "Começar teste grátis"
        : changed ? live ? `Continuar e pagar ${amountLabel(cents)} hoje` : `Continuar para pagamento de teste de ${amountLabel(cents)}`
        : "Ir para o pagamento"}
    </button>
  </form>;
}
