import { useEffect, useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Link } from "wouter";
import { Search, ChevronRight, Package, Filter, X, Loader2, Trash2, RotateCcw, Clock3, Send, CalendarDays } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import AdminAbandonedCarts from "./AdminAbandonedCarts";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { getPixExpirationState } from "@shared/pix-expiration";
import { isNewOrderStatus } from "@/lib/newOrderStatus";
import { ORDER_STATUS_COLORS } from "@/lib/statusStyles";

// ─── Mapa de status operacionais ────────────────────────────────────────────
export const ORDER_STATUS: Record<string, { label: string; color: string; icon: string }> = {
  aguardando_pagamento: { label: "Aguardando Pagamento", color: ORDER_STATUS_COLORS.aguardando_pagamento, icon: "⏳" },
  pagamento_aprovado:  { label: "Pagamento Aprovado",      color: ORDER_STATUS_COLORS.pagamento_aprovado, icon: "💳" },
  pagamento_retirada:  { label: "Pagamento na Retirada",   color: ORDER_STATUS_COLORS.pagamento_retirada, icon: "🏪" },
  analisando:          { label: "Analisando",              color: ORDER_STATUS_COLORS.analisando, icon: "🔍" },
  com_problemas:       { label: "Com Problemas",           color: ORDER_STATUS_COLORS.com_problemas, icon: "⚠️" },
  em_producao:         { label: "Em Produção",             color: ORDER_STATUS_COLORS.em_producao, icon: "⚙️" },
  pronto_entrega:      { label: "Pronto para Envio",     color: ORDER_STATUS_COLORS.pronto_entrega, icon: "🚚" },
  pronto_retirada:     { label: "Pronto para Retirada",    color: ORDER_STATUS_COLORS.pronto_retirada, icon: "🎁" },
  saiu_entrega:        { label: "Saiu para Entrega",       color: ORDER_STATUS_COLORS.saiu_entrega, icon: "🚚" },
  em_transporte:       { label: "Em Transporte",           color: ORDER_STATUS_COLORS.em_transporte, icon: "🚛" },
  entregue:            { label: "Entregue",                color: ORDER_STATUS_COLORS.entregue, icon: "✔️" },
  cancelado:           { label: "Cancelado",               color: ORDER_STATUS_COLORS.cancelado, icon: "❌" },
};

const PAYMENT_STATUS_LABELS: Record<string, { label: string; className: string }> = {
  pago: { label: "Pago", className: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  pendente: { label: "Pendente", className: "border-amber-200 bg-amber-50 text-amber-700" },
  falhou: { label: "Falhou", className: "border-red-200 bg-red-50 text-red-700" },
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  pix: "Pix",
  cartao_credito: "Cartão de crédito",
  cartao_debito: "Cartão de débito",
  pagar_na_retirada: "Pagamento na retirada",
  dinheiro: "Dinheiro",
  transferencia: "Transferência",
  boleto: "Boleto",
};

const FILTER_OPTIONS = [
  { id: "todos",              label: "Todos" },
  { id: "aguardando_pagamento", label: "Aguardando Pagamento" },
  { id: "pagamento_aprovado", label: "Pagamento Aprovado" },
  { id: "pagamento_retirada", label: "Pagamento na Retirada" },
  { id: "analisando",         label: "Analisando" },
  { id: "com_problemas",      label: "Com Problemas" },
  { id: "em_producao",        label: "Em Produção" },
  { id: "pronto_entrega",     label: "Pronto para Envio" },
    { id: "pronto_retirada", label: "Pronto para Retirada" },
  { id: "saiu_entrega",    label: "Saiu para Entrega" },
  { id: "em_transporte",   label: "Em Transporte" },
  { id: "entregue",        label: "Entregue" },
  { id: "cancelado",       label: "Cancelado" },
];

type OrderPeriod = "all" | "today" | "this_month" | "last_month" | "custom";

function toDateInput(date: Date) {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function getMonthRange(offset: number) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const end = new Date(now.getFullYear(), now.getMonth() + offset + 1, 0);
  return { startDate: toDateInput(start), endDate: toDateInput(end) };
}

function getBrasiliaDateInput(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  return `${year}-${month}-${day}`;
}

export default function AdminOrders() {
  const [search, setSearch]       = useState("");
  const [filter, setFilter]       = useState(() => {
    const status = new URLSearchParams(window.location.search).get("status");
    return FILTER_OPTIONS.some((option) => option.id === status) ? status! : "todos";
  });
  const [showReworks, setShowReworks] = useState(() => new URLSearchParams(window.location.search).get("rework") === "1");
  const [sellerFilter, setSellerFilter] = useState("todos");
  const [period, setPeriod] = useState<OrderPeriod>("all");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [showTrash, setShowTrash] = useState(false);
  const [orderToTrash, setOrderToTrash] = useState<any | null>(null);
  const [deletionReason, setDeletionReason] = useState("");
  const [orderToRestore, setOrderToRestore] = useState<any | null>(null);
  const [orderToPermanentlyDelete, setOrderToPermanentlyDelete] = useState<any | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const utils = trpc.useUtils();
  const { adminUser } = useAdminAuth();
  const canManageTrash = Boolean(adminUser);
  const canPermanentlyDelete = Boolean(adminUser && (adminUser.role === "admin" || adminUser.role === "superadmin") && (!adminUser.accountScope || adminUser.accountScope === "administrator"));

  const deleteOrderMutation = trpc.ordersTrash.deleteOrder.useMutation({
    onSuccess: async () => {
      toast.success("Pedido e registros vinculados excluídos.");
      setOrderToTrash(null);
      setDeletionReason("");
      await utils.checkout.getAllOrders.invalidate();
      await utils.ordersTrash.list.invalidate();
      await utils.ordersTrash.listAudits.invalidate();
    },
    onError: (err) => toast.error(err.message || "Erro ao excluir o pedido."),
  });
  const restoreOrderMutation = trpc.ordersTrash.restore.useMutation({
    onSuccess: async () => {
      toast.success("Pedido restaurado com sucesso.");
      setOrderToRestore(null);
      await utils.checkout.getAllOrders.invalidate();
      await utils.ordersTrash.list.invalidate();
    },
    onError: (err) => toast.error(err.message || "Erro ao restaurar pedido."),
  });
  const restoreAuditMutation = trpc.ordersTrash.restoreAudit.useMutation({
    onSuccess: async () => {
      toast.success("Pedido restaurado com sucesso.");
      setOrderToRestore(null);
      await utils.checkout.getAllOrders.invalidate();
      await utils.ordersTrash.listAudits.invalidate();
    },
    onError: (err) => toast.error(err.message || "Erro ao restaurar pedido."),
  });
  const permanentlyDeleteOrderMutation = trpc.ordersTrash.permanentlyDelete.useMutation({
    onSuccess: async () => {
      toast.success("Pedido removido permanentemente da lixeira.");
      setOrderToPermanentlyDelete(null);
      await utils.checkout.getAllOrders.invalidate();
      await utils.ordersTrash.list.invalidate();
    },
    onError: (err) => toast.error(err.message || "Erro ao excluir pedido permanentemente."),
  });
  const permanentlyDeleteAuditMutation = trpc.ordersTrash.permanentlyDelete.useMutation({
    onSuccess: async () => {
      toast.success("Pedido removido permanentemente da lixeira.");
      setOrderToPermanentlyDelete(null);
      await utils.ordersTrash.listAudits.invalidate();
    },
    onError: (err) => toast.error(err.message || "Erro ao excluir pedido permanentemente."),
  });
  const preparePendingPixWhatsApp = trpc.financeiro.preparePendingPixWhatsApp.useMutation({
    onSuccess: (data) => {
      window.open(data.whatsappUrl, "_blank", "noopener,noreferrer");
      toast.success("Mensagem Pix preparada no WhatsApp", { description: "Revise a mensagem antes de enviá-la ao cliente." });
    },
    onError: (error) => toast.error(error.message || "Não foi possível preparar o reenvio do Pix."),
  });

  const sellerQueryInput = useMemo(() => {
    if (sellerFilter === "__site__") return { directSite: true };
    if (sellerFilter !== "todos") return { sellerId: Number(sellerFilter) };
    return undefined;
  }, [sellerFilter]);
  const { data: allOrders, isLoading } = trpc.checkout.getAllOrders.useQuery(sellerQueryInput);
  const { data: activeSellers = [] } = trpc.checkout.getActiveSellers.useQuery();
  const { data: trashAuditData, isLoading: isLoadingTrash } = trpc.ordersTrash.listAudits.useQuery(undefined, { enabled: canManageTrash && showTrash });
  const trashedOrders = trashAuditData?.audits ?? [];

  const presetRange = period === "today"
    ? (() => { const today = getBrasiliaDateInput(); return { startDate: today, endDate: today }; })()
    : period === "this_month" ? getMonthRange(0) : period === "last_month" ? getMonthRange(-1) : { startDate: undefined, endDate: undefined };
  const startDate = period === "custom" ? customStartDate || undefined : presetRange.startDate;
  const endDate = period === "custom" ? customEndDate || undefined : presetRange.endDate;

  const isReworkOrder = (order: any) => (order.prepressItems ?? []).some((item: any) =>
    ["rework", "reworked"].includes(String(item.correctionAction ?? "")) ||
    item.preProductionStatus === "refazendo_material"
  );

  const matchesOrderFilters = (o: any, includeReworkOnly = false) => {
    if (filter === "todos" && isNewOrderStatus(o.status)) return false;
    if (filter !== "todos" && o.status !== filter) return false;
    if (includeReworkOnly && !isReworkOrder(o)) return false;
    if (startDate || endDate) {
      const createdAt = o.createdAt ? getBrasiliaDateInput(new Date(o.createdAt)) : "";
      if (!createdAt || (startDate && createdAt < startDate) || (endDate && createdAt > endDate)) return false;
    }
    if (search) {
      const q = search.toLowerCase();
      return Boolean(
        o.orderNumber?.toLowerCase().includes(q) ||
        o.deliveryFullName?.toLowerCase().includes(q) ||
        o.deliveryPhone?.toLowerCase().includes(q)
      );
    }
    return true;
  };

  const filtered = useMemo(() => {
    if (!allOrders) return [];
    return (allOrders as any[]).filter((o) => matchesOrderFilters(o));
  }, [allOrders, filter, search, startDate, endDate]);

  const reworkOrders = useMemo(() => {
    if (!allOrders || !showReworks) return [];
    return (allOrders as any[]).filter((o) => matchesOrderFilters(o, true));
  }, [allOrders, filter, search, startDate, endDate, showReworks]);

  const toggleReworks = () => {
    const nextValue = !showReworks;
    setShowReworks(nextValue);
    const params = new URLSearchParams(window.location.search);
    if (nextValue) params.set("rework", "1");
    else params.delete("rework");
    window.history.replaceState({}, "", `${window.location.pathname}${params.toString() ? `?${params}` : ""}`);
  };

  const pendingPixOrderIds = useMemo(() => filtered.filter((order: any) => order.status === "aguardando_pagamento" && order.paymentStatus === "pendente" && order.paymentMethod === "pix").map((order: any) => order.id), [filtered]);
  const pendingPixInput = useMemo(() => ({ orderIds: pendingPixOrderIds }), [pendingPixOrderIds]);
  const { data: pendingPixDetails = [] } = trpc.financeiro.getPendingPixDetails.useQuery(pendingPixInput, { enabled: filter === "aguardando_pagamento" && pendingPixOrderIds.length > 0, refetchInterval: filter === "aguardando_pagamento" ? 30000 : false });
  const pixByOrderId = useMemo(() => new Map((pendingPixDetails as any[]).map((payment) => [payment.orderId, payment])), [pendingPixDetails]);

  useEffect(() => {
    if (filter !== "aguardando_pagamento") return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [filter]);

  const isAbandonedCartsView = new URLSearchParams(window.location.search).get("view") === "carrinho-abandonado";

  const fmt = (v: number) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);

  const fmtDate = (d: any) =>
    d ? new Date(d).toLocaleDateString("pt-BR") : "-";

  if (isAbandonedCartsView) {
    return <AdminAbandonedCarts />;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-pink-600" aria-label="Carregando pedidos" />
      </div>
    );
  }

  return (
    <AdminLayout>
    <div className="p-5">
      <div>
        <AdminPageHeader
          title="Gerenciamento de Pedidos"
          description="Acompanhe os pedidos em atendimento e produção"
          icon={<Package className="h-7 w-7" />}
          breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Pedidos" }]}
          actions={canManageTrash ? <Button variant="outline" size="sm" onClick={() => setShowTrash((current) => !current)} className={showTrash ? "border-pink-300 bg-pink-50 text-pink-700 hover:bg-pink-100" : ""}>{showTrash ? "Fechar lixeira" : "Lixeira"}</Button> : undefined}
        />

        {/* Busca e Filtros */}
        <Card className="mb-6 border-gray-100 shadow-sm">
          <CardContent className="p-4">
            <div className="hidden md:block space-y-3">
              <div className="flex flex-wrap items-end gap-3">
              <div className="relative min-w-[280px] max-w-2xl flex-1">
                <label htmlFor="admin-orders-search-desktop" className="sr-only">Buscar pedidos</label>
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden="true" />
                <Input id="admin-orders-search-desktop" placeholder="Buscar por número, cliente ou telefone..." value={search} onChange={(e) => setSearch(e.target.value)} className="h-9 pl-9" />
              </div>
              <label className="grid w-56 shrink-0 gap-1 text-xs font-medium text-gray-600">
                Filtrar por Vendedor
                <select aria-label="Filtrar por Vendedor" value={sellerFilter} onChange={(event) => setSellerFilter(event.target.value)} className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm font-normal text-gray-700 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-100">
                  <option value="todos">Todos os vendedores</option>
                  <option value="__site__">Venda Direta (Site)</option>
                  {activeSellers.map((seller: any) => <option key={seller.id} value={String(seller.id)}>{seller.name}</option>)}
                </select>
              </label>
              </div>

              <div className="flex flex-wrap items-end gap-3" aria-label="Filtrar pedidos por período">
                <CalendarDays className="mr-1 h-4 w-4 text-gray-400" aria-hidden="true" />
                <div className="flex flex-wrap gap-2">
                  {[{ value: "all", label: "Todo período" }, { value: "today", label: "Hoje" }, { value: "this_month", label: "Este mês" }, { value: "last_month", label: "Mês passado" }].map((item) => (
                    <Button key={item.value} type="button" variant={period === item.value ? "default" : "outline"} size="sm" className={period === item.value ? "bg-slate-700 text-white hover:bg-slate-800" : "border-gray-200 bg-white text-gray-700 hover:bg-gray-100"} onClick={() => setPeriod(item.value as OrderPeriod)} aria-pressed={period === item.value}>{item.label}</Button>
                  ))}
                  <Button type="button" variant={period === "custom" ? "default" : "outline"} size="sm" className={period === "custom" ? "bg-slate-700 text-white hover:bg-slate-800" : "border-gray-200 bg-white text-gray-700 hover:bg-gray-100"} onClick={() => setPeriod("custom")} aria-pressed={period === "custom"}>Personalizado</Button>
                </div>
                {period === "custom" && <>
                  <label htmlFor="admin-orders-period-start" className="sr-only">Data inicial</label>
                  <Input id="admin-orders-period-start" type="date" value={customStartDate} onChange={(event) => setCustomStartDate(event.target.value)} className="h-8 w-36 text-xs" />
                  <label htmlFor="admin-orders-period-end" className="sr-only">Data final</label>
                  <Input id="admin-orders-period-end" type="date" value={customEndDate} onChange={(event) => setCustomEndDate(event.target.value)} className="h-8 w-36 text-xs" />
                </>}
              </div>

              <div className="flex flex-wrap items-center gap-3 border-t border-gray-200 pt-3" aria-label="Filtrar pedidos por status">
                <Filter className="mr-1 h-4 w-4 text-gray-400" aria-hidden="true" />
                <div className="flex flex-wrap gap-2">
                  {FILTER_OPTIONS.map((opt) => (
                    <Button key={opt.id} type="button" variant={filter === opt.id ? "default" : "outline"} size="sm" onClick={() => setFilter(opt.id)} aria-pressed={filter === opt.id} className={filter === opt.id ? "bg-slate-700 text-white hover:bg-slate-800" : "border-gray-200 bg-white text-gray-700 hover:bg-gray-100"}>
                      {opt.id === "todos" ? "Todos" : opt.label}
                    </Button>
                  ))}
                </div>
                <div className="basis-full border-t border-gray-200 pt-3">
                  <Button type="button" variant={showReworks ? "default" : "outline"} size="sm" onClick={toggleReworks} aria-pressed={showReworks} data-admin-keep-color="true" style={showReworks ? { backgroundColor: "#334155", color: "#ffffff" } : { backgroundColor: "#f3f4f6", color: "#374151" }} className={showReworks ? "border-slate-700 hover:bg-slate-800" : "border-gray-200 hover:bg-gray-200"}>
                    <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
                    Refazendo material
                  </Button>
                </div>
              </div>
            </div>

            <div className="md:hidden pt-2 space-y-4">
            <div className="relative">
              <label htmlFor="admin-orders-search" className="sr-only">Buscar pedidos</label>
              <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" aria-hidden="true" />
              <Input
                id="admin-orders-search"
                placeholder="Buscar por número do pedido, cliente ou telefone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant={showReworks ? "default" : "outline"}
                size="sm"
                onClick={toggleReworks}
                aria-pressed={showReworks}
                className={showReworks ? "w-[182px] bg-slate-700 text-white hover:bg-slate-800" : "w-[182px] border-gray-200 bg-white text-gray-700 hover:bg-gray-100"}
              >
                Pedidos em Reprodução
              </Button>
              <Button
                variant={showFilters ? "default" : "outline"}
                size="sm"
                onClick={() => setShowFilters(!showFilters)}
                aria-expanded={showFilters}
                aria-controls="admin-order-status-filters"
                className={showFilters ? "bg-pink-600 text-white hover:bg-pink-700" : ""}
              >
                <Filter className="w-4 h-4 mr-1" aria-hidden="true" />
                Filtros {filter !== "todos" && `• ${ORDER_STATUS[filter]?.label}`}{showReworks && " • Refazendo material"}
              </Button>
              {(filter !== "todos" || showReworks) && (
                <Button variant="ghost" size="sm" onClick={() => { setFilter("todos"); if (showReworks) toggleReworks(); }}>
                  <X className="w-4 h-4 mr-1" aria-hidden="true" /> Limpar
                </Button>
              )}
            </div>

            {showFilters && (
              <div id="admin-order-status-filters" className="space-y-3 pt-4 border-t" aria-label="Filtrar pedidos por status e vendedor">
                <label className="block max-w-xs text-sm font-medium text-gray-700">Filtrar por Vendedor<select aria-label="Filtrar por Vendedor" value={sellerFilter} onChange={(event) => setSellerFilter(event.target.value)} className="mt-1 h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-100"><option value="todos">Todos os vendedores</option><option value="__site__">Venda Direta (Site)</option>{activeSellers.map((seller: any) => <option key={seller.id} value={String(seller.id)}>{seller.name}</option>)}</select></label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">{FILTER_OPTIONS.map((opt) => (
                  <Button
                    key={opt.id}
                    variant={filter === opt.id ? "default" : "outline"}
                    size="sm"
                    className={filter === opt.id ? "bg-pink-600 text-xs justify-start text-white hover:bg-pink-700" : "text-xs justify-start"}
                    onClick={() => setFilter(opt.id)}
                    aria-pressed={filter === opt.id}
                  >
                    {opt.label}
                  </Button>
                ))}</div>
              </div>
            )}
            </div>
          </CardContent>
        </Card>

        {showReworks && (
          <Card className="mb-6 border-slate-300 bg-slate-50 shadow-sm" aria-label="Pedidos refazendo material">
            <CardHeader className="border-b border-slate-200 pb-3">
              <CardTitle className="flex items-center justify-between text-base text-slate-800">
                <span className="flex items-center gap-2"><RotateCcw className="h-4 w-4 text-slate-600" aria-hidden="true" />Pedidos refazendo material</span>
                <Badge variant="outline" className="border-slate-300 bg-white text-slate-700" aria-live="polite">{reworkOrders.length} pedido(s)</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {reworkOrders.length === 0 ? (
                <div className="px-4 py-6 text-center text-sm text-slate-500">Nenhum pedido em refação encontrado com os filtros atuais.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="border-b border-slate-200 text-slate-600"><th scope="col" className="px-4 py-3 text-left font-semibold">Pedido</th><th scope="col" className="px-4 py-3 text-left font-semibold">Cliente</th><th scope="col" className="px-4 py-3 text-left font-semibold">Status</th><th scope="col" className="px-4 py-3 text-left font-semibold">Ações</th></tr></thead>
                    <tbody>{reworkOrders.map((order: any) => <tr key={`rework-${order.id}`} className="border-b border-slate-100 last:border-0 hover:bg-white"><td className="px-4 py-3 font-mono font-semibold text-slate-800">{order.orderNumber}</td><td className="px-4 py-3 text-slate-700">{order.deliveryFullName || "Cliente"}</td><td className="px-4 py-3"><Badge className="bg-slate-700 text-xs text-white">Refazendo material</Badge></td><td className="px-4 py-3"><Button variant="outline" size="sm" className="border-slate-300 text-slate-700 hover:bg-slate-100" asChild><Link href={`/admin/pedidos/${order.id}`} aria-label={`Ver pedido em refação ${order.orderNumber}`}>Ver pedido <ChevronRight className="ml-1 h-4 w-4" aria-hidden="true" /></Link></Button></td></tr>)}</tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Tabela */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Pedidos</span>
              <Badge variant="outline" aria-live="polite">{filtered.length} resultado(s)</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {filtered.length === 0 ? (
              <div className="text-center py-12">
                <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" aria-hidden="true" />
                <p className="text-gray-600 font-medium">Nenhum pedido encontrado</p>
                <p className="text-gray-400 text-sm">Ajuste os filtros ou a busca</p>
              </div>
            ) : (
              <>
              <div className="space-y-3 md:hidden">
                {filtered.map((order: any) => {
                  const sc = ORDER_STATUS[order.status] ?? ORDER_STATUS.analisando;
                  const payment = PAYMENT_STATUS_LABELS[order.paymentStatus] ?? PAYMENT_STATUS_LABELS.pendente;
                  const paymentMethod = PAYMENT_METHOD_LABELS[order.paymentMethod] ?? "Método não informado";
                  const pixDetail = pixByOrderId.get(order.id);
                  const pixExpiration = getPixExpirationState(pixDetail?.expiresAt, now);
                  return <article key={order.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-3"><div><p className="font-mono text-sm font-bold text-slate-900">{order.orderNumber}</p><p className="mt-1 text-sm font-medium text-slate-800">{order.deliveryFullName || "Cliente"}</p><p className="text-xs text-slate-500">{order.sellerName || "Venda direta"}</p></div><p className="text-sm font-bold text-slate-900">{fmt(parseFloat(order.totalPrice))}</p></div>
                    <div className="mt-4 grid grid-cols-2 gap-2 text-xs"><div className="rounded-lg bg-slate-50 p-2"><p className="text-slate-500">Pagamento</p><p className="mt-1 font-medium text-slate-800">{paymentMethod}</p></div><div className="rounded-lg bg-slate-50 p-2"><p className="text-slate-500">Situação financeira</p><Badge variant="outline" className={`mt-1 text-[10px] ${payment.className}`}>{payment.label}</Badge></div></div>
                    <div className="mt-2 rounded-lg bg-slate-50 p-2"><p className="text-xs text-slate-500">Status operacional</p><Badge className={`mt-1 text-[10px] ${sc.color}`}>{sc.label}</Badge></div>
                    {filter === "aguardando_pagamento" && <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-amber-100 bg-amber-50 p-2"><Badge variant="outline" className={pixExpiration.expired ? "border-red-200 bg-red-50 text-red-700" : "border-amber-200 bg-white text-amber-800"}><Clock3 className="mr-1 h-3 w-3" aria-hidden="true" />{pixExpiration.label}</Badge>{pixDetail && <Button variant="outline" size="sm" className="h-8 border-emerald-200 bg-white text-xs text-emerald-700 hover:bg-emerald-100" title={pixExpiration.expired ? "Gere uma nova cobrança Pix antes de reenviar" : "Preparar mensagem Pix no WhatsApp"} disabled={pixExpiration.expired || preparePendingPixWhatsApp.isPending} onClick={() => preparePendingPixWhatsApp.mutate({ orderId: order.id })}><Send className="mr-1 h-3 w-3" aria-hidden="true" />Enviar Pix</Button>}</div>}
                    <div className="mt-3 flex justify-end gap-2"><Button variant="outline" size="sm" asChild><Link href={`/admin/pedidos/${order.id}`}>Ver pedido <ChevronRight className="ml-1 h-4 w-4" aria-hidden="true" /></Link></Button>{canManageTrash && <Button variant="outline" size="sm" className="border-red-200 text-red-600 hover:bg-red-50" aria-label={`Mover o pedido ${order.orderNumber} para a lixeira`} onClick={() => { setDeletionReason(""); setOrderToTrash(order); }}><Trash2 className="h-4 w-4" aria-hidden="true" /></Button>}</div>
                  </article>;
                })}
              </div>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-gray-50 text-gray-600">
                      <th scope="col" className="px-4 py-3 text-left font-semibold">Pedido</th>
                      <th scope="col" className="px-4 py-3 text-left font-semibold">Cliente</th>
                      <th scope="col" className="px-4 py-3 text-left font-semibold">Vendedor</th>
                      <th scope="col" className="px-4 py-3 text-left font-semibold">Valor</th>
                      <th scope="col" className="px-4 py-3 text-left font-semibold">Pagamento</th>
                      <th scope="col" className="px-4 py-3 text-left font-semibold">Situação financeira</th>
                      <th scope="col" className="px-4 py-3 text-left font-semibold">Status</th>
                      {filter === "aguardando_pagamento" && <th scope="col" className="px-4 py-3 text-left font-semibold">Expiração Pix</th>}
                      <th scope="col" className="px-4 py-3 text-left font-semibold">Data</th>
                      <th scope="col" className="px-4 py-3 text-left font-semibold">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((order: any) => {
                      const sc = ORDER_STATUS[order.status] ?? ORDER_STATUS.analisando;
                      const payment = PAYMENT_STATUS_LABELS[order.paymentStatus] ?? PAYMENT_STATUS_LABELS.pendente;
                      const paymentMethod = PAYMENT_METHOD_LABELS[order.paymentMethod] ?? "Método não informado";
                      const pixDetail = pixByOrderId.get(order.id);
                      const pixExpiration = getPixExpirationState(pixDetail?.expiresAt, now);
                      return (
                        <tr key={order.id} className="border-b hover:bg-gray-50 transition">
                          <td className="px-4 py-3 font-mono font-semibold text-gray-900">{order.orderNumber}</td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-gray-900">{order.deliveryFullName}</p>
                            <p className="text-xs text-gray-500">{order.deliveryPhone}</p>
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-600">{order.sellerName || "Venda direta"}</td>
                          <td className="px-4 py-3 font-semibold text-gray-900">
                            {fmt(parseFloat(order.totalPrice))}
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-700">{paymentMethod}</td>
                          <td className="px-4 py-3">
                            <Badge variant="outline" className={`text-xs ${payment.className}`}>{payment.label}</Badge>
                          </td>
                          <td className="px-4 py-3">
                            <Badge className={`${sc.color} text-xs`}>{sc.label}</Badge>
                          </td>
                          {filter === "aguardando_pagamento" && <td className="px-4 py-3"><div className="flex min-w-40 flex-col items-start gap-1.5"><Badge variant="outline" className={pixExpiration.expired ? "border-red-200 bg-red-50 text-red-700" : "border-amber-200 bg-amber-50 text-amber-800"}><Clock3 className="mr-1 h-3 w-3" aria-hidden="true" />{pixExpiration.label}</Badge>{pixDetail && <Button variant="outline" size="sm" className="h-7 border-emerald-200 text-xs text-emerald-700 hover:bg-emerald-50" title={pixExpiration.expired ? "Gere uma nova cobrança Pix antes de reenviar" : "Preparar mensagem Pix no WhatsApp"} disabled={pixExpiration.expired || preparePendingPixWhatsApp.isPending} onClick={() => preparePendingPixWhatsApp.mutate({ orderId: order.id })}><Send className="mr-1 h-3 w-3" aria-hidden="true" />Enviar Pix</Button>}</div></td>}
                          <td className="px-4 py-3 text-gray-600">
                            <div>{fmtDate(order.createdAt)}</div>
                            <div className="text-xs text-gray-400">
                              Último login: {order.customerLastLogin ? fmtDate(order.customerLastLogin) : "Não informado"}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1">
                              <Button variant="ghost" size="sm" asChild>
                                <Link href={`/admin/pedidos/${order.id}`} aria-label={`Ver detalhes do pedido ${order.orderNumber}`}>
                                  Ver <ChevronRight className="w-4 h-4 ml-1" aria-hidden="true" />
                                </Link>
                              </Button>
                              {canManageTrash && <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-700 hover:bg-red-50" title={`Mover o pedido ${order.orderNumber} para a lixeira`} aria-label={`Mover o pedido ${order.orderNumber} para a lixeira`} onClick={() => { setDeletionReason(""); setOrderToTrash(order); }}><Trash2 className="w-4 h-4" aria-hidden="true" /></Button>}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </CardContent>
        </Card>

        {canManageTrash && showTrash && (
          <Card className="mt-6 border border-pink-200 shadow-sm">
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Trash2 className="w-4 h-4 text-pink-600" />Lixeira de Todos os Pedidos</CardTitle></CardHeader>
            <CardContent className="p-0">
              {isLoadingTrash ? <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-pink-600" /></div> : !trashedOrders.length ? <div className="p-8 text-center text-sm text-gray-400">Nenhum pedido na lixeira.</div> : <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-y bg-gray-50 text-gray-600"><th className="px-4 py-3 text-left font-semibold">Pedido</th><th className="px-4 py-3 text-left font-semibold">Cliente</th><th className="px-4 py-3 text-left font-semibold">Motivo</th><th className="px-4 py-3 text-left font-semibold">Excluído em</th><th className="px-4 py-3 text-left font-semibold">Usuário</th><th className="px-4 py-3 text-center font-semibold">Ação</th></tr></thead><tbody>{trashedOrders.map((order: any) => <tr key={`${order.recordType}-${order.id}`} className="border-b"><td className="px-4 py-3 font-mono font-semibold text-pink-600">{order.orderNumber}</td><td className="px-4 py-3 font-medium">{order.clientName || "Cliente não informado"}</td><td className="max-w-60 px-4 py-3 text-xs text-gray-600">{order.deletionReason || "Motivo não informado"}</td><td className="px-4 py-3 whitespace-nowrap text-xs text-gray-600">{new Date(order.deletedAt).toLocaleString("pt-BR")}</td><td className="px-4 py-3 text-xs text-gray-600">{order.deletedByAdminName || "Usuário não informado"}</td><td className="px-4 py-3"><div className="flex justify-center gap-1"><Button variant="outline" size="sm" className="h-8 gap-1 text-xs" disabled={restoreOrderMutation.isPending || restoreAuditMutation.isPending} onClick={() => setOrderToRestore(order)}><RotateCcw className="w-3.5 h-3.5" />Restaurar</Button>{canPermanentlyDelete && <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-red-500 hover:bg-red-50 hover:text-red-600" disabled={permanentlyDeleteOrderMutation.isPending || permanentlyDeleteAuditMutation.isPending} title={`Excluir permanentemente ${order.orderNumber}`} onClick={() => setOrderToPermanentlyDelete(order)}><Trash2 className="w-3.5 h-3.5" /></Button>}</div></td></tr>)}</tbody></table></div>}
            </CardContent>
          </Card>
        )}

        <Dialog open={Boolean(orderToTrash)} onOpenChange={(open) => { if (!open) { setOrderToTrash(null); setDeletionReason(""); } }}>
          <DialogContent><DialogHeader><DialogTitle className="text-red-600">Excluir pedido definitivamente</DialogTitle></DialogHeader><p className="text-sm text-gray-600">O pedido {orderToTrash?.orderNumber} e todos os seus itens, pagamentos, arquivos, históricos e registros vinculados serão removidos imediatamente. Esta ação não poderá ser desfeita.</p><div className="space-y-2"><label htmlFor="order-deletion-reason" className="text-sm font-medium">Por que você está excluindo este pedido? <span className="text-red-600">*</span></label><textarea id="order-deletion-reason" value={deletionReason} onChange={(event) => setDeletionReason(event.target.value)} placeholder="Digite uma justificativa obrigatória" maxLength={1000} className="min-h-24 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-100" /><p className="text-xs text-gray-500">A justificativa ficará registrada na página Pedidos Excluídos.</p></div><DialogFooter><Button variant="outline" onClick={() => setOrderToTrash(null)}>Cancelar</Button><Button variant="destructive" disabled={deleteOrderMutation.isPending || deletionReason.trim().length < 3} onClick={() => { if (orderToTrash?.id && deletionReason.trim().length >= 3) deleteOrderMutation.mutate({ orderId: orderToTrash.id, reason: deletionReason.trim() }); }}>{deleteOrderMutation.isPending ? "Excluindo..." : "Excluir pedido"}</Button></DialogFooter></DialogContent>
        </Dialog>

        <Dialog open={Boolean(orderToRestore)} onOpenChange={(open) => !open && setOrderToRestore(null)}>
          <DialogContent><DialogHeader><DialogTitle>Restaurar este pedido?</DialogTitle></DialogHeader><p className="text-sm text-gray-600">O pedido {orderToRestore?.orderNumber} voltará imediatamente para a lista ativa de Todos os Pedidos.</p><DialogFooter><Button variant="outline" onClick={() => setOrderToRestore(null)}>Cancelar</Button><Button className="bg-green-600 hover:bg-green-700 text-white" disabled={restoreOrderMutation.isPending || restoreAuditMutation.isPending} onClick={() => { if (orderToRestore?.recordType === "audit") restoreAuditMutation.mutate({ auditId: orderToRestore.id }); else if (orderToRestore?.orderId) restoreOrderMutation.mutate({ orderId: orderToRestore.orderId }); }}>{restoreOrderMutation.isPending || restoreAuditMutation.isPending ? "Restaurando..." : "Confirmar restauração"}</Button></DialogFooter></DialogContent>
        </Dialog>

        <Dialog open={Boolean(orderToPermanentlyDelete)} onOpenChange={(open) => { if (!open && !permanentlyDeleteOrderMutation.isPending && !permanentlyDeleteAuditMutation.isPending) setOrderToPermanentlyDelete(null); }}>
          <DialogContent className="border-red-200"><DialogHeader><DialogTitle className="text-red-600">Excluir pedido permanentemente?</DialogTitle></DialogHeader><p className="text-sm text-gray-600">O pedido {orderToPermanentlyDelete?.orderNumber} e seus registros vinculados serão removidos definitivamente. Esta ação não poderá ser desfeita.</p><p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">Sua sessão de Admin/Superadmin já autenticada será usada para registrar esta exclusão na auditoria.</p><DialogFooter><Button variant="outline" disabled={permanentlyDeleteOrderMutation.isPending || permanentlyDeleteAuditMutation.isPending} onClick={() => setOrderToPermanentlyDelete(null)}>Cancelar</Button><Button variant="destructive" disabled={permanentlyDeleteOrderMutation.isPending || permanentlyDeleteAuditMutation.isPending} onClick={() => { if (orderToPermanentlyDelete) { if (orderToPermanentlyDelete.recordType === "audit") permanentlyDeleteAuditMutation.mutate({ auditId: orderToPermanentlyDelete.id }); else if (orderToPermanentlyDelete.orderId) permanentlyDeleteOrderMutation.mutate({ orderId: orderToPermanentlyDelete.orderId }); } }}>{permanentlyDeleteOrderMutation.isPending || permanentlyDeleteAuditMutation.isPending ? "Excluindo..." : "Confirmar exclusão definitiva"}</Button></DialogFooter></DialogContent>
        </Dialog>
      </div>
    </div>
    </AdminLayout>
  );
}
