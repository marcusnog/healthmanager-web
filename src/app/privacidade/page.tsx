import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "../institucional/institutional-brand";
import { Icon } from "../institucional/institutional-icons";
import site from "../institucional/institutional.module.css";
import styles from "./privacidade.module.css";
import { privacyController as controller } from "./privacy-controller";

export const metadata: Metadata = {
  title: "Política de Privacidade | HealthManager",
  description: "Saiba quais dados o HealthManager coleta de interessados, para que os utiliza e como solicitar a exclusão.",
};

export default function PrivacyPage() {
  const email = <a href={`mailto:${controller.email}`}>{controller.email}</a>;

  return <div className={site.site}>
    <header className={site.header}>
      <div className={`${site.container} ${styles.headerRow}`}>
        <Brand href="/institucional"/>
        <Link href="/institucional" className={styles.back}>Voltar ao site</Link>
      </div>
    </header>

    <main className={styles.document}>
      <h1>Política de Privacidade</h1>
      <p className={styles.updated}>Última atualização: {controller.updatedAt}</p>
      <p>Esta política explica como tratamos os dados de quem visita nosso site, preenche nossos formulários em anúncios ou pede contato sobre o HealthManager, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).</p>

      <h2>1. Quem é responsável pelos dados</h2>
      <p>{controller.legalName}, responsável pelo HealthManager, é a controladora dos dados descritos nesta política. Contato para assuntos de privacidade: {email}.</p>

      <h2>2. Quais dados coletamos</h2>
      <ul>
        <li><strong>Formulários de anúncios no Facebook e no Instagram:</strong> nome, número de WhatsApp e quantidade de profissionais que atendem na clínica.</li>
        <li><strong>Contratação pelo site:</strong> e-mail do administrador, plano e ciclo de cobrança escolhidos.</li>
        <li><strong>Contato e demonstração:</strong> as informações que você nos enviar durante a conversa.</li>
        <li><strong>Navegação:</strong> dados técnicos de acesso, como endereço IP, navegador e páginas visitadas, usados para segurança e estatísticas.</li>
      </ul>
      <p>Não pedimos dados de saúde nem informações de pacientes nesses canais. Por favor, não os envie.</p>

      <h2>3. Para que usamos</h2>
      <ul>
        <li>Entrar em contato pelo WhatsApp para agendar e realizar a demonstração solicitada.</li>
        <li>Responder dúvidas, apresentar planos e dar andamento à contratação.</li>
        <li>Medir o resultado dos anúncios e melhorar o site.</li>
        <li>Proteger o serviço e cumprir obrigações legais.</li>
      </ul>
      <p>Tratamos esses dados para atender ao seu pedido antes de um eventual contrato, por legítimo interesse, para cumprir obrigações legais ou com o seu consentimento, quando ele for necessário. Não vendemos seus dados.</p>

      <h2>4. Com quem compartilhamos</h2>
      <p>Compartilhamos apenas o necessário com fornecedores que nos ajudam a operar:</p>
      <ul>
        <li><strong>Meta:</strong> formulários de anúncios e mensagens pelo WhatsApp.</li>
        <li><strong>Stripe:</strong> processamento de pagamentos, quando houver contratação.</li>
        <li><strong>Hospedagem, segurança e estatísticas do site,</strong> incluindo a Cloudflare.</li>
        <li><strong>Autoridades públicas,</strong> quando a lei exigir.</li>
      </ul>
      <p>Alguns desses fornecedores podem tratar dados fora do Brasil. Nesses casos, observamos as regras da LGPD para transferência internacional. O uso que a Meta faz dos dados em suas plataformas segue também a <a href="https://www.facebook.com/privacy/policy/" target="_blank" rel="noreferrer">política de privacidade da Meta</a>.</p>

      <h2>5. Por quanto tempo guardamos</h2>
      <p>Se você não contratar o HealthManager, excluímos seus dados de contato em até 12 meses após a última interação, ou antes, se você pedir. Podemos manter por mais tempo o que for necessário para cumprir a lei ou exercer direitos.</p>

      <h2 id="direitos">6. Seus direitos e como pedir a exclusão</h2>
      <p>Você pode confirmar se tratamos seus dados, acessá-los, corrigi-los, pedir a portabilidade ou a exclusão, saber com quem foram compartilhados, retirar o consentimento e se opor ao uso.</p>
      <p>Para isso, escreva para {email} com o nome e o telefone informados no formulário. Podemos pedir uma confirmação de identidade antes de atender. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).</p>

      <h2>7. Dados de pacientes no sistema</h2>
      <p>Esta política não trata dos prontuários e cadastros mantidos por clínicas no HealthManager. A clínica decide como usar esses dados, e nós os tratamos em nome dela. Se você é paciente, procure primeiro a clínica que o atende.</p>

      <h2>8. Segurança e atualizações</h2>
      <p>Adotamos medidas técnicas e administrativas para proteger os dados, como conexão criptografada e controle de acesso. Se esta política mudar, publicaremos a nova versão nesta página com a data atualizada.</p>
    </main>

    <footer className={site.footer}><div className={site.container}><Brand href="/institucional"/><p>Gestão para clínicas e consultórios.</p><Link href="/">Entrar no sistema <Icon name="external" size={16}/></Link></div></footer>
  </div>;
}
