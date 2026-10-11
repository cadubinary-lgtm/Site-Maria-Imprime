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
import { AlertTriangle, ArrowRight, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, CircleAlert, ClipboardCheck, Layers, Loader2, PackageCheck, Printer, RefreshCw, Search, SlidersHorizontal, X } from "lucide-react";
import { Link } from "wouter";
import { ORDER_STATUS_COLORS } from "@/lib/statusStyles";

const STATUS_LABELS: Record<string, string> = {
  analisando: "Analisando",
  com_problemas: "Com problema",
  em_producao: "Em produção",
  pronto_entrega: "Pronto para entrega",
  pronto_retirada: "Pronto para retirada",
  pagamento_aprovado: "Pagamento aprovado",
  pagamento_retirada: "Pagamento na retirada",
};

const PRIORITY_PAGE_SIZE = 8;
const PRODUCTION_STATUS_STAGES = [
  { key: "pendente", label: "Pendente", description: "Aguardando início da impressão" },
  { key: "impresso", label: "Impresso", description: "Aguardando acabamento" },
  { key: "acabamento_finalizado", label: "Acabamento Finalizado", description: "Conferência final em andamento" },
] as const;

export default function ProductionDashboard() {
  const { data: orders = [], isLoading, isFetching, refetch } = trpc.admin.getAllOrders.useQuery(undefined, {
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
  const [quickCardFilter, setQuickCardFilter] = useState<string | null>(null);
  const dateRange = useMemo(() => getProductionDashboardDateRange(period, new Date(), customFrom, customTo), [period, customFrom, customTo]);
  const baseFilteredOrders = useMemo(
    () => filterAndSortProductionOrders(orders, { query, status: statusFilter, sort, ...dateRange }),
    [orders, query, statusFilter, sort, dateRange]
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

              <section className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8" aria-label="Resumo operacional">
                {[
                  { label: "Aguardando liberação", filter: "awaiting_release", value: overview.awaitingRelease, detail: "Aguardando encaminhamento", Icon: AlertTriangle, tone: "text-pink-600" },
                  { label: "Liberado para análise", filter: "analysis", value: prepressIndicators?.liberadoParaAnalise ?? 0, detail: "Aguardando análise da arte", Icon: ClipboardCheck, tone: "text-amber-600" },
                  { label: "Nova Arte Recebida", filter: "new_art", value: prepressIndicators?.novaArteRecebida ?? 0, detail: "Reenvio do cliente para revisar", Icon: CircleAlert, tone: "text-indigo-600" },
                  { label: "Atenção necessária", filter: "attention", value: overview.needsAttention, detail: "Pendências e problemas", Icon: AlertTriangle, tone: "text-orange-600" },
                  { label: "Arte Final Aprovada", filter: "approved", value: prepressIndicators?.arteFinalAprovada ?? 0, detail: "Pronta para iniciar a produção", Icon: ClipboardCheck, tone: "text-indigo-600" },
                  { label: "Em produção", filter: "production", value: baseFilteredOrders.filter((order) => order.status === "em_producao").length, detail: "Impressão e acabamento", Icon: Printer, tone: "text-blue-600" },
                  { label: "Prontos", filter: "ready", value: overview.ready, detail: "Entrega ou retirada", Icon: PackageCheck, tone: "text-emerald-600" },
                  { label: "Total de itens", filter: "total", value: overview.total, detail: "No período selecionado", Icon: ClipboardCheck, tone: "text-gray-700" },
                ].map(({ label, filter, value, detail, Icon, tone }) => (
                  <button key={label} type="button" onClick={() => toggleQuickCardFilter(filter)} aria-pressed={quickCardFilter === filter || (filter === "total" && !quickCardFilter)} className={`rounded-xl text-left transition-all hover:-translate-y-0.5 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300 ${quickCardFilter === filter ? "ring-2 ring-pink-200" : ""}`}>
                    <Card className={`h-full border-gray-200 ${quickCardFilter === filter ? "border-2 border-pink-600 shadow-md" : ""}`}>
                      <CardContent className="flex items-center gap-3 p-3">
                        <div className={`rounded-lg bg-gray-50 p-2 ${tone}`}><Icon className="h-4 w-4" /></div>
                        <div className="min-w-0">
                          <p className="text-lg font-semibold leading-none text-gray-900">{value}</p>
                          <p className="mt-1 min-h-6 text-[11px] font-medium leading-3 text-gray-700">{label}</p>
                          <p className="mt-0.5 line-clamp-2 text-[10px] leading-3 text-gray-500">{detail}</p>
                        </div>
                      </CardContent>
                    </Card>
                  </button>
                ))}
              </section>

              <section className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4" aria-label="Pré-Impressão">
                <div className="grid gap-4 lg:grid-cols-[minmax(220px,0.8fr)_minmax(0,2fr)] lg:items-center">
                  <div>
                    <h2 className="text-sm font-semibold text-gray-900">Pré-Impressão</h2>
                    <p className="mt-1 text-xs leading-5 text-gray-500">Acompanhe as artes em análise, aprovadas e os pedidos já encaminhados para produção.</p>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <PrePressMetric label="Aguardando Liberação" value={prepressIndicators?.aguardandoLiberacaoComercial ?? 0} description="Aguardando encaminhamento" icon={Layers} tone="pink" active={quickCardFilter === "awaiting_release"} onClick={() => toggleQuickCardFilter("awaiting_release")} />
                    <PrePressMetric label="Liberado para Análise" value={prepressIndicators?.liberadoParaAnalise ?? 0} description="Aguardando revisão da arte" icon={CircleAlert} tone="amber" active={quickCardFilter === "analysis"} onClick={() => toggleQuickCardFilter("analysis")} />
                    <PrePressMetric label="Arte aprovada" value={prepressIndicators?.arteFinalAprovada ?? 0} description="Aguardando sequência operacional" icon={CheckCircle2} tone="green" active={quickCardFilter === "approved"} onClick={() => toggleQuickCardFilter("approved")} />
                  </div>
                </div>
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
                      <p className="text-xs font-semibold">{stage.label}</p>
                      <p className="mt-1 text-2xl font-bold">{productionStatusSummary[stage.key]}</p>
                      <p className="mt-1 text-xs opacity-80">{stage.description}</p>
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
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className={ORDER_STATUS_COLORS[order.status] ?? "bg-gray-100 text-gray-700"}>{STATUS_LABELS[order.status] || order.status}</Badge>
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

function PrePressMetric({ label, value, description, icon: Icon, tone, active = false, onClick }: {
  label: string;
  value: number;
  description: string;
  icon: typeof Layers;
  tone: "pink" | "amber" | "green";
  active?: boolean;
  onClick?: () => void;
}) {
  const styles = {
    pink: "bg-pink-50 text-pink-700",
    amber: "bg-amber-50 text-amber-700",
    green: "bg-green-50 text-green-700",
  }[tone];

  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={`w-full rounded-xl text-left transition-all hover:-translate-y-0.5 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300 ${active ? "ring-2 ring-pink-200" : ""}`}>
    <Card className={`border-gray-200 bg-white shadow-sm ${active ? "border-2 border-pink-600 shadow-md" : ""}`}>
      <CardContent className="flex items-start justify-between gap-3 p-4">
        <div>
          <p className="text-sm font-medium text-gray-600">{label}</p>
          <p className="mt-1 text-2xl font-bold text-gray-900" aria-live="polite">{value}</p>
          <p className="mt-1 text-xs leading-5 text-gray-500">{description}</p>
        </div>
        <div className={`rounded-xl p-2.5 ${styles}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </CardContent>
    </Card>
    </button>
  );
}
