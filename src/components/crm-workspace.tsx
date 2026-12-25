"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { clearAuthSession, getValidAccessToken, logoutAuthSession, readAuthSession, readStoredSessionState } from "@/lib/auth-session";
import { clearEvidenceSearch } from "@/modules/reports/evidence-search";
import { LoginPanel } from "@/modules/auth/login-panel";
import { ClinicAccessGate, TrialReminderBanner } from "@/modules/auth/clinic-access-gate";
import { SummaryCards } from "@/modules/dashboard/summary-cards";
import { DashboardRightRail } from "@/modules/dashboard/dashboard-right-rail";
import { DoctorRoster } from "@/modules/doctors/doctor-roster";
import { PatientList } from "@/modules/patients/patient-list";
import { AppointmentBoard } from "@/modules/scheduling/appointment-board";
import { AppointmentTypeList } from "@/modules/scheduling/appointment-type-list";
import { FinancialOverview } from "@/modules/financial/financial-overview";
import { ExpenseCategoryList } from "@/modules/financial/expense-category-list";
import { ReportsPanel } from "@/modules/reports/reports-panel";
import { ReportAssistant } from "@/modules/assistant/report-assistant";
import { SettingsPanel } from "@/modules/settings/settings-panel";
import { PlatformSubscriptionsPanel } from "@/modules/subscriptions/platform-subscriptions-panel";
import { ClinicSubscriptionPanel } from "@/modules/subscriptions/clinic-subscription-panel";
import { HealthInsuranceList } from "@/modules/health-insurances/health-insurance-list";
import { SpecialtyList } from "@/modules/specialties/specialty-list";
import { AvailabilityList } from "@/modules/availabilities/availability-list";
import { ScheduleBlockPanel } from "@/modules/availabilities/schedule-block-panel";
import { AtendimentoPanel } from "@/modules/atendimento/atendimento-panel";
import { CatalogManager } from "@/modules/catalog/catalog-manager";
import { ClinicalCatalog } from "@/modules/clinical/clinical-catalog";
import { UserManager } from "@/modules/users/user-manager";
import { Avatar } from "@/components/ui/avatar";
import { DefaultService, expensesList, expenseCategoriesList, financialSummary, healthInsurancesList, specialtiesList, availabilitiesList, scheduleBlocksList } from "@/services/api";
import type { SessionState, ClinicRole } from "@/types/app";
import { Permissions } from "@/lib/permissions";

/* ─── Types ─────────────────────────────────────────────────────── */

type Section =
  | "dashboard"
  | "relatorios"
  | "atendimento"
  | "agenda"
  | "tipos-consulta"
  | "pacientes"
  | "produtos-pacotes"
  | "financeiro"
  | "financeiro-pagar"
  | "financeiro-repasses"
  | "categorias-despesa"
  | "medicos"
  | "convenios"
  | "especialidades"
  | "agenda-medicos"
  | "usuarios"
  | "configuracoes"
  | "platform-subscriptions"
  | "clinic-subscription"
  | "clinical-settings"
  | "prescription-documents";

/* ─── Icons ─────────────────────────────────────────────────────── */

function DashboardIcon() {
  return (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  );
}
function AgendaIcon() {
  return (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  );
}
function AtendimentoIcon() {
  return <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}><path d="M21 15a4 4 0 0 1-4 4H8l-5 3 1.5-4A8 8 0 1 1 21 15Z" /></svg>;
}
function PacientesIcon() {
  return (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}
function FinanceiroIcon() {
  return (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M2 10h20" />
    </svg>
  );
}
function MedicosIcon() {
  return (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}
function HealthIcon() {
  return (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
      <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
    </svg>
  );
}
function TagIcon() {
  return (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
      <path d="M7 7h.01" />
    </svg>
  );
}
function ClockIcon() {
  return (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </svg>
  );
}
function ConfigIcon() {
  return (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}
function MenuIcon() {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
      <path d="M3 12h18M3 6h18M3 18h18" />
    </svg>
  );
}
function CrossIcon() {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

/* ─── Nav config ─────────────────────────────────────────────────── */

const NAV_GROUPS = ["Rotina", "Financeiro", "Cadastros", "Administração"] as const;

const NAV: { group: typeof NAV_GROUPS[number]; section: Section; icon: React.ReactNode; label: string; permission?: string }[] = [
  { group: "Rotina", section: "dashboard",     icon: <DashboardIcon />,  label: "Dashboard" },
  { group: "Rotina", section: "agenda",        icon: <AgendaIcon />,     label: "Agenda" },
  { group: "Rotina", section: "pacientes",     icon: <PacientesIcon />,  label: "Pacientes" },
  { group: "Rotina", section: "atendimento",   icon: <AtendimentoIcon />, label: "Atendimento" },
  { group: "Rotina", section: "agenda-medicos",icon: <ClockIcon />,      label: "Disponibilidade" },
  { group: "Financeiro", section: "financeiro",    icon: <FinanceiroIcon />, label: "Contas a receber", permission: Permissions.FinanceReceivablesView },
  { group: "Financeiro", section: "financeiro-pagar", icon: <FinanceiroIcon />, label: "Contas a pagar", permission: Permissions.FinancePayablesView },
  { group: "Financeiro", section: "financeiro-repasses", icon: <FinanceiroIcon />, label: "Repasses", permission: Permissions.FinanceSettlements },
  { group: "Financeiro", section: "categorias-despesa", icon: <TagIcon />, label: "Categorias de despesa", permission: Permissions.FinanceCategoriesView },
  { group: "Cadastros", section: "medicos",       icon: <MedicosIcon />,    label: "Médicos" },
  { group: "Cadastros", section: "tipos-consulta", icon: <TagIcon />,       label: "Tipos de consulta" },
  { group: "Cadastros", section: "produtos-pacotes", icon: <TagIcon />, label: "Produtos e pacotes" },
  { group: "Cadastros", section: "convenios",     icon: <HealthIcon />,     label: "Convênios" },
  { group: "Cadastros", section: "especialidades",icon: <TagIcon />,        label: "Especialidades" },
  { group: "Cadastros", section: "prescription-documents", icon: <TagIcon />, label: "Cadastro de receituários" },
  { group: "Administração", section: "relatorios", icon: <DashboardIcon />, label: "Relatórios" },
  { group: "Administração", section: "clinical-settings", icon: <HealthIcon />, label: "Config. clínicas" },
  { group: "Administração", section: "usuarios", icon: <MedicosIcon />, label: "Usuários" },
  { group: "Administração", section: "configuracoes", icon: <ConfigIcon />,     label: "Configurações" },
  { group: "Administração", section: "clinic-subscription", icon: <FinanceiroIcon />, label: "Minha assinatura" },
];

const PLATFORM_NAV: typeof NAV = [
  { group: "Administração", section: "platform-subscriptions", icon: <FinanceiroIcon />, label: "Assinaturas" },
  { group: "Administração", section: "configuracoes", icon: <ConfigIcon />, label: "Minha conta" },
];

const NAV_FOR_ROLE = (role: ClinicRole, permissions?: string[]) => {
  if (role === "PlatformAdmin") return PLATFORM_NAV;
  if (permissions?.some(p => p.startsWith("screen."))) {
    return NAV.filter(n => {
      if (n.section === "relatorios" || n.section === "clinic-subscription") return role === "Admin";
      const screen = n.section === "prescription-documents" ? "clinical-settings" : n.section;
      return permissions.includes(`screen.${screen}`) && (n.section !== "usuarios" || role === "Admin");
    });
  }
  const hasGranular = (permissions?.length ?? 0) > 0;
  const base = role === "Doctor"
    ? ["dashboard", "agenda", "pacientes", "agenda-medicos", "clinical-settings", "prescription-documents"]
    : role === "Secretary"
      ? ["dashboard", "atendimento", "agenda", "pacientes", "produtos-pacotes"]
      : null;
  return NAV.filter((n) => {
    if (base) {
      if (base.includes(n.section)) return true;
      // finance items when the role has the granular permission for them
      return n.permission !== undefined && hasGranular && (permissions ?? []).includes(n.permission);
    }
    if (n.section === "usuarios" || n.section === "relatorios" || n.section === "clinic-subscription") return role === "Admin";
    if (!n.permission) return true;
    return !hasGranular || (permissions ?? []).includes(n.permission);
  });
};

const SECTION_TITLE: Record<Section, { title: string; subtitle: string }> = {
  relatorios: { title: "Relatórios", subtitle: "Agenda, programas de acompanhamento e tratamentos" },
  "prescription-documents": { title: "Cadastro de receituários", subtitle: "Modelos organizados em pastas para usar nos atendimentos" },
  "clinical-settings": { title: "Configurações clínicas", subtitle: "Exames, alimentos e formulários" },
  dashboard:      { title: "Dashboard",        subtitle: "Resumo da operação de hoje" },
  atendimento:    { title: "Atendimento",      subtitle: "Conversas da clínica pelo WhatsApp" },
  agenda:         { title: "Agenda",           subtitle: "Consultas, confirmações e cancelamentos" },
  "tipos-consulta": { title: "Tipos de consulta", subtitle: "Cadastro dos tipos usados no agendamento" },
  pacientes:      { title: "Pacientes",        subtitle: "Cadastro, busca e documentos" },
  "produtos-pacotes": { title: "Produtos e pacotes", subtitle: "Catálogo de tratamentos e planos" },
financeiro:     { title: "Contas a receber", subtitle: "Recebíveis, pagamentos e fechamento" },
  "financeiro-pagar": { title: "Contas a pagar", subtitle: "Despesas da clínica e categorias" },
  "financeiro-repasses": { title: "Repasses", subtitle: "Baixa do passivo profissional" },
  "categorias-despesa": { title: "Categorias de despesa", subtitle: "Cadastro das categorias financeiras" },
  medicos:        { title: "Médicos",          subtitle: "Equipe médica e disponibilidade" },
  convenios:      { title: "Convênios",        subtitle: "Cadastro de convênios e contatos" },
  especialidades: { title: "Especialidades",   subtitle: "Especialidades e vínculo com médicos" },
  "agenda-medicos": { title: "Agenda por Médico", subtitle: "Horários disponíveis por profissional" },
  usuarios: { title: "Usuários e acessos", subtitle: "Cadastros, perfis e telas liberadas" },
  configuracoes:  { title: "Configurações",    subtitle: "Configurações operacionais" },
  "platform-subscriptions": { title: "Assinaturas", subtitle: "Acompanhe as contratações e cadastros da plataforma" },
  "clinic-subscription": { title: "Minha assinatura", subtitle: "Plano contratado e situação da assinatura da clínica" },
};

const DOCTOR_SECTION_TITLE: Record<string, { title: string; subtitle: string }> = {
  financeiro: { title: "Contas a receber", subtitle: "Faturamento e pagamentos dos seus atendimentos" },
  dashboard:  { title: "Dashboard",  subtitle: "Resumo da sua agenda de hoje" },
  agenda:     { title: "Minha Agenda", subtitle: "Suas consultas, confirmações e cancelamentos" },
  pacientes:  { title: "Pacientes",  subtitle: "Seus pacientes, busca e documentos" },
};

/* ─── Fallback data ──────────────────────────────────────────────── */

const PATIENTS_PAGE_SIZE = 10;
const APPOINTMENTS_PAGE_SIZE = 10;
const RECEIVABLES_PAGE_SIZE = 5;

/* ─── Component ──────────────────────────────────────────────────── */

export function CrmWorkspace() {
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const queryClient = useQueryClient();
  const [session, setSession] = useState<SessionState | null>(
    () => readStoredSessionState(),
  );
  useEffect(() => {
    if (!session) return;
    const interval = setInterval(async () => {
      const token = await getValidAccessToken().catch(() => null);
      if (!token && !readStoredSessionState()) {
        window.dispatchEvent(new Event("auth:unauthorized"));
      }
    }, 60_000);
    return () => clearInterval(interval);
  }, [session]);

  useEffect(() => {
    const handler = () => {
      clearAuthSession();
      setSession(null);
      void queryClient.cancelQueries();
      queryClient.removeQueries();
    };
    window.addEventListener("auth:unauthorized", handler);
    return () => window.removeEventListener("auth:unauthorized", handler);
  }, [queryClient]);

  function handleLogout() {
    clearEvidenceSearch();
    setSession(null);
    queryClient.clear();
    void logoutAuthSession();
  }
  if (!hydrated || !session) {
    return (
      <div className="login-shell">
        <section className="login-story">
          <div className="login-story-brand">
            <div className="login-story-badge">HM</div>
            <span className="login-story-brand-name">Health Manager</span>
          </div>
          <div className="login-story-hero">
            <p className="label-inverse">CRM médico</p>
            <h1 className="hero-title">
              Gerencie sua clínica com clareza e controle.
            </h1>
            <p className="hero-description">
              Agenda inteligente, prontuários, financeiro e comunicação — tudo integrado para clínicas que querem crescer sem perder a qualidade do atendimento.
            </p>
          </div>
          <div className="login-features">
            {[
              { icon: "📅", label: "Agenda", value: "Sem conflitos", sub: "Bloqueio automático de horários sobrepostos" },
              { icon: "💰", label: "Financeiro", value: "Recebíveis", sub: "Pagamentos parciais e controle de pendências" },
              { icon: "📁", label: "Documentos", value: "Seguros", sub: "Upload, download e acesso controlado por papel" },
            ].map((s) => (
              <div key={s.label} className="login-stat-card">
                <p className="login-stat-label">{s.label}</p>
                <p className="login-stat-value">{s.value}</p>
                <p className="login-stat-sub">{s.sub}</p>
              </div>
            ))}
          </div>
          <p className="login-story-footer">
            Multi-tenant · Multi-perfil · Brasil-first
          </p>
        </section>

        <div className="login-card">
          <div className="login-card-inner">
            <div className="login-card-header">
              <div className="login-card-logo">HM</div>
              <div>
                <h2 className="login-card-title">Bem-vindo de volta</h2>
                <p className="login-card-subtitle">Acesse o painel da sua clínica</p>
              </div>
            </div>
            <LoginPanel session={null} onLogin={setSession} onLogout={handleLogout} />
          </div>
        </div>
      </div>
    );
  }
  const workspace = <AuthorizedWorkspace session={session} handleLogout={handleLogout} />;
  if (session.role === "PlatformAdmin") return workspace;
  const clinicId = readAuthSession()?.clinicId;
  return <ClinicAccessGate onLogout={handleLogout}
    subscriptionPanel={session.role === "Admin" ? <ClinicSubscriptionPanel key={clinicId} clinicId={clinicId} /> : undefined}>
    {workspace}
  </ClinicAccessGate>;
}

function AuthorizedWorkspace({ session, handleLogout }: { session: SessionState; handleLogout: () => void }) {
  const [activeSection, setActiveSection] = useState<Section>(() => {
    if (session.role === "PlatformAdmin") return "platform-subscriptions";
    // Retorno do portal de cobrança.
    return session.role === "Admin" && window.location.hash === "#assinatura" ? "clinic-subscription" : "dashboard";
  });
  useEffect(() => {
    if (window.location.hash !== "#assinatura") return;
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
  }, []);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [patientSearch, setPatientSearch] = useState("");
  const [patientPage, setPatientPage] = useState(1);
  const [patientSortBy, setPatientSortBy] = useState("name");
  const [patientSortDirection, setPatientSortDirection] = useState("asc");
  const [patientEmail, setPatientEmail] = useState("");
  const [patientHealthInsurance, setPatientHealthInsurance] = useState("");
  const [appointmentDate, setAppointmentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [appointmentViewMode, setAppointmentViewMode] = useState<"day" | "week" | "month">("day");
  const [appointmentPage, setAppointmentPage] = useState(1);
  const [appointmentDoctorId, setAppointmentDoctorId] = useState<string | undefined>(undefined);
  const [appointmentStatus, setAppointmentStatus] = useState<"Scheduled" | "Confirmed" | "Cancelled" | "Completed" | "NoShow" | "InProgress" | undefined>(undefined);
  const [doctorSearch, setDoctorSearch] = useState("");
  const [doctorPage, setDoctorPage] = useState(1);
  const [receivablePage, setReceivablePage] = useState(1);
  const [receivablePatientName, setReceivablePatientName] = useState("");
  const [receivableStatus, setReceivableStatus] = useState<"Pending" | "Partial" | "Paid" | undefined>(undefined);
  const [receivableRange, setReceivableRange] = useState<{ from?: string; to?: string }>();
  const [paymentPage, setPaymentPage] = useState(1);
  const [paymentReceivableId, setPaymentReceivableId] = useState<string | undefined>(undefined);
  const [paymentDateFrom, setPaymentDateFrom] = useState<string | undefined>(undefined);
  const [paymentDateTo, setPaymentDateTo] = useState<string | undefined>(undefined);
  const [paymentDestinationBank, setPaymentDestinationBank] = useState<string | undefined>(undefined);
  const [expensePage, setExpensePage] = useState(1);
  const [expenseCategory, setExpenseCategory] = useState<string | undefined>(undefined);
  const [expenseStatus, setExpenseStatus] = useState<string | undefined>(undefined);
  const [expenseDateFrom, setExpenseDateFrom] = useState<string | undefined>(undefined);
  const [expenseDateTo, setExpenseDateTo] = useState<string | undefined>(undefined);
  const [hiSearch, setHiSearch] = useState("");
  const [hiPage, setHiPage] = useState(1);
  const [specSearch, setSpecSearch] = useState("");
  const [specPage, setSpecPage] = useState(1);
  const [availPage, setAvailPage] = useState(1);
  const [availDoctorId, setAvailDoctorId] = useState<string | undefined>(undefined);
  const [paymentIntentPage, setPaymentIntentPage] = useState(1);
  const [paymentIntentStatus, setPaymentIntentStatus] = useState<string | undefined>(undefined);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 1025);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);


  const canLoad = (...screens: string[]) => session.role !== "PlatformAdmin" && (!session?.permissions?.some(p => p.startsWith("screen.")) || screens.some(screen => session.permissions.includes(`screen.${screen}`)));
  const hasPermission = (permission: string) => session?.permissions?.includes(permission) ?? false;
  const canSellInjectable = hasPermission(Permissions.FinanceReceivablesManage);

  const isDoctor = session?.role === "Doctor";
  const patientsListQuery = useQuery({
    queryKey: ["patients-list", patientSearch, patientPage, patientSortBy, patientSortDirection, patientEmail, patientHealthInsurance],
    queryFn: () => DefaultService.patientsList(patientPage, PATIENTS_PAGE_SIZE, patientSearch || undefined, patientSortBy || undefined, patientSortDirection || undefined, patientEmail || undefined, patientHealthInsurance || undefined),
    enabled: canLoad("pacientes", "dashboard"),
  });
  const patientsCatalogQuery = useQuery({
    queryKey: ["patients-catalog"],
    queryFn: async () => (await DefaultService.patientsList(1, 100, "")).items ?? [],
    enabled: canLoad("pacientes", "agenda", "dashboard", "financeiro"),
  });
  const doctorsQuery = useQuery({
    queryKey: ["doctors", doctorSearch, doctorPage],
    queryFn: () => DefaultService.doctorsList(doctorPage, 10, doctorSearch || undefined),
    enabled: canLoad("medicos", "agenda", "dashboard", "agenda-medicos", "especialidades", "financeiro-repasses"),
  });
  const currentDoctorId = !isDoctor || !session?.name
    ? undefined
    : (doctorsQuery.data?.items ?? []).find(
        (d) => d.name?.toLowerCase().trim() === session.name.toLowerCase().trim(),
      )?.id;

  const summaryQuery = useQuery({
    queryKey: ["dashboard-summary", currentDoctorId],
    queryFn: () => DefaultService.dashboardSummary(currentDoctorId),
    enabled: canLoad("dashboard"),
  });

  // ponytail: doctor auto-filters appointments; non-doctor uses the manual filter
  const resolvedAppointmentDoctorId = isDoctor ? currentDoctorId : appointmentDoctorId;
  const allowedNav = session ? NAV_FOR_ROLE(session.role, session.permissions) : [];
  const resolvedActiveSection = allowedNav.some(n => n.section === activeSection) ? activeSection : allowedNav[0]?.section ?? "dashboard";

  const appointmentDateFrom = appointmentViewMode === "week"
    ? (() => { const d = new Date(appointmentDate + "T12:00:00"); const day = d.getDay(); d.setDate(d.getDate() - day + (day === 0 ? -6 : 1)); return d.toISOString().slice(0, 10); })()
    : appointmentViewMode === "month"
      ? `${appointmentDate.slice(0, 7)}-01`
    : appointmentDate;
  const appointmentDateTo = appointmentViewMode === "week"
    ? (() => { const d = new Date(appointmentDateFrom + "T12:00:00"); d.setDate(d.getDate() + 6); return d.toISOString().slice(0, 10); })()
    : appointmentViewMode === "month"
      ? (() => { const d = new Date(`${appointmentDate.slice(0, 7)}-01T12:00:00`); d.setMonth(d.getMonth() + 1); d.setDate(0); return d.toISOString().slice(0, 10); })()
    : appointmentDate;

  const paymentsQuery = useQuery({
    queryKey: ["payments", paymentPage, paymentReceivableId, paymentDateFrom, paymentDateTo, paymentDestinationBank],
    queryFn: () => DefaultService.paymentsList(paymentPage, 20, paymentReceivableId, paymentDateFrom, paymentDateTo, paymentDestinationBank),
    enabled: hasPermission(Permissions.FinanceReceivablesView) && canLoad("financeiro"),
  });
  const appointmentsQuery = useQuery({
    queryKey: ["appointments", appointmentViewMode, appointmentDate, appointmentPage, resolvedAppointmentDoctorId, appointmentStatus],
    queryFn: () => {
      if (appointmentViewMode !== "day") {
        return DefaultService.appointmentsList(appointmentPage, 100, undefined, resolvedAppointmentDoctorId, appointmentStatus, appointmentDateFrom, appointmentDateTo);
      }
      return DefaultService.appointmentsList(appointmentPage, APPOINTMENTS_PAGE_SIZE, appointmentDate, resolvedAppointmentDoctorId, appointmentStatus);
    },
    enabled: canLoad("agenda", "dashboard"),
  });
  const scheduleBlocksQuery = useQuery({
    queryKey: ["schedule-blocks", "board", resolvedAppointmentDoctorId, appointmentDateFrom, appointmentDateTo],
    queryFn: () => scheduleBlocksList(resolvedAppointmentDoctorId, appointmentDateFrom, appointmentDateTo, 200),
    enabled: canLoad("agenda", "dashboard"),
  });
  const receivablePeriod = isDoctor ? (receivableRange ? "Custom" : "CurrentMonth") : undefined;
  const invalidReceivableRange = !!(receivableRange?.from && receivableRange.to && receivableRange.from > receivableRange.to);
  const receivablesQuery = useQuery({
    queryKey: ["receivables", receivablePage, receivableStatus, receivableRange, receivablePatientName, receivablePeriod],
    queryFn: () => DefaultService.receivablesList(receivablePage, RECEIVABLES_PAGE_SIZE, receivableStatus, receivableRange?.from, receivableRange?.to, receivablePatientName || undefined, receivablePeriod),
    enabled: !invalidReceivableRange && hasPermission(Permissions.FinanceReceivablesView) && canLoad("financeiro"),
  });

  const expensesQuery = useQuery({
    queryKey: ["expenses", expensePage, expenseCategory, expenseStatus, expenseDateFrom, expenseDateTo],
    queryFn: () => expensesList(expensePage, 20, expenseCategory, expenseStatus, expenseDateFrom, expenseDateTo),
    enabled: hasPermission(Permissions.FinancePayablesView) && canLoad("financeiro-pagar"),
  });
  const expenseCategoriesQuery = useQuery({
    queryKey: ["expense-categories"],
    queryFn: () => expenseCategoriesList(),
    enabled: hasPermission(Permissions.FinanceCategoriesView) && canLoad("categorias-despesa", "financeiro-pagar"),
  });
  const appointmentReceivablesQuery = useQuery({
    queryKey: ["appointment-receivables", appointmentDateFrom, appointmentDateTo],
    queryFn: () => DefaultService.receivablesList(1, 100, undefined, appointmentDateFrom, appointmentDateTo),
    enabled: hasPermission(Permissions.FinanceReceivablesView) && canLoad("financeiro"),
  });
  const appointmentTypesQuery = useQuery({
    queryKey: ["appointment-types"],
    queryFn: () => DefaultService.appointmentTypesList(1, 100),
    enabled: canLoad("tipos-consulta", "agenda", "dashboard"),
  });

  const healthInsQuery = useQuery({
    queryKey: ["healthInsurances", hiSearch, hiPage],
    queryFn: () => healthInsurancesList(hiPage, 20, hiSearch || undefined),
    enabled: canLoad("convenios"),
  });
  const specialtiesQuery = useQuery({
    queryKey: ["specialties", specSearch, specPage],
    queryFn: () => specialtiesList(specPage, 20, specSearch || undefined),
    enabled: canLoad("especialidades", "medicos"),
  });
  const availabilitiesQuery = useQuery({
    queryKey: ["availabilities", availPage, availDoctorId],
    queryFn: () => availabilitiesList(availPage, 50, availDoctorId),
    enabled: canLoad("agenda-medicos"),
  });
  const canViewSummary = session?.role !== "Secretary" && hasPermission(Permissions.FinanceSummaryView);
  const canLoadClinicSummary = canViewSummary && !isDoctor && canLoad("financeiro");
  const financialSummaryQuery = useQuery({
    queryKey: ["financial-summary", paymentDestinationBank],
    queryFn: () => financialSummary(paymentDestinationBank),
    enabled: canLoadClinicSummary,
  });

  const paymentIntentsQuery = useQuery({
    queryKey: ["payment-intents", paymentIntentPage, paymentIntentStatus],
    queryFn: () => DefaultService.paymentIntentList(paymentIntentPage, 20, undefined, paymentIntentStatus),
    enabled: canLoad("financeiro"),
  });

  function handlePatientSearchChange(value: string) { setPatientSearch(value); setPatientPage(1); }
  function handlePatientSortByChange(value: string) { setPatientSortBy(value); setPatientPage(1); }
  function handlePatientSortDirectionChange(value: string) { setPatientSortDirection(value); setPatientPage(1); }
  function handlePatientEmailChange(value: string) { setPatientEmail(value); setPatientPage(1); }
  function handlePatientHealthInsuranceChange(value: string) { setPatientHealthInsurance(value); setPatientPage(1); }
  function handleAppointmentViewModeChange(value: "day" | "week" | "month") { setAppointmentViewMode(value); setAppointmentPage(1); }
  function handleAppointmentDateChange(value: string) { setAppointmentDate(value); setAppointmentPage(1); }
  function handleAppointmentDoctorChange(value: string | undefined) { setAppointmentDoctorId(value); setAppointmentPage(1); }
  function handleAppointmentStatusChange(value: "Scheduled" | "Confirmed" | "Cancelled" | "Completed" | "NoShow" | "InProgress" | undefined) { setAppointmentStatus(value); setAppointmentPage(1); }
  function handleReceivableStatusChange(value: "Pending" | "Partial" | "Paid" | undefined) { setReceivableStatus(value); setReceivablePage(1); }
  function handleExpenseCategoryChange(value: string | undefined) { setExpenseCategory(value); setExpensePage(1); }
  function handleExpenseStatusChange(value: string | undefined) { setExpenseStatus(value); setExpensePage(1); }
  function handleExpenseDateFromChange(value: string | undefined) { setExpenseDateFrom(value); setExpensePage(1); }
  function handleExpenseDateToChange(value: string | undefined) { setExpenseDateTo(value); setExpensePage(1); }
  function handleDoctorSearchChange(value: string) { setDoctorSearch(value); setDoctorPage(1); }
  function handlePaymentIntentStatusChange(value: string | undefined) { setPaymentIntentStatus(value); setPaymentIntentPage(1); }

  const today = useMemo(() => new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }), []);

  const patientListProps = {
    canDeletePatient: session?.role === "Admin",
    canWriteClinicalRecord: isDoctor || session?.role === "Admin",
    canFinalizeClinicalRecord: isDoctor,
    email: patientEmail,
    healthInsurance: patientHealthInsurance,
    isLoading: patientsListQuery.isLoading,
    onEmailChange: handlePatientEmailChange,
    onHealthInsuranceChange: handlePatientHealthInsuranceChange,
    onPageChange: setPatientPage,
    onSearchChange: handlePatientSearchChange,
    onSortByChange: handlePatientSortByChange,
    onSortDirectionChange: handlePatientSortDirectionChange,
    page: patientsListQuery.data?.page ?? 1,
    pageSize: patientsListQuery.data?.pageSize ?? PATIENTS_PAGE_SIZE,
    patients: patientsListQuery.data?.items ?? [],
    search: patientSearch,
    sortBy: patientSortBy,
    sortDirection: patientSortDirection,
    total: patientsListQuery.data?.total ?? 0,
  };
  const doctorsData = doctorsQuery.data ?? { items: [], page: 1, pageSize: 10, total: 0 };
  const appointmentBoardProps = {
    canRegisterPayments: session?.permissions?.includes(Permissions.FinanceReceivablesManage),
    canWriteClinicalRecord: isDoctor || session?.role === "Admin",
    canFinalizeClinicalRecord: isDoctor,
    appointmentDate,
    appointmentViewMode,
    appointmentDateFrom,
    appointmentDateTo,
    appointmentDoctorId: resolvedAppointmentDoctorId,
    appointmentStatus,
    appointments: appointmentsQuery.data?.items ?? [],
    scheduleBlocks: scheduleBlocksQuery.data?.items ?? [],
    receivables: appointmentReceivablesQuery.data?.items ?? [],
    appointmentTypes: appointmentTypesQuery.data?.items ?? [],
    doctors: doctorsData.items ?? [],
    isLoading: appointmentsQuery.isLoading,
    onAppointmentDateChange: handleAppointmentDateChange,
    onAppointmentViewModeChange: handleAppointmentViewModeChange,
    onDoctorChange: handleAppointmentDoctorChange,
    onPageChange: setAppointmentPage,
    onStatusChange: handleAppointmentStatusChange,
    page: appointmentsQuery.data?.page ?? 1,
    pageSize: appointmentsQuery.data?.pageSize ?? APPOINTMENTS_PAGE_SIZE,
    patients: patientsCatalogQuery.data ?? [],
    total: appointmentsQuery.data?.total ?? 0,
  };
  const financialOverviewProps = {
    patientName: receivablePatientName,
    onPatientNameChange: (value: string) => { setReceivablePatientName(value); setReceivablePage(1); },
    doctorView: isDoctor,
    periodTotals: receivablesQuery.data?.periodTotals,
    dateFrom: receivableRange ? receivableRange.from : receivablesQuery.data?.periodTotals?.dateFrom ?? undefined,
    dateTo: receivableRange ? receivableRange.to : receivablesQuery.data?.periodTotals?.dateTo ?? undefined,
    onDateRangeChange: (from?: string, to?: string) => { setReceivableRange({ from, to }); setReceivablePage(1); },
    onCurrentMonth: () => { setReceivableRange(undefined); setReceivablePage(1); },
    onPageChange: setReceivablePage,
    onStatusChange: handleReceivableStatusChange,
    page: receivablesQuery.data?.page ?? 1,
    pageSize: receivablesQuery.data?.pageSize ?? RECEIVABLES_PAGE_SIZE,
    patients: patientsCatalogQuery.data ?? [],
    payments: paymentsQuery.data?.items ?? [],
    paymentPage: paymentPage,
    paymentDateFrom: paymentDateFrom,
    paymentDateTo: paymentDateTo,
    paymentReceivableId: paymentReceivableId,
    paymentDestinationBank: paymentDestinationBank,
    onPaymentPageChange: setPaymentPage,
    onPaymentReceivableIdChange: setPaymentReceivableId,
    onPaymentDateFromChange: setPaymentDateFrom,
    onPaymentDateToChange: setPaymentDateTo,
    onPaymentDestinationBankChange: (value: string | undefined) => { setPaymentDestinationBank(value); setPaymentPage(1); },
    receivables: receivablesQuery.data?.items ?? [],
    status: receivableStatus,
    total: receivablesQuery.data?.total ?? 0,
    expenses: expensesQuery.data?.items ?? [],
    expensePage: expensePage,
    expenseTotal: expensesQuery.data?.total ?? 0,
    expenseCategory: expenseCategory,
    expenseStatus: expenseStatus,
    expenseDateFrom: expenseDateFrom,
    expenseDateTo: expenseDateTo,
    onExpensePageChange: setExpensePage,
    onExpenseCategoryChange: handleExpenseCategoryChange,
    onExpenseStatusChange: handleExpenseStatusChange,
    onExpenseDateFromChange: handleExpenseDateFromChange,
    onExpenseDateToChange: handleExpenseDateToChange,
    summary: canLoadClinicSummary ? financialSummaryQuery.data : undefined,
    expenseCategories: expenseCategoriesQuery.data?.items ?? [],
    onManageExpenseCategories: () => setActiveSection("categorias-despesa" as Section),
    paymentIntents: paymentIntentsQuery.data?.items ?? [],
    paymentIntentPage: paymentIntentPage,
    paymentIntentTotal: paymentIntentsQuery.data?.total ?? 0,
    paymentIntentStatus: paymentIntentStatus,
    onPaymentIntentPageChange: setPaymentIntentPage,
    onPaymentIntentStatusChange: handlePaymentIntentStatusChange,
  };

  /* ─── Login screen ──────────────────────────────────────────── */

  const sessionRole = session.role;
  const sessionPermissions = session.permissions ?? [];

  /* ─── Section content ───────────────────────────────────────── */

  const meta = sessionRole === "PlatformAdmin" && resolvedActiveSection === "configuracoes"
    ? { title: "Minha conta", subtitle: "Segurança da conta de administração" }
    : isDoctor && resolvedActiveSection in DOCTOR_SECTION_TITLE
      ? DOCTOR_SECTION_TITLE[resolvedActiveSection]
      : SECTION_TITLE[resolvedActiveSection];
  const currentNav = NAV_FOR_ROLE(sessionRole, session.permissions);

  const agendaQueries = [appointmentsQuery, doctorsQuery, patientsCatalogQuery, appointmentTypesQuery, appointmentReceivablesQuery];
  const financialQueries = [financialSummaryQuery, receivablesQuery, paymentsQuery, patientsCatalogQuery, expensesQuery, expenseCategoriesQuery, paymentIntentsQuery];
  const sectionQueries = {
    dashboard: [summaryQuery, patientsListQuery, receivablesQuery, ...agendaQueries],
    agenda: agendaQueries,
    pacientes: [patientsListQuery],
    financeiro: financialQueries,
    "financeiro-pagar": financialQueries,
    "financeiro-repasses": financialQueries,
    "categorias-despesa": [expenseCategoriesQuery],
    "tipos-consulta": [appointmentTypesQuery],
    medicos: [doctorsQuery, specialtiesQuery],
    convenios: [healthInsQuery],
    especialidades: [specialtiesQuery, doctorsQuery],
    "agenda-medicos": [availabilitiesQuery, doctorsQuery],
  } satisfies Partial<Record<Section, readonly { isEnabled: boolean; isError: boolean }[]>>;
  const activeQueries = resolvedActiveSection in sectionQueries
    ? sectionQueries[resolvedActiveSection as keyof typeof sectionQueries].filter((query) => query.isEnabled)
    : [];
  const failedQueries = activeQueries.filter((query) => query.isError);
  const missingData = failedQueries.some((query) => query.data === undefined);

  function renderSection() {
    if (!currentNav.length) return <p role="status">Nenhuma tela liberada. Solicite acesso ao administrador da clínica.</p>;
    switch (resolvedActiveSection) {
      case "relatorios":
        return <ReportsPanel canSellInjectable={sessionRole === "Admin" && canSellInjectable} />;
      case "dashboard":
        return (
          <div className="dashboard-layout">
            {summaryQuery.data && <SummaryCards data={summaryQuery.data} showRevenue={canViewSummary} />}
            <div className="dashboard-grid-main">
              <AppointmentBoard {...appointmentBoardProps} />
              <DashboardRightRail
                patients={patientsListQuery.data?.items ?? []}
                receivables={receivablesQuery.data?.items ?? []}
                onNewAppointment={() => setActiveSection("agenda")}
                onNewPatient={() => setActiveSection("pacientes")}
                onViewFinancial={() => setActiveSection("financeiro")}
              />
            </div>
          </div>
        );
      case "agenda":
        return <AppointmentBoard {...appointmentBoardProps} />;
      case "clinical-settings":
        return <ClinicalCatalog key="clinical" isDoctor={isDoctor} mode="clinical" />;
      case "prescription-documents":
        return <ClinicalCatalog key="documents" isDoctor={isDoctor} mode="documents" />;
      case "usuarios":
        return <UserManager />;
      case "atendimento":
        return <AtendimentoPanel />;
      case "tipos-consulta":
        return <AppointmentTypeList items={appointmentTypesQuery.data?.items ?? []} isLoading={appointmentTypesQuery.isLoading} />;
      case "pacientes":
        return <PatientList {...patientListProps} />;
      case "produtos-pacotes":
        return <CatalogManager canSellInjectable={sessionRole === "Secretary" && canSellInjectable && canLoad("produtos-pacotes")} />;
case "financeiro":
        return <FinancialOverview key="receivables" {...financialOverviewProps} initialTab="receivables" permissions={sessionPermissions} />;
      case "financeiro-pagar":
        return <FinancialOverview key="expenses" {...financialOverviewProps} initialTab="expenses" permissions={sessionPermissions} />;
      case "financeiro-repasses":
        return <FinancialOverview key="settlements" {...financialOverviewProps} initialTab="settlements" permissions={sessionPermissions} />;
      case "categorias-despesa":
        return <ExpenseCategoryList items={expenseCategoriesQuery.data?.items ?? []} isLoading={expenseCategoriesQuery.isLoading} canManage={sessionPermissions.includes(Permissions.FinanceCategoriesManage)} />;
      case "medicos":
        return (
          <DoctorRoster
            doctors={doctorsData.items ?? []}
            isLoading={doctorsQuery.isLoading}
            onSearchChange={handleDoctorSearchChange}
            onPageChange={setDoctorPage}
            page={doctorsData.page ?? 1}
            pageSize={doctorsData.pageSize ?? 10}
            search={doctorSearch}
            total={doctorsData.total ?? 0}
          />
        );
      case "convenios":
        return (
          <HealthInsuranceList
            items={healthInsQuery.data?.items ?? []}
            page={healthInsQuery.data?.page ?? 1}
            pageSize={healthInsQuery.data?.pageSize ?? 20}
            total={healthInsQuery.data?.total ?? 0}
            search={hiSearch}
            isLoading={healthInsQuery.isLoading}
            onSearchChange={(v) => { setHiSearch(v); setHiPage(1); }}
            onPageChange={setHiPage}
          />
        );
      case "especialidades":
        return (
          <SpecialtyList
            items={specialtiesQuery.data?.items ?? []}
            page={specialtiesQuery.data?.page ?? 1}
            pageSize={specialtiesQuery.data?.pageSize ?? 20}
            total={specialtiesQuery.data?.total ?? 0}
            search={specSearch}
            isLoading={specialtiesQuery.isLoading}
            onSearchChange={(v) => { setSpecSearch(v); setSpecPage(1); }}
            onPageChange={setSpecPage}
            onEditDoctor={() => { setActiveSection("medicos"); }}
          />
        );
      case "agenda-medicos":
        return (
          <div className="flex flex-col gap-6">
            <AvailabilityList
              items={availabilitiesQuery.data?.items ?? []}
              page={availabilitiesQuery.data?.page ?? 1}
              pageSize={availabilitiesQuery.data?.pageSize ?? 50}
              total={availabilitiesQuery.data?.total ?? 0}
              doctorId={availDoctorId}
              doctors={(doctorsQuery.data?.items ?? []).map((d) => ({ id: d.id ?? "", name: d.name ?? "" }))}
              isLoading={availabilitiesQuery.isLoading}
              onDoctorChange={(id) => { setAvailDoctorId(id); setAvailPage(1); }}
              onPageChange={setAvailPage}
            />
            <ScheduleBlockPanel
              doctorId={availDoctorId}
              doctorName={(doctorsQuery.data?.items ?? []).find((d) => d.id === availDoctorId)?.name ?? undefined}
            />
          </div>
        );
      case "configuracoes":
        return <SettingsPanel role={sessionRole} />;
      case "clinic-subscription": {
        if (sessionRole !== "Admin") return null;
        const clinicId = readAuthSession()?.clinicId;
        return <ClinicSubscriptionPanel key={clinicId} clinicId={clinicId} />;
      }
      case "platform-subscriptions": {
        if (sessionRole !== "PlatformAdmin") return null;
        const userId = readAuthSession()?.userId;
        return <PlatformSubscriptionsPanel key={userId} userId={userId}/>;
      }
    }
  }

  /* ─── Main CRM layout ───────────────────────────────────────── */

  return (
    <div className="app-shell">
      {/* Mobile overlay */}
      {sidebarOpen && isMobile && (
        <div
          className="fixed inset-0 z-20 bg-black/50"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className="sidebar-panel z-30 transition-transform duration-200"
        style={isMobile ? {
          position: "fixed",
          top: 0,
          bottom: 0,
          left: 0,
          transform: sidebarOpen ? "translateX(0)" : "translateX(-100%)",
        } : undefined}
      >
        {/* Brand */}
        <div className="sidebar-brand">
          <div className="sidebar-brand-badge">HM</div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{sessionRole === "PlatformAdmin" ? "HealthManager" : session.clinicName}</p>
            {sessionRole === "PlatformAdmin" && <p className="truncate text-xs text-white/75">Plataforma</p>}
          </div>
        </div>

        {/* Nav */}
        <nav className="sidebar-nav" aria-label="Menu principal">
          {NAV_GROUPS.map((group) => {
            const items = currentNav.filter((item) => item.group === group);
            if (!items.length) return null;
            return (
              <div key={group} className="sidebar-nav-group" role="group" aria-label={group}>
                <p className="sidebar-nav-heading" aria-hidden="true">{group}</p>
                {items.map(({ section, icon, label }) => (
                  <button
                    key={section}
                    className={`nav-item ${resolvedActiveSection === section ? "active" : ""}`}
                    aria-current={resolvedActiveSection === section ? "page" : undefined}
                    onClick={() => { setActiveSection(section); if (section === "agenda") setAppointmentViewMode("week"); setSidebarOpen(false); }}
                    type="button"
                  >
                    <span className="shrink-0" aria-hidden="true">{icon}</span>
                    <span className="nav-item-label">{label}</span>
                  </button>
                ))}
              </div>
            );
          })}
        </nav>

        {/* User */}
        <div className="sidebar-user-section">
          <div className="sidebar-user-row">
            <Avatar name={session.name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="sidebar-user-name">{session.name}</p>
              <p className="sidebar-user-role">{sessionRole === "PlatformAdmin" ? "Admin. da plataforma" : session.role === "Secretary" ? "Recepção" : session.role}</p>
            </div>
          </div>
          <button
            className="sidebar-logout-btn"
            onClick={handleLogout}
            type="button"
          >
            Encerrar sessão
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className="main-shell">
        <main className="flex-1 bg-slate-50">
          <div className="mx-auto w-full max-w-[1440px] px-6 pb-8">
        {/* Topbar — mobile hamburger + section label */}
        <header className="topbar">
          <div className="topbar-copy">
            {isMobile ? (
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setSidebarOpen((v) => !v)}
                type="button"
                aria-label="Menu"
              >
                {sidebarOpen ? <CrossIcon /> : <MenuIcon />}
              </button>
            ) : null}
            <div className="topbar-title-group">
              {sessionRole === "PlatformAdmin" ? <h1 className="topbar-title">{meta.title}</h1> : <p className="topbar-title">{meta.title}</p>}
              <p className="topbar-subtitle">{meta.subtitle}</p>
            </div>
          </div>
          <div className="topbar-right">
            <span className="topbar-date">{today}</span>
            {currentNav.length > 0 && resolvedActiveSection === "dashboard" && (
              <div className="topbar-actions">
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => setActiveSection("pacientes")}
                  type="button"
                >
                  Novo paciente
                </button>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => setActiveSection("agenda")}
                  type="button"
                >
                  Nova consulta
                </button>
              </div>
            )}
          </div>
        </header>

          <TrialReminderBanner />
          {failedQueries.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-3" role="alert">
              <p>{missingData ? "Não foi possível carregar todos os dados desta tela." : "Não foi possível atualizar os dados. Você está vendo a última versão carregada."}</p>
              <button className="btn btn-brand-outline btn-sm" type="button" onClick={() => {
                void Promise.all(failedQueries.map((query) => query.refetch()));
              }}>Tentar novamente</button>
            </div>
          )}
          {(!failedQueries.length || !missingData) && renderSection()}
          </div>
        </main>
      </div>
      {session?.role === "Admin" && <ReportAssistant />}
    </div>
  );
}
