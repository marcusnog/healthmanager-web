import { ClinicalWorkspace } from "@/modules/clinical/clinical-workspace";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { DefaultService, healthInsurancesList, patientsDocumentsDownload } from "@/services/api";
import type { HealthInsuranceResponse } from "@/services/api";
import type { PatientDetails, PatientDocumentResponse, PatientResponse } from "@/generated";
import { Field } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { formatFileSize, triggerBrowserDownload, applyCpfMask, applyPhoneMask } from "@/lib/formatters";
import { cn } from "@/lib/cn";
import { apiErrorMessage } from "@/lib/api-error";
import { PatientApplicationsModal } from "./patient-applications";
import { PatientCareModal } from "./patient-care";
import { readStoredSessionState } from "@/lib/auth-session";

function isValidCpf(cpf: string): boolean {
  const digits = cpf.replace(/\D/g, "");
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;
  const calc = (factor: number) => {
    let sum = 0;
    for (let i = 0; i < factor - 1; i++) sum += parseInt(digits[i]) * (factor - i);
    const rem = (sum * 10) % 11;
    return rem === 10 ? 0 : rem;
  };
  return calc(10) === parseInt(digits[9]) && calc(11) === parseInt(digits[10]);
}

const schema = z.object({
  name: z.string().min(3, "Informe o nome do paciente."),
  cpf: z.string().refine((v) => !v.trim() || isValidCpf(v), { message: "CPF invalido." }),
  phone: z.string().refine((v) => !v.trim() || v.replace(/\D/g, "").length >= 10, { message: "Informe um telefone valido." }),
  email: z.union([z.string().email("Informe um email valido."), z.literal("")]),
  birthDate: z.string().optional(),
  healthInsuranceId: z.string().optional(),
  notes: z.string().optional(),
  details: z.object({
    socialName: z.string().optional(), rg: z.string().optional(),
    sex: z.union([z.enum(["Masculino", "Feminino", "Prefiro não informar"]), z.literal("")]).optional(),
    secondaryPhone: z.string().optional(), commercialPhone: z.string().optional(), contactName: z.string().optional(),
    medicalRecordNumber: z.string().optional(), healthInsuranceNumber: z.string().optional(), cns: z.string().optional(),
    isVip: z.boolean(), excludeFromMarketing: z.boolean(), receiveDirectMail: z.boolean(), tags: z.string().optional(),
    zipCode: z.string().optional(), street: z.string().optional(), complement: z.string().optional(),
    neighborhood: z.string().optional(), city: z.string().optional(), state: z.string().optional(), region: z.string().optional(),
    company: z.string().optional(), reference: z.string().optional(), acquisitionSource: z.string().optional(), referredBy: z.string().optional(),
    maritalStatus: z.string().optional(), education: z.string().optional(), profession: z.string().optional(), religion: z.string().optional(),
    fatherName: z.string().optional(), motherName: z.string().optional(), companionName: z.string().optional(),
    childrenCount: z.string().optional(), spouseName: z.string().optional(),
  }),
});

type FormValues = z.infer<typeof schema>;

const documentSchema = z.object({
  file: z.instanceof(File, { message: "Selecione um arquivo valido." }),
});

const patientUpdateSchema = schema.omit({ cpf: true, birthDate: true });

type DocumentFormValues = z.infer<typeof documentSchema>;
type PatientUpdateValues = z.infer<typeof patientUpdateSchema>;

function emptyDetails(): FormValues["details"] {
  return {
    socialName: "", rg: "", sex: "", secondaryPhone: "", commercialPhone: "", contactName: "",
    medicalRecordNumber: "", healthInsuranceNumber: "", cns: "", isVip: false,
    excludeFromMarketing: false, receiveDirectMail: false, tags: "", zipCode: "", street: "",
    complement: "", neighborhood: "", city: "", state: "", region: "", company: "", reference: "",
    acquisitionSource: "", referredBy: "", maritalStatus: "", education: "", profession: "", religion: "",
    fatherName: "", motherName: "", companionName: "", childrenCount: "", spouseName: "",
  };
}

function normalizeDetails(details: FormValues["details"]) {
  // Empty inputs are omitted so the API stores null instead of an empty string.
  const filled = Object.fromEntries(Object.entries(details).filter(([, value]) => value !== "")) as FormValues["details"];
  return {
    ...filled,
    sex: (details.sex || undefined) as PatientDetails["sex"],
    secondaryPhone: details.secondaryPhone?.replace(/\D/g, "") || undefined,
    commercialPhone: details.commercialPhone?.replace(/\D/g, "") || undefined,
    zipCode: details.zipCode?.replace(/\D/g, "") || undefined,
    childrenCount: details.childrenCount ? Number(details.childrenCount) : undefined,
  };
}

// Select value for an older record whose insurance exists only as text, with no catalog link.
const UNLINKED_INSURANCE = "unlinked";

// React Hook Form exposes different generic signatures for create and edit while both share these nested fields.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function PatientDetailsFields({ register, getValues, setValue }: any) {
  const [cepFeedback, setCepFeedback] = useState<string | null>(null);
  const [isLookingUpCep, setIsLookingUpCep] = useState(false);
  const groups = [
    ["Identificacao e convenio", [["details.socialName", "Nome social"], ["details.rg", "RG"], ["details.sex", "Sexo"], ["details.medicalRecordNumber", "Numero do prontuario"], ["details.healthInsuranceNumber", "Matricula do convenio"], ["details.cns", "Numero CNS"], ["details.tags", "Tags"]]],
    ["Contatos", [["details.secondaryPhone", "2º telefone residencial"], ["details.commercialPhone", "Telefone comercial"], ["details.contactName", "Pessoa de contato"]]],
    ["Dados complementares", [["details.company", "Empresa"], ["details.reference", "Referencia"], ["details.acquisitionSource", "Conheceu por"], ["details.referredBy", "Indicado por"], ["details.maritalStatus", "Estado civil"], ["details.education", "Escolaridade"], ["details.profession", "Profissao"], ["details.religion", "Religiao"], ["details.fatherName", "Pai"], ["details.motherName", "Mae"], ["details.companionName", "Acompanhante"], ["details.childrenCount", "Filhos"], ["details.spouseName", "Conjuge"]]],
  ] as const;

  async function lookupCep() {
    const cep = String(getValues("details.zipCode") ?? "").replace(/\D/g, "");
    if (cep.length !== 8) { setCepFeedback("Informe um CEP com 8 digitos."); return; }
    setIsLookingUpCep(true); setCepFeedback(null);
    try {
      const address = await DefaultService.addressFindByCep(cep);
      setValue("details.street", address.street ?? "");
      setValue("details.complement", address.complement ?? "");
      setValue("details.neighborhood", address.neighborhood ?? "");
      setValue("details.city", address.city ?? "");
      setValue("details.state", address.state ?? "");
      setCepFeedback("Endereco encontrado.");
    } catch {
      setCepFeedback("Nao foi possivel buscar este CEP.");
    } finally { setIsLookingUpCep(false); }
  }

  return (
    <>
      {groups.slice(0, 1).map(([title, fields]) => (
        <fieldset className="md:col-span-2 grid gap-4 border-t border-[var(--border)] pt-4 md:grid-cols-2" key={title}>
          <legend className="label px-2">{title}</legend>
          {fields.map(([name, label]) => (
            <Field key={name} label={label}>
              {name === "details.sex" ? (
                <select className="input-field" {...register(name)}>
                  <option value="">Selecione</option>
                  <option value="Masculino">Masculino</option>
                  <option value="Feminino">Feminino</option>
                  <option value="Prefiro não informar">Prefiro não informar</option>
                </select>
              ) : <input className="input-field" disabled={name === "details.medicalRecordNumber"} placeholder={name === "details.medicalRecordNumber" ? "Gerado automaticamente" : undefined} {...register(name)} />}
            </Field>
          ))}
          <div className="md:col-span-2 flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...register("details.isVip")} /> VIP</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...register("details.excludeFromMarketing")} /> Excluir do marketing</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...register("details.receiveDirectMail")} /> Mala-direta</label>
          </div>
        </fieldset>
      ))}
      {groups.slice(1, 2).map(([title, fields]) => (
        <fieldset className="md:col-span-2 grid gap-4 border-t border-[var(--border)] pt-4 md:grid-cols-2" key={title}>
          <legend className="label px-2">{title}</legend>
          {fields.map(([name, label]) => <Field key={name} label={label}><input className="input-field" {...register(name)} /></Field>)}
        </fieldset>
      ))}
      <fieldset className="md:col-span-2 grid gap-4 border-t border-[var(--border)] pt-4 md:grid-cols-2">
        <legend className="label px-2">Endereco</legend>
        <Field label="CEP"><div className="flex gap-2"><input className="input-field" placeholder="00000-000" {...register("details.zipCode")} /><button className="btn btn-ghost btn-sm shrink-0" disabled={isLookingUpCep} onClick={() => void lookupCep()} type="button">{isLookingUpCep ? "Buscando..." : "Buscar endereco"}</button></div>{cepFeedback ? <p className="mt-1 text-xs text-[var(--muted)]">{cepFeedback}</p> : null}</Field>
        <Field label="Logradouro"><input className="input-field" {...register("details.street")} /></Field>
        <Field label="Complemento"><input className="input-field" {...register("details.complement")} /></Field>
        <Field label="Bairro"><input className="input-field" {...register("details.neighborhood")} /></Field>
        <Field label="Cidade"><input className="input-field" {...register("details.city")} /></Field>
        <Field label="Estado"><input className="input-field" maxLength={2} {...register("details.state")} /></Field>
        <Field label="Regiao"><input className="input-field" {...register("details.region")} /></Field>
      </fieldset>
      {groups.slice(2).map(([title, fields]) => (
        <fieldset className="md:col-span-2 grid gap-4 border-t border-[var(--border)] pt-4 md:grid-cols-2" key={title}>
          <legend className="label px-2">{title}</legend>
          {fields.map(([name, label]) => <Field key={name} label={label}><input className="input-field" min={name === "details.childrenCount" ? 0 : undefined} type={name === "details.childrenCount" ? "number" : "text"} {...register(name)} /></Field>)}
        </fieldset>
      ))}
    </>
  );
}

export function PatientCreateModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (patient: PatientResponse) => void | Promise<void>;
}) {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<string | null>(null);
  const { register, handleSubmit, getValues, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "", cpf: "", phone: "", email: "", birthDate: "", healthInsuranceId: "", notes: "", details: emptyDetails(),
    },
  });
  const healthInsQuery = useQuery({
    queryKey: ["health-insurances-catalog"],
    queryFn: async () => { const r = await healthInsurancesList(1, 200); return r.items ?? []; },
    placeholderData: [],
  });
  const createPatient = useMutation({
    mutationFn: (values: FormValues) => DefaultService.patientsCreate({
      name: values.name,
      cpf: values.cpf.replace(/\D/g, ""),
      phone: values.phone.replace(/\D/g, ""),
      email: values.email || undefined,
      birthDate: values.birthDate || undefined,
      healthInsuranceId: values.healthInsuranceId || undefined,
      notes: values.notes || undefined,
      details: normalizeDetails(values.details),
    }),
    onSuccess: async (patient) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["patients-list"] }),
        queryClient.invalidateQueries({ queryKey: ["patients-catalog"] }),
      ]);
      await onCreated(patient);
    },
    onError: (error) => setFeedback(apiErrorMessage(error, "Nao foi possivel criar o paciente agora.")),
  });

  return (
    <Modal title="Novo paciente" onClose={onClose} size="xl">
      <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit((values) => { setFeedback(null); createPatient.mutate(values); })}>
        <p className="text-sm text-[var(--muted)] md:col-span-2">CPF e telefone são opcionais.</p>
        <Field error={errors.name?.message} label="Nome"><input className="input-field" {...register("name")} /></Field>
        <Field error={errors.cpf?.message} label="CPF"><input className="input-field" placeholder="000.000.000-00" {...register("cpf", { setValueAs: (v: string) => v.replace(/\D/g, "") })} onInput={(e) => { e.currentTarget.value = applyCpfMask(e.currentTarget.value); }} /></Field>
        <Field error={errors.phone?.message} label="Telefone"><input className="input-field" placeholder="(11) 98888-0000" {...register("phone", { setValueAs: (v: string) => v.replace(/\D/g, "") })} onInput={(e) => { e.currentTarget.value = applyPhoneMask(e.currentTarget.value); }} /></Field>
        <Field error={errors.birthDate?.message} label="Data de nascimento"><input className="input-field" type="date" {...register("birthDate")} /></Field>
        <Field error={errors.email?.message} label="Email"><input className="input-field" {...register("email")} /></Field>
        <Field error={errors.healthInsuranceId?.message} label="Convenio"><select className="input-field" {...register("healthInsuranceId")}><option value="">Sem convenio</option>{(healthInsQuery.data ?? []).map((p: HealthInsuranceResponse) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        <PatientDetailsFields getValues={getValues} register={register} setValue={setValue} />
        <Field className="md:col-span-2" error={errors.notes?.message} label="Observacoes"><textarea className="input-field min-h-24" {...register("notes")} /></Field>
        {feedback ? <p className="md:col-span-2 text-sm text-red-700">{feedback}</p> : null}
        <div className="md:col-span-2 flex justify-end gap-3">
          <button className="btn btn-ghost btn-sm" onClick={onClose} type="button">Cancelar</button>
          <button className="btn btn-primary" disabled={createPatient.isPending} type="submit">{createPatient.isPending ? "Salvando..." : "Salvar paciente"}</button>
        </div>
      </form>
    </Modal>
  );
}

export function PatientList({
  canDeletePatient = false,
  canWriteClinicalRecord = false,
  canFinalizeClinicalRecord = canWriteClinicalRecord,
  patients,
  page,
  pageSize,
  total,
  search,
  sortBy,
  sortDirection,
  email,
  healthInsurance,
  isLoading,
  onSearchChange,
  onSortByChange,
  onSortDirectionChange,
  onEmailChange,
  onHealthInsuranceChange,
  onPageChange,
}: {
  canDeletePatient?: boolean;
  canWriteClinicalRecord?: boolean;
  canFinalizeClinicalRecord?: boolean;
  patients: PatientResponse[];
  page: number;
  pageSize: number;
  total: number;
  search: string;
  sortBy: string;
  sortDirection: string;
  email: string;
  healthInsurance: string;
  isLoading: boolean;
  onSearchChange: (value: string) => void;
  onSortByChange: (value: string) => void;
  onSortDirectionChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  onHealthInsuranceChange: (value: string) => void;
  onPageChange: (page: number) => void;
}) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<PatientResponse | null>(null);
  const [activePatient, setActivePatient] = useState<PatientResponse | null>(null);
  const [clinicalRecordsPatient, setClinicalRecordsPatient] = useState<PatientResponse | null>(null);
  const [applicationsPatient, setApplicationsPatient] = useState<PatientResponse | null>(null);
  const [carePatient, setCarePatient] = useState<PatientResponse | null>(null);
  const role = readStoredSessionState()?.role;
  const canManageCare = role === "Admin" || role === "Secretary";
  const [deletingPatientId, setDeletingPatientId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const totalPages = Math.max(1, Math.ceil(total / Math.max(pageSize, 1)));

  const deletePatient = useMutation({
    mutationFn: async (patientId: string) => {
      setDeletingPatientId(patientId);
      await DefaultService.patientsDelete(patientId);
    },
    onSuccess: async () => {
      setFeedback("Paciente excluido com sucesso.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["patients-list"] }),
        queryClient.invalidateQueries({ queryKey: ["patients-catalog"] }),
      ]);
    },
    onError: (error) => {
      setFeedback(apiErrorMessage(error, "Nao foi possivel excluir o paciente agora."));
    },
    onSettled: () => {
      setDeletingPatientId(null);
    },
  });

  return (
    <>
      {isFormOpen ? (
        <PatientCreateModal
          onClose={() => setIsFormOpen(false)}
          onCreated={() => { setFeedback("Paciente criado com sucesso."); setIsFormOpen(false); }}
        />
      ) : null}

      {editingPatient ? (
        <Modal title="Editar paciente" onClose={() => setEditingPatient(null)} size="xl">
          <PatientEditForm
            patient={editingPatient}
            onSaved={async (message) => {
              setFeedback(message);
              setEditingPatient(null);
              await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["patients-list"] }),
                queryClient.invalidateQueries({ queryKey: ["patients-catalog"] }),
              ]);
            }}
            onCancel={() => setEditingPatient(null)}
          />
        </Modal>
      ) : null}

      {activePatient ? (
        <Modal
          title={`Documentos — ${activePatient.name ?? "Paciente"}`}
          onClose={() => setActivePatient(null)}
          size="lg"
        >
          <PatientDocumentsPanel
            patientAccessToken={activePatient.patientAccessToken ?? ""}
            patientId={activePatient.id ?? ""}
          />
        </Modal>
      ) : null}

      {clinicalRecordsPatient ? (
        <PatientClinicalRecordsModal
          canWrite={canWriteClinicalRecord}
          canFinalize={canFinalizeClinicalRecord}
          patientId={clinicalRecordsPatient.id ?? ""}
          patientName={clinicalRecordsPatient.name ?? "Paciente"}
          onClose={() => setClinicalRecordsPatient(null)}
        />
      ) : null}

      {carePatient?.id && <PatientCareModal patientId={carePatient.id} name={carePatient.name ?? "Paciente"}
        secretary={role === "Secretary"} onClose={() => setCarePatient(null)} />}

      {applicationsPatient ? (
        <PatientApplicationsModal
          patientId={applicationsPatient.id ?? ""}
          patientName={applicationsPatient.name ?? "Paciente"}
          onClose={() => setApplicationsPatient(null)}
        />
      ) : null}

      <section className="panel rounded-lg p-5 md:p-6">
        <div className="section-heading">
          <div>
            <h3 className="text-base font-semibold text-[var(--ink)]">Pacientes</h3>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {total} paciente{total === 1 ? "" : "s"} encontrado{total === 1 ? "" : "s"}
            </p>
          </div>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => {
              setFeedback(null);
              setIsFormOpen(true);
            }}
            type="button"
          >
            Novo paciente
          </button>
        </div>

        {feedback ? (
          <div className="mt-5 rounded-md border border-[var(--border)] bg-[var(--brand-wash)] px-4 py-3 text-sm text-[var(--muted)]">
            {feedback}
          </div>
        ) : null}

        <div className="toolbar mt-4">
          <div className="toolbar-stack gap-3">
            <div className="toolbar-inline flex-wrap gap-3">
              <label className="min-w-0 flex-1">
                <span className="mb-2 block text-sm font-semibold">Busca rapida</span>
                <input
                  className="input-field"
                  onChange={(event) => onSearchChange(event.target.value)}
                  placeholder="Buscar por nome, CPF ou telefone"
                  value={search}
                />
              </label>
              <label className="min-w-0 flex-1">
                <span className="mb-2 block text-sm font-semibold">E-mail</span>
                <input
                  className="input-field"
                  onChange={(event) => onEmailChange(event.target.value)}
                  placeholder="Filtrar por e-mail"
                  value={email}
                />
              </label>
              <label className="min-w-0 flex-1">
                <span className="mb-2 block text-sm font-semibold">Convenio</span>
                <input
                  className="input-field"
                  onChange={(event) => onHealthInsuranceChange(event.target.value)}
                  placeholder="Filtrar por convenio"
                  value={healthInsurance}
                />
              </label>
            </div>
            <div className="toolbar-inline flex-wrap">
              <label className="flex items-center gap-2">
                <span className="text-sm font-semibold text-[var(--muted)]">Ordenar por</span>
                <select
                  className="input-field w-auto"
                  value={sortBy}
                  onChange={(e) => onSortByChange(e.target.value)}
                >
                  <option value="name">Nome</option>
                  <option value="cpf">CPF</option>
                  <option value="phone">Telefone</option>
                  <option value="email">E-mail</option>
                  <option value="healthInsurance">Convenio</option>
                  <option value="createdAt">Data de cadastro</option>
                </select>
              </label>
              <button
                className="btn btn-sm btn-ghost"
                onClick={() => onSortDirectionChange(sortDirection === "desc" ? "asc" : "desc")}
                type="button"
                title={sortDirection === "desc" ? "Decrescente" : "Crescente"}
              >
                {sortDirection === "desc" ? "↓" : "↑"}
              </button>
            </div>
            <div className="toolbar-inline flex-wrap">
              <button
                className="btn btn-ghost btn-sm"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
                type="button"
              >
                Anterior
              </button>
              <span className="text-sm font-medium text-[var(--muted)]">
                {page} / {totalPages}
              </span>
              <button
                className="btn btn-ghost btn-sm"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
                type="button"
              >
                Proxima
              </button>
            </div>
          </div>
        </div>

        <div className="stack-list mt-5">
          {isLoading ? (
            <PatientSkeleton />
          ) : patients.length ? (
            patients.map((patient) => (
              <article
                className="data-card"
                key={patient.id ?? patient.cpf ?? patient.name}
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0">
                    <h4 className="text-xl font-semibold">
                      {patient.name ?? "Paciente"}
                    </h4>
                    <div className="meta-row mt-2">
                      <span>CPF {patient.cpf ? applyCpfMask(patient.cpf) : "Nao informado"}</span>
                      <span>{patient.phone ? applyPhoneMask(patient.phone) : "Sem telefone"}</span>
                      <span>{patient.email ?? "Sem email"}</span>
                      {patient.birthDate ? (
                        <span>Nasc. {new Date(patient.birthDate + "T00:00:00").toLocaleDateString("pt-BR")}</span>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex flex-col items-start gap-2 lg:items-end lg:max-w-sm">
                    {patient.healthInsurance ? (
                      <span className="meta-chip">{patient.healthInsurance}</span>
                    ) : (
                      <span className="text-sm text-[var(--muted)]">Sem convenio</span>
                    )}
                    {patient.notes ? (
                      <span className="text-sm text-[var(--muted)] lg:text-right">{patient.notes}</span>
                    ) : null}
                  </div>
                </div>

                {patient.id ? (
                  <div className="mt-4 toolbar-inline">
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => setEditingPatient(patient)}
                      type="button"
                    >
                      Editar cadastro
                    </button>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => setActivePatient(patient)}
                      type="button"
                    >
                      Documentos
                    </button>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => setClinicalRecordsPatient(patient)}
                      type="button"
                    >
                      Prontuarios
                    </button>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => setApplicationsPatient(patient)}
                      type="button"
                    >
                      Aplicacoes
                    </button>
                    {canManageCare && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCarePatient(patient)}>Acompanhamento</button>}
                    {canDeletePatient ? <button
                      className="btn btn-danger btn-sm"
                      disabled={deletingPatientId === patient.id}
                      onClick={() => {
                        if (window.confirm(`Excluir paciente ${patient.name}?`)) {
                          setFeedback(null);
                          deletePatient.mutate(patient.id ?? "");
                        }
                      }}
                      type="button"
                    >
                      {deletingPatientId === patient.id ? "Excluindo..." : "Excluir"}
                    </button> : null}
                  </div>
                ) : null}
              </article>
            ))
          ) : (
            <div className="empty-state">
              <svg width={32} height={32} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden>
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
              </svg>
              <p className="text-sm font-semibold">
                Nenhum paciente encontrado para os filtros atuais.
              </p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

function PatientEditForm({
  patient,
  onSaved,
  onCancel,
}: {
  patient: PatientResponse;
  onSaved: (message: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<PatientUpdateValues>({
    resolver: zodResolver(patientUpdateSchema),
    defaultValues: {
      name: patient.name ?? "",
      phone: patient.phone ?? "",
      email: patient.email ?? "",
      healthInsuranceId: patient.healthInsuranceId ?? (patient.healthInsurance ? UNLINKED_INSURANCE : ""),
      notes: patient.notes ?? "",
      details: {
        ...emptyDetails(),
        // The API sends null for empty fields, which the form schema rejects.
        ...Object.fromEntries(Object.entries(patient.details ?? {}).filter(([, value]) => value != null)),
        childrenCount: patient.details?.childrenCount == null ? "" : String(patient.details.childrenCount),
      },
    },
  });

  const healthInsQuery = useQuery({
    queryKey: ["health-insurances-catalog"],
    queryFn: async () => { const r = await healthInsurancesList(1, 200); return r.items ?? []; },
    placeholderData: [],
  });
  const healthPlans = healthInsQuery.data ?? [];

  const updatePatient = useMutation({
    mutationFn: async (values: PatientUpdateValues) =>
      DefaultService.patientsUpdate(patient.id ?? "", {
        name: values.name,
        phone: values.phone.replace(/\D/g, ""),
        email: values.email || undefined,
        healthInsuranceId: values.healthInsuranceId === UNLINKED_INSURANCE ? undefined : values.healthInsuranceId || undefined,
        // A blank text asks the API to clear it; omitting it keeps what is stored.
        healthInsurance: values.healthInsuranceId === "" ? "" : undefined,
        notes: values.notes || undefined,
        details: normalizeDetails(values.details),
      }),
    onSuccess: async (updatedPatient) => {
      setFeedback("Paciente atualizado com sucesso.");
      await onSaved(
        `${updatedPatient.name ?? patient.name ?? "Paciente"} atualizado com sucesso.`,
      );
    },
    onError: () => {
      setFeedback("Nao foi possivel atualizar o paciente agora.");
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFeedback(null);
    await updatePatient.mutateAsync(values);
  });

  return (
    <form className="grid gap-4 md:grid-cols-2" onSubmit={onSubmit}>
      <Field error={errors.name?.message} label="Nome">
        <input className="input-field" {...register("name")} />
      </Field>
      <Field error={errors.phone?.message} label="Telefone">
        <input className="input-field" placeholder="(11) 98888-0000" {...register("phone", { setValueAs: (v: string) => v.replace(/\D/g, "") })} onInput={(e) => { e.currentTarget.value = applyPhoneMask(e.currentTarget.value); }} />
      </Field>
      <Field error={errors.email?.message} label="Email">
        <input className="input-field" {...register("email")} />
      </Field>
      <Field error={errors.healthInsuranceId?.message} label="Convenio">
        {/* remount when the options arrive, so the saved insurance gets selected */}
        <select key={healthPlans.length} className="input-field" {...register("healthInsuranceId")}>
          <option value="">Sem convenio</option>
          {!patient.healthInsuranceId && patient.healthInsurance ? <option value={UNLINKED_INSURANCE}>{patient.healthInsurance} (sem vínculo)</option> : null}
          {healthPlans.map((p: HealthInsuranceResponse) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </Field>
      <PatientDetailsFields getValues={getValues} register={register} setValue={setValue} />
      <Field
        className="md:col-span-2"
        error={errors.notes?.message}
        label="Observacoes"
      >
        <textarea className="input-field min-h-24" {...register("notes")} />
      </Field>
      {feedback ? (
        <p className="md:col-span-2 text-sm text-[var(--muted)]">{feedback}</p>
      ) : null}
      <div className="md:col-span-2 flex justify-end gap-3">
        <button
          className="btn btn-ghost btn-sm"
          onClick={onCancel}
          type="button"
        >
          Cancelar
        </button>
        <button
          className="btn btn-primary"
          disabled={updatePatient.isPending}
          type="submit"
        >
          {updatePatient.isPending ? "Salvando..." : "Salvar alteracoes"}
        </button>
      </div>
    </form>
  );
}

function PatientDocumentsPanel({
  patientId,
  patientAccessToken,
}: {
  patientId: string;
  patientAccessToken: string;
}) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [downloadingDocumentId, setDownloadingDocumentId] = useState<
    string | null
  >(null);
  const [deletingDocumentId, setDeletingDocumentId] = useState<string | null>(
    null,
  );
  const [tokenHighlight, setTokenHighlight] = useState(false);
  const [currentToken, setCurrentToken] = useState(patientAccessToken);
  const [copied, setCopied] = useState(false);
  const queryClient = useQueryClient();
  const {
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<DocumentFormValues>({
    resolver: zodResolver(documentSchema),
    defaultValues: {
      file: undefined,
    },
  });

  const documentsQuery = useQuery({
    queryKey: ["patient-documents", patientId],
    queryFn: async () => DefaultService.patientsDocumentsList(patientId),
  });

  const addDocument = useMutation({
    mutationFn: async (values: DocumentFormValues) =>
      DefaultService.patientsDocumentsUpload(patientId, {
        file: values.file,
      }),
    onSuccess: async () => {
      setFeedback("Documento enviado. Compartilhe o token do portal com o paciente.");
      reset({ file: undefined });
      setTokenHighlight(true);
      setTimeout(() => setTokenHighlight(false), 4000);
      await queryClient.invalidateQueries({
        queryKey: ["patient-documents", patientId],
      });
    },
    onError: () => {
      setFeedback("Nao foi possivel registrar o documento agora.");
    },
  });

  const regenerateToken = useMutation({
    mutationFn: () => DefaultService.patientsRegenerateAccessToken(patientId),
    onSuccess: (newToken) => {
      setCurrentToken(newToken ?? "");
      void queryClient.invalidateQueries({ queryKey: ["patients"] });
    },
  });

  const downloadDocument = useMutation({
    mutationFn: async (patientDocument: PatientDocumentResponse) => {
      if (!patientDocument.id) {
        throw new Error("Documento sem identificador.");
      }

      setDownloadingDocumentId(patientDocument.id);
      const file = await patientsDocumentsDownload(patientId, patientDocument.id);

      triggerBrowserDownload(
        file,
        patientDocument.fileName ?? "documento-clinico",
      );

      return patientDocument;
    },
    onSuccess: (patientDocument) => {
      setFeedback(
        `Download iniciado para ${patientDocument.fileName ?? "o documento"}.`,
      );
    },
    onError: (error) => {
      setFeedback("status" in error && error.status === 404
        ? "Arquivo ou documento não encontrado. Verifique o armazenamento da clínica."
        : "Nao foi possivel baixar o documento agora.");
    },
    onSettled: () => {
      setDownloadingDocumentId(null);
    },
  });

  const deleteDocument = useMutation({
    mutationFn: async (patientDocument: PatientDocumentResponse) => {
      if (!patientDocument.id) {
        throw new Error("Documento sem identificador.");
      }

      setDeletingDocumentId(patientDocument.id);
      await DefaultService.patientsDocumentsDelete(patientId, patientDocument.id);
      return patientDocument;
    },
    onSuccess: async (patientDocument) => {
      setFeedback(
        `${patientDocument.fileName ?? "Documento"} removido com sucesso.`,
      );
      await queryClient.invalidateQueries({
        queryKey: ["patient-documents", patientId],
      });
    },
    onError: () => {
      setFeedback("Nao foi possivel remover o documento agora.");
    },
    onSettled: () => {
      setDeletingDocumentId(null);
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFeedback(null);
    await addDocument.mutateAsync(values);
  });

  async function copyToken() {
    await navigator.clipboard.writeText(currentToken);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleFileSelection(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    setValue("file", file, { shouldValidate: true });
  }

  return (
    <div className="grid gap-4">
      {feedback ? (
        <div className="rounded-md border border-[var(--border)] bg-[var(--brand-wash)] px-4 py-3 text-sm text-[var(--muted)]">
          {feedback}
        </div>
      ) : null}

      <div
        className={cn(
          "rounded-md border border-[var(--border)] bg-[var(--bg)] p-4 transition-all duration-500",
          tokenHighlight && "ring-2 ring-[var(--brand)] ring-offset-2",
        )}
      >
        <p className="label">Token do portal do paciente</p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <code className="flex-1 rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono text-xs break-all">
            {currentToken || "—"}
          </code>
          <div className="flex gap-2">
            <button
              className="btn btn-ghost btn-sm"
              disabled={!currentToken}
              onClick={() => void copyToken()}
              type="button"
            >
              {copied ? "Copiado!" : "Copiar"}
            </button>
            <button
              className="btn btn-ghost btn-sm"
              disabled={regenerateToken.isPending}
              onClick={() => regenerateToken.mutate()}
              type="button"
            >
              {regenerateToken.isPending ? "Gerando..." : "Novo token"}
            </button>
          </div>
        </div>
      </div>

      <form className="grid gap-4 rounded-md border border-[var(--border)] bg-[var(--bg)] p-4" onSubmit={onSubmit}>
        <p className="label">Enviar documento</p>
        <Field error={errors.file?.message} label="Arquivo (PDF, JPG, PNG)">
          <input
            accept=".pdf,.jpg,.jpeg,.png"
            className="input-field"
            onChange={handleFileSelection}
            type="file"
          />
        </Field>
        <div className="flex justify-end">
          <button
            className="btn btn-primary"
            disabled={addDocument.isPending}
            type="submit"
          >
            {addDocument.isPending ? "Registrando..." : "Registrar documento"}
          </button>
        </div>
      </form>

      <div className="stack-list">
        {documentsQuery.isLoading ? (
          <div className="empty-state">
            <span className="spinner w-8 h-8" />
            <p className="text-sm font-semibold">Carregando documentos...</p>
          </div>
        ) : documentsQuery.data?.length ? (
          documentsQuery.data.map((document) => (
            <DocumentCard
              document={document}
              isDeleting={deletingDocumentId === document.id}
              isDownloading={downloadingDocumentId === document.id}
              key={document.id ?? document.storagePath ?? document.fileName}
              onDelete={() => {
                setFeedback(null);
                void deleteDocument.mutateAsync(document);
              }}
              onDownload={() => {
                setFeedback(null);
                downloadDocument.mutate(document);
              }}
            />
          ))
        ) : (
          <div className="empty-state">
            <svg width={32} height={32} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden>
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
            <p className="text-sm font-semibold">
              Nenhum documento registrado para este paciente ainda.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function DocumentCard({
  document,
  isDeleting,
  isDownloading,
  onDelete,
  onDownload,
}: {
  document: PatientDocumentResponse;
  isDeleting: boolean;
  isDownloading: boolean;
  onDelete: () => void;
  onDownload: () => void;
}) {
  return (
    <article className="data-card">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <h6 className="text-sm font-semibold">
            {document.fileName ?? "Documento"}
          </h6>
          <div className="meta-row mt-1">
            <span>{document.contentType ?? "application/octet-stream"}</span>
            <span>{formatFileSize(document.sizeInBytes ?? 0)}</span>
          </div>
        </div>
        <div className="toolbar-inline">
          <button
            className="btn btn-ghost btn-sm"
            disabled={isDownloading || isDeleting}
            onClick={onDownload}
            type="button"
          >
            {isDownloading ? "Baixando..." : "Baixar"}
          </button>
          <button
            className="btn btn-danger btn-sm"
            disabled={isDownloading || isDeleting}
            onClick={onDelete}
            type="button"
          >
            {isDeleting ? "Removendo..." : "Excluir"}
          </button>
        </div>
      </div>
    </article>
  );
}

function PatientClinicalRecordsModal({
  canWrite = false,
  canFinalize = canWrite,
  patientId,
  patientName,
  onClose,
}: {
  canWrite?: boolean;
  canFinalize?: boolean;
  patientId: string;
  patientName: string;
  onClose: () => void;
}) {
  const [selectedRecord, setSelectedRecord] = useState<import("@/generated").ClinicalRecordResponse | null>(null);
  const { data: records, isLoading, error } = useQuery({
    queryKey: ["clinical-records", patientId],
    queryFn: () => DefaultService.clinicalRecordListByPatient(patientId),
    enabled: !!patientId,
  });

  if (selectedRecord) return <ClinicalWorkspace appointment={{ id: selectedRecord.appointmentId, patientId, patientName, doctorId: selectedRecord.doctorId, doctorName: selectedRecord.doctorName ?? undefined }} canWrite={canWrite} canFinalize={canFinalize} onClose={() => setSelectedRecord(null)} />;

  return (
    <Modal title={`Prontuarios — ${patientName}`} onClose={onClose} size="lg">
      {error ? <p role="alert">{apiErrorMessage(error, "Não foi possível carregar o prontuário.")}</p> : isLoading ? (
        <div className="flex items-center justify-center py-12"><span className="spinner" /></div>
      ) : !records?.length ? (
        <div className="empty-state py-8">
          <p className="text-sm font-semibold">Nenhum prontuario registrado para este paciente.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {records.map((r) => (
            <article key={r.id} className="rounded-md border border-[var(--border)] p-4">
              <button className="btn btn-primary mb-3" disabled={!r.appointmentId} onClick={() => setSelectedRecord(r)}>Abrir prontuário</button>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                  Consulta #{r.appointmentId?.slice(0, 8) ?? "-"}
                </span>
                <span className={cn("meta-chip", r.status === "Finalized" ? "meta-chip--confirmed" : "")}>
                  {r.status === "Finalized" ? "Finalizado" : "Rascunho"}
                </span>
              </div>
              {r.content ? <p className="text-sm mb-2 whitespace-pre-wrap"><strong>Prontuário:</strong> {r.content}</p> : null}
              {r.prescription ? <p className="text-sm mb-2 whitespace-pre-wrap"><strong>Receituário:</strong> {r.prescription}</p> : null}
              {r.chiefComplaint ? <p className="text-sm mb-2"><strong>Queixa:</strong> {r.chiefComplaint}</p> : null}
              {r.history ? <p className="text-sm mb-2"><strong>Historia:</strong> {r.history}</p> : null}
              {r.physicalExam ? <p className="text-sm mb-2"><strong>Exame:</strong> {r.physicalExam}</p> : null}
              {r.assessment ? <p className="text-sm mb-2"><strong>Avaliacao:</strong> {r.assessment}</p> : null}
              {r.plan ? <p className="text-sm mb-2"><strong>Plano:</strong> {r.plan}</p> : null}
              {r.finalizedAt ? (
                <p className="text-xs text-[var(--muted)] mt-3">
                  Finalizado em {new Date(r.finalizedAt).toLocaleString("pt-BR")}
                </p>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </Modal>
  );
}

function PatientSkeleton() {
  return (
    <div className="stack-list" aria-busy aria-label="Carregando pacientes">
      {[1, 2, 3].map((index) => (
        <div key={index} className="data-card">
          <div className={cn("skeleton h-5 w-40 rounded-full")} />
          <div className={cn("skeleton mt-3 h-4 w-64 rounded-full")} />
        </div>
      ))}
    </div>
  );
}
