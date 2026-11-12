import AdminLayout from "@/components/AdminLayout";
import { useEffect, useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getProductionDashboardOverview, isProductionPriority } from "@/lib/production-dashboard";
import { getEffectivePrepressStatus, hasPrepressItemInStatus } from "@/lib/prepressIndicators";
import { filterAndSortProductionOrders, type ProductionDashboardSort } from "@/lib/production-dashboard-filters";
import { paginateProductionDashboardItems } from "@/lib/production-dashboard-pagination";
import { getProductionDashboardDateRange, type ProductionDashboardPeriod } from "@/lib/production-dashboard-period";
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Eye, Loader2, RefreshCw, Search, SlidersHorizontal, X } from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ThermalLabelButton } from "@/components/expedition/ThermalLabelButton";
import { BulkThermalLabelsButton } from "@/components/expedition/BulkThermalLabelsButton";
import { OrderItemSpecs } from "@/components/OrderItemSpecs";

const STATUS_LABELS: Record<string, string> = {
  analisando: "Analisando",
  com_problemas: "Com problema",
  em_producao: "Em produção",
  pronto_entrega: "Pronto para envio",
  pronto_retirada: "Pronto para retirada",
  pagamento_aprovado: "Pagamento aprovado",
  pagamento_retirada: "Pagamento na retirada",
};

const PRIORITY_PAGE_SIZE = 8;
const normalizeProductionStatus = (status?: string | null) => status === "pending" ? "pendente" : status || "pendente";
const PRODUCTION_ORDER_STATUS = "em_producao";
const isReadyForExpedition = (item: any) => ["pronto_retirada", "pronto_entrega"].includes(item?.preProductionStatus);
const isUnprintedReadyItem = (item: any) => isReadyForExpedition(item) && !item?.etiquetaImpressa;
const getCorrectionAction = (item: any) => String(item?.correctionAction ?? item?.correction_action ?? "").trim().toLowerCase();
const isActiveReworkItem = (item: any) => getCorrectionAction(item) === "rework" || item?.preProductionStatus === "refazendo_material";
const isReprintItem = (item: any) => Boolean(item?.reprintRequired) || ["rework", "reworked", "refazer", "refazendo_material", "reimpresso", "reimpressao", "reimpressão"].includes(getCorrectionAction(item)) || item?.preProductionStatus === "refazendo_material";
const isProductionItem = (item: any) => !isActiveReworkItem(item) && (["em_producao", "impresso", "acabamento_finalizado"].includes(item?.preProductionStatus) || isUnprintedReadyItem(item));
const getProductionStage = (status?: string | null) => isReadyForExpedition({ preProductionStatus: status }) ? "acabamento_finalizado" : status;
const getProductionPreviewUrl = (item: any) => {
  const candidates = [
    item?.approvedArtPreviewUrl,
    item?.approvedPreviewUrl,
  ];
  return candidates.find((value) => typeof value === "string" && value.trim().length > 0 && value !== "NULL") ?? null;
};

const getExpeditionItemStatusLabel = (item: any) => {
  if (item?.preProductionStatus === "pronto_retirada") return "Pronto para retirada";
  if (item?.preProductionStatus === "pronto_entrega") return "Pronto para envio";
  if (item?.preProductionStatus === "acabamento_finalizado") return "Acabamento finalizado";
  return item?.preProductionStatus === "em_producao" ? "Pendente" : "Em produção";
};

const PRODUCTION_STATUS_STAGES = [
  { key: "pendente", label: "Pendente", description: "Aguardando início da impressão" },
  { key: "impresso", label: "Impresso", description: "Aguardando acabamento" },
  { key: "acabamento_finalizado", label: "Acabamento Finalizado", description: "Conferência final em andamento" },
] as const;
const PRODUCTION_STAGE_ORDER: Record<string, number> = {
  pendente: 1,
  em_producao: 1,
  impresso: 2,
  acabamento_finalizado: 3,
};

export default function ProductionDashboard() {
  const { data: orders = [], isLoading, isFetching, refetch } = trpc.admin.getAllOrders.useQuery({ workflow: "production" }, {
    staleTime: 5 * 1000,
    refetchInterval: 10 * 1000,
    refetchOnWindowFocus: true,
  });
  const { data: prepressIndicators } = trpc.admin.getPrepressMenuIndicators.useQuery(undefined, {
    staleTime: 5 * 1000,
    refetchInterval: 10 * 1000,
    refetchOnWindowFocus: true,
  });
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sort, setSort] = useState<ProductionDashboardSort>("newest");
  const [period, setPeriod] = useState<ProductionDashboardPeriod>("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [priorityPage, setPriorityPage] = useState(1);
  const [quickCardFilter, setQuickCardFilter] = useState<string | null>("pendente");
  const [selectedPreview, setSelectedPreview] = useState<{ url: string; productName: string; orderNumber: string; item: any; order: any } | null>(null);
  const [selectedExpeditionItemIds, setSelectedExpeditionItemIds] = useState<Set<number>>(() => new Set());
  const [labelPrintFilter, setLabelPrintFilter] = useState<"pending" | "printed">("pending");
  const dateRange = useMemo(() => getProductionDashboardDateRange(period, new Date(), customFrom, customTo), [period, customFrom, customTo]);
  const productionOrders = useMemo(
    () => orders.filter((order: any) => {
      const items = order.prepressItems ?? [];
      return (order.status === PRODUCTION_ORDER_STATUS && (items.length === 0 || items.some(isProductionItem))) || items.some(isProductionItem);
    }),
    [orders],
  );
  const baseFilteredOrders = useMemo(
    () => filterAndSortProductionOrders(productionOrders, { query, status: statusFilter, sort, ...dateRange }),
    [productionOrders, query, statusFilter, sort, dateRange]
  );
  const filteredOrders = useMemo(() => {
    if (!quickCardFilter || quickCardFilter === "total") return baseFilteredOrders;
    if (quickCardFilter === "awaiting_release") return baseFilteredOrders.filter((order: any) => getEffectivePrepressStatus(order) === "aguardando_liberacao_comercial");
    if (quickCardFilter === "analysis") return baseFilteredOrders.filter((order: any) => hasPrepressItemInStatus(order, "liberado_analise") || getEffectivePrepressStatus(order) === "liberado_analise");
    if (quickCardFilter === "new_art") return baseFilteredOrders.filter((order: any) => hasPrepressItemInStatus(order, "nova_arte_reenviada") || getEffectivePrepressStatus(order) === "nova_arte_reenviada");
    if (quickCardFilter === "approved") return baseFilteredOrders.filter((order: any) => hasPrepressItemInStatus(order, "arte_final_aprovada") || getEffectivePrepressStatus(order) === "arte_final_aprovada");
    if (quickCardFilter === "attention") return baseFilteredOrders.filter((order: any) => order.status === "com_problemas");
    if (quickCardFilter === "production") return baseFilteredOrders.filter((order: any) => (order.prepressItems ?? []).some(isProductionItem) || (order.status === "em_producao" && (order.prepressItems ?? []).length === 0));
    if (quickCardFilter === "ready") return baseFilteredOrders.filter((order: any) => ["pronto_entrega", "pronto_retirada"].includes(order.status));
    if (["pendente", "impresso", "acabamento_finalizado"].includes(quickCardFilter)) {
      return baseFilteredOrders.filter((order: any) => {
        const itemStages = (order.prepressItems ?? []).filter((item: any) => !isActiveReworkItem(item)).map((item: any) => getProductionStage(item.preProductionStatus));
        const macroStage = order.productionStatus === "pending" ? "pendente" : order.productionStatus || "pendente";
        return itemStages.some((stage: string) => stage === quickCardFilter || (quickCardFilter === "pendente" && stage === "em_producao"))
          || (itemStages.length === 0 && macroStage === quickCardFilter);
      });
    }
    return baseFilteredOrders;
  }, [baseFilteredOrders, quickCardFilter]);
  const activeProductionStage = useMemo(() => {
    const stage = quickCardFilter ?? statusFilter;
    return ["pendente", "impresso", "acabamento_finalizado"].includes(stage) ? stage : null;
  }, [quickCardFilter, statusFilter]);
  const utils = trpc.useUtils();
  const { data: expeditionItems = [], isLoading: isLoadingExpeditionItems } = trpc.expedition.listReadyItems.useQuery(undefined, {
    staleTime: 5 * 1000,
    refetchInterval: 10 * 1000,
    refetchOnWindowFocus: true,
  });
  const updateProductionMutation = trpc.admin.updateProductionStatus.useMutation({
    onSuccess: async (_data, variables) => {
      toast.success(variables.productionStatus === "acabamento_finalizado" ? "Acabamento finalizado: itens disponíveis para etiqueta e expedição." : "Status de produção atualizado!");
      await Promise.all([utils.admin.getAllOrders.invalidate(), utils.expedition.listReadyItems.invalidate()]);
    },
    onError: (error) => toast.error(error.message || "Erro ao atualizar o status de produção."),
  });

  const overview = getProductionDashboardOverview(baseFilteredOrders);
  const productionStatusSummary = useMemo(() => {
    const counts = { pendente: 0, impresso: 0, acabamento_finalizado: 0 };
    baseFilteredOrders.forEach((order: any) => {
          const itemStages = (order.prepressItems ?? []).filter((item: any) => !isActiveReworkItem(item)).map((item: any) => getProductionStage(item.preProductionStatus));
      if (itemStages.length > 0) {
        itemStages.forEach((stage: string) => {
          const normalized = stage === "em_producao" ? "pendente" : stage;
          if (normalized in counts) counts[normalized as keyof typeof counts] += 1;
        });
        return;
      }
      if (order.status === "em_producao") {
        const stage = order.productionStatus === "pending" ? "pendente" : order.productionStatus || "pendente";
        if (stage in counts) counts[stage as keyof typeof counts] += 1;
      }
    });
    return counts;
  }, [baseFilteredOrders]);
  const finishedExpeditionItems = useMemo(
    () => expeditionItems.filter((item: any) => !["entregue", "cancelado"].includes(item.orderStatus)),
    [expeditionItems],
  );
  const pendingExpeditionItems = useMemo(
    () => finishedExpeditionItems.filter((item: any) => !item.etiquetaImpressa),
    [finishedExpeditionItems],
  );
  const pendingLabelCount = pendingExpeditionItems.length;
  const isFinishedLabelItem = (item: any) => ["acabamento_finalizado", "pronto_entrega", "pronto_retirada"].includes(item.preProductionStatus);
  const printedExpeditionItems = useMemo(
    () => finishedExpeditionItems.filter((item: any) => Boolean(item.etiquetaImpressa) && isFinishedLabelItem(item)),
    [finishedExpeditionItems],
  );
  const printedLabelCount = printedExpeditionItems.length;
  const visibleExpeditionItems = useMemo(
    () => finishedExpeditionItems.filter((item: any) => labelPrintFilter === "pending" ? !item.etiquetaImpressa : Boolean(item.etiquetaImpressa) && isFinishedLabelItem(item)),
    [finishedExpeditionItems, labelPrintFilter],
  );
  const expeditionItemsByOrderId = useMemo(() => {
    const grouped = new Map<number, typeof visibleExpeditionItems>();
    pendingExpeditionItems.forEach((item: any) => grouped.set(item.orderId, [...(grouped.get(item.orderId) ?? []), item]));
    return grouped;
  }, [pendingExpeditionItems]);
  const priorityOrders = filteredOrders.filter((order) => (
    isProductionPriority(order.status)
    || finishedExpeditionItems.some((item: any) => item.orderId === order.id && !item.etiquetaImpressa)
  ));
  const paginatedPriorityOrders = paginateProductionDashboardItems(priorityOrders, priorityPage, PRIORITY_PAGE_SIZE);
  const selectedExpeditionItems = visibleExpeditionItems.filter((item: any) => selectedExpeditionItemIds.has(item.orderItemId));
  const isAllExpeditionItemsSelected = visibleExpeditionItems.length > 0 && selectedExpeditionItems.length === visibleExpeditionItems.length;
  const isSomeExpeditionItemsSelected = selectedExpeditionItems.length > 0 && !isAllExpeditionItemsSelected;
  useEffect(() => {
    const validIds = new Set(visibleExpeditionItems.map((item: any) => item.orderItemId));
    setSelectedExpeditionItemIds((previous) => {
      const next = new Set(Array.from(previous).filter((id) => validIds.has(id)));
      return next.size === previous.size ? previous : next;
    });
  }, [visibleExpeditionItems]);
  const toggleExpeditionItem = (itemId: number, checked: boolean) => setSelectedExpeditionItemIds((previous) => {
    const next = new Set(previous);
    checked ? next.add(itemId) : next.delete(itemId);
    return next;
  });
  const toggleAllExpeditionItems = (checked: boolean) => setSelectedExpeditionItemIds(checked ? new Set(visibleExpeditionItems.map((item: any) => item.orderItemId)) : new Set());

  const hasActiveFilters = query.length > 0 || statusFilter !== "all" || sort !== "newest" || period !== "all" || Boolean(quickCardFilter);

  useEffect(() => {
    setPriorityPage(1);
  }, [query, statusFilter, sort, period, customFrom, customTo, quickCardFilter]);

  useEffect(() => {
    if (priorityPage !== paginatedPriorityOrders.currentPage) {
      setPriorityPage(paginatedPriorityOrders.currentPage);
    }
  }, [paginatedPriorityOrders.currentPage, priorityPage]);

  const clearFilters = () => {
    setQuery("");
    setStatusFilter("all");
    setSort("newest");
    setPeriod("all");
    setCustomFrom("");
    setCustomTo("");
    setQuickCardFilter(null);
  };

  const toggleQuickCardFilter = (filter: string) => {
    setQuickCardFilter((current) => current === filter ? null : filter);
  };

  return (
    <AdminLayout>
      <div className="min-h-full bg-gray-50 p-4 sm:p-6 lg:p-8 admin-visual-system">
        <div className="w-full space-y-5">
          <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-sm font-medium text-pink-600">Linha de Produção</p>
              <h1 className="text-2xl font-bold tracking-tight text-gray-900">Acompanhamento operacional</h1>
              <p className="mt-1 text-sm text-gray-500">Visualize as filas prioritárias e avance pelo procedimento correto em cada área.</p>
            </div>
            <Button variant="outline" onClick={() => refetch()} disabled={isFetching} className="self-start">
              <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
              Atualizar
            </Button>
          </header>

          {isLoading ? (
            <div className="flex min-h-52 items-center justify-center rounded-xl border bg-white">
              <Loader2 className="h-7 w-7 animate-spin text-pink-600" />
            </div>
          ) : (
            <>
              <section className="rounded-xl border border-gray-200 bg-white p-3 sm:p-4">
                <div className="mb-3 flex flex-col gap-2 border-b border-gray-100 pb-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    <CalendarDays className="h-4 w-4 shrink-0 text-pink-600" />
                    {([
                      ["all", "Todo período"],
                      ["today", "Hoje"],
                      ["this_month", "Este mês"],
                      ["last_month", "Mês passado"],
                      ["custom", "Personalizado"],
                    ] as const).map(([value, label]) => (
                      <Button key={value} size="sm" variant={period === value ? "default" : "outline"} onClick={() => setPeriod(value)} className="shrink-0">
                        {label}
                      </Button>
                    ))}
                  </div>
                  {period === "custom" && (
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input aria-label="Data inicial" type="date" value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} className="h-9 rounded-md border border-gray-200 bg-white px-2 text-sm outline-none transition focus:border-pink-500 focus:ring-2 focus:ring-pink-100" />
                      <input aria-label="Data final" type="date" value={customTo} onChange={(event) => setCustomTo(event.target.value)} className="h-9 rounded-md border border-gray-200 bg-white px-2 text-sm outline-none transition focus:border-pink-500 focus:ring-2 focus:ring-pink-100" />
                    </div>
                  )}
                </div>
                <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
                  <label className="relative block flex-1">
                    <span className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-gray-600"><Search className="h-3.5 w-3.5" />Buscar pedido</span>
                    <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Número do pedido" className="pl-9" />
                    <Search className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 text-gray-400" />
                  </label>
                  <label className="block min-w-48">
                    <span className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-gray-600"><SlidersHorizontal className="h-3.5 w-3.5" />Status</span>
                    <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-700 outline-none transition focus:border-pink-500 focus:ring-2 focus:ring-pink-100">
                      <option value="all">Todas as filas</option>
                      {PRODUCTION_STATUS_STAGES.map((stage) => <option key={stage.key} value={stage.key}>{stage.label}</option>)}
                      {Object.entries(STATUS_LABELS).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
                    </select>
                  </label>
                  <label className="block min-w-48">
                    <span className="mb-1.5 text-xs font-medium text-gray-600">Ordenar por</span>
                    <select value={sort} onChange={(event) => setSort(event.target.value as ProductionDashboardSort)} className="h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-700 outline-none transition focus:border-pink-500 focus:ring-2 focus:ring-pink-100">
                      <option value="newest">Mais recentes</option>
                      <option value="oldest">Mais antigos</option>
                      <option value="highest_value">Maior valor</option>
                    </select>
                  </label>
                  {hasActiveFilters && <Button variant="ghost" onClick={clearFilters} className="text-gray-500 hover:text-pink-600"><X className="mr-1.5 h-4 w-4" />Limpar</Button>}
                </div>
                <p className="mt-3 text-xs text-gray-500">{filteredOrders.length} pedido{filteredOrders.length !== 1 ? "s" : ""} encontrado{filteredOrders.length !== 1 ? "s" : ""}.</p>
              </section>

              <section className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4" aria-label="Status de Produção">
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-gray-900">Status de Produção</h2>
                    <p className="mt-1 text-xs text-gray-500">Pedidos em produção organizados por etapa operacional.</p>
                  </div>
                  <Link href="/admin/status-producao" className="text-xs font-medium text-pink-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300">Ver Status de Produção →</Link>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {PRODUCTION_STATUS_STAGES.map((stage) => (
                    <button key={stage.key} type="button" onClick={() => toggleQuickCardFilter(stage.key)} aria-pressed={quickCardFilter === stage.key} className={`rounded-xl border border-gray-200 bg-gray-100 p-3 text-left text-gray-700 transition-all hover:-translate-y-0.5 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300 ${quickCardFilter === stage.key ? "border-2 border-pink-600 bg-pink-600 text-white shadow-md ring-2 ring-pink-100" : ""}`} aria-label={`Filtrar ${productionStatusSummary[stage.key]} pedido(s) em ${stage.label}`}>
                      <p className="text-2xl font-bold">{productionStatusSummary[stage.key]}</p>
                      <p className="mt-2 text-sm font-semibold">{stage.label}</p>
                      <p className="mt-1 text-xs leading-5 opacity-80">{stage.description}</p>
                    </button>
                  ))}
                </div>
              </section>

              {(finishedExpeditionItems.length > 0 || quickCardFilter === "acabamento_finalizado") && (
                <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm" aria-label="Controle de impressão de etiquetas">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">Etiquetas de expedição</p>
                    <p className="mt-0.5 text-xs text-gray-500">As filas pendente e já impressa permanecem disponíveis para conferência.</p>
                  </div>
                  <div className="flex items-center gap-2" role="group" aria-label="Estado de impressão das etiquetas">
                    <Button type="button" size="sm" variant={labelPrintFilter === "pending" ? "default" : "outline"} className={labelPrintFilter === "pending" ? "bg-pink-600 hover:bg-pink-700" : ""} onClick={() => setLabelPrintFilter("pending")} aria-pressed={labelPrintFilter === "pending"}>Pendentes de Etiqueta ({pendingLabelCount})</Button>
                    <Button type="button" size="sm" variant={labelPrintFilter === "printed" ? "default" : "outline"} className={labelPrintFilter === "printed" ? "bg-pink-600 hover:bg-pink-700" : ""} onClick={() => setLabelPrintFilter("printed")} aria-pressed={labelPrintFilter === "printed"}>Já Impressos ({printedLabelCount})</Button>
                  </div>
                </section>
              )}
              {labelPrintFilter === "printed" && visibleExpeditionItems.length > 0 && (
                <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm" aria-label="Impressão em lote de etiquetas">
                  <div className="flex items-center gap-2">
                    <Checkbox id="select-all-production-labels" checked={isAllExpeditionItemsSelected ? true : isSomeExpeditionItemsSelected ? "indeterminate" : false} onCheckedChange={(checked) => toggleAllExpeditionItems(Boolean(checked))} aria-label="Selecionar todas as etiquetas visíveis" />
                    <label htmlFor="select-all-production-labels" className="cursor-pointer text-sm font-medium text-gray-800">Selecionar todos os produtos finalizados</label>
                    <span className="text-xs text-gray-500">{selectedExpeditionItems.length} de {visibleExpeditionItems.length} selecionado{visibleExpeditionItems.length !== 1 ? "s" : ""}</span>
                  </div>
                  <BulkThermalLabelsButton items={selectedExpeditionItems} />
                </section>
              )}
              {labelPrintFilter === "printed" && printedLabelCount > 0 && (
                <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm" aria-label="Etiquetas já impressas">
                    <div className="mb-3 flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold text-gray-900">Já impressos</h2>
                      <p className="mt-0.5 text-xs text-gray-500">Somente itens com acabamento finalizado e etiqueta já impressa.</p>
                    </div>
                     <Badge variant="secondary" className="bg-emerald-50 text-emerald-700">{printedExpeditionItems.length} item{printedExpeditionItems.length === 1 ? "" : "s"}</Badge>
                  </div>
                  {printedExpeditionItems.length === 0 ? (
                    <p className="py-5 text-center text-sm text-gray-500">Nenhuma etiqueta impressa para exibir.</p>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {printedExpeditionItems.map((item: any) => (
                        <div key={`printed-only-${item.orderItemId}`} className="flex min-w-0 flex-col rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
                          {getProductionPreviewUrl(item) ? (
                            <button
                              type="button"
                              className="group relative block h-36 w-full overflow-hidden rounded-lg border border-gray-200 bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
                              onClick={() => setSelectedPreview({ url: getProductionPreviewUrl(item)!, productName: item.productName || `Item #${item.orderItemId}`, orderNumber: item.orderNumber || `Pedido #${item.orderId}`, item, order: item })}
                              aria-label={`Ampliar prévia aprovada de ${item.productName || `item ${item.orderItemId}`}`}
                            >
                              <img src={getProductionPreviewUrl(item)!} alt={`Prévia aprovada de ${item.productName || `item ${item.orderItemId}`}`} className="h-full w-full object-contain" />
                            </button>
                          ) : (
                            <div className="flex h-36 w-full items-center justify-center rounded-lg border border-dashed border-gray-200 bg-gray-50 text-xs text-gray-400">Prévia não disponível</div>
                          )}
                          <div className="min-w-0 pt-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="min-w-0 truncate text-sm font-semibold text-gray-800">{item.productName || `Item #${item.orderItemId}`}</span>
                              <Badge variant="outline" className="shrink-0 text-[10px]">{getExpeditionItemStatusLabel(item)}</Badge>
                            </div>
                          </div>
                          <div className="mt-3 flex flex-wrap items-center justify-end gap-2 rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-2">
                            <Checkbox
                              id={`printed-label-${item.orderItemId}`}
                              checked={selectedExpeditionItemIds.has(item.orderItemId)}
                              onCheckedChange={(checked) => toggleExpeditionItem(item.orderItemId, Boolean(checked))}
                              aria-label={`Selecionar etiqueta de ${item.productName || `item ${item.orderItemId}`}`}
                            />
                            <label htmlFor={`printed-label-${item.orderItemId}`} className="min-w-0 cursor-pointer text-xs font-medium text-gray-700">Selecionar</label>
                            <Badge variant="outline" className="text-[10px] text-gray-600">Impressa · {item.labelPrintCount ?? 0}x</Badge>
                            <ThermalLabelButton item={item} compact className="h-8 shrink-0 px-2" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
              <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                <div className="flex flex-col gap-2 border-b border-gray-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-sm font-semibold text-gray-900">Fila prioritária</h2>
                    <p className="text-xs text-gray-500">Pedidos que exigem análise ou atuação da produção.</p>
                  </div>
                  <Badge variant="secondary" className="w-fit bg-pink-50 text-pink-700">{priorityOrders.length} em acompanhamento</Badge>
                </div>

                {priorityOrders.length === 0 ? (
                  <div className="px-4 py-8 text-center text-sm text-gray-500">Não há pedidos prioritários para os filtros selecionados.</div>
                ) : (
                  <div className="space-y-3 bg-gray-50/40 p-4">
                    {paginatedPriorityOrders.items.map((order) => {
                      const productionItems = ((order as any).prepressItems ?? [])
                        .filter((item: any) => !isActiveReworkItem(item) && (["em_producao", "impresso", "acabamento_finalizado"].includes(item.preProductionStatus) || isUnprintedReadyItem(item)))
                        .filter((item: any, index: number, items: any[]) => items.findIndex((candidate: any) => Number(candidate.id) === Number(item.id)) === index);
                      const fallbackStage = normalizeProductionStatus((order as any).productionStatus);
                      const itemsReadyForExpedition = expeditionItemsByOrderId.get(order.id) ?? [];
                      const visibleProductionItems = (activeProductionStage
                        ? productionItems.filter((item: any) => (item.preProductionStatus === "em_producao" ? "pendente" : getProductionStage(item.preProductionStatus)) === activeProductionStage)
                        : productionItems
                      ).slice().sort((a: any, b: any) => {
                        const stageA = PRODUCTION_STAGE_ORDER[a.preProductionStatus] ?? 99;
                        const stageB = PRODUCTION_STAGE_ORDER[b.preProductionStatus] ?? 99;
                        return stageA - stageB;
                      });
                      // Um pedido que possui itens, mas todos estão em refação,
                      // permanece exclusivamente na seção Refazer Material da
                      // Pré-impressão. O fallback só existe para pedidos legados
                      // sem itens retornados pela consulta operacional.
                      const shouldShowFallback = productionItems.length === 0
                        && ((order as any).prepressItems ?? []).length === 0
                        && !activeProductionStage;
                      const itemsToRender = visibleProductionItems.length > 0
                        ? visibleProductionItems
                        : (shouldShowFallback ? [{ id: null, orderItemId: null, productName: "Pedido", preProductionStatus: fallbackStage === "pendente" ? "em_producao" : fallbackStage }] : []);
                      return (
                        <div key={order.id} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
                          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(430px,520px)]">
                            <div className="min-w-0">
                              <p className="text-base font-semibold text-gray-900">{order.orderNumber}</p>
                              <p className="mt-1 text-xs text-gray-500">
                                Criado em {new Date(order.createdAt).toLocaleDateString("pt-BR")} · R$ {Number(order.totalPrice).toFixed(2).replace(".", ",")}
                              </p>
                              <div className="mt-3">
                                <Link href={`/admin/pedidos/${order.id}?view=production&from=dashboard-producao`}>
                                  <Button size="sm" variant="outline">Abrir pedido <ArrowRight className="ml-1 h-3.5 w-3.5" /></Button>
                                </Link>
                              </div>
                              {itemsReadyForExpedition.length > 0 && (
                                <div className="mt-4">
                                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Produtos vinculados</p>
                                  <div className="flex flex-wrap gap-2">
                                    {itemsReadyForExpedition.map((item: any) => (
                                      <div key={`product-${item.orderItemId}`} className="inline-flex items-center gap-2 rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-700">
                                        <span>{item.productName || `Item #${item.orderItemId}`}</span>
                                        <Badge variant="outline" className="text-[10px]">{getExpeditionItemStatusLabel(item)}</Badge>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                            <div className="flex min-w-0 flex-col gap-3 rounded-lg border border-gray-100 bg-gray-50/70 p-4 lg:border-l lg:border-gray-200">
                              {(productionItems.length > 0 || shouldShowFallback) && (
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                  {itemsToRender.map((item: any, index: number) => {
                                    const itemId = Number(item.id ?? item.orderItemId);
                                    const previewUrl = getProductionPreviewUrl(item);
                                    const expeditionItem = itemsReadyForExpedition.find((readyItem: any) => Number(readyItem.orderItemId) === itemId);
                        const stage = item.preProductionStatus === "em_producao" ? "pendente" : getProductionStage(item.preProductionStatus);
                                    const nextStatus = stage === "pendente" ? "impresso" : stage === "impresso" ? "acabamento_finalizado" : null;
                                    return (
                                      <div key={itemId || `fallback-${index}`} className="flex min-w-0 flex-col rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
                                        {previewUrl && (
                                          <button type="button" className="group relative block h-36 w-full overflow-hidden rounded-lg border border-gray-200 bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400" onClick={() => setSelectedPreview({ url: previewUrl, productName: item.productName || `Item #${itemId}`, orderNumber: order.orderNumber, item, order })} aria-label={`Ampliar prévia aprovada de ${item.productName || `item ${itemId}`}`}>
                                            {isReprintItem(item) && <span className="absolute left-2 top-2 z-10 rounded-md bg-pink-600 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm">Reimpressão</span>}
                                            <img src={previewUrl} alt={`Prévia aprovada de ${item.productName || `item ${itemId}`}`} className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-[1.03]" />
                                          </button>
                                        )}
                                        <div className="min-w-0 pt-3">
                                          <div className="flex items-center justify-between gap-2">
                                            <span className="min-w-0 truncate text-sm font-semibold text-gray-800">{item.productName || `Item #${itemId}`}</span>
                                            <div className="flex shrink-0 items-center gap-1.5">
                                              {isReprintItem(item) && <Badge variant="outline" className="border-amber-300 bg-amber-50 text-[10px] text-amber-800">Reimpressão</Badge>}
                                              <Badge variant="outline" className="text-[10px]">{stage === "pendente" ? "Pendente" : stage === "impresso" ? "Impresso" : "Acabamento finalizado"}</Badge>
                                            </div>
                                          </div>
                                        </div>
                                        {nextStatus && itemId > 0 && (
                                          <div className="mt-3 flex justify-end">
                                            <Button size="sm" variant="outline" className="min-h-12 w-full min-w-0 max-w-full whitespace-normal px-3 py-2 text-center text-xs font-semibold leading-4 sm:text-sm" disabled={updateProductionMutation.isPending} onClick={() => updateProductionMutation.mutate({ orderId: order.id, orderItemId: itemId, productionStatus: nextStatus })}>
                                              {stage === "pendente" ? "Marcar item como Impresso" : "Marcar item como Acabamento Finalizado"}
                                            </Button>
                                          </div>
                                        )}
                                        {stage === "acabamento_finalizado" && expeditionItem && (
                                          <div className="mt-3 flex flex-wrap items-center justify-end gap-2 rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-2">
                                            <Checkbox
                                              id={`production-label-${expeditionItem.orderItemId}`}
                                              checked={selectedExpeditionItemIds.has(expeditionItem.orderItemId)}
                                              onCheckedChange={(checked) => toggleExpeditionItem(expeditionItem.orderItemId, Boolean(checked))}
                                              aria-label={`Selecionar etiqueta de ${item.productName || `item ${itemId}`}`}
                                            />
                                            <label htmlFor={`production-label-${expeditionItem.orderItemId}`} className="min-w-0 cursor-pointer text-xs font-medium text-gray-700">
                                              Selecionar
                                            </label>
                                            {expeditionItem.etiquetaImpressa && <Badge variant="outline" className="text-[10px] text-gray-600">Impressa · {expeditionItem.labelPrintCount ?? 0}x</Badge>}
                                            <ThermalLabelButton item={expeditionItem} compact className="shrink-0" />
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                {priorityOrders.length > PRIORITY_PAGE_SIZE && (
                  <div className="flex flex-col gap-2 border-t border-gray-100 px-4 py-3 text-xs text-gray-500 sm:flex-row sm:items-center sm:justify-between">
                    <span>Página {paginatedPriorityOrders.currentPage} de {paginatedPriorityOrders.totalPages} · {paginatedPriorityOrders.totalItems} pedidos</span>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => setPriorityPage((page) => page - 1)} disabled={paginatedPriorityOrders.currentPage === 1}>
                        <ChevronLeft className="mr-1 h-3.5 w-3.5" />Anterior
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setPriorityPage((page) => page + 1)} disabled={paginatedPriorityOrders.currentPage === paginatedPriorityOrders.totalPages}>
                        Próxima<ChevronRight className="ml-1 h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
        <Dialog open={Boolean(selectedPreview)} onOpenChange={(open) => !open && setSelectedPreview(null)}>
          <DialogContent className="max-w-5xl">
            <DialogHeader>
              <DialogTitle>Prévia aprovada</DialogTitle>
              <DialogDescription>{selectedPreview ? `${selectedPreview.orderNumber} · ${selectedPreview.productName}` : ""}</DialogDescription>
            </DialogHeader>
            {selectedPreview && (
              <div className="space-y-4">
                <img src={selectedPreview.url} alt={`Prévia aprovada de ${selectedPreview.productName}`} className="max-h-[62vh] w-full rounded-lg border border-gray-200 bg-gray-50 object-contain" />
                <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm" aria-label={`Especificações de ${selectedPreview.productName}`}>
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-400">Especificações do item</p>
                  <OrderItemSpecs
                    customDimensions={selectedPreview.item.customDimensions}
                    variationSnapshot={selectedPreview.item.variationSnapshot}
                    selectedAttributes={selectedPreview.item.selectedAttributes}
                    artFileUrl={selectedPreview.item.artFileUrl}
                    notes={selectedPreview.item.notes}
                    prazoName={selectedPreview.item.prazoName}
                    prazoHours={selectedPreview.item.prazoHours}
                    postPurchaseDisplay
                    purchaseDate={selectedPreview.order.createdAt}
                    showUrgency={false}
                    forecastLabel={selectedPreview.item.forecastLabel}
                    shippingLabel={selectedPreview.item.shippingLabel ?? selectedPreview.order.shippingLabel}
                    shippingPrice={selectedPreview.item.shippingPrice ?? selectedPreview.order.shippingPrice}
                    urgencyRate={selectedPreview.item.urgencyRate}
                    urgencyMultiplier={selectedPreview.item.urgencyMultiplier}
                    urgencyUnit={selectedPreview.item.urgencyUnit}
                    urgencySurcharge={selectedPreview.item.urgencySurcharge}
                    quantity={selectedPreview.item.quantity}
                  />
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
}
