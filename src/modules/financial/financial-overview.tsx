import { CommissionSettingsPanel } from "./commission-settings";
import { apiErrorMessage } from "@/lib/api-error";
import { paymentInPeriod, printSettlementReport } from "./settlement-report";
import { zodResolver } from "@hookform/resolvers/zod";
import { Field } from "@/components/ui/field";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { DefaultService, expenseSave, expenseDelete, checkoutCreate, professionalSettlementsList, professionalSettlementCreate, ownerSettlementCreate, type ExpenseCategoryResponse, type CheckoutResponse, type ProfessionalSettlementResponse } from "@/services/api";
import type { ReceivableResponse, ReceivablePeriodTotals, PaymentResponse, PatientResponse, CreatePaymentRequest } from "@/generated";
import type { PaymentIntentResponse } from "@/generated/models/PaymentIntentResponse";
import type { PaymentIntentPagedResult } from "@/generated/models/PaymentIntentPagedResult";
import { formatCurrency } from "@/lib/formatters";
import {
  StatusBadge,
  resolveAppointmentStatus,
  resolveReceivableStatus,
  resolveExpenseStatus,
} from "@/components/ui/status-badge";
import { Modal } from "@/components/ui/modal";
import { PatientSearch } from "@/modules/scheduling/patient-search";
import { cn } from "@/lib/cn";
import { Permissions } from "@/lib/permissions";

type Tab = "receivables" | "expenses" | "payments" | "settlements" | "intents";

export function sumSettlementTotals(groups: ProfessionalSettlementResponse[]) {
  return groups.reduce((total, group) => ({
    accrued: total.accrued + group.accrued,
    paid: total.paid + group.paid,
    outstanding: total.outstanding + group.outstanding,
  }), { accrued: 0, paid: 0, outstanding: 0 });
}

const ALL_TABS: { key: Tab; label: string }[] = [
  { key: "receivables", label: "Contas a receber" },
  { key: "expenses", label: "Contas a pagar" },
  { key: "payments", label: "Pagamentos" },
  { key: "settlements", label: "Repasses" },
  { key: "intents", label: "Intencoes" },
];

const TAB_VIEW_PERM: Record<Tab, string> = {
  receivables: Permissions.FinanceReceivablesView,
  expenses: Permissions.FinancePayablesView,
  payments: Permissions.FinanceReceivablesView,
  settlements: Permissions.FinanceSettlements,
  intents: Permissions.FinanceReceivablesView,
};

function paymentMethodLabel(payment: PaymentResponse) {
  if (payment.creditApplied) return "Abatimento de crédito";
  if (payment.creditRemaining != null) return "Adiantamento · " + payment.paymentMethod;
  return payment.paymentMethod;
}

const paymentSchema = z.object({
  amount: z.coerce.number().nonnegative("Informe um valor válido."),
  paymentMethod: z.enum(["Cash", "Pix", "CreditCard", "DebitCard", "Insurance"]),
  paidAt: z.string().min(1, "Informe a data do pagamento."),
  destinationBank: z.string().max(100).optional(),
  fundsRecipient: z.enum(["Clinic", "Owner"]),
  notes: z.string().optional(),
});

const expenseFormSchema = z.object({
  description: z.string().min(1, "Informe a descricao."),
  amount: z.coerce.number().positive("Informe um valor valido."),
  categoryId: z.string().uuid("Selecione uma categoria."),
  paymentMethod: z.enum(["Cash", "Pix", "CreditCard", "DebitCard", "Insurance"]),
  paidAt: z.string().min(1, "Informe a data."),
  status: z.enum(["Paid", "Pending", "Cancelled"]),
  notes: z.string().optional(),
});

const createIntentSchema = z.object({
  receivableId: z.string().min(1, "Selecione um recebivel."),
  amount: z.number().positive("Informe um valor valido."),
  idempotencyKey: z.string().min(1, "Informe a chave de idempotencia."),
});

type CreateIntentFormValues = z.infer<typeof createIntentSchema>;

type PaymentFormValues = z.infer<typeof paymentSchema>;
type PaymentFormInput = z.input<typeof paymentSchema>;
type ExpenseFormValues = z.infer<typeof expenseFormSchema>;
type ExpenseFormInput = z.input<typeof expenseFormSchema>;

interface ExpenseResponse {
  id: string;
  description: string;
  amount: number;
  categoryId: string;
  categoryName: string;
  paymentMethod: ExpenseFormValues["paymentMethod"];
  paidAt: string;
  status: ExpenseFormValues["status"];
  notes?: string;
}

interface FinancialSummary {
  totalReceived: number;
  totalExpenses: number;
  balance: number;
  grossReceived: number;
  professionalLiability: number;
  ownerReceivable: number;
}

const RECEIVABLE_STATUS_FILTERS = [
  { key: undefined, label: "Todos" },
  { key: "Pending" as const, label: "Pendente" },
  { key: "Partial" as const, label: "Parcial" },
  { key: "Paid" as const, label: "Pago" },
];

const EXPENSE_STATUS_FILTERS = [
  { key: undefined, label: "Todos" },
  { key: "Paid" as const, label: "Pago" },
  { key: "Pending" as const, label: "Pendente" },
  { key: "Cancelled" as const, label: "Cancelado" },
];

export function FinancialOverview({
  receivables,
  doctorView = false,
  periodTotals,
  patientName = "",
  onPatientNameChange,
  page,
  pageSize,
  total,
  status,
  dateFrom,
  dateTo,
  patients,
  payments,
  paymentPage,
  paymentDateFrom,
  paymentDateTo,
  paymentReceivableId,
  paymentDestinationBank,
  onPageChange,
  onStatusChange,
  onDateRangeChange,
  onCurrentMonth,
  onPaymentPageChange,
  onPaymentReceivableIdChange,
  onPaymentDateFromChange,
  onPaymentDateToChange,
  onPaymentDestinationBankChange,
  expenses,
  expensePage,
  expenseTotal,
  expenseCategory,
  expenseStatus,
  expenseDateFrom,
  expenseDateTo,
  onExpensePageChange,
  onExpenseCategoryChange,
  onExpenseStatusChange,
  onExpenseDateFromChange,
  onExpenseDateToChange,
  summary,
  expenseCategories,
  onManageExpenseCategories,
  paymentIntents,
  paymentIntentPage,
  paymentIntentTotal,
  paymentIntentStatus,
  onPaymentIntentPageChange,
  onPaymentIntentStatusChange,
  permissions = [],
  initialTab = "receivables",
}: {
  receivables: ReceivableResponse[];
  doctorView?: boolean;
  periodTotals?: ReceivablePeriodTotals | null;
  patientName?: string;
  onPatientNameChange?: (value: string) => void;
  page: number;
  pageSize: number;
  total: number;
  status: "Pending" | "Partial" | "Paid" | undefined;
  dateFrom: string | undefined;
  dateTo: string | undefined;
  patients: PatientResponse[];
  payments: PaymentResponse[];
  paymentPage: number;
  paymentDateFrom: string | undefined;
  paymentDateTo: string | undefined;
  paymentReceivableId: string | undefined;
  paymentDestinationBank: string | undefined;
  onPageChange: (page: number) => void;
  onStatusChange: (status: "Pending" | "Partial" | "Paid" | undefined) => void;
  onDateRangeChange: (from?: string, to?: string) => void;
  onCurrentMonth?: () => void;
  onPaymentPageChange: (page: number) => void;
  onPaymentReceivableIdChange: (value: string | undefined) => void;
  onPaymentDateFromChange: (value: string | undefined) => void;
  onPaymentDateToChange: (value: string | undefined) => void;
  onPaymentDestinationBankChange: (value: string | undefined) => void;
  expenses: ExpenseResponse[];
  expensePage: number;
  expenseTotal: number;
  expenseCategory: string | undefined;
  expenseStatus: string | undefined;
  expenseDateFrom: string | undefined;
  expenseDateTo: string | undefined;
  onExpensePageChange: (page: number) => void;
  onExpenseCategoryChange: (value: string | undefined) => void;
  onExpenseStatusChange: (value: string | undefined) => void;
  onExpenseDateFromChange: (value: string | undefined) => void;
  onExpenseDateToChange: (value: string | undefined) => void;
  summary: FinancialSummary | undefined;
  expenseCategories: ExpenseCategoryResponse[];
  onManageExpenseCategories: () => void;
  paymentIntents: PaymentIntentResponse[];
  paymentIntentPage: number;
  paymentIntentTotal: number;
  paymentIntentStatus: string | undefined;
  onPaymentIntentPageChange: (page: number) => void;
  onPaymentIntentStatusChange: (value: string | undefined) => void;
  permissions?: string[];
  initialTab?: Tab;
}) {
  const hasView = (tab: Tab) => !TAB_VIEW_PERM[tab] || permissions.includes(TAB_VIEW_PERM[tab]);
  const hasManage = (perm: string) => permissions.includes(perm);
  const canManageReceivables = hasManage(Permissions.FinanceReceivablesManage);
  const canManagePayables = hasManage(Permissions.FinancePayablesManage);
  const canManageSettlements = hasManage(Permissions.FinanceSettlements);
  const canManageCategories = hasManage(Permissions.FinanceCategoriesManage);
  const visibleTabs = ALL_TABS.filter(({ key }) => hasView(key));
  const requestedTab = hasView(initialTab) ? initialTab : visibleTabs[0]?.key ?? "receivables";
  const [activeTab, setActiveTab] = useState<Tab>(requestedTab);
  const [settlementView, setSettlementView] = useState<"professionals" | "commissions">("professionals");
  const [deleteReceivable, setDeleteReceivable] = useState<ReceivableResponse | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showPayments, setShowPayments] = useState(false);
  const [showReceivableRegister, setShowReceivableRegister] = useState(false);
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [showIntentForm, setShowIntentForm] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseResponse | null>(null);
  const [registerMode, setRegisterMode] = useState<"patient" | "expense">("patient");
  const [selectedPatient, setSelectedPatient] = useState<PatientResponse | null>(null);
  const selectedPatientId = selectedPatient?.id;
  const [selectedPatientReceivable, setSelectedPatientReceivable] = useState<ReceivableResponse | undefined>(undefined);
  const [generateCredit, setGenerateCredit] = useState(false);
  const [creditAmount, setCreditAmount] = useState(0);
  const patientCredit = useQuery({
    queryKey: ["patient-credit", selectedPatientId],
    queryFn: () => DefaultService.patientCredit(selectedPatientId!),
    enabled: showReceivableRegister && canManageReceivables && !!selectedPatientId,
    staleTime: 0,
    retry: false,
  });
  const outstanding = selectedPatientReceivable?.outstandingAmount ?? 0;
  const usableCredit = selectedPatientReceivable?.appointmentId ? Math.min(patientCredit.data ?? 0, outstanding) : 0;
  const creditChanged = creditAmount > 0 && (creditAmount !== usableCredit || patientCredit.isError);
  const checkingCredit = !!selectedPatientReceivable?.appointmentId && patientCredit.isFetching;
  const cashDue = Number((outstanding - creditAmount).toFixed(2));
  const creditCoversBalance = creditAmount > 0 && cashDue === 0;
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [checkoutReceivable, setCheckoutReceivable] = useState<ReceivableResponse | null>(null);
  const [checkoutResult, setCheckoutResult] = useState<CheckoutResponse | null>(null);
  const [checkoutMethod, setCheckoutMethod] = useState<string>("Pix");
  const [selectedSettlementIds, setSelectedSettlementIds] = useState<string[]>([]);
  const [settlementProfessional, setSettlementProfessional] = useState("");
  const [settlementDateFrom, setSettlementDateFrom] = useState("");
  const [settlementDateTo, setSettlementDateTo] = useState("");
  const queryClient = useQueryClient();
  const totalPages = Math.max(1, Math.ceil(total / Math.max(pageSize, 1)));
  const expenseTotalPages = Math.max(1, Math.ceil(expenseTotal / 20));

  const patientReceivables = selectedPatientId
    ? receivables.filter((r) => r.patientId === selectedPatientId && (r.status === "Pending" || r.status === "Partial"))
    : [];

  const {
    register: registerPayment,
    handleSubmit: handlePaymentSubmit,
    reset: resetPayment,
    setValue: setPaymentValue,
    formState: { errors: paymentErrors },
  } = useForm<PaymentFormInput, undefined, PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { amount: 50, paymentMethod: "Pix", paidAt: new Date().toISOString().slice(0, 16), destinationBank: "", fundsRecipient: "Clinic", notes: "" },
  });

  const {
    register: registerExpenseForm,
    handleSubmit: handleExpenseFormSubmit,
    reset: resetExpenseForm,
    setValue: setExpenseFormValue,
    formState: { errors: expenseFormErrors },
  } = useForm<ExpenseFormInput, undefined, ExpenseFormValues>({
    resolver: zodResolver(expenseFormSchema),
    defaultValues: {
      description: "", amount: 50, categoryId: "",
      paymentMethod: "Pix", paidAt: new Date().toISOString().slice(0, 16),
      status: "Paid", notes: "",
    },
  });

  const {
    register: registerIntentForm,
    handleSubmit: handleIntentFormSubmit,
    reset: resetIntentForm,
    formState: { errors: intentFormErrors },
  } = useForm<CreateIntentFormValues>({
    resolver: zodResolver(createIntentSchema),
    defaultValues: { receivableId: "", amount: 50, idempotencyKey: "" },
  });

  function selectAccount(account?: ReceivableResponse) {
    setSelectedPatientReceivable(account);
    setGenerateCredit(false);
    setCreditAmount(0);
    setPaymentValue("amount", account?.outstandingAmount ?? 50);
  }

  const invalidateFinancial = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["patient-credit"] }),
    queryClient.invalidateQueries({ queryKey: ["receivables"] }),
    queryClient.invalidateQueries({ queryKey: ["appointment-receivables"] }),
    queryClient.invalidateQueries({ queryKey: ["professional-settlements"] }),
    queryClient.invalidateQueries({ queryKey: ["payments"] }),
    queryClient.invalidateQueries({ queryKey: ["expenses"] }),
    queryClient.invalidateQueries({ queryKey: ["financial-summary"] }),
    queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] }),
    queryClient.invalidateQueries({ queryKey: ["payment-intents"] }),
  ]);

  const deleteReceivableMutation = useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) => DefaultService.receivablesDelete(id, { adminPassword: password }),
    onSuccess: async () => { setDeleteReceivable(null); setAdminPassword(""); setFeedback("Conta excluída."); await invalidateFinancial(); },
    onError: (error) => setDeleteError(apiErrorMessage(error, "Não foi possível excluir a conta.")),
  });

  const deletePaymentMutation = useMutation({
    mutationFn: (id: string) => DefaultService.paymentsDelete(id),
    onSuccess: async () => {
      setFeedback("Pagamento excluido. Saldo atualizado.");
      await invalidateFinancial();
    },
    onError: (error) => setFeedback(apiErrorMessage(error, "Nao foi possivel excluir o pagamento.")),
  });

  const deletePayment = (payment: PaymentResponse) => {
    if (!payment.id || !canManageReceivables) return;
    const question = payment.creditApplied
      ? `Desfazer o abatimento de ${formatCurrency(payment.creditApplied)}? O crédito voltará ao paciente.`
      : `Excluir o pagamento de ${formatCurrency(payment.amount ?? 0)}? O saldo sera recalculado. Esta acao nao realiza estorno bancario.`;
    if (!window.confirm(question)) return;
    setFeedback(null);
    deletePaymentMutation.mutate(payment.id);
  };

  const registerPaymentMutation = useMutation({
    mutationFn: async ({ receivableId, values }: { receivableId?: string; values: PaymentFormValues }) =>
      receivableId ? DefaultService.paymentsCreate({
        ...(creditAmount > 0 ? { patientId: selectedPatientId, creditAmount } : {}),
        receivableId, amount: values.amount, paymentMethod: values.paymentMethod,
        paidAt: new Date(values.paidAt).toISOString(), destinationBank: values.destinationBank || undefined, fundsRecipient: (values.paymentMethod === "CreditCard" || values.paymentMethod === "DebitCard" ? "Owner" : values.fundsRecipient) as CreatePaymentRequest.fundsRecipient, notes: values.notes || undefined,
      }) : DefaultService.receivablesManual({
        ...(generateCredit ? { generateCredit: true } : {}),
        patientId: selectedPatientId, amount: values.amount, description: "Pagamento sem consulta",
        paymentMethod: values.paymentMethod, paidAt: new Date(values.paidAt).toISOString(),
        destinationBank: values.destinationBank || undefined, fundsRecipient: values.fundsRecipient as CreatePaymentRequest.fundsRecipient, notes: values.notes || undefined,
      }),
    onSuccess: async () => {
      setFeedback(generateCredit ? "Crédito registrado para o paciente." : creditAmount > 0 ? "Crédito aplicado e saldo atualizado." : "Pagamento registrado com sucesso.");
      setShowReceivableRegister(false);
      selectAccount();
      setSelectedPatient(null);
      resetPayment({ amount: 50, paymentMethod: "Pix", paidAt: new Date().toISOString().slice(0, 16), destinationBank: "", fundsRecipient: "Clinic", notes: "" });
      await invalidateFinancial();
    },
    onError: error => {
      setFeedback(apiErrorMessage(error, "Não foi possível registrar o pagamento agora."));
      if (creditAmount > 0) {
        selectAccount(selectedPatientReceivable);
        void invalidateFinancial();
      }
    },
  });

  const onPaymentFormSubmit = handlePaymentSubmit(async (values) => {
    if (!selectedPatientId || registerPaymentMutation.isPending || checkingCredit || creditChanged || (values.amount <= 0 && !creditCoversBalance)) return;
    setFeedback(null);
    registerPaymentMutation.mutate({ receivableId: selectedPatientReceivable?.id, values });
  });

  const saveExpenseMutation = useMutation({
    mutationFn: async (values: ExpenseFormValues & { id?: string }) => {
      const body = {
        description: values.description, amount: values.amount, categoryId: values.categoryId,
        paymentMethod: values.paymentMethod, paidAt: new Date(values.paidAt).toISOString(),
        status: values.status, notes: values.notes || undefined,
      };
      return expenseSave(values.id, body);
    },
    onSuccess: async () => {
      setFeedback(editingExpense ? "Despesa atualizada." : "Despesa registrada.");
      setShowExpenseForm(false);
      setEditingExpense(null);
      resetExpenseForm();
      await invalidateFinancial();
    },
    onError: () => setFeedback("Nao foi possivel salvar a despesa."),
  });

  const deleteExpenseMutation = useMutation({
    mutationFn: (id: string) => expenseDelete(id),
    onSuccess: async () => {
      setFeedback("Despesa excluida.");
      await invalidateFinancial();
    },
    onError: () => setFeedback("Nao foi possivel excluir a despesa."),
  });

  const onExpenseFormSubmit = handleExpenseFormSubmit(async (values) => {
    setFeedback(null);
    await saveExpenseMutation.mutateAsync(values);
  });

  const createIntentMutation = useMutation({
    mutationFn: (values: CreateIntentFormValues) =>
      DefaultService.paymentIntentCreate({
        receivableId: values.receivableId,
        amount: values.amount,
        idempotencyKey: values.idempotencyKey,
      }),
    onSuccess: async () => {
      setFeedback("Intencao de pagamento criada com sucesso.");
      setShowIntentForm(false);
      resetIntentForm();
      await invalidateFinancial();
    },
    onError: () => setFeedback("Nao foi possivel criar a intencao de pagamento."),
  });

  const checkoutMutation = useMutation({
    mutationFn: ({ receivableId, paymentMethod, amount }: { receivableId: string; paymentMethod: string; amount?: number }) =>
      checkoutCreate({ receivableId, paymentMethod, amount }),
    onSuccess: async (result) => {
      setCheckoutResult(result);
      await invalidateFinancial();
    },
    onError: () => setFeedback("Nao foi possivel iniciar o checkout."),
  });

  const confirmIntentMutation = useMutation({
    mutationFn: (id: string) => DefaultService.paymentIntentConfirm(id),
    onSuccess: async () => {
      setFeedback("Intencao confirmada com sucesso.");
      await invalidateFinancial();
    },
    onError: () => setFeedback("Nao foi possivel confirmar a intencao."),
  });

  const cancelIntentMutation = useMutation({
    mutationFn: (id: string) => DefaultService.paymentIntentCancel(id),
    onSuccess: async () => {
      setFeedback("Intencao cancelada com sucesso.");
      await invalidateFinancial();
    },
    onError: () => setFeedback("Nao foi possivel cancelar a intencao."),
  });

  const onIntentFormSubmit = handleIntentFormSubmit(async (values) => {
    setFeedback(null);
    await createIntentMutation.mutateAsync(values);
  });

  const startQuickPayment = (receivable: ReceivableResponse) => {
    setFeedback(null);
    setRegisterMode("patient");
    setSelectedPatient({ id: receivable.patientId, name: receivable.patientName });
    selectAccount(receivable);
    setShowReceivableRegister(true);
  };

  const openNewExpense = () => {
    setEditingExpense(null);
    resetExpenseForm({
      description: "", amount: 50, categoryId: expenseCategories[0]?.id ?? "",
      paymentMethod: "Pix", paidAt: new Date().toISOString().slice(0, 16),
      status: "Paid", notes: "",
    });
    setShowExpenseForm(true);
  };

  const openEditExpense = (expense: ExpenseResponse) => {
    setEditingExpense(expense);
    setExpenseFormValue("description", expense.description);
    setExpenseFormValue("amount", expense.amount);
    setExpenseFormValue("categoryId", expense.categoryId);
    setExpenseFormValue("paymentMethod", expense.paymentMethod);
    setExpenseFormValue("paidAt", expense.paidAt ? new Date(expense.paidAt).toISOString().slice(0, 16) : "");
    setExpenseFormValue("status", expense.status);
    setExpenseFormValue("notes", expense.notes ?? "");
    setShowExpenseForm(true);
  };

  const settlementsQuery = useQuery({ queryKey: ["professional-settlements"], queryFn: professionalSettlementsList, enabled: canManageSettlements });
  const settleProfessional = useMutation({
    mutationFn: professionalSettlementCreate,
    onSuccess: async () => { setSelectedSettlementIds([]); setFeedback("Repasse registrado sem lancar despesa."); await invalidateFinancial(); await settlementsQuery.refetch(); },
    onError: () => setFeedback("Nao foi possivel registrar o repasse."),
  });
  const settleOwner = useMutation({
    mutationFn: ownerSettlementCreate,
    onSuccess: async () => { setFeedback("Acerto com o CEO registrado sem duplicar receita."); await invalidateFinancial(); },
    onError: () => setFeedback("Nao foi possivel registrar o acerto com o CEO."),
  });
  const selectedSettlementGroup = (settlementsQuery.data ?? []).find((group) => group.items.some((item) => selectedSettlementIds.includes(item.paymentId)));
  const visibleSettlementGroups = (settlementsQuery.data ?? []).filter((group) => !settlementProfessional || group.professionalId === settlementProfessional);
  const settlementTotals = sumSettlementTotals(visibleSettlementGroups);

  return (
    <>
      {!doctorView && (
        <>
          <label className="mb-4 block max-w-sm">
            <span className="mb-2 block text-sm font-semibold">Banco para prestacao de contas</span>
            <input className="input-field" maxLength={100} placeholder="Todos os bancos" value={paymentDestinationBank ?? ""} onChange={(e) => onPaymentDestinationBankChange(e.target.value || undefined)} />
          </label>
          {summary && (
            <div className={cn("mb-5 grid gap-4 sm:grid-cols-2", activeTab === "settlements" ? "lg:grid-cols-4" : "lg:grid-cols-6")}>
              <div className="rounded-lg border border-[var(--border)] bg-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Recebido dos pacientes</p>
                <p className="mt-1 text-xl font-bold text-[var(--ink)]">{formatCurrency(summary.grossReceived ?? summary.totalReceived)}</p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Receitas do mes</p>
                <p className="mt-1 text-xl font-bold text-green-600">{formatCurrency(summary.totalReceived)}</p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Passivo profissionais</p>
                <p className="mt-1 text-xl font-bold text-amber-600">{formatCurrency(summary.professionalLiability ?? 0)}</p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">A receber do CEO</p>
                <p className="mt-1 text-xl font-bold text-blue-600">{formatCurrency(summary.ownerReceivable ?? 0)}</p>
              </div>
              {activeTab !== "settlements" && (
                <>
                  <div className="rounded-lg border border-[var(--border)] bg-white p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Despesas pagas no mes</p>
                    <p className="mt-1 text-xl font-bold text-red-600">{formatCurrency(summary.totalExpenses)}</p>
                  </div>
                  <div className="rounded-lg border border-[var(--border)] bg-white p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Resultado do mes</p>
                    <p className={cn("mt-1 text-xl font-bold", summary.balance >= 0 ? "text-green-600" : "text-red-600")}>
                      {formatCurrency(summary.balance)}
                    </p>
                  </div>
                </>
              )}
            </div>
          )}
        </>
      )}

      {/* Tabs */}
      <div className="toolbar-inline mb-4 border-b border-[var(--border)] pb-2">
        {visibleTabs.map(({ key, label }) => (
          <button
            key={key}
            className={cn("btn btn-sm", activeTab === key ? "btn-brand-outline" : "btn-ghost")}
            onClick={() => setActiveTab(key)}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>

      {/* Expense form modal */}
      {showExpenseForm ? (
        <Modal title={editingExpense ? "Editar despesa" : "Nova despesa"} onClose={() => { setShowExpenseForm(false); setEditingExpense(null); }}>
          <form className="grid gap-4 md:grid-cols-2" onSubmit={onExpenseFormSubmit}>
            <div className="md:col-span-2">
              <Field error={expenseFormErrors.description?.message} label="Descricao">
                <input className="input-field" {...registerExpenseForm("description")} />
              </Field>
            </div>
            <Field error={expenseFormErrors.amount?.message} label="Valor">
              <input className="input-field" min={0.01} step="0.01" type="number" {...registerExpenseForm("amount")} />
            </Field>
            <Field error={expenseFormErrors.categoryId?.message} label="Categoria">
              <select className="input-field" {...registerExpenseForm("categoryId")}>
                <option value="">Selecione...</option>
                {expenseCategories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
              {canManageCategories ? (
                <button className="mt-1 text-xs font-semibold text-[var(--brand)]" onClick={() => { setShowExpenseForm(false); onManageExpenseCategories(); }} type="button">Cadastrar categoria</button>
              ) : null}
            </Field>
            <Field error={expenseFormErrors.paymentMethod?.message} label="Forma de pagamento">
              <select className="input-field" {...registerExpenseForm("paymentMethod")}>
                <option value="Pix">Pix</option>
                <option value="Cash">Dinheiro</option>
                <option value="CreditCard">Cartao de credito</option>
                <option value="DebitCard">Cartao de debito</option>
                <option value="Insurance">Convenio</option>
              </select>
            </Field>
            <Field error={expenseFormErrors.paidAt?.message} label="Data">
              <input className="input-field" type="datetime-local" {...registerExpenseForm("paidAt")} />
            </Field>
            <Field error={expenseFormErrors.status?.message} label="Status">
              <select className="input-field" {...registerExpenseForm("status")}>
                <option value="Paid">Pago</option>
                <option value="Pending">Pendente</option>
                <option value="Cancelled">Cancelado</option>
              </select>
            </Field>
            <Field error={expenseFormErrors.notes?.message} label="Observacoes">
              <input className="input-field" {...registerExpenseForm("notes")} />
            </Field>
            <div className="md:col-span-2 flex justify-end gap-3">
              <button className="btn btn-ghost btn-sm" onClick={() => { setShowExpenseForm(false); setEditingExpense(null); }} type="button">Cancelar</button>
              <button className="btn btn-primary" disabled={saveExpenseMutation.isPending} type="submit">
                {saveExpenseMutation.isPending ? <span className="spinner" /> : editingExpense ? "Atualizar" : "Registrar despesa"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {/* Create intent form modal */}
      {showIntentForm ? (
        <Modal title="Nova intencao de pagamento" onClose={() => { setShowIntentForm(false); resetIntentForm(); }}>
          <form className="grid gap-4 md:grid-cols-2" onSubmit={onIntentFormSubmit}>
            <Field error={intentFormErrors.receivableId?.message} label="Recebivel">
              <select className="input-field" {...registerIntentForm("receivableId")}>
                <option value="">Selecione...</option>
                {receivables.filter(r => r.status !== "Paid").map(r => (
                  <option key={r.id} value={r.id!}>
                    {r.patientName ?? r.description ?? `#${r.id?.slice(0, 8)}`} — {formatCurrency(r.outstandingAmount ?? 0)} em aberto
                  </option>
                ))}
              </select>
            </Field>
            <Field error={intentFormErrors.amount?.message} label="Valor">
              <input className="input-field" min={0.01} step="0.01" type="number" {...registerIntentForm("amount", { valueAsNumber: true })} />
            </Field>
            <Field className="md:col-span-2" error={intentFormErrors.idempotencyKey?.message} label="Chave de idempotencia">
              <input className="input-field" {...registerIntentForm("idempotencyKey")} placeholder="Ex: pix-receb-001" />
            </Field>
            <div className="md:col-span-2 flex justify-end gap-3">
              <button className="btn btn-ghost btn-sm" onClick={() => { setShowIntentForm(false); resetIntentForm(); }} type="button">Cancelar</button>
              <button className="btn btn-primary" disabled={createIntentMutation.isPending} type="submit">
                {createIntentMutation.isPending ? <span className="spinner" /> : "Criar intencao"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {/* Receivable register modal */}
      {showReceivableRegister ? (
        <Modal title="Registrar pagamento" onClose={() => { setShowReceivableRegister(false); setSelectedPatient(null); selectAccount(); }}>
          {feedback ? <p role="status" className="mb-3 text-sm text-[var(--muted)]">{feedback}</p> : null}
          <div className="toolbar-inline mb-4">
            <button className={cn("btn btn-sm", registerMode === "patient" ? "btn-brand-outline" : "btn-ghost")} onClick={() => { setRegisterMode("patient"); selectAccount(); }} type="button">Paciente</button>
            <button className={cn("btn btn-sm", registerMode === "expense" ? "btn-brand-outline" : "btn-ghost")} onClick={() => { setRegisterMode("expense"); openNewExpense(); }} type="button">Despesa da clinica</button>
          </div>
          {registerMode === "patient" ? (
            <div className="grid gap-4">
              <Field label="Paciente">
                <PatientSearch
                  patients={patients}
                  value={selectedPatientId ?? ""}
                  selectedName={selectedPatient?.name}
                  inlineResults
                  onChange={patient => {
                    setSelectedPatient(patient);
                    selectAccount();
                  }}
                />
              </Field>
              {creditChanged && <p role="alert" className="text-sm text-[var(--danger)]">
                O saldo mudou. <button type="button" className="underline" onClick={() => selectAccount(selectedPatientReceivable)}>Rever abatimento</button>
              </p>}
              {selectedPatientId && patientCredit.isError && <p role="alert" className="text-sm text-[var(--danger)]">
                Não foi possível consultar o crédito. <button type="button" className="underline" onClick={() => void patientCredit.refetch()}>Tentar novamente</button>
              </p>}
              {selectedPatientId && !creditChanged && !patientCredit.isError && (patientCredit.data ?? 0) > 0 && <div className="rounded-md border border-[var(--border)] bg-[var(--surface-brand)] p-3 text-sm">
                <p role="status" className="font-semibold">Crédito disponível de {formatCurrency(patientCredit.data ?? 0)}</p>
                {usableCredit > 0 ? <label className="mt-2 flex items-center gap-2">
                  <input type="checkbox" checked={creditAmount > 0} disabled={patientCredit.isFetching || patientCredit.isError}
                    onChange={event => {
                      const applied = event.target.checked ? usableCredit : 0;
                      setCreditAmount(applied);
                      setPaymentValue("amount", Number((outstanding - applied).toFixed(2)));
                    }} />
                  Usar {formatCurrency(usableCredit)} nesta consulta
                </label> : <p>Selecione uma consulta em aberto para usar o crédito.</p>}
                {creditAmount > 0 && <p className="mt-1">Restante a pagar de {formatCurrency(cashDue)} · Crédito após o uso de {formatCurrency((patientCredit.data ?? 0) - creditAmount)}</p>}
              </div>}
              {selectedPatientId ? <button className="btn btn-ghost btn-sm justify-self-start" type="button" onClick={() => selectAccount()}>Registrar sem consulta</button> : null}
              {selectedPatientId && patientReceivables.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">Nenhum recebivel pendente para este paciente.</p>
              ) : null}
              {patientReceivables.length > 0 ? (
                <div>
                  <p className="mb-2 text-sm font-semibold">Recebiveis em aberto</p>
                  <div className="overflow-x-auto">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Descricao</th>
                          <th className="numeric">Original</th>
                          <th className="numeric">Em aberto</th>
                          <th>Vencimento</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {patientReceivables.map((r) => (
                          <tr key={r.id} className={cn(r.id === selectedPatientReceivable?.id ? "bg-[var(--bg)]" : "")}>
                            <td>{r.id ? `#${r.id.slice(0, 8)}` : "-"}</td>
                            <td className="numeric">{formatCurrency(r.originalAmount ?? 0)}</td>
                            <td className="numeric">{formatCurrency(r.outstandingAmount ?? 0)}</td>
                            <td>{r.dueDate ? new Date(r.dueDate).toLocaleDateString("pt-BR") : "-"}</td>
                            <td>
                              <button className="btn btn-ghost btn-sm" onClick={() => selectAccount(r)} type="button">
                                {r.id === selectedPatientReceivable?.id ? "Selecionado" : "Selecionar"}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
              {selectedPatientId ? (
                <form className="grid gap-4 md:grid-cols-2 border-t border-[var(--border)] pt-4" onSubmit={onPaymentFormSubmit}>
                  <div className="md:col-span-2">
                    <p className="text-sm font-semibold text-[var(--ink)]">
                      {selectedPatientReceivable ? `Pagamento: ${selectedPatientReceivable.patientName} - ${formatCurrency(selectedPatientReceivable.outstandingAmount ?? 0)} em aberto` : "Pagamento sem consulta"}
                    </p>
                  </div>
                  {!selectedPatientReceivable && <label className="flex items-center gap-2 text-sm md:col-span-2">
                    <input type="checkbox" checked={generateCredit} onChange={event => setGenerateCredit(event.target.checked)} />
                    Gerar crédito para o paciente
                  </label>}
                  {!creditCoversBalance && <>
                  <Field error={paymentErrors.amount?.message} label={creditAmount > 0 ? "Valor a receber agora" : "Valor"}>
                    <input className="input-field" max={selectedPatientReceivable ? cashDue : undefined} min={0.01} required step="0.01" type="number" {...registerPayment("amount")} />
                  </Field>
                  <Field error={paymentErrors.paymentMethod?.message} label="Forma de pagamento">
                    <select className="input-field" {...registerPayment("paymentMethod")}>
                      <option value="Pix">Pix</option>
                      <option value="Cash">Dinheiro</option>
                      <option value="CreditCard">Cartao de credito</option>
                      <option value="DebitCard">Cartao de debito</option>
                      <option value="Insurance">Convenio</option>
                    </select>
                  </Field>
                  <Field error={paymentErrors.paidAt?.message} label="Data">
                    <input className="input-field" type="datetime-local" {...registerPayment("paidAt")} />
                  </Field>
                  <Field error={paymentErrors.destinationBank?.message} label="Banco de destino">
                    <input className="input-field" maxLength={100} placeholder="Ex.: Itau - conta do dono" {...registerPayment("destinationBank")} />
                  </Field>
                  <Field error={paymentErrors.fundsRecipient?.message} label="Onde o valor caiu">
                    <select className="input-field" {...registerPayment("fundsRecipient")}>
                      <option value="Clinic">Conta da clinica</option>
                      <option value="Owner">Conta do CEO</option>
                    </select>
                  </Field>
                  <Field error={paymentErrors.notes?.message} label="Observacoes">
                    <input className="input-field" {...registerPayment("notes")} />
                  </Field>
                  </>}
                  <div className="md:col-span-2 flex justify-end gap-3">
                    <button className="btn btn-ghost btn-sm" onClick={() => { setShowReceivableRegister(false); setSelectedPatient(null); selectAccount(); }} type="button">Cancelar</button>
                    <button className="btn btn-primary" disabled={registerPaymentMutation.isPending || checkingCredit || creditChanged} type="submit">
                      {registerPaymentMutation.isPending ? <span className="spinner" /> : creditCoversBalance ? "Confirmar abatimento" : "Confirmar pagamento"}
                    </button>
                  </div>
                </form>
              ) : null}
            </div>
          ) : null}
        </Modal>
      ) : null}

      {/* Payments modal */}
      {showPayments ? (
        <Modal title="Historico de pagamentos" onClose={() => { setShowPayments(false); onPaymentReceivableIdChange(undefined); }}>
          {feedback ? <p role="status" className="mb-4 text-sm">{feedback}</p> : null}
          <div className="toolbar-inline flex-wrap gap-3 mb-4">
            <label className="min-w-0 flex-1">
              <span className="mb-2 block text-sm font-semibold">Data de</span>
              <input className="input-field" type="date" value={paymentDateFrom ?? ""} onChange={(e) => onPaymentDateFromChange(e.target.value || undefined)} />
            </label>
            <label className="min-w-0 flex-1">
              <span className="mb-2 block text-sm font-semibold">Data ate</span>
              <input className="input-field" type="date" value={paymentDateTo ?? ""} onChange={(e) => onPaymentDateToChange(e.target.value || undefined)} />
            </label>
          </div>
          {payments.length === 0 ? (
            <div className="empty-state">
              <p className="text-sm font-semibold">Nenhum pagamento encontrado.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Paciente</th>
                    <th className="numeric">Valor</th>
                    <th>Metodo</th>
                    <th>Banco</th>
                    <th>Data</th>
                    {canManageReceivables ? <th>Ações</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td>{p.patientName ?? "-"}</td>
                      <td className="numeric">{formatCurrency(p.creditApplied || p.amount || 0)}</td>
                      <td>{paymentMethodLabel(p)}</td>
                      <td>{p.destinationBank ?? "-"}</td>
                      <td>{p.paidAt ? new Date(p.paidAt).toLocaleDateString("pt-BR") : "-"}</td>
                      {canManageReceivables ? <td><button className="btn btn-danger btn-sm" type="button" disabled={deletePaymentMutation.isPending} onClick={() => deletePayment(p)}>Excluir pagamento</button></td> : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Modal>
      ) : null}

      {/* Checkout modal */}
      {showCheckoutModal ? (
        <Modal title={checkoutResult ? "Checkout gerado" : "Gerar cobranca"} onClose={() => { setShowCheckoutModal(false); setCheckoutReceivable(null); setCheckoutResult(null); }}>
          {checkoutResult ? (
            <div className="grid gap-4">
              <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4 text-center">
                <p className="text-sm font-semibold text-[var(--ink)]">Status</p>
                <p className="mt-1 text-lg font-bold">{checkoutResult.status === "Processing" ? "Aguardando pagamento" : checkoutResult.status}</p>
              </div>
              {checkoutResult.pixQrCode ? (
                <div className="text-center">
                  <p className="mb-2 text-sm font-semibold">QR Code PIX</p>
                  <img src={`data:image/png;base64,${checkoutResult.pixQrCode}`} alt="QR Code PIX" className="mx-auto rounded-lg border border-[var(--border)]" style={{ maxWidth: 220 }} />
                </div>
              ) : null}
              {checkoutResult.pixCopyPaste ? (
                <div>
                  <p className="mb-1 text-sm font-semibold">PIX Copia e Cola</p>
                  <div className="flex items-center gap-2">
                    <input className="input-field flex-1" readOnly value={checkoutResult.pixCopyPaste} />
                    <button className="btn btn-ghost btn-sm" onClick={() => { navigator.clipboard.writeText(checkoutResult.pixCopyPaste!); setFeedback("Copiado!"); }} type="button">Copiar</button>
                  </div>
                </div>
              ) : null}
              {checkoutResult.checkoutUrl ? (
                <div className="text-center">
                  <p className="mb-2 text-sm font-semibold">Link de pagamento</p>
                  <a className="text-sm font-semibold text-[var(--brand)] underline" href={checkoutResult.checkoutUrl} rel="noopener noreferrer" target="_blank">{checkoutResult.checkoutUrl}</a>
                </div>
              ) : null}
              {checkoutResult.expiresAt ? (
                <p className="text-xs text-center text-[var(--muted)]">Expira em {new Date(checkoutResult.expiresAt).toLocaleString("pt-BR")}</p>
              ) : null}
              <div className="flex justify-end">
                <button className="btn btn-ghost btn-sm" onClick={() => { setShowCheckoutModal(false); setCheckoutReceivable(null); setCheckoutResult(null); }} type="button">Fechar</button>
              </div>
            </div>
          ) : checkoutReceivable ? (
            <div className="grid gap-4">
              <p className="text-sm text-[var(--muted)]">
                Gerar cobranca para <strong>{checkoutReceivable.patientName}</strong> — {formatCurrency(checkoutReceivable.outstandingAmount ?? 0)} em aberto
              </p>
              <div>
                <label className="mb-2 block text-sm font-semibold">Forma de pagamento</label>
                <div className="toolbar-inline flex-wrap gap-2">
                  {["Pix", "CreditCard", "DebitCard"].map((m) => (
                    <button key={m} className={cn("btn btn-sm", checkoutMethod === m ? "btn-brand-outline" : "btn-ghost")} onClick={() => setCheckoutMethod(m)} type="button">
                      {m === "CreditCard" ? "Cartao credito" : m === "DebitCard" ? "Cartao debito" : m}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <button className="btn btn-ghost btn-sm" onClick={() => { setShowCheckoutModal(false); setCheckoutReceivable(null); }} type="button">Cancelar</button>
                <button className="btn btn-primary" disabled={checkoutMutation.isPending} onClick={() => checkoutMutation.mutate({ receivableId: checkoutReceivable.id!, paymentMethod: checkoutMethod, amount: checkoutReceivable.outstandingAmount ?? undefined })} type="button">
                  {checkoutMutation.isPending ? <span className="spinner" /> : "Gerar cobranca"}
                </button>
              </div>
            </div>
          ) : null}
        </Modal>
      ) : null}

      {/* Tab content: Receivables */}
      {deleteReceivable ? (
        <Modal title="Excluir conta a receber" onClose={() => { setDeleteReceivable(null); setAdminPassword(""); setDeleteError(null); }}>
          <form onSubmit={(event) => { event.preventDefault(); if (deleteReceivable.id) deleteReceivableMutation.mutate({ id: deleteReceivable.id, password: adminPassword }); }}>
            <p>Excluir a conta de {deleteReceivable.patientName ?? "paciente não informado"} no valor de {formatCurrency(deleteReceivable.originalAmount ?? 0)}? A conta e seus pagamentos serão removidos da tela e dos relatórios. Esta ação não realiza estorno bancário.</p>
            <Field label="Senha do administrador" error={deleteError ?? undefined}>
              <input className="input-field" type="password" autoComplete="current-password" value={adminPassword} onChange={(event) => setAdminPassword(event.target.value)} required />
            </Field>
            <button className="btn btn-danger" type="submit" disabled={deleteReceivableMutation.isPending}>{deleteReceivableMutation.isPending ? "Excluindo..." : "Confirmar exclusão"}</button>
          </form>
        </Modal>
      ) : null}
      {activeTab === "receivables" ? (
        <section className="panel rounded-lg p-5 md:p-6">
          <div className="section-heading">
            <div>
              <h3 className="text-base font-semibold text-[var(--ink)]">Contas a receber</h3>
              <p className="text-sm text-[var(--muted)]">
                {total} registro{total === 1 ? "" : "s"} · filtro: {status ?? "Todos"}
              </p>
            </div>
            <div className="toolbar-inline">
              {feedback ? <p className="text-sm text-[var(--muted)]">{feedback}</p> : null}
              {canManageReceivables ? (
                <button className="btn btn-primary btn-sm" onClick={() => { setFeedback(null); setShowReceivableRegister(true); }} type="button">+ Registrar pagamento</button>
              ) : null}
            </div>
          </div>

          <div className="toolbar flex flex-col gap-3">
            <div className="toolbar-inline flex-wrap">
              {RECEIVABLE_STATUS_FILTERS.map(({ key, label }) => (
                <button key={label} className={cn("btn btn-sm", status === key ? "btn-brand-outline" : "btn-ghost")} onClick={() => onStatusChange(key)} type="button">{label}</button>
              ))}
            </div>
            <div className="toolbar-inline flex-wrap gap-3">
              <label className="min-w-0 flex-1">
                <span className="mb-2 block text-sm font-semibold">Nome do paciente</span>
                <input className="input-field" type="search" value={patientName} onChange={(e) => onPatientNameChange?.(e.target.value)} placeholder="Pesquisar paciente" />
              </label>
              <label className="min-w-0 flex-1">
                <span className="mb-2 block text-sm font-semibold">{doctorView ? "Início do período" : "Vencimento de"}</span>
                <input className="input-field" type="date" max={dateTo} value={dateFrom ?? ""} onChange={(e) => onDateRangeChange(e.target.value || undefined, dateTo)} />
              </label>
              <label className="min-w-0 flex-1">
                <span className="mb-2 block text-sm font-semibold">{doctorView ? "Fim do período" : "Vencimento até"}</span>
                <input className="input-field" type="date" min={dateFrom} value={dateTo ?? ""} onChange={(e) => onDateRangeChange(dateFrom, e.target.value || undefined)} />
              </label>
              {doctorView && <button className="btn btn-ghost btn-sm self-end" type="button" onClick={onCurrentMonth}>Mês atual</button>}
              {(dateFrom ?? dateTo) ? (
                <button className="btn btn-ghost btn-sm self-end" type="button" onClick={() => onDateRangeChange()}>Limpar datas</button>
              ) : null}
            </div>
          </div>

          {dateFrom && dateTo && dateFrom > dateTo && <p role="alert">A data final deve ser igual ou posterior à data inicial.</p>}
          {doctorView && (
            <dl className="my-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5" aria-label="Totais do período">
              {([
                ["Faturamento do período", periodTotals?.billed, "Valor das contas com vencimento no período"],
                ["Recebido das contas do período", periodTotals?.receivedFromDueAccounts, "Valor já pago das contas com vencimento no período"],
                ["A receber dos pacientes", periodTotals?.outstanding, "Saldo em aberto das contas com vencimento no período"],
                ["Entradas de caixa no período", periodTotals?.received, "Pagamentos efetuados no período, de qualquer vencimento"],
                ["Repasse do período", periodTotals?.professionalPayoutOutstanding, "Valor ainda devido pela clínica ao médico, dos pagamentos do período"],
              ] as const).map(([label, amount, detail]) => (
                <div key={label} className="rounded-lg border border-[var(--border)] p-4">
                  <dt className="text-sm font-semibold">{label}</dt>
                  <dd className="mt-1 text-xl font-bold">{amount == null ? "—" : formatCurrency(amount)}</dd>
                  <dd className="mt-1 text-xs text-[var(--muted)]">{detail}</dd>
                </div>
              ))}
            </dl>
          )}
          {receivables.length === 0 ? (
            <div className="empty-state mt-5">
              <svg width={32} height={32} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden>
                <rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20M6 15h4" />
              </svg>
              <p className="text-sm font-semibold">Nenhuma conta encontrada para os filtros selecionados.</p>
            </div>
          ) : (
            <div className="overflow-x-auto mt-5">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Paciente</th>
                    <th>Agenda</th>
                    <th className="numeric">Original</th>
                    <th className="numeric">Recebido</th>
                    <th className="numeric">Em aberto</th>
                    <th>Vencimento</th>
                    <th>Status</th>
                    <th className="numeric">%</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {receivables.map((receivable) => {
                    const statusVariant = resolveReceivableStatus(receivable.status);
                    const original = receivable.originalAmount ?? 0;
                    const received = receivable.receivedAmount ?? 0;
                    const outstanding = receivable.outstandingAmount ?? 0;
                    const percentage = original > 0 ? Math.min(100, (received / original) * 100) : 0;
                    return (
                      <tr key={receivable.id ?? receivable.appointmentId ?? receivable.dueDate}>
                        <td>{receivable.patientName ?? "-"}</td>
                        <td>
                          {receivable.appointmentId ? (
                            <div>
                              <p className="font-semibold">{receivable.appointmentType ?? receivable.description ?? "Consulta"}</p>
                              <p className="text-xs text-[var(--muted)]">
                                {receivable.appointmentStartAt ? new Date(receivable.appointmentStartAt).toLocaleString("pt-BR") : "-"}
                                {receivable.doctorName ? ` · ${receivable.doctorName}` : ""}
                              </p>
                              <StatusBadge variant={resolveAppointmentStatus(receivable.appointmentStatus ?? undefined)} />
                            </div>
                          ) : receivable.description ?? "Lancamento manual"}
                        </td>
                        <td className="numeric">{formatCurrency(original)}</td>
                        <td className="numeric">{formatCurrency(received)}</td>
                        <td className="numeric">{formatCurrency(outstanding)}</td>
                        <td>{new Date(receivable.dueDate ?? new Date().toISOString()).toLocaleDateString("pt-BR")}</td>
                        <td><StatusBadge variant={statusVariant} /></td>
                        <td className="numeric">{percentage.toFixed(0)}%</td>
                        <td>
                          <div className="toolbar-inline" style={{ gap: "0.25rem" }}>
                            <button className="btn btn-ghost btn-sm" onClick={() => { setFeedback(null); onPaymentReceivableIdChange(receivable.id); setShowPayments(true); }} type="button">Pagamentos</button>
                            {canManageReceivables ? <button className="btn btn-ghost btn-sm" onClick={() => { setDeleteError(null); setDeleteReceivable(receivable); }} type="button">Excluir</button> : null}
                            {(receivable.status === "Pending" || receivable.status === "Partial") && canManageReceivables ? (
                              <>
                                <button className="btn btn-ghost btn-sm" onClick={() => startQuickPayment(receivable)} type="button">Registrar pagamento</button>
                                <button className="btn btn-ghost btn-sm text-[var(--brand)]" onClick={() => { setCheckoutReceivable(receivable); setCheckoutResult(null); setCheckoutMethod("Pix"); setShowCheckoutModal(true); }} type="button">Cobrar</button>
                              </>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td>Total da página</td>
                    <td />
                    <td className="numeric">{formatCurrency(receivables.reduce((s, r) => s + (r.originalAmount ?? 0), 0))}</td>
                    <td className="numeric">{formatCurrency(receivables.reduce((s, r) => s + (r.receivedAmount ?? 0), 0))}</td>
                    <td className="numeric">{formatCurrency(receivables.reduce((s, r) => s + (r.outstandingAmount ?? 0), 0))}</td>
                    <td colSpan={4} />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          <div className="toolbar-inline mt-5 justify-between">
            <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)} type="button">Pagina anterior</button>
            <span className="text-sm font-medium text-[var(--muted)]">Pagina {page} de {totalPages}</span>
            <button className="btn btn-ghost btn-sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} type="button">Próxima página</button>
          </div>
        </section>
      ) : null}

      {/* Tab content: Expenses */}
      {activeTab === "expenses" ? (
        <section className="panel rounded-lg p-5 md:p-6">
          <div className="section-heading">
            <div>
              <h3 className="text-base font-semibold text-[var(--ink)]">Despesas</h3>
              <p className="text-sm text-[var(--muted)]">
                {expenseTotal} registro{expenseTotal === 1 ? "" : "s"} · total: {formatCurrency(expenses.reduce((s, e) => s + e.amount, 0))}
              </p>
            </div>
            <div className="toolbar-inline">
              {feedback ? <p className="text-sm text-[var(--muted)]">{feedback}</p> : null}
              {canManagePayables ? (
                <button className="btn btn-primary btn-sm" onClick={() => { setFeedback(null); openNewExpense(); }} type="button">+ Nova despesa</button>
              ) : null}
            </div>
          </div>

          <div className="toolbar flex flex-col gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field className="min-w-0" label="Categoria">
                <select className="input-field" value={expenseCategory ?? ""} onChange={(e) => onExpenseCategoryChange(e.target.value || undefined)}>
                  <option value="">Todas</option>
                  {expenseCategories.map(({ id, name }) => (
                    <option key={id} value={id}>{name}</option>
                  ))}
                </select>
              </Field>
              <Field className="min-w-0" label="Status">
                <select className="input-field" value={expenseStatus ?? ""} onChange={(e) => onExpenseStatusChange(e.target.value || undefined)}>
                  {EXPENSE_STATUS_FILTERS.map(({ key, label }) => (
                    <option key={label} value={key ?? ""}>{label}</option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="toolbar-inline flex-wrap gap-3">
              <label className="min-w-0 flex-1">
                <span className="mb-2 block text-sm font-semibold">Data de</span>
                <input className="input-field" type="date" value={expenseDateFrom ?? ""} onChange={(e) => onExpenseDateFromChange(e.target.value || undefined)} />
              </label>
              <label className="min-w-0 flex-1">
                <span className="mb-2 block text-sm font-semibold">Data ate</span>
                <input className="input-field" type="date" value={expenseDateTo ?? ""} onChange={(e) => onExpenseDateToChange(e.target.value || undefined)} />
              </label>
              {(expenseDateFrom ?? expenseDateTo) ? (
                <button className="btn btn-ghost btn-sm self-end" type="button" onClick={() => { onExpenseDateFromChange(undefined); onExpenseDateToChange(undefined); }}>Limpar datas</button>
              ) : null}
            </div>
          </div>

          {expenses.length === 0 ? (
            <div className="empty-state mt-5">
              <svg width={32} height={32} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden>
                <path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
              </svg>
              <p className="text-sm font-semibold">Nenhuma despesa encontrada.</p>
            </div>
          ) : (
            <div className="overflow-x-auto mt-5">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Descricao</th>
                    <th>Categoria</th>
                    <th className="numeric">Valor</th>
                    <th>Metodo</th>
                    <th>Data</th>
                    <th>Status</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((expense) => (
                    <tr key={expense.id}>
                      <td className="max-w-[200px] truncate" title={expense.description}>
                        {expense.description}
                      </td>
                      <td>{expense.categoryName}</td>
                      <td className="numeric">{formatCurrency(expense.amount)}</td>
                      <td>{expense.paymentMethod}</td>
                      <td>{new Date(expense.paidAt).toLocaleDateString("pt-BR")}</td>
                      <td><StatusBadge variant={resolveExpenseStatus(expense.status)} /></td>
                      <td>
                        {canManagePayables ? (
                          <div className="toolbar-inline" style={{ gap: "0.25rem" }}>
                            <button className="btn btn-ghost btn-sm" onClick={() => openEditExpense(expense)} type="button">Editar</button>
                            <button className="btn btn-ghost btn-sm text-[var(--danger)]" onClick={() => { if (confirm("Excluir esta despesa?")) deleteExpenseMutation.mutate(expense.id); }} type="button">Excluir</button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="toolbar-inline mt-5 justify-between">
            <button className="btn btn-ghost btn-sm" disabled={expensePage <= 1} onClick={() => onExpensePageChange(expensePage - 1)} type="button">Pagina anterior</button>
            <span className="text-sm font-medium text-[var(--muted)]">Pagina {expensePage} de {expenseTotalPages}</span>
            <button className="btn btn-ghost btn-sm" disabled={expensePage >= expenseTotalPages} onClick={() => onExpensePageChange(expensePage + 1)} type="button">Próxima página</button>
          </div>
        </section>
      ) : null}

      {/* Tab content: Payments */}
      {activeTab === "payments" ? (
        <section className="panel rounded-lg p-5 md:p-6">
          <div className="section-heading">
            <div>
              <h3 className="text-base font-semibold text-[var(--ink)]">Historico de pagamentos</h3>
              <p className="text-sm text-[var(--muted)]">{payments.length} registro(s)</p>
              {feedback ? <p role="status" className="text-sm">{feedback}</p> : null}
            </div>
          </div>

          <div className="toolbar-inline flex-wrap gap-3 mb-4">
            <label className="min-w-0 flex-1">
              <span className="mb-2 block text-sm font-semibold">Data de</span>
              <input className="input-field" type="date" value={paymentDateFrom ?? ""} onChange={(e) => onPaymentDateFromChange(e.target.value || undefined)} />
            </label>
            <label className="min-w-0 flex-1">
              <span className="mb-2 block text-sm font-semibold">Data ate</span>
              <input className="input-field" type="date" value={paymentDateTo ?? ""} onChange={(e) => onPaymentDateToChange(e.target.value || undefined)} />
            </label>
            {payments.length > 0 ? (
              <button className="btn btn-ghost btn-sm" onClick={() => setShowPayments(true)} type="button">Ver todos</button>
            ) : null}
          </div>

          {payments.length === 0 ? (
            <div className="empty-state">
              <p className="text-sm font-semibold">Nenhum pagamento encontrado.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Paciente</th>
                    <th className="numeric">Valor</th>
                    <th>Metodo</th>
                    <th>Banco</th>
                    <th>Data</th>
                    {canManageReceivables ? <th>Ações</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td>{p.patientName ?? "-"}</td>
                      <td className="numeric">{formatCurrency(p.creditApplied || p.amount || 0)}</td>
                      <td>{paymentMethodLabel(p)}</td>
                      <td>{p.destinationBank ?? "-"}</td>
                      <td>{p.paidAt ? new Date(p.paidAt).toLocaleDateString("pt-BR") : "-"}</td>
                      {canManageReceivables ? <td><button className="btn btn-danger btn-sm" type="button" disabled={deletePaymentMutation.isPending} onClick={() => deletePayment(p)}>Excluir pagamento</button></td> : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {activeTab === "settlements" ? (
        <section className="panel rounded-lg p-5 md:p-6">
          <nav className="mb-5 flex flex-wrap gap-2" aria-label="Abas de repasses">
            <button type="button" className={cn("btn btn-sm", settlementView === "professionals" ? "btn-brand-outline" : "btn-ghost")} aria-pressed={settlementView === "professionals"} onClick={() => setSettlementView("professionals")}>Profissionais</button>
            <button type="button" className={cn("btn btn-sm", settlementView === "commissions" ? "btn-brand-outline" : "btn-ghost")} aria-pressed={settlementView === "commissions"} onClick={() => setSettlementView("commissions")}>Comissões</button>
          </nav>
          {settlementView === "commissions" ? (
            <CommissionSettingsPanel />
          ) : (
            <>
          <div className="section-heading">
            <div><h3 className="text-base font-semibold text-[var(--ink)]">Repasses aos profissionais</h3><p className="text-sm text-[var(--muted)]">Pagamento recebido − parcela da clinica = valor devido ao profissional. O repasse baixa esse passivo sem lancar despesa.</p></div>
            {canManageSettlements ? (
              <button className="btn btn-brand-outline btn-sm" disabled={!summary?.ownerReceivable || settleOwner.isPending} onClick={() => settleOwner.mutate()} type="button">Registrar acerto do CEO</button>
            ) : null}
          </div>
          {feedback ? <p className="mb-3 text-sm text-[var(--muted)]">{feedback}</p> : null}
          <div className="mb-4 flex flex-wrap gap-2">{visibleSettlementGroups.filter((group) => (group.settledItems ?? []).length > 0).map((group) => <button key={group.professionalId} className="btn btn-ghost btn-sm" type="button" onClick={() => { try { printSettlementReport(group, settlementDateFrom, settlementDateTo); } catch (error) { setFeedback(error instanceof Error ? error.message : "Nao foi possivel gerar o relatorio."); } }}>Relatorio de repasses - {group.professionalName}</button>)}</div>
          <div className="mb-4 grid gap-3 sm:grid-cols-3" aria-label="Resumo dos repasses">
            <div className="rounded-lg border border-[var(--border)] p-3"><p className="text-xs font-semibold text-[var(--muted)]">Acumulado</p><p className="mt-1 text-lg font-bold">{formatCurrency(settlementTotals.accrued)}</p></div>
            <div className="rounded-lg border border-[var(--border)] p-3"><p className="text-xs font-semibold text-[var(--muted)]">Ja repassado</p><p className="mt-1 text-lg font-bold text-green-700">{formatCurrency(settlementTotals.paid)}</p></div>
            <div className="rounded-lg border border-[var(--border)] p-3"><p className="text-xs font-semibold text-[var(--muted)]">Pendente</p><p className="mt-1 text-lg font-bold text-amber-700">{formatCurrency(settlementTotals.outstanding)}</p></div>
          </div>
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <label><span className="mb-1 block text-xs font-semibold text-[var(--muted)]">Profissional</span><select className="input-field" value={settlementProfessional} onChange={(event) => setSettlementProfessional(event.target.value)}><option value="">Todos</option>{(settlementsQuery.data ?? []).map((item) => <option key={item.professionalId} value={item.professionalId}>{item.professionalName}</option>)}</select></label>
            <label><span className="mb-1 block text-xs font-semibold text-[var(--muted)]">Pagamento de</span><input className="input-field" type="date" value={settlementDateFrom} onChange={(event) => setSettlementDateFrom(event.target.value)} /></label>
            <label><span className="mb-1 block text-xs font-semibold text-[var(--muted)]">Pagamento ate</span><input className="input-field" type="date" value={settlementDateTo} onChange={(event) => setSettlementDateTo(event.target.value)} /></label>
          </div>
          {canManageSettlements ? <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-3"><span className="text-sm text-[var(--muted)]">{selectedSettlementIds.length} consulta{selectedSettlementIds.length === 1 ? "" : "s"} selecionada{selectedSettlementIds.length === 1 ? "" : "s"}</span><button className="btn btn-primary btn-sm" disabled={!selectedSettlementGroup || settleProfessional.isPending} onClick={() => selectedSettlementGroup && settleProfessional.mutate({ professionalId: selectedSettlementGroup.professionalId, paymentIds: selectedSettlementIds })} type="button">Repassar selecionadas</button></div> : null}
          <div className="overflow-x-auto"><table className="data-table"><thead><tr><th className="w-12"><span className="sr-only">Selecionar</span></th><th>Paciente</th><th>Profissional</th><th>Pagamento</th><th className="numeric">Valor do repasse</th></tr></thead><tbody>
            {visibleSettlementGroups.flatMap((group) => group.items.filter((item) => paymentInPeriod(item.paidAt, settlementDateFrom, settlementDateTo)).map((item) => ({ ...item, professionalId: group.professionalId, professionalName: group.professionalName }))).map((item) => <tr className={item.isOverdue ? "bg-red-50 text-red-900" : undefined} key={item.paymentId}><td><input aria-label={`Selecionar repasse de ${item.patientName}`} checked={selectedSettlementIds.includes(item.paymentId)} className="h-4 w-4" disabled={!canManageSettlements} onChange={(event) => setSelectedSettlementIds((ids) => event.target.checked ? [...ids.filter((id) => (settlementsQuery.data ?? []).find((group) => group.professionalId === item.professionalId)?.items.some((candidate) => candidate.paymentId === id)), item.paymentId] : ids.filter((id) => id !== item.paymentId))} type="checkbox" /></td><td>{item.patientName}{item.isOverdue ? <span className="ml-2 text-xs font-semibold">Atrasado</span> : null}</td><td>{item.professionalName}</td><td>{new Date(item.paidAt).toLocaleDateString("pt-BR")}</td><td className="numeric">{formatCurrency(item.amount)}</td></tr>)}
          </tbody></table></div>
            </>
          )}
        </section>
      ) : null}

      {/* Tab content: Payment Intents */}
      {activeTab === "intents" ? (
        <section className="panel rounded-lg p-5 md:p-6">
          <div className="section-heading">
            <div>
              <h3 className="text-base font-semibold text-[var(--ink)]">Intencoes de pagamento</h3>
              <p className="text-sm text-[var(--muted)]">
                {paymentIntentTotal} registro{paymentIntentTotal === 1 ? "" : "s"}
              </p>
            </div>
            <div className="toolbar-inline">
              {feedback ? <p className="text-sm text-[var(--muted)]">{feedback}</p> : null}
              {canManageReceivables ? (
                <button className="btn btn-primary btn-sm" onClick={() => { setFeedback(null); setShowIntentForm(true); }} type="button">+ Nova intencao</button>
              ) : null}
            </div>
          </div>

          <div className="toolbar-inline flex-wrap mb-4">
            {["Created", "Processing", "Confirmed", "Failed", "Cancelled"].map((s) => (
              <button
                key={s}
                className={cn("btn btn-sm", paymentIntentStatus === s ? "btn-brand-outline" : "btn-ghost")}
                onClick={() => onPaymentIntentStatusChange(paymentIntentStatus === s ? undefined : s)}
                type="button"
              >
                {s}
              </button>
            ))}
          </div>

          {paymentIntents.length === 0 ? (
            <div className="empty-state mt-5">
              <p className="text-sm font-semibold">Nenhuma intencao de pagamento encontrada.</p>
            </div>
          ) : (
            <div className="overflow-x-auto mt-5">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Recebivel</th>
                    <th className="numeric">Valor</th>
                    <th>Status</th>
                    <th>Chave</th>
                    <th>Confirmado em</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {paymentIntents.map((intent) => (
                    <tr key={intent.id}>
                      <td>{intent.receivableId ? `#${intent.receivableId.slice(0, 8)}` : "-"}</td>
                      <td className="numeric">{formatCurrency(intent.amount ?? 0)}</td>
                      <td>{intent.status}</td>
                      <td className="max-w-[200px] truncate" title={intent.idempotencyKey}>{intent.idempotencyKey}</td>
                      <td>{intent.confirmedAt ? new Date(intent.confirmedAt).toLocaleString("pt-BR") : "-"}</td>
                      <td>
                        <div className="toolbar-inline" style={{ gap: "0.25rem" }}>
                          {canManageReceivables && (intent.status === "Created" || intent.status === "Processing") ? (
                            <>
                              <button
                                className="btn btn-ghost btn-sm"
                                disabled={confirmIntentMutation.isPending}
                                onClick={() => intent.id && confirmIntentMutation.mutateAsync(intent.id)}
                                type="button"
                              >
                                Confirmar
                              </button>
                              <button
                                className="btn btn-ghost btn-sm text-[var(--danger)]"
                                disabled={cancelIntentMutation.isPending}
                                onClick={() => intent.id && cancelIntentMutation.mutateAsync(intent.id)}
                                type="button"
                              >
                                Cancelar
                              </button>
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="toolbar-inline mt-5 justify-between">
            <button className="btn btn-ghost btn-sm" disabled={paymentIntentPage <= 1} onClick={() => onPaymentIntentPageChange(paymentIntentPage - 1)} type="button">Pagina anterior</button>
            <span className="text-sm font-medium text-[var(--muted)]">
              Pagina {paymentIntentPage} de {Math.max(1, Math.ceil(paymentIntentTotal / 20))}
            </span>
            <button className="btn btn-ghost btn-sm" disabled={paymentIntentPage >= Math.max(1, Math.ceil(paymentIntentTotal / 20))} onClick={() => onPaymentIntentPageChange(paymentIntentPage + 1)} type="button">Próxima página</button>
          </div>
        </section>
      ) : null}
    </>
  );
}
