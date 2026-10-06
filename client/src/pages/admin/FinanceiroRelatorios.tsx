import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { BarChart2, TrendingUp, DollarSign, ShoppingBag, RefreshCw, Printer, Package, CreditCard } from "lucide-react";
import AdminLayout from "@/components/AdminLayout";

function formatCurrency(v: number | string) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(v));
}

type TipoRelatorio = "diario" | "semanal" | "mensal" | "anual";

const PAYMENT_LABELS: Record<string, string> = {
  pix_dinheiro: "Pix / Dinheiro", cartao: "Cartão de crédito",
  dinheiro: "Dinheiro", pix: "Pix", cartao_credito: "Cartão de débito/crédito",
  cartao_debito: "Cartão de débito/crédito", boleto: "Boleto", transferencia: "Transferência",
  pagar_na_retirada: "Pagar na Retirada", outro: "Outro",
};

const PAYMENT_COLORS: Record<string, string> = {
  pix_dinheiro: "bg-green-500", cartao: "bg-blue-500",
  pix: "bg-green-500", cartao_credito: "bg-blue-500", cartao_debito: "bg-indigo-500",
  dinheiro: "bg-yellow-500", boleto: "bg-orange-500", transferencia: "bg-orange-500",
  pagar_na_retirada: "bg-teal-500", outro: "bg-gray-500",
};

export default function FinanceiroRelatorios() {
  const [tipo, setTipo] = useState<TipoRelatorio>("mensal");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [useCustom, setUseCustom] = useState(false);
  const [sellerId, setSellerId] = useState("todos");
  const [clientType, setClientType] = useState("todos");
  const { data: sellerOptions } = trpc.sellers.admin.list.useQuery();

  const { data, isLoading, refetch } = trpc.financeiro.getRelatorio.useQuery({
    tipo,
    startDate: useCustom && customStart ? new Date(customStart).getTime() : undefined,
    endDate: useCustom && customEnd ? new Date(customEnd).getTime() : undefined,
    sellerId: sellerId === "todos" ? undefined : Number(sellerId),
    clientType: clientType === "todos" ? undefined : clientType as "site" | "balcao" | "revendedor" | "agencia",
  });

  const handlePrint = () => window.print();

  const maxDailyValue = data?.evolucaoDiaria
    ? Math.max(...data.evolucaoDiaria.map(d => d.valor), 1)
    : 1;

  const maxPaymentValue = data?.formasPagamento
    ? Math.max(...data.formasPagamento.map(p => p.valor), 1)
    : 1;
  const paymentTotal = data?.formasPagamento?.reduce((sum, payment) => sum + Number(payment.valor), 0) || 0;
  const paymentGradient = data?.formasPagamento?.length ? (() => {
    let cursor = 0;
    return data.formasPagamento.map((payment, index) => {
      const start = cursor;
      cursor += (Number(payment.valor) / paymentTotal) * 100;
      return `${["#22c55e", "#3b82f6", "#f59e0b", "#14b8a6", "#a855f7"][index % 5]} ${start}% ${cursor}%`;
    }).join(", ");
  })() : "#e5e7eb 0% 100%";

  return (
    <AdminLayout>
      <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Relatórios Financeiros</h1>
          <p className="text-sm text-gray-500 mt-1">Análise detalhada do desempenho financeiro</p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => refetch()} className="border-pink-200 text-pink-700 hover:bg-pink-50">
            <RefreshCw className="h-4 w-4 mr-1" aria-hidden="true" />Atualizar
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handlePrint} className="border-pink-200 text-pink-700 hover:bg-pink-50">
            <Printer className="h-4 w-4 mr-1" aria-hidden="true" />Imprimir
          </Button>
        </div>
      </div>

      {/* Filtros */}
      <Card className="border-0 shadow-sm">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            {(["diario","semanal","mensal","anual"] as TipoRelatorio[]).map(t => (
              <Button key={t} type="button" variant={tipo === t && !useCustom ? "default" : "outline"} size="sm"
                onClick={() => { setTipo(t); setUseCustom(false); }}
                className={tipo === t && !useCustom ? "bg-pink-600 hover:bg-pink-700 text-white" : "border-pink-200 text-pink-700 hover:bg-pink-50"}
                aria-pressed={tipo === t && !useCustom}>
                {t === "diario" ? "Hoje" : t === "semanal" ? "Últimos 7 dias" : t === "mensal" ? "Este Mês" : "Este Ano"}
              </Button>
            ))}
            <Button type="button" variant={useCustom ? "default" : "outline"} size="sm"
              onClick={() => setUseCustom(true)}
              className={useCustom ? "bg-pink-600 hover:bg-pink-700 text-white" : "border-pink-200 text-pink-700 hover:bg-pink-50"}
              aria-pressed={useCustom}>
              Período Personalizado
            </Button>
          </div>
          {useCustom && (
            <div className="flex gap-3 items-center">
              <Input aria-label="Data inicial do período personalizado" type="date" value={customStart} onChange={e => setCustomStart(e.target.value)} className="w-40" />
              <span className="text-gray-500 text-sm">até</span>
              <Input aria-label="Data final do período personalizado" type="date" value={customEnd} onChange={e => setCustomEnd(e.target.value)} className="w-40" />
              <Button type="button" size="sm" className="bg-pink-600 hover:bg-pink-700 text-white" onClick={() => refetch()}>
                Aplicar
              </Button>
            </div>
          )}
          <div className="flex flex-wrap gap-3 border-t pt-3">
            <Select value={sellerId} onValueChange={setSellerId}>
              <SelectTrigger className="w-56" aria-label="Filtrar faturamento por vendedor"><SelectValue placeholder="Todos os vendedores" /></SelectTrigger>
              <SelectContent><SelectItem value="todos">Todos os vendedores</SelectItem>{(sellerOptions ?? []).map((seller) => <SelectItem key={seller.id} value={String(seller.id)}>{seller.name}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={clientType} onValueChange={setClientType}>
              <SelectTrigger className="w-56" aria-label="Filtrar faturamento por segmento de cliente"><SelectValue placeholder="Todos os segmentos" /></SelectTrigger>
              <SelectContent><SelectItem value="todos">Todos os segmentos</SelectItem><SelectItem value="site">Cliente Site</SelectItem><SelectItem value="balcao">Cliente Balcão</SelectItem><SelectItem value="revendedor">Revendedor</SelectItem><SelectItem value="agencia">Agência</SelectItem></SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({length:4}).map((_,i) => <div key={i} className="h-28 bg-gray-100 rounded-xl animate-pulse"/>)}
        </div>
      ) : data ? (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Faturamento Bruto", value: formatCurrency(data.receitaBruta), icon: DollarSign, color: "text-green-600", bg: "bg-green-50" },
              { label: "Receita Líquida", value: formatCurrency(data.receitaLiquida), icon: TrendingUp, color: "text-blue-600", bg: "bg-blue-50" },
              { label: "Ticket Médio", value: formatCurrency(data.ticketMedio), icon: BarChart2, color: "text-pink-600", bg: "bg-pink-50" },
              { label: "Quantidade de Vendas", value: String(data.totalPedidos), icon: ShoppingBag, color: "text-pink-600", bg: "bg-pink-50", suffix: "pedidos gerados" },
            ].map(m => (
              <Card key={m.label} className="border-0 shadow-sm">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-xs text-gray-500 font-medium">{m.label}</p>
                      <p className="text-xl font-bold text-gray-900 mt-1">{m.value}</p>
                      {m.suffix && <p className="text-xs text-gray-400">{m.suffix}</p>}
                    </div>
                    <div className={`p-2 rounded-lg ${m.bg}`}>
                      <m.icon className={`h-5 w-5 ${m.color}`} aria-hidden="true" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Evolução Diária */}
            {data.evolucaoDiaria.length > 0 && (
              <Card className="border-0 shadow-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <BarChart2 className="h-5 w-5 text-pink-600" aria-hidden="true" />
                    Evolução de Receita
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-end gap-1 h-40">
                    {data.evolucaoDiaria.slice(-14).map((d, i) => {
                      const height = Math.max((d.valor / maxDailyValue) * 100, 3);
                      return (
                        <div key={i} className="flex-1 flex flex-col items-center gap-1">
                          <div className="w-full rounded-t bg-pink-400 transition-all"
                            style={{ height: `${height}%` }}
                            role="img"
                            aria-label={`${d.date}: ${formatCurrency(d.valor)}`} />
                          <span className="text-xs text-gray-400 rotate-45 origin-left" style={{ fontSize: "9px" }}>
                            {new Date(d.date + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Formas de Pagamento */}
            {data.formasPagamento.length > 0 && (
              <Card className="border-0 shadow-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <CreditCard className="h-5 w-5 text-pink-600" aria-hidden="true" />
                    Formas de Pagamento
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs text-gray-400">Valores líquidos; cartão já desconta a taxa global de {Number(data.cardFeePercentage ?? 0).toLocaleString("pt-BR")}%. </p>
                  <div className="flex items-center gap-5 rounded-xl bg-gray-50 p-3"><div className="relative h-28 w-28 shrink-0 rounded-full" style={{ background: `conic-gradient(${paymentGradient})` }} aria-label="Gráfico donut das formas de pagamento"><div className="absolute inset-4 flex items-center justify-center rounded-full bg-white text-center"><span className="text-[10px] font-semibold leading-tight text-gray-500">Líquido<br />{formatCurrency(paymentTotal)}</span></div></div><div className="min-w-0 flex-1 space-y-1">{data.formasPagamento.map((p, i) => <div key={`legend-${p.forma}`} className="flex items-center justify-between gap-2 text-xs"><span className="flex min-w-0 items-center gap-2 text-gray-600"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: ["#22c55e", "#3b82f6", "#f59e0b", "#14b8a6", "#a855f7"][i % 5] }} /> <span className="truncate">{PAYMENT_LABELS[p.forma] || p.forma}</span></span><strong className="shrink-0 text-gray-800">{paymentTotal ? Math.round((Number(p.valor) / paymentTotal) * 100) : 0}%</strong></div>)}</div></div>
                  {data.formasPagamento
                    .sort((a, b) => b.valor - a.valor)
                    .map((p, i) => {
                      const pct = Math.round((p.valor / data.receitaBruta) * 100);
                      const color = PAYMENT_COLORS[p.forma] || "bg-gray-500";
                      return (
                        <div key={i} className="space-y-1">
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-medium text-gray-700">
                              {PAYMENT_LABELS[p.forma] || p.forma}
                            </span>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="text-xs">{p.count} pedidos</Badge>
                              <span className="font-semibold text-gray-900">{formatCurrency(p.valor)}</span>
                              <span className="text-xs text-gray-500 w-8 text-right">{pct}%</span>
                            </div>
                          </div>
                          <div className="w-full bg-gray-100 rounded-full h-2">
                            <div className={`h-2 rounded-full ${color} transition-all`}
                              style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                </CardContent>
              </Card>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card className="border-0 shadow-sm">
              <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><Package className="h-5 w-5 text-pink-600" aria-hidden="true" />Produtos mais vendidos</CardTitle></CardHeader>
              <CardContent>
                {!data.produtosMaisVendidos?.length ? <div className="flex h-32 items-center justify-center text-sm text-gray-400">Nenhum produto vendido no período.</div> : (() => {
                  const maxRevenue = Math.max(...data.produtosMaisVendidos.map((product: any) => Number(product.revenue)), 1);
                  return <div className="space-y-3">{data.produtosMaisVendidos.map((product: any, index: number) => <div key={`${product.category}-${product.productName}`} className="space-y-1"><div className="flex items-center justify-between gap-3 text-sm"><div className="min-w-0"><p className="truncate font-medium text-gray-800">{index + 1}. {product.productName}</p><p className="text-xs text-gray-400">{product.category !== "Sem categoria" ? product.category : product.segment} · {product.quantity} un.</p></div><span className="shrink-0 font-semibold text-pink-600">{formatCurrency(product.revenue)}</span></div><div className="h-2 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-pink-500 transition-all" style={{ width: `${Math.max((Number(product.revenue) / maxRevenue) * 100, 3)}%` }} /></div></div>)}</div>;
                })()}
              </CardContent>
            </Card>
            <Card className="border-0 shadow-sm">
              <CardHeader className="pb-2"><CardTitle className="text-base">Categorias e materiais que mais faturaram</CardTitle></CardHeader>
              <CardContent className="space-y-3">{data.categoriasMaisFaturadas?.length ? data.categoriasMaisFaturadas.map((category: any, index: number) => <div key={category.category} className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2"><div><p className="text-sm font-medium text-gray-700">{index + 1}. {category.category}</p><p className="text-xs text-gray-400">{category.segment} · {category.quantity} un.</p></div><span className="font-semibold text-gray-900">{formatCurrency(category.revenue)}</span></div>) : <p className="py-8 text-center text-sm text-gray-400">Sem categorias no período.</p>}</CardContent>
            </Card>
          </div>

          {/* Resumo do Período */}
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Resumo do Período</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-gray-500 text-xs">Período</p>
                  <p className="font-medium">
                    {new Date(data.periodo.inicio).toLocaleDateString("pt-BR")} —{" "}
                    {new Date(data.periodo.fim).toLocaleDateString("pt-BR")}
                  </p>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-gray-500 text-xs">Total de Pedidos</p>
                  <p className="font-bold text-gray-900">{data.totalPedidos}</p>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-gray-500 text-xs">Taxa de Conversão</p>
                  <p className="font-bold text-gray-900">
                    {data.totalPedidos > 0
                      ? Math.round((data.pedidosPagos / data.totalPedidos) * 100)
                      : 0}%
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
    </AdminLayout>
  );
}
