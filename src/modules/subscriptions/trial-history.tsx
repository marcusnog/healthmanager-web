import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { TrialHistoryEntry } from "@/generated";
import { PlatformSubscriptionsService } from "@/services/api";
import styles from "./trial-history.module.css";

type Action = "" | "extend" | "reactivate";
const dateTime = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo",
});

function Timestamp({ value }: { value: string | null }) {
  return value && Number.isFinite(Date.parse(value))
    ? <time dateTime={value}>{dateTime.format(new Date(value))}</time> : <>Não informado</>;
}

function Change({ item, showClinic }: { item: TrialHistoryEntry; showClinic: boolean }) {
  const reopened = item.action === "reactivate";
  return <li className={styles.entry}>
    <div className={styles.identity}>
      {showClinic && <strong>{item.clinicName}</strong>}
      <span><Timestamp value={item.recordedAt}/></span>
      <span>Por {item.performedBy || "administrador não identificado"}</span>
    </div>
    <div className={styles.action}>
      <span className={reopened ? styles.reopened : styles.extended}>{reopened ? "Reativação" : "Prorrogação"}</span>
      <strong>{item.days == null ? "Prazo não informado" : item.days === 1 ? "1 dia" : item.days + " dias"}</strong>
    </div>
    <dl className={styles.dates}>
      <div><dt>Vencimento anterior</dt><dd><Timestamp value={item.previousEnd}/></dd></div>
      <div><dt>Novo vencimento</dt><dd><Timestamp value={item.newEnd}/></dd></div>
    </dl>
  </li>;
}

export function TrialHistory({ subscriptionId, userId }: { subscriptionId?: string; userId: string }) {
  const [action, setAction] = useState<Action>("");
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const { data, isError, isPending, isFetching, refetch } = useQuery({
    queryKey: ["platform-subscriptions", userId, "trial-history", subscriptionId, action, search, page],
    queryFn: async ({ signal }) => {
      const request = PlatformSubscriptionsService.listTrialHistory(subscriptionId, action || undefined, search || undefined, page);
      const cancel = () => request.cancel?.();
      signal.addEventListener("abort", cancel, { once: true });
      try { return await request; }
      finally { signal.removeEventListener("abort", cancel); }
    },
    retry: false, gcTime: 0, staleTime: 0,
  });
  const pages = data ? Math.max(1, Math.ceil(data.totalCount / data.pageSize)) : 1;
  const filtered = !!(search || action);
  return <section className={styles.history} aria-label="Histórico de prazos">
    <div className={styles.controls}>
      <header className={styles.header}>
        <div>
          <h3>Reativações e prorrogações</h3>
          <p>Alterações mais recentes primeiro. Horário de São Paulo.</p>
        </div>
        <button className="btn btn-brand-outline btn-sm" type="button" disabled={isFetching}
          onClick={() => { void refetch(); }}>{isFetching ? "Atualizando…" : "Atualizar histórico"}</button>
      </header>
      <form className={styles.filters} onSubmit={event => {
        event.preventDefault(); setSearch(draft.trim()); setDraft(draft.trim()); setPage(1);
      }}>
        {!subscriptionId && <label>Nome da clínica
          <input type="search" maxLength={100} placeholder="Buscar nome da clínica" value={draft}
            onChange={event => setDraft(event.target.value)}/>
        </label>}
        <label>Tipo de alteração
          <select value={action} onChange={event => {
            setAction(event.target.value as Action); setSearch(draft.trim()); setPage(1);
          }}>
            <option value="">Todas as alterações</option>
            <option value="reactivate">Reativações</option>
            <option value="extend">Prorrogações</option>
          </select>
        </label>
        {!subscriptionId && <button type="submit" className="btn btn-primary">Buscar</button>}
        <button type="button" className="btn btn-ghost" disabled={!filtered && !draft} onClick={() => {
          setSearch(""); setDraft(""); setAction(""); setPage(1);
        }}>Limpar filtros</button>
      </form>
    </div>
    <div className={styles.results} aria-busy={isFetching}>
      {isPending ? <p role="status">Carregando histórico…</p> : isError ?
        <p role="alert">Não foi possível carregar as alterações. Atualize o histórico para tentar novamente.</p> :
        !data?.items.length ? <p role="status">{filtered ? "Nenhuma alteração encontrada com estes filtros." :
          "Nenhuma reativação ou prorrogação registrada."}</p> :
        <ol className={styles.list}>{data.items.map(item =>
          <Change key={item.id} item={item} showClinic={!subscriptionId}/>)}</ol>}
      {(data || page > 1) && <footer className={styles.footer}>
        <span aria-live="polite">{data && (data.totalCount === 1 ? "1 alteração" : data.totalCount.toLocaleString("pt-BR") + " alterações")}</span>
        {(pages > 1 || page > 1) && <nav aria-label="Páginas do histórico">
          <button type="button" disabled={page <= 1 || isFetching} onClick={() => setPage(page - 1)}>Anterior</button>
          <span aria-live="polite">Página {page}{data && page <= pages ? " de " + pages : ""}</span>
          <button type="button" disabled={page >= pages || isFetching} onClick={() => setPage(page + 1)}>Próxima</button>
        </nav>}
      </footer>}
    </div>
  </section>;
}
