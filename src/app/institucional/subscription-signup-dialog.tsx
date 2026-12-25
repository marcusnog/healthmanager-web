"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { startSubscriptionSignup, navigateToStripe, SubscriptionRequestError, type BillingMode } from "@/services/subscriptions-api";
import { amountLabel, daysLabel, firstChargeDate } from "@/lib/trial-offer";
import { SubscriptionSignupRequest } from "@/generated";
import type catalog from "./plan-catalog.json";
import { Icon } from "./institutional-icons";
import { getSignupAttemptId } from "./signup-attempt";
import styles from "./institutional.module.css";

type PlanId = keyof typeof catalog.plans;
type BillingCycle = "monthly" | "annual";

const signupSchema = z.object({
  adminEmail: z.string().trim().email("Informe um e-mail válido.").max(254, "Use até 254 caracteres."),
});
type SignupValues = z.infer<typeof signupSchema>;
const signupPlans: Record<PlanId, SubscriptionSignupRequest.plan> = {
  essencial: SubscriptionSignupRequest.plan.ESSENCIAL,
  profissional: SubscriptionSignupRequest.plan.PROFISSIONAL,
  clinica: SubscriptionSignupRequest.plan.CLINICA,
};

export function SubscriptionSignupDialog({ mode, offerTrialDays, plan, planName, cycle, amountCents, priceLabel, onClose }: {
  mode: BillingMode; offerTrialDays: number; plan: PlanId; planName: string; cycle: BillingCycle; amountCents: number; priceLabel: string; onClose: () => void;
}) {
  const live = mode === "live";
  const dialog = useRef<HTMLDialogElement>(null);
  const [requestError, setRequestError] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { adminEmail: "" },
  });
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);
  const [openedAt] = useState(() => Date.now());
  // Condição informada pela API para o e-mail digitado; nula é a oferta pública.
  const [changed, setChanged] = useState<{ days: number } | null>(null);
  const changedNotice = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (changed) changedNotice.current?.focus(); }, [changed]);
  const trialDays = changed ? changed.days : offerTrialDays;
  const trial = trialDays > 0;
  const amount = amountLabel(amountCents);
  const total = cycle === "annual" ? `${amount} (total de 12 meses)` : amount;
  const emailField = register("adminEmail", { onChange: () => { setChanged(null); setRequestError(""); } });

  const submit = handleSubmit(async values => {
    setRequestError("");
    try {
      const checkoutUrl = await startSubscriptionSignup({
        adminEmail: values.adminEmail,
        plan: signupPlans[plan],
        cycle: cycle === "annual" ? SubscriptionSignupRequest.cycle.ANNUAL : SubscriptionSignupRequest.cycle.MONTHLY,
        attemptId: getSignupAttemptId(),
        expectedAmountCents: amountCents,
        expectedTrialDays: trialDays,
      }, mode);
      navigateToStripe(checkoutUrl);
    } catch (error) {
      // Nunca reenviar sozinho: a nova condição aparece na tela e exige outro clique.
      if (error instanceof SubscriptionRequestError && error.code === "trial_changed") {
        setChanged({ days: error.trialDays });
        return;
      }
      setRequestError(error instanceof Error ? error.message : "Não foi possível iniciar o checkout.");
    }
  });

  function close() {
    if (!isSubmitting) onClose();
  }
  return <dialog ref={dialog} className={styles.signupDialog} aria-labelledby="signup-title" onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (event.target === dialog.current) close(); }}>
    <div className={styles.signupInner}>
      <div className={styles.dialogHeading}>
        <div><h2 id="signup-title">Assinar {planName}</h2><p>{trial
          ? live
            ? "Informe seu e-mail para receber o convite após a confirmação do cartão."
            : "Ambiente de teste da Stripe, sem cobrança real. Informe seu e-mail para receber o convite."
          : live
            ? "Informe seu e-mail para receber o convite após a confirmação do pagamento."
            : "Teste sem cobrança real. Informe seu e-mail para receber o convite."}</p></div>
        <button type="button" aria-label="Fechar cadastro" onClick={close} disabled={isSubmitting}><Icon name="close" size={24}/></button>
      </div>
      <div className={styles.signupPrice}><span>{planName} · {cycle === "annual" ? "Anual" : "Mensal"}</span><strong>{priceLabel}</strong></div>
      <div aria-live="polite">
        {changed && <p ref={changedNotice} tabIndex={-1} className={styles.trialAlert}>{trial
          ? `As condições mudaram: este cadastro tem teste gratuito de ${daysLabel(trialDays)}. Confira e confirme novamente.`
          : live
            ? `O teste gratuito não está disponível para este cadastro. Se continuar, ${total} será cobrado hoje.`
            : `O teste gratuito não está disponível para este cadastro. Se continuar, o pagamento de teste de ${total} é feito hoje, sem cobrança real.`}</p>}
        {trial && <div className={styles.trialSummary}>
          <p><strong>Hoje: {amountLabel(0)}</strong></p>
          <p>{live ? "Primeira cobrança" : "Primeira cobrança simulada"}: {total} em {firstChargeDate(trialDays, openedAt)}, se você confirmar o cartão hoje.</p>
          <p>{live
            ? `Depois, a cobrança se repete a cada ${cycle === "annual" ? "ano" : "mês"} até o cancelamento. Cancele antes dessa data para não pagar.`
            : `Depois, a simulação se repete a cada ${cycle === "annual" ? "ano" : "mês"} até o cancelamento. Nenhuma cobrança real é feita.`}</p>
        </div>}
      </div>
      <form className={styles.signupForm} method="post" noValidate onSubmit={submit}>
        <label>E-mail do administrador<input type="email" autoComplete="email" placeholder="seu@email.com" {...emailField} readOnly={isSubmitting} aria-invalid={!!errors.adminEmail}/>{errors.adminEmail && <small role="alert">{errors.adminEmail.message}</small>}</label>
        {requestError && <p className={styles.signupError} role="alert">{requestError}</p>}
        {(requestError || changed) && <Link href="/institucional/cadastro" className={styles.signupRecovery}>{trial ? "Já confirmou o cartão?" : "Já pagou?"} Recupere o convite <Icon name="arrow" size={16}/></Link>}
        <p className={styles.signupNote}>Use o e-mail que ficará associado à sua conta. Assim que a Stripe confirmar o {trial ? "cartão" : "pagamento"}, enviaremos a este e-mail um link para cadastrar a clínica.</p>
        {live && !trial && <p className={styles.signupNote}>Cobrança real no cartão, renovada automaticamente até o cancelamento.</p>}
        <button className={styles.primary} type="submit" disabled={isSubmitting}>{isSubmitting ? "Preparando checkout…"
          : trial ? "Começar teste grátis"
          : changed ? live ? `Continuar e pagar ${amount} hoje` : `Continuar para pagamento de teste de ${amount}`
          : live ? "Continuar para pagamento" : "Continuar para pagamento de teste"} <Icon name="arrow" size={18}/></button>
      </form>
      <p className={styles.signupSecurityNote}>{trial ? `Próxima etapa: checkout seguro da Stripe${live ? "" : " em ambiente de teste"}, com cadastro do cartão.`
        : live ? "Checkout seguro da Stripe." : "Checkout seguro da Stripe em ambiente de teste."}</p>
    </div>
  </dialog>;
}
