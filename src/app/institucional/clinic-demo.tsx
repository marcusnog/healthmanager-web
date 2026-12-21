"use client";

import { useState, type FormEvent } from "react";
import { Icon, type IconName } from "./institutional-icons";
import styles from "./clinic-demo.module.css";

const patients = [
  { id: "mariana", name: "Mariana Alves", initials: "MA", color: "purple", since: "Março de 2025", contact: "WhatsApp", note: "Prefere atendimentos pela manhã.", message: "Olá! Gostaria de confirmar o horário da minha consulta." },
  { id: "rafael", name: "Rafael Santos", initials: "RS", color: "blue", since: "Junho de 2025", contact: "WhatsApp", note: "Cadastro atualizado para esta demonstração.", message: "Bom dia! Confirmo minha consulta de retorno de hoje." },
  { id: "camila", name: "Camila Martins", initials: "CM", color: "green", since: "Janeiro de 2026", contact: "WhatsApp", note: "Prefere receber os lembretes pelo WhatsApp.", message: "Olá, preciso de orientações sobre o meu retorno." },
  { id: "lucas", name: "Lucas Ferreira", initials: "LF", color: "orange", since: "Abril de 2026", contact: "WhatsApp", note: "Paciente disponível para novo agendamento.", message: "Olá, gostaria de agendar uma consulta." },
] as const;
type Patient = (typeof patients)[number];

const services = [
  { id: "consulta", label: "Consulta clínica", amount: 250 },
  { id: "retorno", label: "Retorno", amount: 150 },
  { id: "avaliacao", label: "Avaliação", amount: 200 },
] as const;

type Status = "Agendada" | "Confirmada" | "Em atendimento" | "Concluída";
type Appointment = { id: number; patientId: Patient["id"]; time: string; serviceId: (typeof services)[number]["id"]; status: Status };
const initialAppointments: Appointment[] = [
  { id: 1, patientId: "camila", time: "09:00", serviceId: "consulta", status: "Concluída" },
  { id: 2, patientId: "mariana", time: "10:30", serviceId: "consulta", status: "Confirmada" },
  { id: 3, patientId: "rafael", time: "14:30", serviceId: "retorno", status: "Agendada" },
];
const slots = ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "13:30", "14:00", "14:30", "15:00", "15:30", "16:00"];
const tabs: { id: "agenda" | "patients" | "messages" | "finance"; label: string; icon: IconName }[] = [
  { id: "agenda", label: "Agenda", icon: "calendar" },
  { id: "patients", label: "Pacientes", icon: "users" },
  { id: "messages", label: "Atendimento", icon: "message" },
  { id: "finance", label: "Financeiro", icon: "wallet" },
];
const replies = ["Posso ajudar você com o agendamento.", "Obrigada por entrar em contato.", "Nossa equipe está disponível para orientações."];
const person = (id: Appointment["patientId"]) => patients.find(patient => patient.id === id)!;
const service = (id: Appointment["serviceId"]) => services.find(item => item.id === id)!;
const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const statusClass = { Agendada: styles.pending, Confirmada: styles.confirmed, "Em atendimento": styles.progress, Concluída: styles.success };
const evolutions = ["Atendimento realizado e orientações registradas.", "Retorno recomendado para acompanhamento.", "Avaliação concluída, sem novas demandas registradas."];
const initialEvolution: Record<number,string> = { 1: evolutions[0] };

function Avatar({ patient }: { patient: Patient }) {
  return <span className={`${styles.avatar} ${styles[patient.color]}`} aria-hidden="true">{patient.initials}</span>;
}

function Badge({ text, tone }: { text: string; tone: string }) {
  return <span className={`${styles.badge} ${tone}`}><span aria-hidden="true"/>{text}</span>;
}

function Metric({ label, value, icon, tint }: { label: string; value: string | number; icon: IconName; tint?: string }) {
  return <div className={styles.metric}><span className={`${styles.metricIcon} ${tint ?? ""}`}><Icon name={icon} size={19}/></span><div><p>{label}</p><strong>{value}</strong></div></div>;
}

export function ClinicDemo() {
  const [tab, setTab] = useState<(typeof tabs)[number]["id"]>("agenda");
  const [appointments, setAppointments] = useState(initialAppointments);
  const [received, setReceived] = useState<number[]>([1]);
  const [showBooking, setShowBooking] = useState(false);
  const [patientId, setPatientId] = useState<Patient["id"]>("lucas");
  const [slot, setSlot] = useState("");
  const [serviceId, setServiceId] = useState<Appointment["serviceId"]>("consulta");
  const [query, setQuery] = useState("");
  const [selectedPatient, setSelectedPatient] = useState<Patient["id"]>("mariana");
  const [selectedChat, setSelectedChat] = useState<Patient["id"]>("rafael");
  const [messages, setMessages] = useState<Record<string,string[]>>({ mariana: ["Olá, Mariana! Seu horário está reservado."], camila: [] });
  const [patientConfirmed, setPatientConfirmed] = useState<Patient["id"][]>(["rafael"]);
  const [feedback, setFeedback] = useState("");
  const [clinicalNotes, setClinicalNotes] = useState(initialEvolution);
  const [selectedEvolution, setSelectedEvolution] = useState(evolutions[0]);
  const [finishing, setFinishing] = useState<number | null>(null);
  const completed = appointments.filter(item => item.status === "Concluída");
  const pending = appointments.filter(item => !received.includes(item.id));
  const paid = appointments.filter(item => received.includes(item.id));
  const total = (items: Appointment[]) => items.reduce((sum, item) => sum + service(item.serviceId).amount, 0);
  const available = slots.filter(time => !appointments.some(item => item.time === time));
  const chats = patients.filter(patient => patient.message);
  const waiting = chats.filter(patient => !messages[patient.id]?.length).length;
  const currentPatient = person(selectedPatient);
  const currentChat = person(selectedChat);
  const matches = patients.filter(patient => patient.name.toLocaleLowerCase("pt-BR").includes(query.trim().toLocaleLowerCase("pt-BR")));

  function navigate(nextTab: typeof tab) {
    setTab(nextTab);
  }

  function reset() {
    setAppointments(initialAppointments);
    setReceived([1]);
    setShowBooking(false);
    setPatientId("lucas");
    setServiceId("consulta");
    setSlot("");
    setQuery("");
    setSelectedPatient("mariana");
    setSelectedChat("rafael");
    setMessages({ mariana: ["Olá, Mariana! Seu horário está reservado."], camila: [] });
    setPatientConfirmed(["rafael"]);
    setTab("agenda");
    setFeedback("Demonstração reiniciada. Você pode experimentar novamente.");
    setClinicalNotes(initialEvolution);
    setSelectedEvolution(evolutions[0]);
    setFinishing(null);
  }

  function book(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!available.includes(slot)) {
      setFeedback("Escolha um horário livre.");
      return;
    }
    const nextId = Math.max(...appointments.map(item => item.id)) + 1;
    const appointment: Appointment = { id: nextId, patientId, time: slot, serviceId, status: "Agendada" };
    setAppointments(current => [...current, appointment].sort((a, b) => a.time.localeCompare(b.time)));
    setFeedback(`Consulta de ${person(patientId).name} agendada às ${slot}. Valor incluído nas contas a receber.`);
    setShowBooking(false);
    setSlot("");
  }

  function updateAppointment(item: Appointment) {
    const next: Status = item.status === "Agendada" ? "Confirmada" : item.status === "Confirmada" ? "Em atendimento" : "Concluída";
    if (next === "Concluída") {
      setClinicalNotes(current => ({ ...current, [item.id]: selectedEvolution }));
      setFinishing(null);
    }
    setAppointments(current => current.map(appointment => appointment.id === item.id ? { ...appointment, status: next } : appointment));
    setFeedback(next === "Concluída" ? `Consulta de ${person(item.patientId).name} concluída, evolução registrada. Consulte o financeiro para conferir o recebimento.` : `Consulta de ${person(item.patientId).name}: ${next.toLocaleLowerCase("pt-BR")}.`);
  }

  function receive(item: Appointment) {
    setReceived(current => current.includes(item.id) ? current : [...current, item.id]);
    setFeedback(`Recebimento de ${money(service(item.serviceId).amount)} registrado na simulação.`);
  }

  function reply(text: string) {
    setMessages(current => ({ ...current, [selectedChat]: [...(current[selectedChat] ?? []), text] }));
    setFeedback(`Resposta registrada na conversa simulada de ${currentChat.name}.`);
  }

  const actionLabel = (item: Appointment) => item.status === "Agendada" ? "Confirmar" : item.status === "Confirmada" ? "Iniciar atendimento" : "Concluir";
  const chatAppointment = appointments.find(item => item.patientId === selectedChat && item.status === "Agendada");

  return <div className={styles.workspace}>
    <div className={styles.toolbar}>
      <div className={styles.clinic}><span className={styles.clinicIcon}><Icon name="building" size={20}/></span><div><strong>Clínica Aurora</strong><small>Ambiente de demonstração</small></div></div>
      <button type="button" className={styles.reset} onClick={reset}><Icon name="arrow" size={16}/> Reiniciar demo</button>
    </div>
    <nav className={styles.nav} aria-label="Áreas da demonstração">{tabs.map(item => <button key={item.id} type="button" aria-pressed={tab === item.id} onClick={() => navigate(item.id)}><Icon name={item.icon} size={19}/><span>{item.label}</span>{item.id === "messages" && waiting > 0 && <small aria-label={`${waiting} aguardando resposta`}>{waiting}</small>}</button>)}</nav>
    <div className={styles.content}>
      <div className={styles.feedback} role="status" aria-live="polite">{feedback && <><Icon name="check" size={16}/>{feedback}</>}</div>
      {tab === "agenda" && <>
        <div className={styles.heading}><div><h3>Consultas de hoje</h3><p>Gerencie os agendamentos desta clínica fictícia.</p></div><button type="button" className={styles.primary} onClick={() => setShowBooking(!showBooking)}><Icon name={showBooking ? "minus" : "plus"} size={17}/>{showBooking ? "Cancelar agendamento" : "Nova consulta"}</button></div>
        <div className={styles.metrics}><Metric label="Consultas" value={appointments.length} icon="calendar"/><Metric label="Confirmadas" value={appointments.filter(item => item.status === "Confirmada").length} icon="check" tint={styles.green}/><Metric label="Concluídas" value={completed.length} icon="record" tint={styles.blue}/></div>
        {showBooking && <form className={styles.booking} onSubmit={book}>
          <h4>Agendar consulta</h4><div className={styles.formFields}>
            <label>Paciente<select value={patientId} onChange={event => setPatientId(event.target.value as Patient["id"])}>{patients.map(patient => <option key={patient.id} value={patient.id}>{patient.name}</option>)}</select></label>
            <label>Horário livre<select required value={slot} onChange={event => setSlot(event.target.value)}><option value="">Selecione o horário</option>{available.map(time => <option key={time}>{time}</option>)}</select></label>
            <label>Serviço<select value={serviceId} onChange={event => setServiceId(event.target.value as Appointment["serviceId"])}>{services.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          </div><div className={styles.bookingActions}><span>Valor do serviço <strong>{money(service(serviceId).amount)}</strong></span><button type="submit" className={styles.primary} disabled={!slot}>Agendar consulta</button></div>
        </form>}
        <div className={styles.list} aria-label="Agenda da clínica">
          <div className={styles.listHeading}><strong>Horário e paciente</strong><strong>Situação</strong><strong>Ação</strong></div>
          {appointments.map(item => <div key={item.id} className={styles.appointmentRow}>
            <div className={styles.identity}><span className={styles.time}>{item.time}</span><Avatar patient={person(item.patientId)}/><div><strong>{person(item.patientId).name}</strong><small>{service(item.serviceId).label}</small></div></div>
            <Badge text={item.status} tone={statusClass[item.status]}/>
            {item.status === "Concluída" ? <button className={styles.textButton} type="button" onClick={() => navigate("finance")}>Ver financeiro <Icon name="chevron" size={15}/></button> : <button type="button" className={styles.outline} aria-label={`${actionLabel(item)} consulta de ${person(item.patientId).name}`} onClick={() => item.status === "Em atendimento" ? setFinishing(item.id) : updateAppointment(item)}>{actionLabel(item)} <Icon name="check" size={15}/></button>}
            {finishing === item.id && <div className={styles.finish}><label>Registrar evolução<select value={selectedEvolution} onChange={event => setSelectedEvolution(event.target.value)}>{evolutions.map(note => <option key={note}>{note}</option>)}</select></label><button type="button" className={styles.primary} onClick={() => updateAppointment(item)}>Salvar evolução e concluir</button></div>}
          </div>)}
        </div>
        <div className={styles.guide}><span className={styles.guideIcon}><Icon name="play" size={18}/></span><div><strong>Experimente o fluxo completo</strong><p>Agende, confirme, inicie o atendimento, registre a evolução e receba no financeiro.</p></div><button type="button" className={styles.textButton} onClick={() => navigate("finance")}>Abrir financeiro <Icon name="arrow" size={16}/></button></div>
      </>}
      {tab === "patients" && <>
        <div className={styles.heading}><div><h3>Pacientes e prontuários</h3><p>Busque uma ficha e consulte o histórico de agendamentos.</p></div><span className={styles.count}>{patients.length} pacientes</span></div>
        <div className={styles.split}>
          <section className={styles.directory} aria-label="Lista de pacientes"><label className={styles.search}>Buscar paciente<input value={query} onChange={event => setQuery(event.target.value)} placeholder="Nome do paciente"/></label>
            {matches.map(patient => <button className={styles.directoryItem} key={patient.id} type="button" aria-pressed={selectedPatient === patient.id} onClick={() => setSelectedPatient(patient.id)}><Avatar patient={patient}/><span><strong>{patient.name}</strong><small>Paciente ativo</small></span><Icon name="chevron" size={17}/></button>)}
            {!matches.length && <p className={styles.empty}>Nenhum paciente encontrado.</p>}
          </section>
          <section className={styles.detail} aria-label="Prontuário do paciente"><div className={styles.profile}><Avatar patient={currentPatient}/><div><h4>{currentPatient.name}</h4><small>Paciente desde {currentPatient.since}</small></div><Badge text="Ativo" tone={styles.success}/></div><div className={styles.profileInfo}><p><small>Canal de atendimento</small><strong>{currentPatient.contact}</strong></p><p><small>Observação cadastrada</small><strong>{currentPatient.note}</strong></p></div><h4>Prontuário e histórico de consultas</h4>
            {appointments.filter(item => item.patientId === selectedPatient).map(item => <div key={item.id}><div className={styles.history}><span className={styles.metricIcon}><Icon name="calendar" size={17}/></span><div><strong>{service(item.serviceId).label}</strong><small>Hoje, às {item.time}</small></div><Badge text={item.status} tone={statusClass[item.status]}/></div>{clinicalNotes[item.id] && <div className={styles.clinicalNote}><Icon name="record" size={17}/><div><strong>Evolução clínica</strong><p>{clinicalNotes[item.id]}</p></div></div>}</div>)}
            <div className={styles.history}><span className={styles.metricIcon}><Icon name="calendar" size={17}/></span><div><strong>Consulta clínica</strong><small>12/11/2026</small></div><Badge text="Concluída" tone={styles.success}/></div><div className={styles.clinicalNote}><Icon name="record" size={17}/><div><strong>Evolução anterior (exemplo)</strong><p>Avaliação de rotina realizada. Acompanhamento agendado conforme necessidade.</p></div></div>
          </section>
        </div>
      </>}
      {tab === "messages" && <>
        <div className={styles.heading}><div><h3>Conversas recentes</h3><p>Atendimento pelo WhatsApp simulado, com confirmações na agenda.</p></div><span className={styles.count}>{waiting} aguardando resposta</span></div>
        <div className={styles.split}>
          <section className={styles.directory} aria-label="Conversas">{chats.map(patient => <button className={styles.directoryItem} key={patient.id} type="button" aria-pressed={selectedChat === patient.id} onClick={() => setSelectedChat(patient.id)}><Avatar patient={patient}/><span><strong>{patient.name}</strong><small>{messages[patient.id]?.length ? "Respondida" : "Aguardando resposta"}</small></span>{!messages[patient.id]?.length && <span className={styles.unread} aria-hidden="true"/>}<Icon name="chevron" size={17}/></button>)}</section>
          <section className={styles.detail} aria-label="Conversa selecionada"><div className={styles.profile}><Avatar patient={currentChat}/><div><h4>{currentChat.name}</h4><small>Canal de atendimento simulado</small></div><Badge text={messages[selectedChat]?.length ? "Respondida" : "Em aberto"} tone={messages[selectedChat]?.length ? styles.success : styles.pending}/></div>
            <div className={styles.chat} aria-live="polite"><div className={styles.bubble}>{currentChat.message}<small>Paciente · 09:12</small></div>{selectedChat !== "rafael" && patientConfirmed.includes(selectedChat) && <div className={styles.bubble}>Confirmo minha consulta, obrigada!<small>Paciente · Confirmação simulada</small></div>}{(messages[selectedChat] ?? []).map((text, index) => <div key={index} className={`${styles.bubble} ${styles.sent}`}>{text}<small>Você · Resposta simulada</small></div>)}</div>
            <h4>Respostas rápidas</h4><div className={styles.quickReplies}>{replies.map(text => <button key={text} type="button" className={styles.outline} onClick={() => reply(text)}>{text}</button>)}</div>
            {chatAppointment && <div className={styles.confirmChat}><Icon name="calendar" size={20}/><div><strong>Consulta vinculada às {chatAppointment.time}</strong><p>{patientConfirmed.includes(selectedChat) ? "Confirmação do paciente recebida na simulação." : "Aguardando confirmação do paciente."}</p></div>{patientConfirmed.includes(selectedChat) ? <button type="button" className={styles.primary} onClick={() => { updateAppointment(chatAppointment); reply("Sua consulta foi confirmada na agenda."); }}>Confirmar na agenda</button> : <button type="button" className={styles.outline} onClick={() => setPatientConfirmed(current => [...current, selectedChat])}>Simular confirmação</button>}</div>}
          </section>
        </div>
      </>}
      {tab === "finance" && <>
        <div className={styles.heading}><div><h3>Contas a receber</h3><p>Valores gerados pelas consultas agendadas na demonstração.</p></div><span className={styles.count}>Hoje</span></div>
        <div className={styles.metrics}><Metric label="Total do dia" value={money(total(appointments))} icon="wallet"/><Metric label="Recebido" value={money(total(paid))} icon="check" tint={styles.green}/><Metric label="A receber" value={money(total(pending))} icon="record" tint={styles.orange}/></div>
        <div className={styles.charts}><div className={styles.progressPanel}><div><strong>Recebimentos do dia</strong><span>{paid.length} de {appointments.length} consultas recebidas</span></div><div className={styles.progressTrack} role="img" aria-label={`${Math.round(total(paid)/Math.max(total(appointments),1)*100)}% recebido`}><span style={{width: `${total(paid)/Math.max(total(appointments),1)*100}%`}}/></div><div className={styles.legend}><span><i/> Recebido · {money(total(paid))}</span><span><i/> Em aberto · {money(total(pending))}</span></div></div><div className={styles.progressPanel}><strong>Valores por serviço</strong><div className={styles.serviceChart}>{services.map(item => { const value=total(appointments.filter(appointment => appointment.serviceId === item.id)); return <div key={item.id}><span>{item.label}<strong>{money(value)}</strong></span><div className={styles.serviceTrack}><i style={{width:`${value/Math.max(total(appointments),1)*100}%`}}/></div></div>; })}</div></div></div>
        <div className={styles.list} aria-label="Recebimentos"><div className={styles.listHeading}><strong>Paciente e serviço</strong><strong>Valor e situação</strong><strong>Ação</strong></div>{appointments.map(item => <div key={item.id} className={styles.appointmentRow}><div className={styles.identity}><Avatar patient={person(item.patientId)}/><div><strong>{person(item.patientId).name}</strong><small>{service(item.serviceId).label} · {item.time}</small></div></div><div className={styles.financeValue}><strong>{money(service(item.serviceId).amount)}</strong><Badge text={received.includes(item.id) ? "Recebido" : "Pendente"} tone={received.includes(item.id) ? styles.success : styles.pending}/></div>{received.includes(item.id) ? <span className={styles.paid}><Icon name="check" size={17}/> Recebido</span> : <button type="button" className={styles.outline} aria-label={`Registrar recebimento de ${person(item.patientId).name}`} onClick={() => receive(item)}>Registrar recebimento</button>}</div>)}</div>
        <div className={styles.guide}><span className={styles.guideIcon}><Icon name="calendar" size={19}/></span><div><strong>Gere um novo valor a receber</strong><p>Agende outra consulta para atualizar os valores automaticamente.</p></div><button className={styles.textButton} type="button" onClick={() => navigate("agenda")}>Voltar à agenda <Icon name="arrow" size={16}/></button></div>
      </>}
    </div>
    <footer className={styles.footer}><Icon name="record" size={15}/> Dados fictícios. As ações são simuladas e ficam nesta sessão.</footer>
  </div>;
}
