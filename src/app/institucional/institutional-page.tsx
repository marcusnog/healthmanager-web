"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import styles from "./institutional.module.css";
import { Icon, type IconName } from "./institutional-icons";
import { ClinicDemo } from "./clinic-demo";
import catalog from "./plan-catalog.json";

import { subscriptionAvailability, type SubscriptionAvailability } from "@/services/subscriptions-api";
import { SubscriptionSignupDialog } from "./subscription-signup-dialog";
import { daysLabel } from "@/lib/trial-offer";

import { SubscriptionResendForm } from "./subscription-resend-form";
import { Brand } from "./institutional-brand";

type PlanId = keyof typeof catalog.plans;

const planDetails = {
  essencial: { icon: "user", description: "Para profissionais e consultórios que buscam mais organização.", features: ["Agenda e agendamento de consultas", "Cadastro de pacientes", "Prontuário eletrônico", "Portal do paciente"], recommended: false },
  profissional: { icon: "users", description: "Para clínicas que precisam integrar atendimento e gestão.", features: ["Tudo do Essencial", "Atendimento via WhatsApp", "Contas a pagar e receber", "Relatórios financeiros", "Produtos e pacotes de atendimento"], recommended: true },
  clinica: { icon: "building", description: "Para equipes que precisam de uma gestão completa da clínica.", features: ["Tudo do Profissional", "Gestão de equipe e permissões", "Agenda de múltiplos profissionais", "Repasses e comissões", "Gestão de convênios e especialidades"], recommended: false },
} as const;
const plans = (Object.keys(catalog.plans) as PlanId[]).map(id => ({ id, ...catalog.plans[id], ...planDetails[id] }));

const currency = (amount: number) => amount.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: amount % 1 === 0 ? 0 : 2 });
const features: { title: string; description: string; icon: IconName }[] = [
  { title: "Agenda integrada", description: "Visualize consultas, horários disponíveis e confirmações em uma rotina mais organizada.", icon: "calendar" },
  { title: "Atendimento", description: "Centralize as conversas com pacientes e acompanhe o atendimento da recepção.", icon: "message" },
  { title: "Financeiro", description: "Acompanhe recebimentos, despesas e repasses para ter clareza sobre a operação.", icon: "wallet" },
  { title: "Prontuário eletrônico", description: "Consulte o histórico clínico e mantenha as informações do paciente junto ao atendimento.", icon: "record" },
];

// Os valores só são chamados de ilustrativos quando se sabe que não há cobrança real.
const questions = (illustrative: boolean) => [
  ["Posso usar o HealthManager em um consultório individual?", `Sim. O sistema atende desde consultórios individuais até clínicas com vários profissionais. Os planos ${illustrative ? "ilustram" : "atendem"} diferentes necessidades de gestão.`],
  ["Qual é a diferença entre o plano mensal e o anual?", illustrative
    ? `Na tabela ilustrativa, a opção anual tem ${catalog.annualDiscountPercent}% de desconto sobre o valor mensal e apresenta o total correspondente aos 12 meses.`
    : `A opção anual tem ${catalog.annualDiscountPercent}% de desconto sobre o valor mensal e apresenta o total correspondente aos 12 meses.`],
  ["Existe acesso para diferentes membros da equipe?", "Sim. O HealthManager oferece perfis e permissões para administradores, recepção e profissionais de saúde."],
  ["Como posso experimentar o sistema?", "Use a demonstração interativa desta página para conhecer exemplos de agenda, atendimento e financeiro com dados fictícios."],
];

const trialQuestion = (days: number, live: boolean) => [
  "Como funciona o teste gratuito?",
  `Na primeira contratação, você usa o plano por ${daysLabel(days)} sem pagar. O cartão é cadastrado no início e a primeira cobrança ocorre ao fim do teste. Se cancelar antes, nada é cobrado.${live ? "" : " Neste ambiente de teste da Stripe, não há cobrança real."}`,
];

type Plan = (typeof plans)[number];
const links = [["Início", "inicio"], ["Recursos", "recursos"], ["Planos", "planos"], ["Dúvidas", "duvidas"]] as const;

function subscribeToLocation(listener: () => void) {
  window.addEventListener("popstate", listener);
  return () => window.removeEventListener("popstate", listener);
}

function subscriptionReturnStatus() {
  return new URLSearchParams(window.location.search).get("assinatura");
}

export function InstitutionalPage() {
  const [annual, setAnnual] = useState(false);
  const [active, setActive] = useState("inicio");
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
  const illustrative = availability !== undefined && !live;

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
          <a className={styles.primary} href="#planos" onClick={() => setActive("planos")}>Ver planos <Icon name="external" size={17}/></a>
        </div>
        <button type="button" className={styles.menuToggle} aria-label={menuOpen ? "Fechar menu" : "Abrir menu"} aria-expanded={menuOpen} aria-controls="institutional-menu" onClick={() => setMenuOpen(!menuOpen)}><Icon name={menuOpen ? "close" : "menu"}/></button>
      </div>
      {menuOpen && <nav id="institutional-menu" className={styles.mobileNav} aria-label="Navegação móvel">
        {links.map(([label, id]) => <a key={id} href={`#${id}`} onClick={() => { setActive(id); setMenuOpen(false); }}>{label}</a>)}
        <Link href="/" onClick={() => setMenuOpen(false)}><Icon name="login"/> Entrar</Link>
      </nav>}
    </header>

    <main>
      {returnStatus === "sucesso" && mode && (<section className={styles.subscriptionReturn} aria-label="Próxima etapa da assinatura"><div className={styles.subscriptionNotice} role="status"><div><strong>Verifique seu e-mail para concluir o cadastro</strong><p>Recebida a confirmação da Stripe, enviaremos o convite para cadastrar a clínica. Ele vale por 24 horas. Confira a caixa de entrada e o spam.</p></div><Link href="/" className={styles.secondary}>Já concluiu? Entrar <Icon name="arrow" size={17}/></Link></div><SubscriptionResendForm compact/></section>)}
      {returnStatus === "cancelada" && salesPaused && <div className={styles.subscriptionNotice} role="status"><div><strong>Checkout cancelado</strong><p>Novas contratações estão pausadas. Não é possível retomar o pagamento agora.</p></div></div>}
      {returnStatus === "cancelada" && signupEnabled && <div className={styles.subscriptionNotice} role="status"><div><strong>Checkout cancelado</strong><p>Para retomar, use o mesmo e-mail, plano e ciclo. Se não for possível reabrir o checkout, finalize a janela da Stripe já aberta ou aguarde a expiração da sessão anterior.</p></div><a href="#planos" className={styles.secondary}>Retomar assinatura <Icon name="arrow" size={17}/></a></div>}
      <section className={styles.hero} aria-labelledby="hero-title">
        <div className={styles.heroCopy}>
          <h1 id="hero-title">Sua clínica em dia.<br/>Mais tempo para<br/> <span>cuidar.</span></h1>
          <p>Agenda, pacientes, atendimento e financeiro em uma única plataforma. Simplifique a rotina da sua clínica e concentre-se nas pessoas.</p>
          <div className={styles.heroActions}>
            <a href="#planos" className={styles.primary} onClick={() => setActive("planos")}>Ver planos <Icon name="arrow"/></a>
            <button className={styles.demoButton} type="button" onClick={() => openDemo()}><span><Icon name="monitor" size={19}/></span> Demo interativa</button>
          </div>
        </div>
        <div className={styles.heroVisual}>
          <div className={styles.photo}><Image src="/institucional/medica.webp" alt="Médica consultando o tablet em seu consultório." fill sizes="(max-width: 800px) 100vw, 560px" priority /></div>
          <div className={styles.notification}><span className={styles.notificationIcon}><Icon name="calendar" size={25}/></span><div><strong>Consulta confirmada</strong><p>Hoje, às 14h30</p></div><span className={styles.notificationCheck}><Icon name="check" size={15}/></span></div>
          <button type="button" className={styles.videoButton} onClick={openVideo}><span><Icon name="play" size={21}/></span> Assistir vídeo <small>· 28 s</small></button>
        </div>
      </section>

      <section id="planos" className={styles.plans} aria-labelledby="plans-title">
        <div className={styles.container}>
          <div className={styles.sectionHeading}><h2 id="plans-title">Planos para cada fase da sua clínica</h2><p>Escolha os recursos que fazem sentido para a sua rotina.</p></div>
          {salesPaused && <p className={styles.salesPaused} role="status">Novas contratações estão pausadas.</p>}
          {mode && <p className={styles.planRecovery}>Já assinou e precisa concluir o cadastro? <Link href="/institucional/cadastro">Recuperar convite de cadastro <Icon name="arrow" size={16}/></Link></p>}
          <fieldset className={styles.billing}><legend className={styles.srOnly}>Periodicidade de cobrança</legend>
            <button type="button" aria-pressed={!annual} className={!annual ? styles.billingActive : ""} onClick={() => setAnnual(false)}>Mensal</button>
            <button type="button" aria-pressed={annual} className={annual ? styles.billingActive : ""} onClick={() => setAnnual(true)}>Anual <span>-{catalog.annualDiscountPercent}%</span></button>
          </fieldset>
          <div className={styles.planGrid}>
            {plans.map(plan => <article key={plan.id} className={`${styles.planCard} ${plan.recommended ? styles.recommended : ""}`}>
              {plan.recommended && <span className={styles.recommendedLabel}>Recomendado</span>}
              <span className={styles.planIcon}><Icon name={plan.icon} size={23}/></span>
              <h3>{plan.name}</h3><p className={styles.planDescription}>{plan.description}</p>
              <div className={styles.price} aria-live="polite"><strong>{currency(priceFor(plan))}</strong><span>/mês</span></div>
              <p className={styles.billingDetail}>{annual ? `${currency(plan.annualCents / 100)} a cada 12 meses` : "Cobrança mensal"}</p>
              <button type="button" className={plan.recommended && !signupEnabled ? styles.primary : styles.secondary} onClick={() => openDemo(plan)}>Conhecer {plan.name} <Icon name="arrow" size={18}/></button>
              {trialDays > 0 && <p className={styles.trialOffer}><strong>{daysLabel(trialDays)} grátis.</strong> Depois, {annual ? `${currency(plan.annualCents / 100)} por ano` : `${currency(plan.monthlyCents / 100)} por mês`}.</p>}
              {signupEnabled && <button className={styles.signupButton} type="button" onClick={() => setSignupPlan(plan)}>{trialDays > 0 ? `Testar ${plan.name} por ${daysLabel(trialDays)}` : `Assinar ${plan.name}`} <Icon name="arrow" size={17}/></button>}

              <div className={styles.planDivider}/>
              <ul>{plan.features.map(feature => <li key={feature}><Icon name="check" size={17}/>{feature}</li>)}</ul>
            </article>)}
          </div>
          {illustrative && <p className={styles.pricingNote}>Planos e valores ilustrativos, sujeitos a definição comercial.</p>}
          {signupEnabled && <p className={styles.testCheckoutNote}>{trialDays > 0 ? (live
            ? `Teste gratuito para a primeira contratação. O cartão é obrigatório e a cobrança é automática ao fim dos ${daysLabel(trialDays)}, renovada até o cancelamento.`
            : "Ambiente de teste da Stripe. Não há cobrança real. O teste gratuito vale para a primeira contratação.") : live
            ? "Cobrança real no cartão, renovada automaticamente até o cancelamento. Após a confirmação, você receberá um convite para cadastrar a clínica."
            : "Ambiente de teste da Stripe. Não há cobrança real. Após a confirmação, você receberá um convite para cadastrar a clínica."}</p>}

        </div>
      </section>

      <section id="recursos" className={styles.resources} aria-labelledby="resources-title"><div className={styles.container}>
        <div className={styles.sectionHeading}><h2 id="resources-title">Tudo o que sua clínica precisa, em um só lugar</h2><p>Recursos que conectam a gestão do consultório ao cuidado com o paciente.</p></div>
        <div className={styles.resourceGrid}>{features.map(feature => <article key={feature.title} className={styles.resource}><span className={styles.planIcon}><Icon name={feature.icon} size={23}/></span><h3>{feature.title}</h3><p>{feature.description}</p></article>)}</div>
        <button className={styles.secondary} type="button" onClick={() => openDemo()}>Explorar demonstração <Icon name="arrow" size={18}/></button>
      </div></section>

      <section id="duvidas" className={styles.faq} aria-labelledby="faq-title"><div className={styles.container}>
        <div className={styles.faqIntro}><h2 id="faq-title">Perguntas frequentes</h2><p>Conheça melhor o HealthManager.</p></div>
        <div className={styles.questions}>{[...questions(illustrative), ...(trialDays > 0 ? [trialQuestion(trialDays, live)] : [])].map(([question, answer]) => <details key={question} className={styles.question}><summary>{question}<span className={styles.faqPlus}><Icon name="plus"/></span><span className={styles.faqMinus}><Icon name="minus"/></span></summary><p>{answer}</p></details>)}</div>
      </div></section>
    </main>
    <footer className={styles.footer}><div className={styles.container}><Brand/><p>Gestão para clínicas e consultórios.</p><Link href="/">Entrar no sistema <Icon name="external" size={16}/></Link></div></footer>

    <dialog ref={videoDialog} className={styles.videoDialog} aria-labelledby="video-title" aria-describedby="video-summary" onClose={stopVideo} onClick={event => { if (event.target === videoDialog.current) videoDialog.current?.close(); }}>
      <div className={styles.videoInner}>
        <div className={styles.dialogHeading}><div><h2 id="video-title">Conheça o HealthManager em 28 segundos</h2><p>Veja a rotina da clínica em ação.</p></div><button type="button" aria-label="Fechar vídeo" onClick={() => videoDialog.current?.close()}><Icon name="close" size={24}/></button></div>
        <video ref={videoRef} className={styles.videoPlayer} controls playsInline preload="none" poster="/institucional/demo-poster.png" aria-label="Demonstração em vídeo do HealthManager, com legendas visuais" aria-describedby="video-summary" />
        <div className={styles.videoFooter}><p id="video-summary">Demonstração sem áudio com dados fictícios: confirmação pelo WhatsApp, atendimento na agenda, registro de evolução no prontuário e recebimento no financeiro.</p><button type="button" className={styles.primary} onClick={() => { videoDialog.current?.close(); openDemo(); }}>Testar sistema <Icon name="arrow" size={17}/></button></div>
      </div>
    </dialog>

    <dialog ref={dialog} className={styles.dialog} aria-labelledby="demo-title" onClose={() => { if (window.location.hash === "#demo") window.history.replaceState(null, "", window.location.pathname + window.location.search); }} onClick={event => { if (event.target === dialog.current) dialog.current?.close(); }}>
      <div className={styles.dialogInner}>
        <div className={styles.dialogHeading}><div><h2 id="demo-title">{selectedPlan ? `Conheça o plano ${selectedPlan.name}` : "Conheça o HealthManager"}</h2><p>{selectedPlan ? `${currency(priceFor(selectedPlan))}/mês · ${annual ? `${currency(selectedPlan.annualCents / 100)} por ano` : "Pagamento mensal"}${illustrative ? " · Valor ilustrativo" : ""}` : "Veja exemplos de como a plataforma funciona."}</p></div><button type="button" aria-label="Fechar demonstração" onClick={() => dialog.current?.close()}><Icon name="close" size={24}/></button></div>
        {selectedPlan && <p className={styles.dialogPlanFeatures}>{selectedPlan.features.join(" · ")}</p>}
        <ClinicDemo key={demoVersion} />
      </div>
    </dialog>
    {signupPlan && signupEnabled && <SubscriptionSignupDialog mode={mode} offerTrialDays={trialDays} amountCents={annual ? signupPlan.annualCents : signupPlan.monthlyCents} plan={signupPlan.id} planName={signupPlan.name} cycle={billingCycle} priceLabel={annual ? `${currency(signupPlan.annualCents / 100)} por ano` : `${currency(signupPlan.monthlyCents / 100)}/mês`} onClose={() => setSignupPlan(null)}/>}

  </div>;
}
