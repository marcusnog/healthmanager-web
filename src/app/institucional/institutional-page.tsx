"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import styles from "./institutional.module.css";
import landing from "./landing.module.css";
import { contactMessages, whatsappLink } from "@/config/commercial";
import { Icon } from "./institutional-icons";
import { BeforeAfter, ContactLink, DemoBand, Faq, Features, FinalCta, Footer, Hero, PlanComparison, Problems, RoleBenefits, Security, Specialties } from "./landing-sections";
import { ClinicDemo } from "./clinic-demo";
import catalog from "./plan-catalog.json";

import { subscriptionAvailability, type SubscriptionAvailability } from "@/services/subscriptions-api";
import { SubscriptionSignupDialog } from "./subscription-signup-dialog";
import { daysLabel } from "@/lib/trial-offer";

import { SubscriptionResendForm } from "./subscription-resend-form";
import { Brand } from "./institutional-brand";

type PlanId = keyof typeof catalog.plans;

const planDetails = {
  essencial: { audience: "Consultórios e profissionais autônomos", description: "Organize seu consultório e simplifique sua rotina de atendimentos.", features: ["1 profissional", "Agenda e agendamento de consultas", "Cadastro de pacientes", "Prontuário eletrônico", "Portal do paciente"], recommended: false },
  profissional: { audience: "Clínicas que unem atendimento e gestão", description: "Tenha maior controle sobre sua operação, atendimento e gestão financeira.", features: ["Até 3 profissionais", "Tudo do Essencial", "Equipe e permissões", "Atendimento via WhatsApp", "Contas a pagar e receber", "Relatórios financeiros", "Repasses e comissões", "Produtos e pacotes de atendimento"], recommended: true },
  clinica: { audience: "Equipes com vários profissionais", description: "Centralize a gestão de equipes e operações mais complexas.", features: ["Até 10 profissionais", "Tudo do Profissional", "Convênios e especialidades"], recommended: false },
} as const;
const plans = (Object.keys(catalog.plans) as PlanId[]).map(id => ({ id, ...catalog.plans[id], ...planDetails[id] }));

const currency = (amount: number) => amount.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: amount % 1 === 0 ? 0 : 2 });
const trialQuestion = (days: number, live: boolean) => ({
  question: "Como funciona o teste gratuito?",
  answer: `Na primeira contratação, você usa o plano por ${daysLabel(days)} sem pagar. O cartão é cadastrado no início e a primeira cobrança ocorre ao fim do teste. Se cancelar antes, nada é cobrado.${live ? "" : " Neste ambiente de teste da Stripe, não há cobrança real."}`,
});

type Plan = (typeof plans)[number];
const links = [["Funcionalidades", "recursos"], ["Especialidades", "especialidades"], ["Planos", "planos"], ["Perguntas", "duvidas"]] as const;

function subscribeToLocation(listener: () => void) {
  window.addEventListener("popstate", listener);
  return () => window.removeEventListener("popstate", listener);
}

function subscriptionReturnStatus() {
  return new URLSearchParams(window.location.search).get("assinatura");
}

export function InstitutionalPage() {
  const [annual, setAnnual] = useState(false);
  const [active, setActive] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [demoVersion, setDemoVersion] = useState(0);
  // undefined: ainda consultando; null: sem resposta.
  const [availability, setAvailability] = useState<SubscriptionAvailability | null>();
  const [signupPlan, setSignupPlan] = useState<Plan | null>(null);
  const returnStatus = useSyncExternalStore(subscribeToLocation, subscriptionReturnStatus, () => null);
  const dialog = useRef<HTMLDialogElement>(null);
  const videoDialog = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const priceFor = (plan: Plan) => annual ? plan.annualCents / 1200 : plan.monthlyCents / 100;

  const billingCycle = annual ? "annual" : "monthly";
  const mode = availability?.registrationByEmail ? availability.mode : undefined;
  const signupEnabled = mode !== undefined && availability?.enabled === true;
  const salesPaused = mode !== undefined && !signupEnabled;
  const live = availability?.mode === "live";
  const trialDays = signupEnabled ? availability?.trialDays ?? 0 : 0;
  const hasContact = whatsappLink(contactMessages.general) !== null;
  const contactPlans = hasContact && !signupEnabled && !salesPaused;

  useEffect(() => {
    let mounted = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 5_000);
    const request = window.location.protocol === "file:" ? Promise.resolve(null) : subscriptionAvailability(controller.signal);
    void request.then(value => { if (mounted) setAvailability(value); })
      .catch(() => { if (mounted) setAvailability(null); /* Keep only the demo when billing cannot be reached. */ })
      .finally(() => { window.clearTimeout(timeout); });
    return () => { mounted = false; controller.abort(); window.clearTimeout(timeout); };
  }, []);

  useEffect(() => {
    function syncActive() {
      const hash = window.location.hash.slice(1);
      if (links.some(([, id]) => id === hash)) setActive(hash);
      if (hash === "demo" && !dialog.current?.open) dialog.current?.showModal();
    }
    if (window.location.hash === "#demo") dialog.current?.showModal();
    window.addEventListener("hashchange", syncActive);
    return () => window.removeEventListener("hashchange", syncActive);
  }, []);

  function openDemo(plan: Plan | null = null) {
    setSelectedPlan(plan);
    setDemoVersion(version => version + 1);
    dialog.current?.showModal();
  }

  function openVideo() {
    videoDialog.current?.showModal();
    const video = videoRef.current;
    if (video) {
      video.src = "/institucional/demo-video.webm";
      void video.play().catch(() => undefined);
    }
  }

  function stopVideo() {
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
  }

  return <div className={styles.site} id="inicio">
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <Brand />
        <nav className={styles.desktopNav} aria-label="Navegação principal">
          {links.map(([label, id]) => <a key={id} href={`#${id}`} className={active === id ? styles.activeLink : ""} aria-current={active === id ? "location" : undefined} onClick={() => setActive(id)}>{label}</a>)}
        </nav>
        <div className={styles.headerActions}>
          <Link href="/" className={styles.login}><Icon name="login" size={17}/> Entrar</Link>
          <button type="button" className={styles.primary} onClick={() => openDemo()}>Experimentar demonstração</button>
        </div>
        <button type="button" className={`${styles.primary} ${styles.mobileDemo}`} onClick={() => openDemo()}>Ver demo</button>
        <button type="button" className={styles.menuToggle} aria-label={menuOpen ? "Fechar menu" : "Abrir menu"} aria-expanded={menuOpen} aria-controls="institutional-menu" onClick={() => setMenuOpen(!menuOpen)}><Icon name={menuOpen ? "close" : "menu"}/></button>
      </div>
      {menuOpen && <nav id="institutional-menu" className={styles.mobileNav} aria-label="Navegação móvel">
        {links.map(([label, id]) => <a key={id} href={`#${id}`} onClick={() => { setActive(id); setMenuOpen(false); }}>{label}</a>)}
        <Link href="/" onClick={() => setMenuOpen(false)}>Entrar</Link>
        <div className={styles.mobileNavActions}>
          <button type="button" className={styles.primary} onClick={() => { setMenuOpen(false); openDemo(); }}>Experimentar demonstração</button>
          <ContactLink/>
        </div>
      </nav>}
    </header>

    <main>
      {returnStatus === "sucesso" && mode && (<section className={styles.subscriptionReturn} aria-label="Próxima etapa da assinatura"><div className={styles.subscriptionNotice} role="status"><div><strong>Verifique seu e-mail para concluir o cadastro</strong><p>Recebida a confirmação da Stripe, enviaremos o convite para cadastrar a clínica. Ele vale por 24 horas. Confira a caixa de entrada e o spam.</p></div><Link href="/" className={styles.secondary}>Já concluiu? Entrar <Icon name="arrow" size={17}/></Link></div><SubscriptionResendForm compact/></section>)}
      {returnStatus === "cancelada" && salesPaused && <div className={styles.subscriptionNotice} role="status"><div><strong>Checkout cancelado</strong><p>Novas contratações estão pausadas. Não é possível retomar o pagamento agora.</p></div></div>}
      {returnStatus === "cancelada" && signupEnabled && <div className={styles.subscriptionNotice} role="status"><div><strong>Checkout cancelado</strong><p>Para retomar, use o mesmo e-mail, plano e ciclo. Se não for possível reabrir o checkout, finalize a janela da Stripe já aberta ou aguarde a expiração da sessão anterior.</p></div><a href="#planos" className={styles.secondary}>Retomar assinatura <Icon name="arrow" size={17}/></a></div>}
      <Hero onOpenDemo={() => openDemo()}/>
      <Problems/>
      <RoleBenefits onOpenDemo={() => openDemo()}/>
      <DemoBand onOpenDemo={() => openDemo()} onOpenVideo={openVideo}/>
      <Features/>
      <BeforeAfter/>
      <Specialties/>
      <Security/>

      <section id="planos" className={landing.section} aria-labelledby="plans-title">
        <div className={landing.container}>
          <h2 id="plans-title">Planos para cada fase da sua clínica</h2>
          {salesPaused && <p className={styles.salesPaused} role="status">Novas contratações estão pausadas.</p>}
          {mode && <p className={styles.planRecovery}>Já assinou e precisa concluir o cadastro? <Link href="/institucional/cadastro">Recuperar convite de cadastro <Icon name="arrow" size={16}/></Link></p>}
          <fieldset className={styles.billing}><legend className={styles.srOnly}>Periodicidade de cobrança</legend>
            <button type="button" aria-pressed={!annual} className={!annual ? styles.billingActive : ""} onClick={() => setAnnual(false)}>Mensal</button>
            <button type="button" aria-pressed={annual} className={annual ? styles.billingActive : ""} onClick={() => setAnnual(true)}>Anual <span>-{catalog.annualDiscountPercent}%</span></button>
          </fieldset>
          <div className={styles.planGrid}>
            {plans.map(plan => <article key={plan.id} className={`${styles.planCard} ${plan.recommended ? styles.recommended : ""}`}>
              {plan.recommended && <span className={styles.recommendedLabel}>Recomendado</span>}
              <h3>{plan.name}</h3><p className={styles.planAudience}>{plan.audience}</p>
              <div className={styles.price} aria-live="polite"><strong>{currency(priceFor(plan))}</strong><span>/mês</span></div>
              <p className={styles.billingDetail}>{annual ? `${currency(plan.annualCents / 100)} a cada 12 meses` : "Cobrança mensal"}</p>
              {contactPlans && <ContactLink className={plan.recommended ? styles.primary : styles.secondary} message={contactMessages.plan(plan.name, annual ? "anual" : "mensal")}>Contratar o {plan.name}</ContactLink>}
              <button type="button" className={plan.recommended && !signupEnabled && !hasContact ? styles.primary : contactPlans ? styles.planDemo : styles.secondary} onClick={() => openDemo(plan)}>Conhecer {plan.name} <Icon name="arrow" size={18}/></button>
              {trialDays > 0 && <p className={styles.trialOffer}><strong>{daysLabel(trialDays)} grátis.</strong> Depois, {annual ? `${currency(plan.annualCents / 100)} por ano` : `${currency(plan.monthlyCents / 100)} por mês`}.</p>}
              {signupEnabled && <button className={styles.signupButton} type="button" onClick={() => setSignupPlan(plan)}>{trialDays > 0 ? `Testar ${plan.name} por ${daysLabel(trialDays)}` : `Assinar ${plan.name}`} <Icon name="arrow" size={17}/></button>}

              <p className={styles.planDescription}>{plan.description}</p>
              <ul>{plan.features.map(feature => <li key={feature}><Icon name="check" size={17}/>{feature}</li>)}</ul>
            </article>)}
          </div>
          <p className={styles.pricingNote}>Preço por clínica. Recepção e administração não contam no limite de profissionais.{hasContact && " Para mais de 10 profissionais, fale com a nossa equipe."}</p>
          {signupEnabled && <p className={styles.testCheckoutNote}>{trialDays > 0 ? (live
            ? `Teste gratuito para a primeira contratação. O cartão é obrigatório e a cobrança é automática ao fim dos ${daysLabel(trialDays)}, renovada até o cancelamento.`
            : "Ambiente de teste da Stripe. Não há cobrança real. O teste gratuito vale para a primeira contratação.") : live
            ? "Cobrança real no cartão, renovada automaticamente até o cancelamento. Após a confirmação, você receberá um convite para cadastrar a clínica."
            : "Ambiente de teste da Stripe. Não há cobrança real. Após a confirmação, você receberá um convite para cadastrar a clínica."}</p>}

        </div>
      </section>

      <PlanComparison/>
      <Faq extra={trialDays > 0 ? [trialQuestion(trialDays, live)] : []}/>
      <FinalCta onOpenDemo={() => openDemo()}/>
    </main>
    <Footer/>

    <dialog ref={videoDialog} className={styles.videoDialog} aria-labelledby="video-title" aria-describedby="video-summary" onClose={stopVideo} onClick={event => { if (event.target === videoDialog.current) videoDialog.current?.close(); }}>
      <div className={styles.videoInner}>
        <div className={styles.dialogHeading}><div><h2 id="video-title">Conheça o HealthManager em 28 segundos</h2><p>Veja a rotina da clínica em ação.</p></div><button type="button" aria-label="Fechar vídeo" onClick={() => videoDialog.current?.close()}><Icon name="close" size={24}/></button></div>
        <video ref={videoRef} className={styles.videoPlayer} controls playsInline preload="none" poster="/institucional/demo-poster.png" aria-label="Demonstração em vídeo do HealthManager, com legendas visuais" aria-describedby="video-summary" />
        <div className={styles.videoFooter}><p id="video-summary">Demonstração sem áudio com dados fictícios: confirmação pelo WhatsApp, atendimento na agenda, registro de evolução no prontuário e recebimento no financeiro.</p><button type="button" className={styles.primary} onClick={() => { videoDialog.current?.close(); openDemo(); }}>Testar sistema <Icon name="arrow" size={17}/></button></div>
      </div>
    </dialog>

    <dialog ref={dialog} className={styles.dialog} aria-labelledby="demo-title" onClose={() => { if (window.location.hash === "#demo") window.history.replaceState(null, "", window.location.pathname + window.location.search); }} onClick={event => { if (event.target === dialog.current) dialog.current?.close(); }}>
      <div className={styles.dialogInner}>
        <div className={styles.dialogHeading}><div><h2 id="demo-title">{selectedPlan ? `Conheça o plano ${selectedPlan.name}` : "Conheça o HealthManager"}</h2><p>{selectedPlan ? `${currency(priceFor(selectedPlan))}/mês · ${annual ? `${currency(selectedPlan.annualCents / 100)} por ano` : "Pagamento mensal"}` : "Veja exemplos de como a plataforma funciona."}</p></div><button type="button" aria-label="Fechar demonstração" onClick={() => dialog.current?.close()}><Icon name="close" size={24}/></button></div>
        {selectedPlan && <p className={styles.dialogPlanFeatures}>{selectedPlan.features.join(" · ")}</p>}
        <ClinicDemo key={demoVersion} />
        <div className={styles.demoNext}><p>Gostou do que viu?</p><div className={landing.actions}><a href="#planos" className={styles.primary} onClick={() => { dialog.current?.close(); setActive("planos"); }}>Ver planos</a><ContactLink message={contactMessages.demo}/></div></div>
      </div>
    </dialog>
    {signupPlan && signupEnabled && <SubscriptionSignupDialog mode={mode} offerTrialDays={trialDays} amountCents={annual ? signupPlan.annualCents : signupPlan.monthlyCents} plan={signupPlan.id} planName={signupPlan.name} cycle={billingCycle} priceLabel={annual ? `${currency(signupPlan.annualCents / 100)} por ano` : `${currency(signupPlan.monthlyCents / 100)}/mês`} onClose={() => setSignupPlan(null)}/>}

  </div>;
}
