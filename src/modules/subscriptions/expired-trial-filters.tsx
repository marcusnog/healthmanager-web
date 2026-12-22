import { useState } from "react";
import styles from "./platform-subscriptions-panel.module.css";

type Period = 0 | 7 | 30 | 90 | "custom";
export type ExpiredFilter = { period: Period; from: string; to: string; search: string };
export const defaultExpiredFilter: ExpiredFilter = { period: 30, from: "", to: "", search: "" };

export function ExpiredTrialFilters({ value, onApply }: {
  value: ExpiredFilter;
  onApply: (filter: ExpiredFilter) => void;
}) {
  const [draft, setDraft] = useState(value);
  const custom = draft.period === "custom";
  const reversed = custom && draft.from && draft.to && draft.from > draft.to;
  const changed = draft.period !== value.period || draft.search.trim() !== value.search ||
    draft.from !== value.from || draft.to !== value.to;

  function apply(filter: ExpiredFilter) {
    const next = { ...filter, search: filter.search.trim() };
    setDraft(next);
    onApply(next);
  }

  return <form className={styles.expiredFilters} role="search" aria-label="Filtrar testes vencidos"
    onSubmit={event => { event.preventDefault(); if (!reversed) apply(draft); }}>
    <div className={styles.expiredFields}>
      <label className={styles.selectField}>Nome da clínica
        <input type="search" placeholder="Buscar nome da clínica" maxLength={100} value={draft.search}
          onChange={event => setDraft({ ...draft, search: event.target.value })}/>
      </label>
      <label className={styles.selectField}>Período de vencimento
        <select value={draft.period} onChange={event => {
          const period = event.target.value;
          if (period === "custom") setDraft({ ...draft, period });
          else apply({ ...defaultExpiredFilter, search: draft.search, period: Number(period) as Period });
        }}>
          <option value={7}>Últimos 7 dias</option>
          <option value={30}>Últimos 30 dias</option>
          <option value={90}>Últimos 90 dias</option>
          <option value={0}>Todos os períodos</option>
          <option value="custom">Personalizado</option>
        </select>
      </label>
      {custom && <>
        <label className={styles.selectField}>Data inicial
          <input type="date" required value={draft.from} onChange={event => setDraft({ ...draft, from: event.target.value })}/>
        </label>
        <label className={styles.selectField}>Data final
          <input type="date" required value={draft.to} onChange={event => setDraft({ ...draft, to: event.target.value })}/>
        </label>
      </>}
      <div className={styles.expiredActions}>
        <button type="submit" className="btn btn-primary" disabled={!!reversed}>Aplicar filtros</button>
        <button type="button" className="btn btn-ghost" disabled={!changed && !value.search && value.period === 30}
          onClick={() => apply(defaultExpiredFilter)}>Limpar filtros</button>
      </div>
    </div>
    {reversed ? <p role="alert" className={styles.error}>A data final deve ser igual ou posterior à inicial.</p> :
      <p className={styles.filterHint} aria-live="polite">{changed
        ? "Aplique os filtros para atualizar os resultados."
        : "As datas incluem o dia inicial e o final, no horário de São Paulo."}</p>}
  </form>;
}
