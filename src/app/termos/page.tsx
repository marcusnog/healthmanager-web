import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "../institucional/institutional-brand";
import { Icon } from "../institucional/institutional-icons";
import site from "../institucional/institutional.module.css";
import styles from "../privacidade/privacidade.module.css";
import { privacyController as company } from "../privacidade/privacy-controller";
import { terms } from "./terms";

export const metadata: Metadata = {
  title: "Termos de Uso | HealthManager",
  description: "Condições de contratação e uso do HealthManager: teste, cobrança, cancelamento, reembolso e responsabilidades.",
};

export default function TermsPage() {
  const email = <a href={`mailto:${company.email}`}>{company.email}</a>;

  return <div className={site.site}>
    <header className={site.header}>
      <div className={`${site.container} ${styles.headerRow}`}>
        <Brand href="/institucional"/>
        <Link href="/institucional" className={styles.back}>Voltar ao site</Link>
      </div>
    </header>

    <main className={styles.document}>
      <h1>Termos de Uso</h1>
      <p className={styles.updated}>Última atualização: {terms.updatedAt}</p>
      <p>Estes termos valem para a contratação e o uso do HealthManager, sistema on-line de gestão para clínicas e consultórios, fornecido por {company.legalName}. Quem contrata em nome de uma clínica declara ter autorização para isso.</p>

      <h2>1. Conta e acesso</h2>
      <ul>
        <li>A clínica escolhe quem usa o sistema e quais telas cada pessoa acessa.</li>
        <li>Cada pessoa deve usar o próprio login e manter a senha em segredo.</li>
        <li>Se houver suspeita de acesso indevido, a clínica deve trocar a senha e nos avisar.</li>
      </ul>

      <h2>2. Planos e preços</h2>
      <p>Os planos, os preços e a quantidade de profissionais de cada um estão na <Link href="/institucional#planos">página de planos</Link>. O preço é por clínica, no ciclo mensal ou anual. O valor e a data da primeira cobrança aparecem antes da confirmação.</p>

      <h2>3. Teste gratuito</h2>
      <ul>
        <li>A primeira contratação tem {terms.trialDays} dias grátis, com cartão obrigatório.</li>
        <li>Se você não cancelar até o fim do teste, a assinatura começa e o cartão é cobrado automaticamente, mesmo que o cadastro da clínica não tenha sido concluído.</li>
        <li>Cancelando antes do fim do teste, nada é cobrado.</li>
        <li>Quem já contratou antes não recebe um novo teste.</li>
      </ul>

      <h2>4. Cobrança e renovação</h2>
      <p>A assinatura é renovada automaticamente a cada mês ou a cada ano, conforme o ciclo escolhido. Os pagamentos são processados pela Stripe, e não guardamos o número do cartão. Se uma cobrança falhar, novas tentativas podem ser feitas. Se o pagamento não for regularizado, a assinatura é cancelada e o acesso, suspenso.</p>

      <h2>5. Cancelamento e reembolso</h2>
      <ul>
        <li>Não há multa por cancelamento. Ele pode ser feito pelo próprio sistema ou pelo e-mail {email}.</li>
        <li>O acesso continua até o fim do teste ou do período já pago, e não há nova cobrança depois disso.</li>
        <li>Devolvemos o valor integral se você pedir em até {terms.refundDays} dias após a primeira cobrança. O reembolso também encerra a assinatura.</li>
        <li>Depois desse prazo, o período já pago não é devolvido, salvo quando a lei determinar.</li>
      </ul>

      <h2>6. Responsabilidades da clínica</h2>
      <ul>
        <li>Inserir informações corretas e ter base legal para tratar os dados de pacientes e da equipe.</li>
        <li>Cumprir as normas da profissão, inclusive sobre prontuário, sigilo e guarda de documentos.</li>
        <li>Não usar o sistema para fins ilegais, nem tentar acessar dados de outras clínicas ou prejudicar o serviço.</li>
      </ul>
      <p>O HealthManager é uma ferramenta de gestão. Ele não substitui a avaliação nem a decisão do profissional de saúde.</p>

      <h2>7. Dados e privacidade</h2>
      <p>Os dados inseridos pela clínica continuam sendo dela. Ela decide como usar os dados de pacientes, e nós os tratamos em nome dela para prestar o serviço. Os dados de quem visita o site ou contrata seguem a <Link href="/privacidade">Política de Privacidade</Link>.</p>
      <p>Para pedir uma cópia ou a exclusão dos dados da clínica após o cancelamento, escreva para {email}. Podemos manter o que a lei exigir.</p>

      <h2>8. Disponibilidade e integrações</h2>
      <p>Trabalhamos para manter o sistema no ar, mas pode haver interrupções para manutenção ou por falhas. Recursos que dependem de terceiros, como o WhatsApp, exigem conta própria e seguem as regras de cada fornecedor.</p>

      <h2>9. Mudanças nestes termos</h2>
      <p>Podemos atualizar os termos e os preços. Mudanças que afetem uma assinatura em andamento serão avisadas por e-mail antes de valer, e você poderá cancelar se não concordar.</p>

      <h2>10. Lei e contato</h2>
      <p>Estes termos seguem a lei brasileira e não limitam direitos garantidos por ela. Dúvidas, cancelamentos e reembolsos: {email}.</p>
    </main>

    <footer className={site.footer}><div className={site.container}><Brand href="/institucional"/><p>Gestão para clínicas e consultórios.</p><Link href="/">Entrar no sistema <Icon name="external" size={16}/></Link></div></footer>
  </div>;
}
