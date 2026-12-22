"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { completeSubscriptionSignup } from "@/services/subscriptions-api";
import { Brand } from "../institutional-brand";
import { Icon } from "../institutional-icons";
import { SubscriptionResendForm } from "../subscription-resend-form";
import { clearSignupAttemptId } from "../signup-attempt";
import styles from "../institutional.module.css";

const registrationSchema = z.object({
  clinicName: z.string().trim().min(1, "Informe o nome da clínica.").max(200, "Use até 200 caracteres."),
  adminName: z.string().trim().min(1, "Informe o nome do administrador.").max(200, "Use até 200 caracteres."),
  adminPassword: z.string().min(8, "Use ao menos 8 caracteres.").refine(value => new TextEncoder().encode(value).length <= 72, "Use até 72 bytes na senha."),
  confirmPassword: z.string(),
}).refine(data => data.adminPassword === data.confirmPassword, { path: ["confirmPassword"], message: "As senhas precisam coincidir." });
type RegistrationValues = z.infer<typeof registrationSchema>;
const emptyRegistration: RegistrationValues = { clinicName: "", adminName: "", adminPassword: "", confirmPassword: "" };

export function SubscriptionInviteRegistration() {
  const tokenRef = useRef<string | null | undefined>(undefined);
  const submitLock = useRef(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [phase, setPhase] = useState<"loading" | "ready" | "missing" | "invalid" | "success">("loading");
  const [requestError, setRequestError] = useState("");
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<RegistrationValues>({
    resolver: zodResolver(registrationSchema),
    defaultValues: emptyRegistration,
  });

  useEffect(() => {
    if (tokenRef.current === undefined) {
      const fragment = window.location.hash;
      const tokens = new URLSearchParams(fragment.slice(1)).getAll("token");
      const token = tokens.length === 1 ? tokens[0] : null;
      tokenRef.current = token && token.length <= 2048 && token.trim() === token ? token : null;
      if (fragment) {
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      }
    }

    // The ref survives React StrictMode's repeated mount effects after the fragment has been removed.
    let mounted = true;
    queueMicrotask(() => { if (mounted) setPhase(tokenRef.current ? "ready" : "missing"); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (phase === "success" || phase === "invalid") titleRef.current?.focus();
  }, [phase]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitLock.current) return;
    submitLock.current = true;
    try {
      await handleSubmit(async values => {
        setRequestError("");
        const token = tokenRef.current;
        if (!token) {
          setPhase("missing");
          return;
        }
        try {
          await completeSubscriptionSignup({
            token,
            clinicName: values.clinicName,
            adminName: values.adminName,
            adminPassword: values.adminPassword,
          });
          tokenRef.current = null;
          reset(emptyRegistration);
          clearSignupAttemptId();
          setPhase("success");
        } catch (error) {
          const message = error instanceof Error ? error.message : "Não foi possível concluir o cadastro. Tente novamente.";
          // The API uses the same message for expired, invalid and consumed invitations.
          if (/convite.*(?:inválido|expirou|já foi utilizado)/i.test(message)) {
            tokenRef.current = null;
            reset(emptyRegistration);
            setPhase("invalid");
          } else {
            setRequestError(message);
          }
        }
      })(event);
    } finally {
      submitLock.current = false;
    }
  };

  const title = phase === "success" ? "Clínica cadastrada"
    : phase === "invalid" ? "Convite indisponível"
    : phase === "missing" ? "Recupere seu convite"
    : "Conclua seu cadastro";

  return <main className={`${styles.site} ${styles.registrationPage}`}>
    <header className={styles.registrationHeader}><Brand href="/institucional#inicio"/><Link href="/institucional" className={styles.registrationBack}>Voltar ao site <Icon name="arrow" size={16}/></Link></header>
    <section className={`${styles.registrationCard} ${phase === "success" ? styles.registrationSuccessful : ""}`} aria-labelledby="registration-title">
      <span className={`${styles.registrationIcon} ${phase === "success" ? styles.registrationSuccessIcon : ""}`}><Icon name={phase === "success" ? "check" : "record"} size={phase === "success" ? 32 : 27}/></span>
      <h1 id="registration-title" ref={titleRef} tabIndex={-1}>{title}</h1>
      {phase === "loading" && <p role="status" className={styles.registrationIntro}>Preparando seu convite de cadastro…</p>}
      {phase === "missing" && <>
        <p className={styles.registrationIntro}>Para concluir o cadastro da clínica, abra o convite recebido no e-mail da assinatura.</p>
        <SubscriptionResendForm/>
      </>}
      {phase === "invalid" && <>
        <p className={styles.registrationIntro}>Este convite expirou, já foi utilizado ou não é válido. Reabra seu e-mail e confira se recebeu um convite mais recente. Você também pode solicitar outro link.</p>
        <SubscriptionResendForm/>
      </>}
      {phase === "success" && <>
        <p className={styles.registrationIntro}>Seu cadastro foi concluído. A clínica já pode ser acessada no HealthManager.</p>
        <div className={styles.registrationNext}>
          <span className={styles.registrationNextIcon}><Icon name="login" size={22}/></span>
          <div><strong>Faça seu primeiro acesso</strong><p>Use o e-mail da assinatura e a senha que você acabou de criar.</p></div>
        </div>
        <Link href="/" className={`${styles.primary} ${styles.registrationEnter}`}>Entrar no sistema <Icon name="arrow" size={19}/></Link>
      </>}
      {phase === "ready" && <>
        <p className={styles.registrationIntro}>Informe os dados da clínica e crie a senha do administrador. Sua conta ficará vinculada ao e-mail utilizado na assinatura.</p>
        <form className={styles.signupForm} method="post" noValidate onSubmit={submit}>
          <label>Nome da clínica<input autoComplete="organization" {...register("clinicName")} aria-invalid={!!errors.clinicName}/>{errors.clinicName && <small role="alert">{errors.clinicName.message}</small>}</label>
          <label>Nome do administrador<input autoComplete="name" {...register("adminName")} aria-invalid={!!errors.adminName}/>{errors.adminName && <small role="alert">{errors.adminName.message}</small>}</label>
          <label>Senha de acesso<input type="password" autoComplete="new-password" {...register("adminPassword")} aria-invalid={!!errors.adminPassword}/>{errors.adminPassword && <small role="alert">{errors.adminPassword.message}</small>}</label>
          <label>Confirmar senha<input type="password" autoComplete="new-password" {...register("confirmPassword")} aria-invalid={!!errors.confirmPassword}/>{errors.confirmPassword && <small role="alert">{errors.confirmPassword.message}</small>}</label>
          {requestError && <p className={styles.signupError} role="alert">{requestError}</p>}
          <button className={styles.primary} type="submit" disabled={isSubmitting}>{isSubmitting ? "Concluindo cadastro…" : "Concluir cadastro"} <Icon name="arrow" size={18}/></button>
        </form>
        {requestError ? <>
          <p className={styles.registrationHelpText}>Se o problema persistir, reabra o convite recebido por e-mail, solicite outro link ou entre no sistema caso já tenha concluído o cadastro.</p>
          <SubscriptionResendForm/>
        </> : <details className={styles.registrationHelp}><summary>Problemas com o convite?</summary><SubscriptionResendForm/></details>}
      </>}
      {phase !== "success" && <p className={styles.registrationLogin}>Já concluiu o cadastro? <Link href="/">Entrar no sistema</Link></p>}
    </section>
  </main>;
}
