import type { DashboardSummaryResponse } from "@/generated";
import { formatCurrency, formatPercent } from "@/lib/formatters";

function CalendarIcon() {
  return (
    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  );
}
function CheckIcon() {
  return (
    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}
function TrendUpIcon() {
  return (
    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
      <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
      <polyline points="16 7 22 7 22 13" />
    </svg>
  );
}
function AlertIcon() {
  return (
    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

const CARDS = (data: DashboardSummaryResponse, showRevenue: boolean) => [
  {
    label: "Consultas hoje",
    value: String(data.appointmentsToday ?? 0),
    sub: `${data.cancelledToday ?? 0} cancelada${(data.cancelledToday ?? 0) === 1 ? "" : "s"}`,
    color: "var(--brand)",
    colorBg: "var(--surface-brand)",
    icon: <CalendarIcon />,
  },
  {
    label: "Confirmadas",
    value: String(data.confirmedToday ?? 0),
    sub: `${formatPercent(data.confirmationRate ?? 0)} de confirmação`,
    color: "var(--success)",
    colorBg: "var(--surface-success)",
    icon: <CheckIcon />,
  },
  ...(showRevenue ? [{
    label: "Receita mensal",
    value: formatCurrency(data.monthlyRevenue ?? 0),
    sub: "acumulado no mês",
    color: "var(--accent)",
    colorBg: "var(--accent-soft)",
    icon: <TrendUpIcon />,
  }] : []),
  {
    label: "No-show estimado",
    value: formatPercent(data.noShowRate ?? 0),
    sub: "com base no histórico",
    color: "var(--danger)",
    colorBg: "var(--surface-danger)",
    icon: <AlertIcon />,
  },
];

export function SummaryCards({ data, showRevenue }: { readonly data: DashboardSummaryResponse; readonly showRevenue: boolean }) {
  const cards = CARDS(data, showRevenue);

  return (
    <div className="card-grid">
      {cards.map((card) => (
        <div key={card.label} className="metric-card">
          <div className="flex items-start justify-between mb-3.5">
            <p className="label">{card.label}</p>
            <span
              className="inline-flex items-center justify-center w-7 h-7 rounded-md shrink-0"
              style={{ background: card.colorBg, color: card.color }}
            >
              {card.icon}
            </span>
          </div>
          <p className="metric-value">{card.value}</p>
          <p className="metric-subtitle">{card.sub}</p>
        </div>
      ))}
    </div>
  );
}
