"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AssistantChatMessage, AssistantService, type AssistantReport, type AssistantSuggestion } from "@/generated";
import { apiErrorMessage } from "@/lib/api-error";
import { readAuthSession } from "@/lib/auth-session";
import { metricText } from "@/modules/reports/reports-panel";
import "@/services/api";

const MAX_MESSAGES = 20;
const MAX_MESSAGE_CHARS = 2000;
const MAX_TOTAL_CHARS = 20000;
const PREVIEW_ROWS = 8;

const STARTERS = [
  "Como foi a ocupação da agenda este mês?",
  "Compare o no-show deste mês com o mês passado.",
  "Quais médicos mais atenderam nos últimos 3 meses?",
  "Que relatórios me ajudam a entender a receita da clínica?",
];

type Message =
  | { role: "user"; content: string }
  | { role: "assistant"; content: string; reports: AssistantReport[]; suggestions: AssistantSuggestion[] };

/** Keeps the most recent turns within the API limits, always starting with an Admin message. */
export function historyFor(messages: Message[]): AssistantChatMessage[] {
  let history = messages.map(m => ({ role: m.role === "user" ? AssistantChatMessage.role.USER : AssistantChatMessage.role.ASSISTANT, content: m.content }));
  const size = () => history.reduce((sum, m) => sum + m.content.length, 0);
  while (history.length > 1 && (history.length > MAX_MESSAGES || size() > MAX_TOTAL_CHARS)) history = history.slice(2);
  return history;
}

const date = (value: string) => value.split("-").reverse().join("/");

/** Renders **bold** inside a line as React nodes (never as HTML). */
function inline(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? <strong key={i}>{part.slice(2, -2)}</strong> : part);
}

/** Minimal formatting for model replies: paragraphs, "- " / "1. " lists and bold. */
export function Reply({ text }: { text: string }) {
  const blocks: { list: "ul" | "ol" | null; lines: string[] }[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) { blocks.push({ list: null, lines: [] }); continue; }
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    const kind = bullet ? "ul" : numbered ? "ol" : null;
    const content = bullet?.[1] ?? numbered?.[1] ?? line.replace(/^#{1,6}\s+/, "");
    const last = blocks.at(-1);
    if (last && last.lines.length > 0 && last.list === kind) last.lines.push(content);
    else blocks.push({ list: kind, lines: [content] });
  }
  return <div className="space-y-2">{blocks.filter(b => b.lines.length > 0).map((block, i) => {
    if (block.list === "ul") return <ul key={i} className="list-disc space-y-0.5 pl-5">{block.lines.map((l, j) => <li key={j}>{inline(l)}</li>)}</ul>;
    if (block.list === "ol") return <ol key={i} className="list-decimal space-y-0.5 pl-5">{block.lines.map((l, j) => <li key={j}>{inline(l)}</li>)}</ol>;
    return <p key={i}>{block.lines.map((l, j) => <span key={j}>{j > 0 && <br />}{inline(l)}</span>)}</p>;
  })}</div>;
}

function ReportCard({ report }: { report: AssistantReport }) {
  const [expanded, setExpanded] = useState(false);
  const rows = expanded ? report.rows : report.rows.slice(0, PREVIEW_ROWS);
  const metrics = report.rows[0]?.metrics ?? [];
  return <section className="rounded-lg border border-border bg-surface p-3 text-sm" aria-label={`Relatório ${report.title}`}>
    <h4 className="font-semibold">{report.title}</h4>
    <p className="text-xs text-muted tabular-nums">{date(report.from)} a {date(report.to)}</p>
    {report.rows.length === 0 ? <p className="mt-2 text-muted">Nenhum registro encontrado para este cálculo.</p> :
      <div className="mt-2 overflow-x-auto" tabIndex={0}>
        <table className="w-full text-left text-xs">
          <caption className="sr-only">{report.title}</caption>
          <thead className="border-b border-border text-muted"><tr>
            <th scope="col" className="py-1 pr-2 font-medium">Grupo</th>
            {metrics.map(m => <th scope="col" key={m.label} className="py-1 pl-2 text-right font-medium">{m.label}</th>)}
          </tr></thead>
          <tbody>{rows.map((row, index) => <tr key={index} className="border-b border-border last:border-0">
            <th scope="row" className="py-1 pr-2 font-normal">{row.label}</th>
            {row.metrics.map(m => <td key={m.label} className="whitespace-nowrap py-1 pl-2 text-right tabular-nums">{metricText(m)}</td>)}
          </tr>)}</tbody>
        </table>
      </div>}
    {report.rows.length > PREVIEW_ROWS && <button type="button" className="mt-2 text-xs font-medium text-brand-strong hover:underline" onClick={() => setExpanded(!expanded)}>
      {expanded ? "Mostrar menos" : `Mostrar todas as ${report.rows.length} linhas`}
    </button>}
  </section>;
}

function SparkIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
    <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
  </svg>;
}

function Chat({ onClose }: { onClose: () => void }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const chat = useMutation({
    mutationFn: (history: AssistantChatMessage[]) => AssistantService.assistantChat({ messages: history }),
  });

  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => { end.current?.scrollIntoView?.({ block: "end" }); }, [messages, chat.isPending]);

  function send(text: string) {
    const content = text.trim();
    if (!content || chat.isPending) return;
    const asked: Message[] = [...messages, { role: "user", content }];
    setMessages(asked);
    setDraft("");
    chat.mutate(historyFor(asked), {
      onSuccess: answer => setMessages([...asked, { role: "assistant", content: answer.reply, reports: answer.reports, suggestions: answer.suggestions }]),
      // Give the question back so the Admin can retry without retyping it.
      onError: () => { setMessages(messages); setDraft(content); },
    });
  }

  function submit(event: FormEvent) { event.preventDefault(); send(draft); }
  function keyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); send(draft); }
  }

  return <div role="dialog" aria-modal="false" aria-labelledby={titleId}
    className="fixed inset-x-0 bottom-0 z-50 flex h-[85vh] flex-col overflow-hidden rounded-t-lg border border-border bg-bg shadow-lg sm:inset-x-auto sm:bottom-24 sm:right-6 sm:h-[min(640px,calc(100vh-8rem))] sm:w-[420px] sm:rounded-lg"
    onKeyDown={event => { if (event.key === "Escape") onClose(); }}>
    <header className="flex items-center justify-between gap-2 border-b border-border bg-surface px-4 py-3">
      <div>
        <h2 id={titleId} className="font-semibold">Assistente de relatórios</h2>
        <p className="text-xs text-muted">Pergunte sobre a clínica. Eu escolho e executo os relatórios.</p>
      </div>
      <div className="flex gap-1">
        {messages.length > 0 && <button type="button" className="btn btn-ghost btn-sm" disabled={chat.isPending} onClick={() => { setMessages([]); chat.reset(); }}>Nova conversa</button>}
        <button type="button" className="btn btn-ghost btn-sm" aria-label="Fechar assistente" onClick={onClose}>✕</button>
      </div>
    </header>

    <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-live="polite">
      {messages.length === 0 && <div className="space-y-3">
        <p className="text-sm text-muted">Experimente perguntar:</p>
        <ul className="grid gap-2">{STARTERS.map(text => <li key={text}>
          <button type="button" className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-left text-sm hover:border-brand hover:bg-brand-soft" onClick={() => send(text)}>{text}</button>
        </li>)}</ul>
      </div>}
      {messages.map((message, index) => message.role === "user"
        ? <p key={index} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-lg bg-brand px-3 py-2 text-sm text-white">{message.content}</p>
        : <div key={index} className="space-y-2">
          <div className="max-w-[95%] break-words rounded-lg border border-border bg-surface px-3 py-2 text-sm"><Reply text={message.content} /></div>
          {message.reports.map((report, i) => <ReportCard key={i} report={report} />)}
          {message.suggestions.length > 0 && <div>
            <p className="mb-1 text-xs font-medium text-muted">Relatórios sugeridos</p>
            <ul className="flex flex-wrap gap-2">{message.suggestions.map(s => <li key={s.reportId}>
              <button type="button" title={s.reason} disabled={chat.isPending}
                className="rounded-md border border-brand px-2.5 py-1 text-xs font-medium text-brand-strong hover:bg-brand-soft disabled:opacity-50"
                onClick={() => send(`Execute o relatório "${s.title}".`)}>{s.title}</button>
            </li>)}</ul>
          </div>}
        </div>)}
      {chat.isPending && <p role="status" className="text-sm text-muted">Analisando os relatórios…</p>}
      {chat.isError && <p role="alert" className="field-error">{apiErrorMessage(chat.error, "Não foi possível falar com o assistente. Tente novamente.")}</p>}
      <div ref={end} />
    </div>

    <form onSubmit={submit} className="flex items-end gap-2 border-t border-border bg-surface p-3">
      <label className="sr-only" htmlFor={`${titleId}-input`}>Mensagem para o assistente</label>
      <textarea id={`${titleId}-input`} ref={input} rows={2} maxLength={MAX_MESSAGE_CHARS} value={draft}
        onChange={event => setDraft(event.target.value)} onKeyDown={keyDown}
        placeholder="Ex.: Qual foi a taxa de cancelamento por mês neste trimestre?"
        className="field-input max-h-32 min-h-[2.75rem] flex-1 resize-none text-sm" />
      <button type="submit" className="btn btn-primary btn-sm" disabled={!draft.trim() || chat.isPending}>Enviar</button>
    </form>
    <p className="bg-surface px-3 pb-2 text-[11px] text-muted">A IA recebe apenas totais agregados, sem dados de pacientes. Confira os números no painel.</p>
  </div>;
}

/** Floating report assistant for clinic administrators. Renders nothing unless the API has it enabled. */
export function ReportAssistant() {
  const [open, setOpen] = useState(false);
  const clinic = readAuthSession()?.clinicId ?? "";
  const status = useQuery({ queryKey: ["assistant-status", clinic], queryFn: () => AssistantService.assistantStatus(), staleTime: 5 * 60_000, retry: false });
  if (!status.data?.enabled) return null;
  return <>
    {open && <Chat onClose={() => setOpen(false)} />}
    <button type="button" aria-expanded={open} aria-label={open ? "Fechar assistente de relatórios" : "Abrir assistente de relatórios"}
      className={`fixed bottom-6 right-6 z-50 h-14 ${open ? "hidden sm:flex" : "flex"} w-14 items-center justify-center rounded-full bg-brand text-white shadow-md transition hover:bg-brand-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand`}
      onClick={() => setOpen(!open)}>
      <SparkIcon />
    </button>
  </>;
}
