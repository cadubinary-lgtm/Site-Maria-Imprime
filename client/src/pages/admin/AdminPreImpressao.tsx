import { useEffect, useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import AdminLayout from "@/components/AdminLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Link, useSearch } from "wouter";
import { Search, ChevronRight, Layers, Loader2, RotateCcw } from "lucide-react";
import { ProductionQuickDetailsDialog } from "@/components/admin/ProductionQuickDetailsDialog";
import { ORDER_STATUS_COLORS, PRE_PRODUCTION_STATUS_COLORS } from "@/lib/statusStyles";
import { getEffectivePrepressStatus, getPrepressIndicators, hasPrepressItemInStatus, isActivePrepressOrder } from "@/lib/prepressIndicators";

const PRE_PRODUCTION_STATUS: Record<string, { label: string; color: string }> = {
  aguardando_liberacao_comercial: { label: "Aguardando Liberação", color: PRE_PRODUCTION_STATUS_COLORS.aguardando_liberacao_comercial },
  liberado_analise: { label: "Analisando", color: PRE_PRODUCTION_STATUS_COLORS.liberado_analise },
  aguardando_reenvio: { label: "Aguardando Reenvio", color: PRE_PRODUCTION_STATUS_COLORS.nova_arte_reenviada },
  nova_arte_reenviada: { label: "Nova Arte Recebida", color: PRE_PRODUCTION_STATUS_COLORS.nova_arte_reenviada },
  arte_final_aprovada: { label: "Arte Final Aprovada", color: PRE_PRODUCTION_STATUS_COLORS.arte_final_aprovada },
  em_producao: { label: "Em Produção", color: ORDER_STATUS_COLORS.em_producao },
};

const ORDER_STATUS_LABEL: Record<string, string> = {
  pagamento_aprovado: "Pagamento Aprovado",
  pagamento_retirada: "Pagamento Retirada",
  analisando: "Analisando",
  com_problemas: "Com Problemas",
  em_producao: "Em Produção",
  pronto_entrega: "Pronto p/ Entrega",
  pronto_retirada: "Pronto p/ Retirada",
  entregue: "Entregue",
  cancelado: "Cancelado",
};

const fmtDate = (date: any) => date ? new Date(date).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "-";
const fmtTime = (date: any) => date ? new Date(date).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "-";
export default function AdminPreImpressao() {
  const searchStr = useSearch();
  const urlStatus = new URLSearchParams(searchStr).get("status") || "todos";
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>(urlStatus);
  const [quickDetailsStatus, setQuickDetailsStatus] = useState<string | null>(null);

  useEffect(() => {
    const status = new URLSearchParams(searchStr).get("status") || "todos";
    setFilterStatus(status);
  }, [searchStr]);

  // A fonte administrativa agrega o status dos itens e expõe hasNewArtReceived.
  // A consulta simplificada do checkout retornava somente o status agregado do
  // pedido, fazendo o badge da sidebar apontar para uma fila vazia.
  const { data: allOrders = [], isLoading } = trpc.admin.getAllOrders.useQuery(undefined, {
    staleTime: 5 * 1000,
    refetchInterval: 10 * 1000,
    refetchOnWindowFocus: true,
  });

  const activeOrders = useMemo(() => (allOrders as any[]).filter(isActivePrepressOrder), [allOrders]);

  const filtered = useMemo(() => {
    return activeOrders
      .filter((order) => {
        const effectivePreProductionStatus = getEffectivePrepressStatus(order);
        const hasItems = (order.prepressItems ?? []).length > 0;
        const isApprovedOrProducing = hasPrepressItemInStatus(order, "arte_final_aprovada") || (!hasItems && effectivePreProductionStatus === "arte_final_aprovada");
        const isAnalyzing = hasPrepressItemInStatus(order, "liberado_analise") || (!hasItems && effectivePreProductionStatus === "liberado_analise");
        const isNewArt = hasPrepressItemInStatus(order, "nova_arte_reenviada") || (!hasItems && effectivePreProductionStatus === "nova_arte_reenviada");
        const matchesStatus = filterStatus === "todos"
          ? true
          : filterStatus === "attention"
            ? order.status === "com_problemas"
            : filterStatus === "em_producao"
              ? order.status === "em_producao"
              : filterStatus === "prontos"
                ? ["pronto_entrega", "pronto_retirada"].includes(order.status)
          : filterStatus === "arte_final_aprovada"
            ? isApprovedOrProducing
            : filterStatus === "liberado_analise"
              ? isAnalyzing
            : filterStatus === "aguardando_reenvio" || filterStatus === "nova_arte_reenviada"
              ? isNewArt
            : effectivePreProductionStatus === filterStatus;
        const matchesSearch = !search
          || order.orderNumber?.toLowerCase().includes(search.toLowerCase())
          || order.deliveryFullName?.toLowerCase().includes(search.toLowerCase())
          || order.deliveryPhone?.toLowerCase().includes(search.toLowerCase());
        return matchesStatus && matchesSearch;
      })
      .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [activeOrders, filterStatus, search]);

  const preProductionOrdersByStatus = useMemo(() => ({
    aguardando_liberacao_comercial: activeOrders.filter((order) => getEffectivePrepressStatus(order) === "aguardando_liberacao_comercial"),
    liberado_analise: activeOrders.filter((order) => hasPrepressItemInStatus(order, "liberado_analise") || getEffectivePrepressStatus(order) === "liberado_analise"),
    nova_arte_reenviada: activeOrders.filter((order) => hasPrepressItemInStatus(order, "nova_arte_reenviada") || getEffectivePrepressStatus(order) === "nova_arte_reenviada"),
    arte_final_aprovada: activeOrders.filter((order) => hasPrepressItemInStatus(order, "arte_final_aprovada") || getEffectivePrepressStatus(order) === "arte_final_aprovada"),
  }) as Record<string, any[]>, [activeOrders]);

  const prepressIndicators = useMemo(() => getPrepressIndicators(allOrders as any[]), [allOrders]);

  const hasActiveFilters = Boolean(search) || filterStatus !== "todos";
  const clearFilters = () => {
    setSearch("");
    setFilterStatus("todos");
  };

  if (isLoading) {
    return (
      <AdminLayout>
        <div className="flex min-h-screen items-center justify-center bg-slate-50">
          <Loader2 className="h-8 w-8 animate-spin text-pink-600" aria-label="Carregando pedidos da pré-impressão" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <main className="min-h-screen bg-slate-50 p-4 sm:p-6" aria-labelledby="prepress-title">
        <div className="mx-auto max-w-7xl space-y-6">
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-pink-600">Linha de produção</p>
              <h1 id="prepress-title" className="mt-1 flex items-center gap-2 text-2xl font-bold text-slate-900">
                <span className="rounded-xl bg-pink-600 p-2 text-white shadow-sm shadow-pink-200">
                  <Layers className="h-5 w-5" aria-hidden="true" />
                </span>
                Pré-Impressão
              </h1>
              <p className="mt-2 text-sm text-slate-600">Acompanhe as artes em análise, aprovadas e os pedidos já encaminhados para produção.</p>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-pink-200 bg-pink-50 px-3 py-2 text-xs font-medium text-pink-700">
              <Layers className="h-4 w-4" aria-hidden="true" />
              <span aria-live="polite">{filtered.length} pedido{filtered.length !== 1 ? "s" : ""} na visualização</span>
            </div>
          </header>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" aria-label="Indicadores da Pré-Impressão">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Pré-Impressão</h2>
                <p className="mt-1 text-xs text-slate-500">Acompanhe as artes em análise, aprovadas e os pedidos já encaminhados para produção.</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
              {[
                { label: "Aguardando liberação", filter: "aguardando_liberacao_comercial", value: prepressIndicators.aguardandoLiberacaoComercial, detail: "Aguardando encaminhamento" },
                { label: "Liberado para análise", filter: "liberado_analise", value: prepressIndicators.liberadoParaAnalise, detail: "Aguardando análise da arte" },
                { label: "Nova Arte Recebida", filter: "nova_arte_reenviada", value: prepressIndicators.novaArteRecebida, detail: "Reenvio do cliente para revisar" },
                { label: "Atenção necessária", filter: "attention", value: activeOrders.filter((order) => order.status === "com_problemas").length, detail: "Pendências e problemas" },
                { label: "Arte Final Aprovada", filter: "arte_final_aprovada", value: prepressIndicators.arteFinalAprovada, detail: "Pronta para iniciar a produção" },
                { label: "Em produção", filter: "em_producao", value: activeOrders.filter((order) => order.status === "em_producao").length, detail: "Impressão e acabamento" },
                { label: "Prontos", filter: "prontos", value: activeOrders.filter((order) => ["pronto_entrega", "pronto_retirada"].includes(order.status)).length, detail: "Entrega ou retirada" },
                { label: "Total de itens", filter: "todos", value: activeOrders.length, detail: "No período selecionado" },
              ].map(({ label, filter, value, detail }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setFilterStatus(filter)}
                  aria-pressed={filterStatus === filter}
                  className={`rounded-xl border p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300 ${filterStatus === filter ? "border-pink-600 bg-pink-600 text-white shadow-md" : "border-slate-200 bg-slate-100 text-slate-700"}`}
                >
                  <p className={`text-2xl font-bold ${filterStatus === filter ? "text-white" : "text-slate-900"}`}>{value}</p>
                  <p className={`mt-2 text-sm font-semibold ${filterStatus === filter ? "text-white" : "text-slate-800"}`}>{label}</p>
                  <p className={`mt-1 text-xs leading-5 ${filterStatus === filter ? "text-white/80" : "text-slate-600"}`}>{detail}</p>
                </button>
              ))}
            </div>
          </section>

          <Card className="border-pink-100 shadow-sm">
            <CardContent className="p-4">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end" aria-label="Filtros da pré-impressão">
                <div className="relative min-w-[200px] flex-1">
                  <label htmlFor="prepress-search" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">Buscar pedido</label>
                  <Search className="absolute left-3 top-[calc(50%+11px)] h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                  <Input
                    id="prepress-search"
                    placeholder="Buscar por número, cliente ou telefone..."
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className="h-10 border-slate-200 pl-9 text-sm focus-visible:ring-pink-500"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Etapa da arte</span>
                  <div className="flex flex-wrap items-center gap-2">
                    {["todos", "aguardando_liberacao_comercial", "liberado_analise", "nova_arte_reenviada", "arte_final_aprovada"].map((status) => (
                      <div key={status} className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setFilterStatus(status)}
                          className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${filterStatus === status
                            ? "border-pink-600 bg-pink-600 text-white shadow-sm shadow-pink-200"
                            : "border-slate-200 bg-white text-slate-600 hover:border-pink-200 hover:bg-pink-50 hover:text-pink-700"}`}
                          aria-pressed={filterStatus === status}
                          aria-label={`Filtrar por ${status === "todos" ? "todos os pedidos" : PRE_PRODUCTION_STATUS[status]?.label ?? status}`}
                        >
                          {status === "todos" ? "Todos" : PRE_PRODUCTION_STATUS[status]?.label ?? status}
                        </button>
                        {status !== "todos" && (
                          <button
                            type="button"
                            onClick={() => setQuickDetailsStatus(status)}
                            className="min-w-6 rounded-full border border-pink-200 bg-pink-50 px-1.5 py-1 text-xs font-semibold text-pink-700 hover:bg-pink-100"
                            title={`Ver detalhes de ${PRE_PRODUCTION_STATUS[status]?.label}`}
                            aria-label={`Ver detalhes de ${preProductionOrdersByStatus[status]?.length ?? 0} itens em ${PRE_PRODUCTION_STATUS[status]?.label}`}
                          >
                            {preProductionOrdersByStatus[status]?.length ?? 0}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
                {hasActiveFilters && (
                  <Button type="button" variant="ghost" size="sm" onClick={clearFilters} className="h-9 text-pink-700 hover:bg-pink-50 hover:text-pink-800">
                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                    Limpar filtros
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {filtered.length === 0 ? (
            <Card className="border-dashed border-slate-200 bg-white">
              <CardContent className="py-12 text-center">
                <Layers className="mx-auto mb-4 h-12 w-12 text-pink-200" aria-hidden="true" />
                <p className="font-medium text-slate-700">Nenhum pedido encontrado</p>
                <p className="mt-1 text-sm text-slate-500">Ajuste a busca ou os filtros para visualizar outros pedidos.</p>
                {hasActiveFilters && <Button type="button" variant="outline" size="sm" onClick={clearFilters} className="mt-4 border-pink-200 text-pink-700 hover:bg-pink-50 hover:text-pink-800">Limpar filtros</Button>}
              </CardContent>
            </Card>
          ) : (
            <section className="space-y-3" aria-label="Pedidos ativos de pré-impressão">
              {filtered.map((order: any) => {
                const currentPreStatus = getEffectivePrepressStatus(order);
                const displayStatus = filterStatus !== "todos" && PRE_PRODUCTION_STATUS[filterStatus] ? filterStatus : currentPreStatus;
                const statusConfig = PRE_PRODUCTION_STATUS[displayStatus];
                const stageItems = (order.prepressItems ?? []).filter((item: any) => {
                  if (filterStatus === "arte_final_aprovada") return item.preProductionStatus === "arte_final_aprovada";
                  if (filterStatus === "liberado_analise") return item.preProductionStatus === "liberado_analise";
                  if (filterStatus === "nova_arte_reenviada") return item.preProductionStatus === "nova_arte_reenviada";
                  return true;
                });
                return (
                  <Card key={order.orderId ?? order.id} className="border-slate-200 bg-white transition-shadow hover:shadow-md">
                    <CardContent className="p-4 sm:p-5">
                      <div className="flex flex-col items-start gap-4 lg:flex-row lg:items-center">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-slate-900">#{order.orderNumber}</p>
                            <Badge variant="outline" className={`text-xs ${ORDER_STATUS_COLORS[order.status] ?? "border-slate-200 bg-slate-50 text-slate-700"}`}>
                              {ORDER_STATUS_LABEL[order.status] ?? order.status}
                            </Badge>
                          </div>
                          <p className="mt-1.5 text-sm font-medium text-slate-700">{order.deliveryFullName || "Cliente não informado"}</p>
                          <p className="mt-1 text-xs text-slate-500">{order.deliveryPhone || "Telefone não informado"} <span aria-hidden="true">•</span> criado em {fmtDate(order.createdAt)} às {fmtTime(order.createdAt)}</p>
                          {stageItems.length > 0 && (
                            <div className="mt-2 flex flex-wrap items-center gap-1.5" aria-label="Produtos nesta etapa">
                              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Produtos nesta etapa:</span>
                              {stageItems.map((item: any) => (
                                <span key={item.id} className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-600">
                                  {item.productName || "Item do pedido"}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex w-full items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 lg:w-auto lg:min-w-[230px]">
                          <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-slate-500">Pré-impressão</span>
                          <Badge className={`border ${statusConfig?.color}`}>{statusConfig?.label ?? currentPreStatus}</Badge>
                        </div>

                        <Button variant="outline" size="sm" className="h-9 gap-1 border-pink-200 bg-white text-pink-700 hover:border-pink-300 hover:bg-pink-50 hover:text-pink-800" asChild>
                          <Link href={`/admin/pedidos/${order.orderId ?? order.id}?view=production&from=pre-impressao`} aria-label={`Ver detalhes operacionais do pedido ${order.orderNumber}`}>
                            Detalhes
                            <ChevronRight className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </section>
          )}


        </div>

        <ProductionQuickDetailsDialog
          open={Boolean(quickDetailsStatus)}
          onOpenChange={(open) => !open && setQuickDetailsStatus(null)}
          title={quickDetailsStatus ? `Detalhes rápidos — ${PRE_PRODUCTION_STATUS[quickDetailsStatus]?.label}` : "Detalhes rápidos"}
          statusLabel={quickDetailsStatus ? PRE_PRODUCTION_STATUS[quickDetailsStatus]?.label ?? quickDetailsStatus : ""}
          orders={quickDetailsStatus ? preProductionOrdersByStatus[quickDetailsStatus] ?? [] : []}
        />
      </main>
    </AdminLayout>
  );
}
