import { useMemo, useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CalendarDays, ChevronLeft, ChevronRight, CircleDollarSign, FileSearch, RefreshCw, Search, Trash2, WalletCards } from "lucide-react";
import { toast } from "sonner";
import { useAdminAuth } from "@/hooks/useAdminAuth";

const METHOD_LABELS = {
  pix: "Pix",
  cartao_credito: "Cartão de crédito",
  dinheiro: "Dinheiro",
  credito_loja: "Crédito na loja",
} as const;

type RefundMethod = keyof typeof METHOD_LABELS;

function currency(value: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

function dateTimestamp(value: string, endOfDay = false) {
  if (!value) return undefined;
  return Date.parse(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00"}`);
}

export default function FinanceiroEstornos() {
  const [search, setSearch] = useState("");
  const [refundMethod, setRefundMethod] = useState<RefundMethod | "todos">("todos");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);
  const [refundToDelete, setRefundToDelete] = useState<any | null>(null);
  const { adminUser } = useAdminAuth();
  const canDeleteRefund = adminUser?.role === "superadmin";
  const utils = trpc.useUtils();

  const queryInput = useMemo(() => ({
    page,
    limit: 25,
    search: search.trim() || undefined,
    refundMethod: refundMethod === "todos" ? undefined : refundMethod,
    startDate: dateTimestamp(startDate),
    endDate: dateTimestamp(endDate, true),
  }), [page, search, refundMethod, startDate, endDate]);
  const { data, isLoading, isError, refetch } = trpc.financeiro.getEstornos.useQuery(queryInput);
  const deleteRefundMutation = trpc.financeiro.deleteEstorno.useMutation({
    onSuccess: async () => {
      await utils.financeiro.getEstornos.invalidate();
      setRefundToDelete(null);
      toast.success("Estorno excluído", {
        description: "O registro de estorno foi removido com sucesso.",
        position: "top-right",
        duration: 3500,
        id: "delete-refund-audit",
      });
    },
    onError: (error) => toast.error(error.message || "Não foi possível excluir o estorno."),
  });

  const clearFilters = () => {
    setSearch("");
    setRefundMethod("todos");
    setStartDate("");
    setEndDate("");
    setPage(1);
  };

  return (
    <AdminLayout>
      <div className="space-y-6 p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-pink-600">Gerenciador Financeiro</p>
            <h1 className="text-2xl font-bold text-gray-900">Todos os Estornos</h1>
            <p className="mt-1 text-sm text-gray-500">Consulte cancelamentos, devoluções e seus comprovantes financeiros.</p>
          </div>
          <Button type="button" variant="outline" onClick={() => refetch()} className="w-fit border-pink-200 text-pink-700 hover:bg-pink-50">
            <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />Atualizar
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Card className="border-0 bg-pink-50 shadow-sm">
            <CardContent className="flex items-center gap-3 p-5">
              <div className="rounded-xl bg-white p-3 text-pink-600"><WalletCards className="h-5 w-5" aria-hidden="true" /></div>
              <div><p className="text-sm text-pink-700">Estornos encontrados</p><p className="text-2xl font-bold text-gray-900">{data?.total ?? 0}</p></div>
            </CardContent>
          </Card>
          <Card className="border-0 bg-red-50 shadow-sm">
            <CardContent className="flex items-center gap-3 p-5">
              <div className="rounded-xl bg-white p-3 text-red-600"><CircleDollarSign className="h-5 w-5" aria-hidden="true" /></div>
              <div><p className="text-sm text-red-700">Valor total devolvido</p><p className="text-2xl font-bold text-gray-900">{currency(data?.totalAmount ?? 0)}</p></div>
            </CardContent>
          </Card>
        </div>

        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-base"><FileSearch className="h-5 w-5 text-pink-600" aria-hidden="true" />Filtros de auditoria</CardTitle></CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-[minmax(240px,1.6fr)_minmax(180px,1fr)_minmax(150px,0.7fr)_minmax(150px,0.7fr)_auto]">
            <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" /><Input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Pedido, cliente, transação ou motivo" className="pl-9" aria-label="Buscar estornos" /></div>
            <select value={refundMethod} onChange={(event) => { setRefundMethod(event.target.value as RefundMethod | "todos"); setPage(1); }} className="h-10 rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-700 outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-100" aria-label="Filtrar por forma de devolução">
              <option value="todos">Todas as formas</option>
              {Object.entries(METHOD_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <div className="relative"><CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" /><Input type="date" value={startDate} onChange={(event) => { setStartDate(event.target.value); setPage(1); }} className="pl-9" aria-label="Data inicial" /></div>
            <div className="relative"><CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" /><Input type="date" value={endDate} onChange={(event) => { setEndDate(event.target.value); setPage(1); }} className="pl-9" aria-label="Data final" /></div>
            <Button type="button" variant="ghost" onClick={clearFilters} className="text-gray-600 hover:bg-gray-100">Limpar</Button>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3"><CardTitle className="text-base">Registros de estorno</CardTitle>{data && <Badge variant="outline">Página {data.page} de {data.totalPages}</Badge>}</CardHeader>
          <CardContent className="p-0">
            {isError ? <div className="p-10 text-center text-sm text-red-600">Não foi possível carregar os estornos. Tente atualizar.</div> : isLoading ? <div className="p-10 text-center text-sm text-gray-500">Carregando estornos...</div> : !data?.items.length ? <div className="p-10 text-center text-sm text-gray-500">Nenhum estorno encontrado para os filtros selecionados.</div> : <div className="overflow-x-auto"><table className="w-full min-w-[1040px] text-sm"><thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500"><tr><th className="px-5 py-3">Pedido / Cliente</th><th className="px-5 py-3">Valor</th><th className="px-5 py-3">Devolução</th><th className="px-5 py-3">Transação</th><th className="px-5 py-3">Motivo</th><th className="px-5 py-3">Registrado por</th><th className="px-5 py-3">Data</th>{canDeleteRefund && <th className="px-5 py-3 text-right">Ações</th>}</tr></thead><tbody>{data.items.map((item) => <tr key={item.id} className="border-t border-gray-100 align-top hover:bg-pink-50/30"><td className="px-5 py-4"><Link href={`/admin/pedidos/${item.orderId}`} className="font-mono font-semibold text-pink-700 hover:underline">{item.orderNumber || `Pedido #${item.orderId}`}</Link><p className="mt-1 text-gray-600">{item.customerName}</p></td><td className="px-5 py-4 font-semibold text-red-700">{currency(item.amount)}</td><td className="px-5 py-4"><Badge variant="outline" className="border-pink-200 text-pink-700">{METHOD_LABELS[item.refundMethod]}</Badge></td><td className="px-5 py-4 font-mono text-xs text-gray-700">{item.transactionCode}</td><td className="max-w-[260px] px-5 py-4 text-gray-600">{item.reason}</td><td className="px-5 py-4 text-gray-600">{item.createdByName || "Administrador"}</td><td className="whitespace-nowrap px-5 py-4 text-gray-500">{new Date(item.createdAt).toLocaleString("pt-BR")}</td>{canDeleteRefund && <td className="px-5 py-4 text-right"><Button type="button" variant="ghost" size="icon" className="text-red-600 hover:bg-red-50 hover:text-red-700" aria-label={`Excluir estorno do ${item.orderNumber || `pedido ${item.orderId}`}`} onClick={() => setRefundToDelete(item)}><Trash2 className="h-4 w-4" aria-hidden="true" /></Button></td>}</tr>)}</tbody></table></div>}
          </CardContent>
          {data && data.totalPages > 1 && <div className="flex items-center justify-between border-t border-gray-100 px-5 py-3"><p className="text-xs text-gray-500">{data.total} registro(s) encontrado(s)</p><div className="flex gap-2"><Button type="button" size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}><ChevronLeft className="mr-1 h-4 w-4" aria-hidden="true" />Anterior</Button><Button type="button" size="sm" variant="outline" disabled={page >= data.totalPages} onClick={() => setPage((value) => Math.min(data.totalPages, value + 1))}>Próxima<ChevronRight className="ml-1 h-4 w-4" aria-hidden="true" /></Button></div></div>}
        </Card>
        <Dialog open={Boolean(refundToDelete)} onOpenChange={(open) => { if (!deleteRefundMutation.isPending && !open) setRefundToDelete(null); }}>
          <DialogContent className="border-red-200">
            <DialogHeader>
              <DialogTitle className="text-red-700">Excluir registro de estorno?</DialogTitle>
              <DialogDescription>Esta ação é permanente e ficará registrada na auditoria administrativa.</DialogDescription>
            </DialogHeader>
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              O estorno de <strong>{refundToDelete?.orderNumber || `Pedido #${refundToDelete?.orderId}`}</strong>, no valor de <strong>{refundToDelete ? currency(refundToDelete.amount) : ""}</strong>, será removido da lista de estornos. Somente o Superadmin pode confirmar.
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={deleteRefundMutation.isPending} onClick={() => setRefundToDelete(null)}>Cancelar</Button>
              <Button type="button" variant="destructive" disabled={deleteRefundMutation.isPending} onClick={() => refundToDelete && deleteRefundMutation.mutate({ refundAuditId: refundToDelete.id, confirmation: true })}>
                {deleteRefundMutation.isPending ? "Excluindo..." : "Confirmar exclusão"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
}
