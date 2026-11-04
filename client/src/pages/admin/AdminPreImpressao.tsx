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
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Loader2, RefreshCw, Search, SlidersHorizontal, X } from "lucide-react";
import { Link } from "wouter";
import { ORDER_STATUS_COLORS } from "@/lib/statusStyles";

const STATUS_LABELS: Record<string, string> = {
  analisando: "Analisando",
  com_problemas: "Com problema",
  em_producao: "Em produção",
  pronto_entrega: "Pronto para envio",
  pronto_retirada: "Pronto para retirada",
  pagamento_aprovado: "Pagamento aprovado",
  pagamento_retirada: "Pagamento na retirada",
};

const PREPRESS_ITEM_STATUS_LABELS: Record<string, string> = {
  aguardando_liberacao_comercial: "Aguardando Liberação Comercial",
  liberado_analise: "Analisar",
  analisando: "Analisando",
  ajustar_arte: "Ajuste Interno (Designer)",
  aguardando_reenvio_arquivo: "Aguardando Reenvio do Cliente",
  aguardando_aprovacao_cliente: "Aguardando Aprovação do Cliente",
  nova_arte_reenviada: "Nova arte recebida",
  arte_final_aprovada: "Arte Final Aprovada pelo cliente",
  em_producao: "Em Produção",
};

function getPrepressSpecificationLabel(order: any): string | null {
  const normalItems = (order.prepressItems ?? []).filter((item: any) => item.correctionAction !== "rework" && item.correctionAction !== "reworked" && item.preProductionStatus !== "refazendo_material");
  const statuses = Array.from(new Set(
    normalItems
      .map((item: any) => item.preProductionStatus)
      .filter((status: unknown): status is string => typeof status === "string" && PREPRESS_ITEM_STATUSES.has(status)),
  ));
  // A fila de Pré-impressão não deve exibir estados do chão de fábrica
  // (impresso/acabamento_finalizado). Sem status de arte específico, usa o
  // status global analisando como a segunda tag operacional.
  const status = (statuses[0] as string | undefined) ?? (order.status === "analisando" ? "analisando" : order.status === "em_producao" ? "em_producao" : null);
  if (status === "com_problemas" || order.status === "com_problemas") return "Atenção necessária";
  return status ? PREPRESS_ITEM_STATUS_LABELS[status] ?? status : null;
}

const PRIORITY_PAGE_SIZE = 8;
const PREPRESS_ORDER_STATUSES = new Set([
  "pagamento_aprovado",
  "pagamento_retirada",
  "analisando",
  "com_problemas",
  "em_producao",
]);
const PREPRESS_ITEM_STATUSES = new Set([
  "aguardando_liberacao_comercial",
  "liberado_analise",
  "nova_arte_reenviada",
  "ajustar_arte",
  "com_problemas",
  "arte_final_aprovada",
]);
const PRODUCTION_STATUS_STAGES = [
  { key: "pendente", label: "Pendente", description: "Aguardando início da impressão" },
  { key: "impresso", label: "Impresso", description: "Aguardando acabamento" },
  { key: "acabamento_finalizado", label: "Acabamento Finalizado", description: "Conferência final em andamento" },
] as const;

export default function ProductionDashboard() {
  const { data: orders = [], isLoading, isFetching, refetch } = trpc.admin.getAllOrders.useQuery({ workflow: "prepress" }, {
    staleTime: 5 * 1000,
    refetchInterval: 3 * 1000,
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
  const [quickCardFilter, setQuickCardFilter] = useState<string | null>(null);
  const dateRange = useMemo(() => getProductionDashboardDateRange(period, new Date(), customFrom, customTo), [period, customFrom, customTo]);
  const prepressSourceOrders = useMemo(
    () => orders.filter((order: any) => PREPRESS_ORDER_STATUSES.has(order.status) || (order.prepressItems ?? []).some((item: any) => PREPRESS_ITEM_STATUSES.has(item.preProductionStatus) || item.correctionAction === "rework" || item.preProductionStatus === "refazendo_material")),
    [orders],
  );
  const prepressOrders = useMemo(
    () => prepressSourceOrders.filter((order: any) => {
      const normalItems = (order.prepressItems ?? []).filter((item: any) => item.correctionAction !== "rework" && item.correctionAction !== "reworked" && item.preProductionStatus !== "refazendo_material");
      return normalItems.some((item: any) => PREPRESS_ITEM_STATUSES.has(item.preProductionStatus));
    }),
    [prepressSourceOrders],
  );
  const reworkItems = useMemo(
    () => prepressSourceOrders.flatMap((order: any) => (order.prepressItems ?? [])
      .filter((item: any) => item.correctionAction === "rework" || item.preProductionStatus === "refazendo_material")
      .map((item: any) => ({ order, item }))),
    [prepressSourceOrders],
  );
  const baseFilteredOrders = useMemo(
    () => filterAndSortProductionOrders(prepressOrders, { query, status: statusFilter, sort, ...dateRange }),
    [prepressOrders, query, statusFilter, sort, dateRange]
  );
  const filteredOrders = useMemo(() => {
    if (!quickCardFilter || quickCardFilter === "total") return baseFilteredOrders;
    if (quickCardFilter === "awaiting_release") return baseFilteredOrders.filter((order: any) => getEffectivePrepressStatus(order) === "aguardando_liberacao_comercial");
    if (quickCardFilter === "analysis") return baseFilteredOrders.filter((order: any) => hasPrepressItemInStatus(order, "liberado_analise") || getEffectivePrepressStatus(order) === "liberado_analise");
    if (quickCardFilter === "new_art") return baseFilteredOrders.filter((order: any) => hasPrepressItemInStatus(order, "nova_arte_reenviada") || getEffectivePrepressStatus(order) === "nova_arte_reenviada");
    if (quickCardFilter === "approved") return baseFilteredOrders.filter((order: any) => hasPrepressItemInStatus(order, "arte_final_aprovada") || getEffectivePrepressStatus(order) === "arte_final_aprovada");
    if (quickCardFilter === "attention") return baseFilteredOrders.filter((order: any) => order.status === "com_problemas");
    if (quickCardFilter === "production") return baseFilteredOrders.filter((order: any) => order.status === "em_producao");
    if (quickCardFilter === "ready") return baseFilteredOrders.filter((order: any) => ["pronto_entrega", "pronto_retirada"].includes(order.status));
    if (["pendente", "impresso", "acabamento_finalizado"].includes(quickCardFilter)) {
      return baseFilteredOrders.filter((order: any) => {
        if (order.status !== "em_producao") return false;
        const stage = order.productionStatus === "pending" ? "pendente" : order.productionStatus || "pendente";
        return stage === quickCardFilter;
      });
    }
    return baseFilteredOrders;
  }, [baseFilteredOrders, quickCardFilter]);
  const overview = getProductionDashboardOverview(baseFilteredOrders);
  const productionStatusSummary = useMemo(() => {
    const counts = { pendente: 0, impresso: 0, acabamento_finalizado: 0 };
    baseFilteredOrders.filter((order) => order.status === "em_producao").forEach((order) => {
      const stage = order.productionStatus === "pending" ? "pendente" : order.productionStatus || "pendente";
      if (stage in counts) counts[stage as keyof typeof counts] += 1;
    });
    return counts;
  }, [baseFilteredOrders]);
  const priorityOrders = filteredOrders.filter((order) => isProductionPriority(order.status));
  const paginatedPriorityOrders = paginateProductionDashboardItems(priorityOrders, priorityPage, PRIORITY_PAGE_SIZE);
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

              <section className="overflow-hidden rounded-xl border border-red-200 bg-white" aria-label="Refazer Material">
                <div className="flex flex-col gap-2 border-b border-red-100 bg-red-50/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between" style={{backgroundColor: '#ffffff'}}>
                  <div>
                    <h2 className="text-sm font-semibold text-red-800" style={{color: '#000000'}}>Refazer Material / Pronto para iniciar a produção</h2>
                    <p className="text-xs text-red-700/80" style={{color: '#000000'}}>Itens reabertos pelo administrador. O operador deve revisar a arte e enviar somente este item novamente.</p>
                  </div>
                  <Badge variant="secondary" className="w-fit bg-red-100 text-red-800">{reworkItems.length} item{reworkItems.length !== 1 ? "ns" : ""}</Badge>
                </div>
                {reworkItems.length === 0 ? (
                  <div className="px-4 py-5 text-sm text-gray-500">Nenhum material aguardando refação.</div>
                ) : (
                  <div className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
                    {reworkItems.map(({ order, item }: any) => (
                      <article key={`${order.id}-${item.id}`} className="rounded-lg border border-red-100 bg-red-50/30 p-3" style={{width: '306px'}}>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-gray-900">{item.productName ?? item.product?.name ?? "Item do pedido"}</p>
                            <p className="mt-1 text-xs text-gray-600">Pedido {order.orderNumber}</p>
                          </div>
                          <Badge
                            variant="secondary"
                            className="shrink-0"
                            style={{
                              width: "110px",
                              height: "17px",
                              paddingTop: "4px",
                              backgroundColor: "#981b57",
                              color: "#ffffff",
                              fontSize: "10px",
                            }}
                          >
                            Refazer Material
                          </Badge>
                        </div>
                        {(item.approvedPreviewUrl ?? item.approvedArtPreviewUrl) && (
                          <img src={item.approvedPreviewUrl ?? item.approvedArtPreviewUrl} alt="Prévia aprovada do material" className="mt-3 h-28 w-full rounded-md border border-red-100 bg-white object-contain" />
                        )}
                        <Link href={`/admin/pedidos/${order.id}?view=production&from=pre-impressao-rework`} className="mt-3 block">
                          <Button size="sm" className="w-full bg-red-700 text-white hover:bg-red-800">Abrir item para enviar <ArrowRight className="ml-1 h-3.5 w-3.5" /></Button>
                        </Link>
                      </article>
                    ))}
                  </div>
                )}
              </section>
              <section className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4" aria-label="Pré-Impressão">
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-gray-900">Pré-Impressão</h2>
                    <p className="mt-1 text-xs text-gray-500">Acompanhe as artes em análise, aprovadas e os pedidos já encaminhados para produção.</p>
                  </div>
                  <Link href="/admin/pre-impressao" className="text-xs font-medium text-pink-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300">Ver Pré-Impressão →</Link>
                </div>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
                {[
                  { label: "Aguardando liberação", filter: "awaiting_release", value: overview.awaitingRelease, detail: "Aguardando encaminhamento" },
                  { label: "Liberado para análise", filter: "analysis", value: prepressIndicators?.liberadoParaAnalise ?? 0, detail: "Aguardando análise da arte" },
                  { label: "Nova Arte Recebida", filter: "new_art", value: prepressIndicators?.novaArteRecebida ?? 0, detail: "Reenvio do cliente para revisar" },
                  { label: "Atenção necessária", filter: "attention", value: overview.needsAttention, detail: "Pendências e problemas" },
                  { label: "Arte Final Aprovada", filter: "approved", value: prepressIndicators?.arteFinalAprovada ?? 0, detail: "Pronta para iniciar a produção" },
                  { label: "Em produção", filter: "production", value: baseFilteredOrders.filter((order) => order.status === "em_producao").length, detail: "Impressão e acabamento" },
                  { label: "Prontos", filter: "ready", value: overview.ready, detail: "Entrega ou retirada" },
                  { label: "Total de itens", filter: "total", value: overview.total, detail: "No período selecionado" },
                ].map(({ label, filter, value, detail }) => (
                  <button key={label} type="button" onClick={() => toggleQuickCardFilter(filter)} aria-pressed={quickCardFilter === filter || (filter === "total" && !quickCardFilter)} className="rounded-xl text-left transition-all hover:-translate-y-0.5 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300">
                    <Card className={`h-[120px] border-gray-200 ${quickCardFilter === filter ? "border-2 border-pink-600 bg-pink-600 text-white shadow-md ring-2 ring-pink-100" : "bg-gray-100 text-gray-700"}`}>
                      <CardContent className="p-3">
                        <p className={`text-2xl font-bold leading-none ${quickCardFilter === filter ? "text-white" : "text-gray-900"}`}>{value}</p>
                        <p className={`mt-1 text-xs font-semibold leading-4 ${quickCardFilter === filter ? "text-white" : "text-gray-800"}`}>{label}</p>
                        <p className={`mt-0.5 text-[10px] leading-3 ${quickCardFilter === filter ? "text-white/80" : "text-gray-600"}`}>{detail}</p>
                      </CardContent>
                    </Card>
                  </button>
                ))}
                </div>
              </section>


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
                  <div className="divide-y divide-gray-100">
                    {paginatedPriorityOrders.items.map((order) => (
                      <div key={order.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-gray-900">{order.orderNumber}</p>
                          <p className="mt-0.5 text-xs text-gray-500">Criado em {new Date(order.createdAt).toLocaleDateString("pt-BR")} · R$ {Number(order.totalPrice).toFixed(2).replace(".", ",")}</p>
                          {((order.prepressItems ?? []) as any[]).filter((item: any) => item.correctionAction !== "rework" && item.correctionAction !== "reworked" && item.preProductionStatus !== "refazendo_material").some((item: any) => item.approvedPreviewUrl ?? item.approvedArtPreviewUrl) && (
                            <div className="mt-2 flex items-center gap-1.5" aria-label="Prévia aprovada dos itens">
                              {(order.prepressItems ?? []).filter((item: any) => item.correctionAction !== "rework" && item.correctionAction !== "reworked" && item.preProductionStatus !== "refazendo_material" && (item.approvedPreviewUrl ?? item.approvedArtPreviewUrl)).slice(0, 4).map((item: any) => (
                                <img key={item.id} src={item.approvedPreviewUrl ?? item.approvedArtPreviewUrl} alt={`Prévia aprovada de ${item.productName ?? "item"}`} className="h-12 w-12 rounded border border-pink-100 bg-white object-contain" />
                              ))}
                              {(order.prepressItems ?? []).filter((item: any) => item.correctionAction !== "rework" && item.correctionAction !== "reworked" && item.preProductionStatus !== "refazendo_material" && (item.approvedPreviewUrl ?? item.approvedArtPreviewUrl)).length > 4 && <span className="text-[10px] text-gray-500">+mais</span>}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className={ORDER_STATUS_COLORS[order.status] ?? "bg-gray-100 text-gray-700"}>{order.status === "analisando" ? "Liberado para análise" : STATUS_LABELS[order.status] || order.status}</Badge>
                          {getPrepressSpecificationLabel(order) && (
                            <Badge variant="secondary" className="rounded-md bg-gray-100 text-gray-700">
                              {getPrepressSpecificationLabel(order)}
                            </Badge>
                          )}
                          <Link href={`/admin/pedidos/${order.id}?view=production&from=dashboard-producao`}>
                            <Button size="sm" variant="outline">Abrir pedido <ArrowRight className="ml-1 h-3.5 w-3.5" /></Button>
                          </Link>
                        </div>
                      </div>
                    ))}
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
      </div>
    </AdminLayout>
  );
}
