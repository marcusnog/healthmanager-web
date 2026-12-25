import type { IconName } from "./institutional-icons";
import catalog from "./plan-catalog.json";

export const problems = [
  ["Agenda espalhada em papel, planilha e mensagens", "Uma agenda por dia, semana e mês, com a situação de cada consulta."],
  ["Faltas e horários vazios", "Veja quais consultas ainda não foram confirmadas e fale com o paciente antes."],
  ["Prontuário difícil de localizar", "Histórico e documentos ficam no cadastro do paciente."],
  ["Recebimentos sem controle", "Cada consulta gera uma conta a receber, com o valor pago e o que está em aberto."],
  ["Repasse calculado à mão", "O percentual de cada profissional é cadastrado uma vez e aplicado aos recebimentos."],
  ["Equipe com acesso a mais do que precisa", "Você escolhe as telas de cada usuário."],
] as const;

export const roleBenefits: { icon: IconName; title: string; text: string }[] = [
  { icon: "calendar", title: "Para a recepção", text: "Agenda, confirmação e conversa com o paciente no mesmo sistema. Menos troca de tela, menos anotação solta." },
  { icon: "record", title: "Para quem atende", text: "Histórico, documentos e evolução clínica à mão durante a consulta." },
  { icon: "wallet", title: "Para quem administra", text: "Contas, repasses e relatórios com os dados da própria operação, sem refazer planilha." },
];

export const demoSteps = ["Agende uma consulta", "Confirme o horário", "Atenda o paciente", "Registre a evolução", "Receba o pagamento"];

export type Feature = {
  icon: IconName; title: string; text: string; items: string[];
  image: { src: string; width: number; height: number; alt: string };
};

export const features: Feature[] = [
  {
    icon: "calendar", title: "Agenda", text: "Organize os horários e veja a situação de cada consulta.",
    items: ["Visões de dia, semana e mês", "Agenda separada por profissional", "Consultas em grupo e compromissos"],
    image: { src: "/institucional/tela-agenda-dia.webp", width: 1600, height: 1001, alt: "Agenda do dia com os horários de dois profissionais lado a lado." },
  },
  {
    icon: "record", title: "Pacientes e prontuário", text: "Encontre o histórico no cadastro, sem procurar em pastas.",
    items: ["Cadastro e documentos do paciente", "Evolução clínica por atendimento", "Portal para o paciente"],
    image: { src: "/institucional/tela-pacientes.webp", width: 1600, height: 811, alt: "Lista de pacientes ao lado do histórico de consultas de uma paciente fictícia." },
  },
  {
    icon: "message", title: "Atendimento", text: "Reúna as conversas do WhatsApp para a recepção responder.",
    items: ["Conversas em uma única tela", "Mensagem ao confirmar ou cancelar", "Requer conta da Meta configurada"],
    image: { src: "/institucional/tela-atendimento.webp", width: 1600, height: 863, alt: "Conversa com um paciente fictício e a consulta vinculada a ela." },
  },
  {
    icon: "wallet", title: "Financeiro", text: "Saiba o que entrou, o que falta receber e o que é de cada profissional.",
    items: ["Contas a receber e a pagar", "Repasses por percentual cadastrado", "Relatórios em planilha e PDF"],
    image: { src: "/institucional/tela-financeiro.webp", width: 1600, height: 894, alt: "Contas a receber com valor original, recebido, em aberto e vencimento." },
  },
  {
    icon: "users", title: "Equipe e permissões", text: "Cada pessoa vê somente as telas de que precisa.",
    items: ["Perfis para administração, recepção e profissionais", "Telas liberadas por usuário"],
    image: { src: "/institucional/tela-equipe.webp", width: 1600, height: 516, alt: "Lista de usuários com o perfil e a quantidade de telas liberadas." },
  },
];

export const beforeAfter = [
  ["Agenda", "Papel, planilha e mensagens", "Agenda única da equipe"],
  ["Histórico do paciente", "Pastas e conversas", "No cadastro do paciente"],
  ["Recebimentos", "Conferidos no fim do mês", "Ligados a cada consulta"],
  ["Repasses", "Calculados à mão", "Calculados pelo percentual cadastrado"],
  ["Acessos", "Senha compartilhada", "Usuário e telas por pessoa"],
] as const;

export const specialties = [
  ["Clínicas de estética", "Pacotes, aplicações e retorno de cada paciente.", "Produtos, pacotes, controle de aplicações e contas a receber."],
  ["Fisioterapeutas", "Sessões recorrentes e turmas no mesmo dia.", "Agenda por profissional, consultas em grupo e evolução clínica."],
  ["Clínicas multidisciplinares", "Várias agendas, convênios e percentuais.", "Especialidades, convênios, permissões e repasses."],
] as const;

export const securityItems = [
  ["Acesso por perfil", "Cada usuário entra com o próprio login e vê somente as telas liberadas."],
  ["Dados separados por clínica", "As informações de uma clínica não ficam acessíveis a outra."],
  ["Senha e conexão protegidas", "Senhas guardadas com hash e acesso ao sistema por HTTPS."],
  ["Registro de ações", "Operações importantes ficam registradas para consulta."],
] as const;

export const planProfessionals = ["1", "Até 3", "Até 10"] as const;

/** Recurso e o primeiro plano que o inclui (0 = Essencial, 1 = Profissional, 2 = Clínica). */
export const planComparison = [
  ["Agenda, pacientes e prontuário", 0],
  ["Portal do paciente", 0],
  ["Atendimento via WhatsApp", 1],
  ["Contas a pagar e receber", 1],
  ["Relatórios financeiros", 1],
  ["Produtos e pacotes", 1],
  ["Equipe e permissões", 1],
  ["Repasses e comissões", 1],
  ["Convênios e especialidades", 2],
] as const;

export const questions: { question: string; answer: string; needsContact?: boolean }[] = [
  { question: "Preciso instalar algum programa?", answer: "Não. O HealthManager funciona no navegador, com acesso por login e senha." },
  { question: "Posso testar antes de contratar?", answer: "Sim. A demonstração desta página abre na hora, sem cadastro, com dados fictícios." },
  { question: "Serve para consultório individual?", answer: "Sim. O sistema atende de consultórios individuais a clínicas com vários profissionais." },
  { question: "Minha equipe pode ter acessos diferentes?", answer: "Sim. Há perfis para administração, recepção e profissionais, e você escolhe as telas de cada usuário." },
  { question: "Como funciona a integração com o WhatsApp?", answer: "As conversas ficam reunidas na tela de atendimento. A clínica precisa de uma conta do WhatsApp Business configurada na Meta, que pode cobrar pelas mensagens enviadas." },
  { question: "Consigo exportar informações?", answer: "Sim. Os relatórios podem ser exportados em planilha e PDF." },
  { question: "Como trago os dados do meu sistema atual?", answer: "Fale com a nossa equipe. Avaliamos o formato dos seus dados antes da contratação.", needsContact: true },
  { question: "Qual a diferença entre o plano mensal e o anual?", answer: `O anual tem ${catalog.annualDiscountPercent}% de desconto sobre o valor mensal e é cobrado pelos 12 meses.` },
  { question: "O preço é por profissional?", answer: "Não. O valor é por clínica: 1 profissional no Essencial, até 3 no Profissional e até 10 no Clínica. Recepção e administração não contam nesse limite." },
  { question: "Existe fidelidade?", answer: "Não no plano mensal, que pode ser cancelado quando você quiser. O anual vale por 12 meses. Nos dois, o acesso continua até o fim do período já pago." },
  { question: "Como funciona o suporte?", answer: "O atendimento é feito pela nossa equipe no WhatsApp.", needsContact: true },
];
