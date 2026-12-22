"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { resendSubscriptionInvite } from "@/services/subscriptions-api";
import styles from "./institutional.module.css";

const resendSchema = z.object({
  adminEmail: z.string().trim().email("Informe um e-mail válido.").max(254, "Use até 254 caracteres."),
});
type ResendValues = z.infer<typeof resendSchema>;
const resendCooldownMs = 5 * 60_000;

export function SubscriptionResendForm({ compact = false }: { compact?: boolean }) {
  const submitLock = useRef(false);
  const requestsRef = useRef(new Map<string, number>());
  const [cooldowns, setCooldowns] = useState(() => new Map<string, number>());
  const [acceptedEmail, setAcceptedEmail] = useState<string | null>(null);
  const [errorEmail, setErrorEmail] = useState<string | null>(null);
  const hintId = useId();
  const { register, control, handleSubmit, formState: { errors, isSubmitting } } = useForm<ResendValues>({
    resolver: zodResolver(resendSchema), defaultValues: { adminEmail: "" },
  });

  const email = useWatch({ control, name: "adminEmail" }).trim().toLowerCase();
  const coolingDown = cooldowns.has(email);

  useEffect(() => {
    if (!cooldowns.size) return;
    const expiry = Math.min(...cooldowns.values());
    const timer = window.setTimeout(() => {
      const now = Date.now();
      for (const [address, deadline] of requestsRef.current) {
        if (deadline <= now) requestsRef.current.delete(address);
      }
      setCooldowns(new Map(requestsRef.current));
    }, Math.max(0, expiry - Date.now()));
    return () => window.clearTimeout(timer);
  }, [cooldowns]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitLock.current) return;
    submitLock.current = true;
    try {
      await handleSubmit(async ({ adminEmail }) => {
        const address = adminEmail.toLowerCase();
        if ((requestsRef.current.get(address) ?? 0) > Date.now()) return;
        setAcceptedEmail(null);
        setErrorEmail(null);
        try {
          await resendSubscriptionInvite({ adminEmail });
          requestsRef.current.set(address, Date.now() + resendCooldownMs);
          setCooldowns(new Map(requestsRef.current));
          setAcceptedEmail(address);
        } catch {
          setErrorEmail(address);
        }
      })(event);
    } finally {
      submitLock.current = false;
    }
  };

  return <div className={compact ? styles.resendCompact : styles.resendBox}>
    <h2>Não recebeu o convite?</h2>
    <p>Informe o e-mail usado na assinatura para solicitar outro link.</p>
    <form onSubmit={submit} className={styles.resendForm} method="post" noValidate>
      <label>E-mail da assinatura<input type="email" autoComplete="email" placeholder="seu@email.com" {...register("adminEmail")} aria-invalid={!!errors.adminEmail} aria-describedby={hintId}/>{errors.adminEmail && <small role="alert">{errors.adminEmail.message}</small>}</label>
      <button type="submit" className={styles.secondary} disabled={isSubmitting || coolingDown}>{isSubmitting ? "Solicitando…" : "Solicitar novo link"}</button>
    </form>
    {acceptedEmail === email && <p className={styles.resendSuccess} role="status">Solicitação registrada. Se houver um cadastro elegível para esse e-mail, um novo convite poderá ser encaminhado. Confira a caixa de entrada e o spam.</p>}
    <p id={hintId} className={styles.resendHint}>{coolingDown ? "Aguarde 5 minutos após a solicitação para tentar novamente com este e-mail. Se necessário, corrija o endereço acima." : "O intervalo entre solicitações para o mesmo e-mail é de 5 minutos."}</p>
    {errorEmail === email && <p className={styles.signupError} role="alert">Não foi possível solicitar outro convite agora. Tente novamente em instantes.</p>}
  </div>;
}
