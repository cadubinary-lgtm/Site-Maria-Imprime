import { useMemo, useState } from "react";
import { Check, GripVertical, Loader2, PackageOpen, Plus, Search, Star, X } from "lucide-react";
import { toast } from "sonner";
import { DndContext, closestCenter, DragEndEvent, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy, arrayMove } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import AdminLayout from "@/components/AdminLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";

const MAX_FEATURED_PRODUCTS = 12;

function SortableFeaturedCard({ product, index, isSaving, onRemove }: { product: any; index: number; isSaving: boolean; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: product.id });
  const image = productImage(product);
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.55 : 1,
    zIndex: isDragging ? 10 : undefined,
  };

  return (
    <article ref={setNodeRef} style={style} className="flex items-center gap-3 rounded-2xl border border-pink-100 bg-pink-50/40 p-3 transition-shadow hover:shadow-sm">
      <button type="button" {...attributes} {...listeners} className="flex shrink-0 cursor-grab items-center justify-center rounded-md p-1 text-slate-400 hover:bg-white hover:text-pink-600 active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300" title="Arrastar para reordenar" aria-label={`Reordenar produto ${product.name}`}>
        <GripVertical className="h-5 w-5" aria-hidden="true" />
      </button>
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-pink-600 text-xs font-bold text-white">{index + 1}</span>
      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white ring-1 ring-pink-100">{image ? <img src={image} alt="" className="h-full w-full object-cover" /> : <PackageOpen className="h-6 w-6 text-slate-300" aria-hidden="true" />}</div>
      <div className="min-w-0 flex-1"><h3 className="truncate font-semibold text-slate-900">{product.name}</h3><p className="truncate text-xs text-slate-500">{product.segment || "Sem segmento"}</p></div>
      <Button type="button" variant="ghost" size="icon" disabled={isSaving} onClick={onRemove} aria-label={`Retirar ${product.name} dos destaques`} className="shrink-0 text-slate-500 hover:bg-white hover:text-red-600"><X className="h-4 w-4" /></Button>
    </article>
  );
}

function productImage(product: any): string | null {
  if (typeof product.imageUrl === "string" && product.imageUrl.trim()) return product.imageUrl;
  try {
    const gallery = JSON.parse(product.galleryUrls || "[]");
    return Array.isArray(gallery) && typeof gallery[0] === "string" ? gallery[0] : null;
  } catch {
    return null;
  }
}

export default function AdminFeaturedProducts() {
  const [search, setSearch] = useState("");
  const [localFeaturedOrder, setLocalFeaturedOrder] = useState<number[] | null>(null);
  const utils = trpc.useUtils();
  const { data: products = [], isLoading } = trpc.products.getAll.useQuery(undefined, { staleTime: 30_000 });
  const setFeatured = trpc.admin.setProductFeatured.useMutation();
  const reorderFeatured = trpc.admin.reorderFeaturedProducts.useMutation();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const selectedProducts = useMemo(
    () => [...(products as any[])]
      .filter((product) => Boolean(product.isFeatured))
      .sort((a, b) => (Number(a.featuredPosition || 0) - Number(b.featuredPosition || 0)) || (a.id - b.id)),
    [products],
  );
  const orderedSelectedProducts = useMemo(() => {
    if (!localFeaturedOrder) return selectedProducts;
    const byId = new Map(selectedProducts.map((product) => [product.id, product]));
    const ordered = localFeaturedOrder.map((id) => byId.get(id)).filter(Boolean);
    return [...ordered, ...selectedProducts.filter((product) => !localFeaturedOrder.includes(product.id))];
  }, [localFeaturedOrder, selectedProducts]);
  const availableProducts = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase("pt-BR");
    return [...(products as any[])]
      .filter((product) => !product.isFeatured)
      .filter((product) => !normalized || `${product.name} ${product.segment || ""}`.toLocaleLowerCase("pt-BR").includes(normalized))
      .sort((a, b) => String(a.name).localeCompare(String(b.name), "pt-BR"));
  }, [products, search]);

  const changeFeatured = async (productId: number, isFeatured: boolean) => {
    try {
      await setFeatured.mutateAsync({ id: productId, isFeatured });
      await utils.products.getAll.invalidate();
      toast.success(isFeatured ? "Produto adicionado aos destaques" : "Produto retirado dos destaques", {
        description: isFeatured ? "Ele já aparece na seção Produtos em destaque da página inicial." : "A alteração foi salva e não afeta o cadastro do produto.",
        position: "top-right",
      });
    } catch (error) {
      toast.error("Não foi possível atualizar os destaques", {
        description: error instanceof Error ? error.message : "Tente novamente.",
        position: "top-right",
      });
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || reorderFeatured.isPending) return;
    const oldIndex = orderedSelectedProducts.findIndex((product) => product.id === active.id);
    const newIndex = orderedSelectedProducts.findIndex((product) => product.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const reordered = arrayMove(orderedSelectedProducts, oldIndex, newIndex);
    setLocalFeaturedOrder(reordered.map((product) => product.id));
    try {
      await reorderFeatured.mutateAsync({ productIds: reordered.map((product) => product.id) });
      await utils.products.getAll.invalidate();
      toast.success("Ordem dos destaques atualizada", {
        description: "A nova posição já foi salva e será usada na página inicial.",
        position: "top-right",
      });
    } catch (error) {
      setLocalFeaturedOrder(null);
      toast.error("Não foi possível alterar a posição", {
        description: error instanceof Error ? error.message : "Tente novamente.",
        position: "top-right",
      });
    }
  };

  const isSaving = setFeatured.isPending || reorderFeatured.isPending;
  const atLimit = selectedProducts.length >= MAX_FEATURED_PRODUCTS;

  return (
    <AdminLayout>
      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <section className="flex flex-col gap-4 rounded-2xl border border-pink-100 bg-gradient-to-r from-white to-pink-50 p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-4">
            <div className="rounded-2xl bg-pink-100 p-3 text-pink-600"><Star className="h-7 w-7" aria-hidden="true" /></div>
            <div>
              <p className="text-sm font-semibold text-pink-600">Produtos</p>
              <h1 className="text-2xl font-bold text-slate-900">Produtos em destaque</h1>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">Escolha até 12 produtos para aparecerem na seção de destaque da página inicial. Arraste pelo ícone para definir a ordem de exibição.</p>
            </div>
          </div>
          <div className="rounded-xl border border-pink-100 bg-white px-5 py-3 text-center shadow-sm">
            <p className="text-xs font-medium text-slate-500">Produtos selecionados</p>
            <p className="text-2xl font-bold text-pink-600">{selectedProducts.length}<span className="text-base text-slate-400">/{MAX_FEATURED_PRODUCTS}</span></p>
          </div>
        </section>

        <Card>
          <CardHeader>
              <CardTitle>Exibidos na página inicial</CardTitle>
              <CardDescription>Arraste pelo ícone ou use o teclado para reordenar. A alteração é salva imediatamente e não remove o produto do catálogo.</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? <div className="flex min-h-32 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-pink-600" /></div> : selectedProducts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center"><Star className="mx-auto h-8 w-8 text-pink-500" /><h2 className="mt-3 font-bold text-slate-900">Nenhum destaque selecionado</h2><p className="mt-1 text-sm text-slate-600">Use a lista abaixo para escolher os produtos da página inicial.</p></div>
            ) : (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={(event) => void handleDragEnd(event)}>
                <SortableContext items={orderedSelectedProducts.map((product) => product.id)} strategy={verticalListSortingStrategy}>
                  <div className="space-y-3">
                    {orderedSelectedProducts.map((product, index) => <SortableFeaturedCard key={product.id} product={product} index={index} isSaving={isSaving} onRemove={() => void changeFeatured(product.id, false)} />)}
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><CardTitle>Adicionar produtos</CardTitle><CardDescription>Somente produtos ativos podem ser escolhidos para a vitrine.</CardDescription></div><div className="relative w-full sm:max-w-xs"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar produto..." className="pl-9" aria-label="Buscar produto para adicionar aos destaques" /></div></div>
          </CardHeader>
          <CardContent>
            {availableProducts.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center"><PackageOpen className="mx-auto h-8 w-8 text-slate-400" /><h2 className="mt-3 font-bold text-slate-900">Nenhum produto disponível</h2><p className="mt-1 text-sm text-slate-600">{search ? "Tente outro termo de busca." : atLimit ? "O limite de 12 destaques já foi atingido." : "Cadastre ou ative produtos para adicioná-los aqui."}</p></div> : <div className="space-y-2">{availableProducts.map((product) => { const image = productImage(product); return <article key={product.id} className={`flex items-center gap-3 rounded-xl border p-3 transition ${product.isActive ? "border-slate-200 bg-white" : "border-slate-100 bg-slate-50 opacity-70"}`}><div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100">{image ? <img src={image} alt="" className="h-full w-full object-cover" /> : <PackageOpen className="h-5 w-5 text-slate-300" aria-hidden="true" />}</div><div className="min-w-0 flex-1"><h3 className="truncate font-semibold text-slate-900">{product.name}</h3><p className="truncate text-xs text-slate-500">{product.segment || "Sem segmento"}{!product.isActive ? " · Inativo" : ""}</p></div><Button type="button" size="sm" disabled={!product.isActive || atLimit || isSaving} onClick={() => void changeFeatured(product.id, true)} className="shrink-0 bg-pink-600 hover:bg-pink-700"><Plus className="mr-1.5 h-4 w-4" />Adicionar</Button></article>; })}</div>}
            {atLimit && <p className="mt-4 flex items-center gap-2 text-xs font-medium text-amber-700"><Check className="h-4 w-4" aria-hidden="true" />Limite de {MAX_FEATURED_PRODUCTS} produtos atingido. Retire um produto para adicionar outro.</p>}
          </CardContent>
        </Card>
      </main>
    </AdminLayout>
  );
}

export { MAX_FEATURED_PRODUCTS };
