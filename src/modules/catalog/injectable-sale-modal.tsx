import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Modal } from "@/components/ui/modal";
import { PatientApplicationsService, type PatientResponse, type ReceivableResponse, type SellInjectableRequest } from "@/generated";
import { apiErrorMessage } from "@/lib/api-error";
import { formatCurrency } from "@/lib/formatters";
import { PatientSearch } from "@/modules/scheduling/patient-search";
import { DefaultService } from "@/services/api";

const pageSize = 100;
type SaleDetails = Omit<SellInjectableRequest, "saleId"> & { patientId: string };

export function InjectableSaleAction({ today }: { today?: string }) {
  const [open, setOpen] = useState(false);
  const [sold, setSold] = useState<ReceivableResponse | null>(null);
  return <>
    <button className="btn btn-ghost btn-sm" type="button" onClick={() => { setSold(null); setOpen(true); }}>Vender injetável</button>
    {open && <InjectableSaleModal today={today} onClose={() => setOpen(false)} onSold={receivable => {
      setOpen(false);
      setSold(receivable);
    }} />}
    {sold && <p className="self-center text-sm text-[var(--muted)]" role="status">
      Venda registrada. O saldo de aplicações e a cobrança pendente{typeof sold.originalAmount === "number" ? ` de ${formatCurrency(sold.originalAmount)}` : ""} foram criados.
    </p>}
  </>;
}

function InjectableSaleModal({ today, onClose, onSold }: { today?: string; onClose: () => void; onSold: (receivable: ReceivableResponse) => void }) {
  const queryClient = useQueryClient();
  const [patient, setPatient] = useState<PatientResponse | null>(null);
  const [productId, setProductId] = useState("");
  const [quantityInput, setQuantityInput] = useState("1");
  const quantity = Number(quantityInput);
  const [dueDate, setDueDate] = useState(() => today ?? new Date().toLocaleDateString("sv-SE"));
  const saleId = useRef<string | null>(null);
  const productsQuery = useQuery({
    queryKey: ["products", "injectable-sale"],
    queryFn: async () => {
      const firstPage = await DefaultService.productsList(1, pageSize);
      const remainingPages = Math.max(0, Math.ceil((firstPage.total ?? 0) / pageSize) - 1);
      const pages = await Promise.all(Array.from({ length: remainingPages }, (_, index) =>
        DefaultService.productsList(index + 2, pageSize)));
      return [firstPage, ...pages].flatMap(page => page.items ?? []).filter(item => item.id && item.isActive);
    },
  });
  const products = productsQuery.data ?? [];
  const product = products.find(item => item.id === productId);
  const maxQuantity = Math.floor(2147483647 / (product?.applicationCount ?? 1));
  const validQuantity = Number.isInteger(quantity) && quantity > 0 && quantity <= maxQuantity;
  const saleDetails: SaleDetails | null = patient?.id && product?.id && dueDate &&
    typeof product.price === "number" && typeof product.applicationCount === "number" &&
    validQuantity
    ? { patientId: patient.id, productId: product.id, dueDate, quantity, expectedPrice: product.price, expectedApplicationCount: product.applicationCount }
    : null;
  const sale = useMutation({
    mutationFn: ({ patientId, ...request }: SaleDetails) => {
      saleId.current ??= crypto.randomUUID();
      return PatientApplicationsService.patientApplicationsSellInjectable(patientId, { ...request, saleId: saleId.current });
    },
    onSuccess: (receivable, { patientId }) => {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["patient-applications-balance", patientId] }),
        queryClient.invalidateQueries({ queryKey: ["receivables"] }),
        queryClient.invalidateQueries({ queryKey: ["appointment-receivables"] }),
        queryClient.invalidateQueries({ queryKey: ["financial-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["report-result"] }),
        queryClient.invalidateQueries({ queryKey: ["report-source"] }),
      ]);
      onSold(receivable);
    },
    onError: error => {
      if (error && typeof error === "object" && "status" in error && error.status === 409) {
        void queryClient.invalidateQueries({ queryKey: ["products"] });
      }
    },
  });
  const failureStatus = sale.error && typeof sale.error === "object" && "status" in sale.error ? sale.error.status : undefined;
  const uncertainSale = sale.isError && (typeof failureStatus !== "number" || failureStatus >= 500);
  const close = () => { if (!sale.isPending) onClose(); };

  return <Modal title="Vender injetável" onClose={close}>
    <form className="flex flex-col gap-4" onSubmit={event => {
      event.preventDefault();
      if (!sale.isPending && !productsQuery.isFetching && saleDetails) sale.mutate(saleDetails);
    }}>
      <fieldset className="flex flex-col gap-4" disabled={sale.isPending}>
        <div><span className="label">Paciente</span>
          <PatientSearch patients={[]} value={patient?.id ?? ""} onChange={setPatient} inlineResults />
        </div>
        <label><span className="label">Injetável</span>
          <select className="input-field" required value={productId} onChange={event => setProductId(event.target.value)}>
            <option value="">Selecione um produto</option>
            {products.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        {productsQuery.isLoading && <p role="status" className="text-sm text-[var(--muted)]">Carregando produtos...</p>}
        {productsQuery.isError && <p role="alert" className="text-sm text-[var(--danger)]">Não foi possível carregar os produtos.</p>}
        {productsQuery.isSuccess && products.length === 0 && <p className="text-sm text-[var(--muted)]">Nenhum produto ativo no catálogo.</p>}
        {product && <label><span className="label">Quantidade</span>
          <input className="input-field" type="number" min={1} step={1} max={maxQuantity}
            required value={quantityInput} onChange={event => setQuantityInput(event.target.value)} />
          <span className="text-xs text-[var(--muted)]">Cada unidade inclui {product.applicationCount} {product.applicationCount === 1 ? "aplicação" : "aplicações"} por {formatCurrency(product.price ?? 0)}.</span>
        </label>}
        {product && <dl aria-live="polite" className="grid grid-cols-2 gap-3 rounded-md border border-[var(--border)] p-3 text-sm">
          <div><dt className="text-[var(--muted)]">Valor da cobrança</dt><dd className="font-semibold">{validQuantity ? formatCurrency((product.price ?? 0) * quantity) : "—"}</dd></div>
          <div><dt className="text-[var(--muted)]">Aplicações incluídas</dt><dd className="font-semibold">{validQuantity ? (product.applicationCount ?? 0) * quantity : "—"}</dd></div>
        </dl>}
        <label><span className="label">Vencimento da cobrança</span>
          <input className="input-field" type="date" required value={dueDate} onChange={event => setDueDate(event.target.value)} />
        </label>
      </fieldset>
      <p className="text-sm text-[var(--muted)]">A venda adiciona o saldo de aplicações ao paciente e gera uma cobrança pendente em Contas a receber. Se o saldo desta venda já foi concedido, não repita a operação.</p>
      {sale.isError && <p role="alert" className="text-sm text-[var(--danger)]">{apiErrorMessage(sale.error, "Não foi possível registrar a venda.")}</p>}
      {uncertainSale && <p className="text-sm text-[var(--muted)]">Para repetir a tentativa, confirme novamente nesta janela. Se fechar a janela, confira Contas a receber antes de iniciar outra venda.</p>}
      <div className="flex justify-end gap-2">
        <button className="btn btn-ghost" type="button" disabled={sale.isPending} onClick={close}>Cancelar</button>
        <button className="btn btn-primary" type="submit" disabled={sale.isPending || productsQuery.isFetching || !saleDetails}>
          {sale.isPending ? "Registrando..." : "Confirmar venda"}
        </button>
      </div>
    </form>
  </Modal>;
}
