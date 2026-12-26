import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { contactMessages, whatsappLink } from "@/config/commercial";
import { privacyController } from "../privacidade/privacy-controller";
import { Brand } from "./institutional-brand";
import { Icon } from "./institutional-icons";
import * as content from "./landing-content";
import catalog from "./plan-catalog.json";
import shared from "./institutional.module.css";
import styles from "./landing.module.css";

type OpenDemo = { onOpenDemo: () => void };

/** Abre o WhatsApp comercial. Sem número configurado, não renderiza nada. */
export function ContactLink({ message = contactMessages.general, className = shared.secondary, children = "Falar com um especialista" }: { message?: string; className?: string; children?: ReactNode }) {
  const href = whatsappLink(message);
  if (!href) return null;
  return <a className={className} href={href} target="_blank" rel="noopener noreferrer">{children}<span className={shared.srOnly}> pelo WhatsApp (abre em nova aba)</span></a>;
}

function DemoButton({ onOpenDemo }: OpenDemo) {
  return <button type="button" className={shared.primary} onClick={onOpenDemo}>Experimentar demonstração</button>;
}

export function Hero({ onOpenDemo }: OpenDemo) {
  const startingPrice = (Math.min(...Object.values(catalog.plans).map(plan => plan.monthlyCents)) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0 });
  return <section className={styles.hero} aria-labelledby="hero-title">
    <div className={styles.heroCopy}>
      <p className={styles.heroCategory}>Sistema de gestão para clínicas e consultórios</p>
      <h1 id="hero-title">Menos burocracia. Mais controle. Uma clínica preparada para crescer.</h1>
      <p className={styles.heroText}>Centralize agendamentos, pacientes, prontuários, atendimentos e gestão financeira em uma única plataforma. Simplifique sua rotina administrativa e tenha mais tempo para cuidar dos seus pacientes.</p>
      <div className={styles.actions}>
        <DemoButton onOpenDemo={onOpenDemo}/>
        {whatsappLink(contactMessages.general) ? <ContactLink/> : <a href="#planos" className={shared.secondary}>Ver planos</a>}
      </div>
      <p className={styles.heroNote}>Planos a partir de {startingPrice} por mês. Demonstração sem cadastro.</p>
    </div>
    <div className={styles.heroScreen}><Image src="/institucional/tela-agenda-semana.webp" alt="Agenda semanal do HealthManager com consultas agendadas e confirmadas de pacientes fictícios." width={1800} height={1195} sizes="(max-width: 480px) 230vw, (max-width: 1050px) 100vw, 900px" priority/></div>
  </section>;
}

export function Problems() {
  return <section className={`${styles.section} ${styles.tinted}`} aria-labelledby="problems-title"><div className={`${styles.container} ${styles.split}`}>
    <div className={styles.intro}><h2 id="problems-title">Sua clínica ainda perde tempo com processos que poderiam ser simplificados?</h2><p>Sua clínica não precisa de várias ferramentas desconectadas. Precisa de uma gestão integrada.</p></div>
    <dl className={styles.rows}>{content.problems.map(([problem, answer]) => <div key={problem}><dt>{problem}</dt><dd>{answer}</dd></div>)}</dl>
  </div></section>;
}

export function RoleBenefits({ onOpenDemo }: OpenDemo) {
  return <section className={styles.section} aria-labelledby="benefits-title"><div className={styles.container}>
    <h2 id="benefits-title">O que muda na rotina</h2>
    <div className={styles.columns}>{content.roleBenefits.map(item => <div key={item.title} className={styles.strongColumn}><Icon name={item.icon} size={24}/><h3>{item.title}</h3><p>{item.text}</p></div>)}</div>
    <div className={styles.actions}><DemoButton onOpenDemo={onOpenDemo}/></div>
  </div></section>;
}

export function DemoBand({ onOpenDemo, onOpenVideo }: OpenDemo & { onOpenVideo: () => void }) {
  return <section className={`${styles.section} ${styles.dark}`} aria-labelledby="demo-band-title"><div className={`${styles.container} ${styles.split} ${styles.centered}`}>
    <div className={styles.intro}>
      <h2 id="demo-band-title">Use o sistema agora, sem cadastro</h2>
      <p>Percorra um atendimento completo em uma clínica fictícia. Você pode recomeçar quando quiser.</p>
      <ol className={styles.steps}>{content.demoSteps.map(step => <li key={step}>{step}</li>)}</ol>
      <div className={styles.actions}>
        <button type="button" className={shared.secondary} onClick={onOpenDemo}>Iniciar demonstração</button>
        <button type="button" className={styles.videoLink} onClick={onOpenVideo}><Icon name="play" size={18}/> Assistir vídeo (28 s)</button>
      </div>
    </div>
    <div className={styles.screen}><Image src="/institucional/tela-demonstracao.webp" alt="Tela de agendamento da demonstração, com dados fictícios." width={1600} height={1048} sizes="(max-width: 1050px) 100vw, 760px"/></div>
  </div></section>;
}

export function Features() {
  return <section id="recursos" className={styles.section} aria-labelledby="resources-title"><div className={styles.container}>
    <h2 id="resources-title">Da agenda ao financeiro, no mesmo sistema</h2>
    <div className={styles.features}>{content.features.map(feature => <article key={feature.title} className={styles.feature}>
      <div className={styles.featureCopy}><Icon name={feature.icon} size={24}/><h3>{feature.title}</h3><p>{feature.text}</p><ul className={styles.checks}>{feature.items.map(item => <li key={item}><Icon name="check" size={18}/>{item}</li>)}</ul></div>
      <div className={styles.screen}><Image {...feature.image} alt={feature.image.alt} sizes="(max-width: 480px) 180vw, (max-width: 1050px) 100vw, 776px"/></div>
    </article>)}</div>
  </div></section>;
}

export function BeforeAfter() {
  return <section className={`${styles.section} ${styles.tinted}`} aria-labelledby="before-after-title"><div className={styles.container}>
    <h2 id="before-after-title">Como fica o dia a dia</h2>
    <table className={styles.beforeAfter}>
      <thead><tr><th scope="col"><span className={shared.srOnly}>Rotina</span></th><th scope="col">Com ferramentas separadas</th><th scope="col">Com o HealthManager</th></tr></thead>
      <tbody>{content.beforeAfter.map(([topic, before, after]) => <tr key={topic}><th scope="row">{topic}</th><td><span className={styles.mobileLabel}>Antes: </span>{before}</td><td><span className={styles.withIcon}><Icon name="check" size={18}/>{after}</span></td></tr>)}</tbody>
    </table>
  </div></section>;
}

export function Specialties() {
  return <section id="especialidades" className={styles.section} aria-labelledby="specialties-title"><div className={styles.container}>
    <div className={styles.heading}><h2 id="specialties-title">Para o jeito que a sua clínica atende</h2><p>Também atende consultórios médicos, psicólogos, nutricionistas e outros profissionais da saúde.</p></div>
    <div className={styles.columns}>{content.specialties.map(([title, need, resources]) => <div key={title} className={styles.column}><h3>{title}</h3><p className={styles.need}>{need}</p><p>{resources}</p></div>)}</div>
  </div></section>;
}

export function Security() {
  return <section className={`${styles.section} ${styles.tinted}`} aria-labelledby="security-title"><div className={`${styles.container} ${styles.split}`}>
    <div className={styles.intro}><h2 id="security-title">O cuidado com seus pacientes começa pela proteção dos seus dados.</h2></div>
    <dl className={styles.securityGrid}>{content.securityItems.map(([title, text]) => <div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}</dl>
  </div></section>;
}

export function PlanComparison() {
  const names = Object.values(catalog.plans).map(plan => plan.name);
  return <section className={styles.section} aria-labelledby="comparison-title"><div className={styles.container}>
    <h2 id="comparison-title">Compare os planos</h2>
    <table className={styles.comparison}>
      <thead><tr><th scope="col">Recurso</th>{names.map(name => <th key={name} scope="col">{name}</th>)}</tr></thead>
      <tbody><tr><th scope="row">Profissionais</th>{names.map((name, index) => <td key={name}>{content.planProfessionals[index]}</td>)}</tr>{content.planComparison.map(([feature, firstPlan]) => <tr key={feature}><th scope="row">{feature}</th>{names.map((name, index) => <td key={name}>{index >= firstPlan ? <><Icon name="check" size={18}/><span className={shared.srOnly}>Sim</span></> : "Não"}</td>)}</tr>)}</tbody>
    </table>
  </div></section>;
}

export function Faq({ extra = [] }: { extra?: { question: string; answer: string }[] }) {
  const hasContact = whatsappLink(contactMessages.general) !== null;
  return <section id="duvidas" className={`${styles.section} ${styles.tinted}`} aria-labelledby="faq-title"><div className={`${styles.container} ${styles.split}`}>
    <div className={styles.intro}><h2 id="faq-title">Perguntas frequentes</h2>{hasContact && <p>Não encontrou a resposta? <ContactLink className={styles.textLink}>Fale com um especialista</ContactLink>.</p>}</div>
    <div className={shared.questions}>{[...content.questions.filter(item => hasContact || !item.needsContact), ...extra].map(({ question, answer }) => <details key={question} className={shared.question}><summary>{question}<span className={shared.faqPlus}><Icon name="plus"/></span><span className={shared.faqMinus}><Icon name="minus"/></span></summary><p>{answer}</p></details>)}</div>
  </div></section>;
}

export function FinalCta({ onOpenDemo }: OpenDemo) {
  return <section className={`${styles.section} ${styles.brandBand}`} aria-labelledby="final-title"><div className={styles.container}>
    <div className={styles.heading}><h2 id="final-title">Veja como sua clínica funcionaria no HealthManager</h2><p>A demonstração abre na hora e usa dados fictícios.</p></div>
    <div className={styles.actions}><DemoButton onOpenDemo={onOpenDemo}/><ContactLink/></div>
  </div></section>;
}

export function Footer() {
  const contact = whatsappLink(contactMessages.general);
  return <footer className={styles.footer}><div className={styles.container}>
    <div className={styles.footerTop}>
      <div><Brand/><p>Gestão para clínicas e consultórios.</p></div>
      <nav aria-label="Rodapé"><strong>Produto</strong><a href="#recursos">Funcionalidades</a><a href="#especialidades">Especialidades</a><a href="#planos">Planos</a><Link href="/">Entrar no sistema</Link></nav>
      {contact && <div className={styles.footerColumn}><strong>Contato</strong><ContactLink className={styles.footerLink}/></div>}
    </div>
    <div className={styles.copyright}><span>© HealthManager · {privacyController.legalName}</span><Link href="/termos" className={styles.footerLink}>Termos de Uso</Link><Link href="/privacidade" className={styles.footerLink}>Política de Privacidade</Link></div>
  </div></footer>;
}
