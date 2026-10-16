import { useState } from "react";
import { Link } from "wouter";
import { CircleAlert, ImageIcon, Package, Plus, Tag, Wallet } from "lucide-react";
import AdminLayout from "@/components/AdminLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { getProductDashboardMetrics } from "@/lib/product-dashboard-metrics";
import { readDashboardFilter, writeDashboardFilter } from "@/lib/dashboard-filter-url";

export default function AdminProductsDashboard() {
  const { data: products = [], isLoading } = trpc.products.getAll.useQuery();
  const { data: segments = [] } = trpc.segments.getAll.useQuery();
  const metrics = getProductDashboardMetrics(products as any[]);
  const [selectedCard, setSelectedCard] = useState<"all" | "withImage" | "withoutImage" | "payment" | "review">(() => readDashboardFilter(["all", "withImage", "withoutImage", "payment", "review"] as const, "all"));

  const cards = [
    { key: "all" as const, label: "Produtos cadastrados", value: metrics.total, detail: "Itens disponíveis no catálogo", icon: Package, tone: "text-pink-600" },
    { key: "withImage" as const, label: "Com imagem", value: metrics.withImage, detail: "Capa ou galeria configurada", icon: ImageIcon, tone: "text-blue-600" },
    { key: "withoutImage" as const, label: "Sem imagem", value: metrics.withoutImage, detail: "Precisam de atenção visual", icon: ImageIcon, tone: "text-amber-600" },
    { key: "payment" as const, label: "Pix e cartão configurados", value: metrics.withPaymentPrices, detail: "Preços prontos para o checkout", icon: Wallet, tone: "text-emerald-600" },
    { key: "review" as const, label: "Revisar cadastro", value: metrics.needsReview, detail: "Falta imagem ou preço de pagamento", icon: CircleAlert, tone: "text-rose-600" },
  ];
  const filteredProducts = (products as any[]).filter((product) => {
    const hasImage = Boolean(product.imageUrl) || (product.galleryUrls?.length ?? 0) > 0;
    const hasPayment = Number(product.pixPrice ?? product.pixPricePerM2 ?? product.price ?? product.pricePerM2 ?? 0) > 0 && Number(product.cardPrice ?? product.cardPricePerM2 ?? product.price ?? product.pricePerM2 ?? 0) > 0;
    if (selectedCard === "withImage") return hasImage;
    if (selectedCard === "withoutImage") return !hasImage;
    if (selectedCard === "payment") return hasPayment;
    if (selectedCard === "review") return !hasImage || !hasPayment;
    return true;
  });
  const recentProducts = filteredProducts.slice(0, 5);

  return (
    <AdminLayout>
      <div className="space-y-6 admin-visual-system">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h1 className="text-2xl font-bold text-gray-900">Dashboard de Produtos</h1><p className="mt-0.5 text-sm text-gray-500">Acompanhe a qualidade e a configuração do catálogo.</p></div>
          <div className="flex gap-2"><Link href="/admin/produtos"><Button variant="outline">Ver todos</Button></Link><Link href="/admin/novo-produto"><Button className="bg-pink-600 text-white hover:bg-pink-700"><Plus className="mr-2 h-4 w-4" />Novo produto</Button></Link></div>
        </div>

        <section aria-label="Indicadores de qualidade do catálogo" aria-busy={isLoading} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {cards.map((card) => { const Icon = card.icon; const active = selectedCard === card.key; return <button key={card.label} type="button" onClick={() => { const next = active && card.key !== "all" ? "all" : card.key; setSelectedCard(next); writeDashboardFilter(next); }} aria-pressed={active} className="w-full cursor-pointer rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300"><Card className={`transition-all hover:-translate-y-0.5 hover:shadow-md ${active ? "border-pink-300 bg-pink-50 ring-1 ring-pink-200" : ""}`}><CardContent className="p-4"><p className={`text-2xl font-bold leading-none ${card.tone}`} aria-live="polite">{isLoading ? "—" : card.value}</p><div className="mt-2 flex items-center gap-2"><Icon className={`h-4 w-4 ${card.tone}`} aria-hidden="true" /><p className="text-xs font-medium text-gray-500">{card.label}</p></div><p className="mt-1 text-xs text-gray-400">{card.detail}</p></CardContent></Card></button>; })}
        </section>

        <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
          <Card><CardHeader><div className="flex items-start justify-between gap-3"><div><CardTitle className="text-base">Produtos recentes</CardTitle><CardDescription>Mostrando {recentProducts.length} de {filteredProducts.length} produtos filtrados.</CardDescription></div><Button type="button" variant="outline" size="sm" onClick={() => { setSelectedCard("all"); writeDashboardFilter(null); }} disabled={selectedCard === "all"}>Limpar filtro</Button></div></CardHeader><CardContent>
            {isLoading ? <p className="text-sm text-gray-400" role="status">Carregando catálogo...</p> : recentProducts.length > 0 ? <ul className="space-y-2" aria-label="Produtos recentes">{recentProducts.map((product) => <li key={product.id}><Link href="/admin/produtos" className="flex items-center gap-3 rounded-lg border border-gray-100 p-2.5 transition-colors hover:border-pink-200 hover:bg-pink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300"><div className="h-10 w-10 overflow-hidden rounded-md bg-gray-100">{product.imageUrl ? <img src={product.imageUrl} alt="" className="h-full w-full object-cover" /> : <Package className="m-3 h-4 w-4 text-gray-400" aria-hidden="true" />}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-gray-800">{product.name}</p><p className="text-xs text-gray-400">Abrir catálogo para editar</p></div></Link></li>)}</ul> : <p className="text-sm text-gray-400">Nenhum produto cadastrado.</p>}
          </CardContent></Card>
          <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Tag className="h-4 w-4 text-pink-600" />Segmentos do catálogo</CardTitle><CardDescription>Organização disponível para classificar produtos.</CardDescription></CardHeader><CardContent><p className="text-3xl font-bold text-pink-600">{segments.length}</p><p className="mt-1 text-sm text-gray-500">segmento(s) cadastrado(s)</p><Link href="/admin/segmentos"><Button variant="outline" className="mt-4 w-full">Gerenciar segmentos</Button></Link></CardContent></Card>
        </div>
      </div>
    </AdminLayout>
  );
}
