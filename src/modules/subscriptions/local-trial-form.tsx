import { useId, useRef, useState, type FormEvent } from "react";
import type { PlatformSubscriptionItem } from "@/generated";
import { ManageLocalTrialRequest } from "@/generated/models/ManageLocalTrialRequest";
import { PlatformSubscriptionsService } from "@/services/api";
import styles from "./local-trial-form.module.css";

export type TrialNotice = { error: boolean; message: string };

const format = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo",
});

type Props = {
  item: PlatformSubscriptionItem;
  saving: boolean;
  onSaving: (value: boolean) => void;
  onResult: (notice: TrialNotice) => void;
};

export function LocalTrialForm({ item, saving, onSaving, onResult }: Props) {
  const inputId = useId();
  const [value, setValue] = useState("30");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const sending = useRef(false);
  const management = item.trialManagement;
  if (item.stage !== "registered" || !management || !item.currentPeriodEnd || !management.revision) return null;
  const reopening = management.action === "reactivate";
  if (!reopening && management.action !== "extend") return null;
  const base = Date.parse(reopening ? management.checkedAt : item.currentPeriodEnd);
  if (!Number.isFinite(base)) return null;

  const days = Number(value);
  const valid = /^\d+$/.test(value) && days >= 1 && days <= 365;
  const label = reopening ? "Reativar teste" : "Prorrogar teste";
  const deadline = base + days * 86_400_000;
  const action = reopening ? ManageLocalTrialRequest.action.REACTIVATE : ManageLocalTrialRequest.action.EXTEND;
  const { revision } = management;
  const duration = days === 1 ? "1 dia" : days + " dias";

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!valid || saving || sending.current) return;
    if (!confirming) {
      setConfirming(true);
      return;
    }
    sending.current = true;
    onSaving(true);
    setError("");
    try {
      const result = await PlatformSubscriptionsService.manageLocalTrial(item.id, { action, days, revision });
      onResult({
        error: false,
        message: (reopening ? "Teste reativado" : "Teste prorrogado") + " para " + item.clinicName +
          " até " + format.format(new Date(result.currentPeriodEnd)) + " (horário de São Paulo).",
      });
    } catch (e) {
      const status = (e as { status?: number } | null)?.status;
      if (status === 409 || status === 404) {
        onResult({ error: true, message: "A assinatura mudou ou não está mais disponível. Confira os dados atualizados antes de tentar novamente." });
      } else {
        setError("Não foi possível confirmar a alteração. Atualize a lista e confira a vigência antes de tentar novamente.");
      }
    } finally {
      sending.current = false;
      onSaving(false);
    }
  }

  return <form className={styles.form} onSubmit={submit} noValidate>
    <h3>{confirming ? "Confirmar alteração" : label}</h3>
    {confirming ? <p>{reopening ? "Reativar" : "Prorrogar"} o teste de <strong>{item.clinicName}</strong> por mais <strong>{duration}</strong>?</p> :
      <div className={styles.controls}>
        <label htmlFor={inputId}>Prazo em dias <small>De 1 a 365</small></label>
        <input id={inputId} type="number" min={1} max={365} step={1} inputMode="numeric"
          value={value} onChange={e => setValue(e.target.value)} aria-invalid={!valid} />
      </div>}
    {!valid ? <p role="alert">Informe um número inteiro de 1 a 365.</p> :
      <p className={styles.preview} aria-live="polite">
        {reopening ? "Fim estimado" : "Nova vigência até"} <strong>{format.format(deadline)}</strong>
      </p>}
    <p>{reopening ? "O prazo começa na confirmação." : "Os dias serão somados à vigência atual."} O acesso será bloqueado ao vencer. Sem cobrança.</p>
    {error && <p role="alert">{error}</p>}
    <div className={styles.actions}>
      {confirming && <button type="button" className="btn btn-ghost" disabled={saving}
        onClick={() => { setConfirming(false); setError(""); }}>Voltar</button>}
      <button type="submit" className="btn btn-primary" disabled={saving || !valid}>
        {saving ? "Salvando…" : !confirming ? label : reopening ? "Confirmar reativação" : "Confirmar prorrogação"}
      </button>
    </div>
  </form>;
}
