"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { startSubscriptionSignup, navigateToStripe } from "@/services/subscriptions-api";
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

export function SubscriptionSignupDialog({ plan, planName, cycle, priceLabel, onClose }: {
  plan: PlanId; planName: string; cycle: BillingCycle; priceLabel: string; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [requestError, setRequestError] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { adminEmail: "" },
  });
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);

  const submit = handleSubmit(async values => {
    setRequestError("");
    try {
      const checkoutUrl = await startSubscriptionSignup({
        adminEmail: values.adminEmail,
        plan: signupPlans[plan],
        cycle: cycle === "annual" ? SubscriptionSignupRequest.cycle.ANNUAL : SubscriptionSignupRequest.cycle.MONTHLY,
        attemptId: getSignupAttemptId(),
      });
      navigateToStripe(checkoutUrl);
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : "Não foi possível iniciar o checkout.");
    }
  });

  function close() {
    if (!isSubmitting) onClose();
  }
  return <dialog ref={dialog} className={styles.signupDialog} aria-labelledby="signup-title" onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (event.target === dialog.current) close(); }}>
    <div className={styles.signupInner}>
      <div className={styles.dialogHeading}>
        <div><h2 id="signup-title">Assinar {planName}</h2><p>Teste sem cobrança real. Informe seu e-mail para receber o convite.</p></div>
        <button type="button" aria-label="Fechar cadastro" onClick={close} disabled={isSubmitting}><Icon name="close" size={24}/></button>
      </div>
      <div className={styles.signupPrice}><span>{planName} · {cycle === "annual" ? "Anual" : "Mensal"}</span><strong>{priceLabel}</strong></div>
      <form className={styles.signupForm} method="post" noValidate onSubmit={submit}>
        <label>E-mail do administrador<input type="email" autoComplete="email" placeholder="seu@email.com" {...register("adminEmail")} aria-invalid={!!errors.adminEmail}/>{errors.adminEmail && <small role="alert">{errors.adminEmail.message}</small>}</label>
        {requestError && <><p className={styles.signupError} role="alert">{requestError}</p><Link href="/institucional/cadastro" className={styles.signupRecovery}>Já pagou? Recupere o convite <Icon name="arrow" size={16}/></Link></>}
        <p className={styles.signupNote}>Use o e-mail que ficará associado à sua conta. Assim que a Stripe confirmar o pagamento, enviaremos a este e-mail um link para cadastrar a clínica.</p>
        <button className={styles.primary} type="submit" disabled={isSubmitting}>{isSubmitting ? "Preparando checkout…" : "Continuar para pagamento de teste"} <Icon name="arrow" size={18}/></button>
      </form>
      <p className={styles.signupSecurityNote}>Checkout seguro da Stripe em ambiente de teste.</p>
    </div>
  </dialog>;
}
