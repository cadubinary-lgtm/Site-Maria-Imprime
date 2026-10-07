import SellerLayout from "@/components/seller/SellerLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { trpc } from "@/lib/trpc";
import { useChunkedUpload } from "@/hooks/useChunkedUpload";
import { Check, ChevronDown, Clock3, FileUp, Image as ImageIcon, ListFilter, Ruler, Search, ShoppingBag, Truck, UserPlus } from "lucide-react";
import { getProductPaymentPrices } from "@/lib/productPrice";
import { getProductionDeadlineSurcharge } from "@/lib/production-deadline-pricing";
import { generateInitialState, processRules } from "@/lib/attributes-engine";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";

type Client = { id: number; name: string; email?: string | null; phone?: string | null; whatsapp?: string | null };
type Product = { id: number; name: string; isActive?: boolean; imageUrl?: string | null; pixPrice?: string | number | null; cardPrice?: string | number | null; resellerPrice?: string | number | null; price?: string | number | null; pricePerM2?: string | number | null; pixPricePerM2?: string | number | null; cardPricePerM2?: string | number | null; resellerPricePerM2?: string | number | null; calculationType?: string | null; cardDescription?: string | null; productionDays?: number | null; minWidth?: string | number | null; maxWidth?: string | number | null; minHeight?: string | number | null; maxHeight?: string | number | null; requiresAreaCalculation?: boolean; allowPickup?: boolean; allowMotoExpress?: boolean };
type Segment = { id: number; name: string };
type DeliveryOption = { id: number | string; name?: string; label?: string; price?: string | number | null; pricePerM2?: string | number | null; type?: string; daysToDeliver?: number | null; deliveryDays?: number | null };
type ProductAttribute = { attributeId: number; isRequired?: boolean; attribute?: { name?: string }; values: Array<{ id: number; value: string; priceModifier?: string | number | null }> };
const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const number = (value: unknown) => Number(value ?? 0) || 0;

export default function SellerSales() {
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();
  const { data: products = [], isLoading: loadingProducts } = trpc.products.getAll.useQuery();
  const { data: segments = [], isLoading: loadingSegments } = trpc.productSegments.getAllSegments.useQuery();
  const [selectedSegmentId, setSelectedSegmentId] = useState<number | null>(null);
  const { data: segmentProducts = [], isLoading: loadingSegmentProducts } = trpc.productSegments.getProductsBySegment.useQuery(selectedSegmentId ?? 0, { enabled: selectedSegmentId !== null });
  const { data: clients = [] } = trpc.sellers.seller.clients.useQuery();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [productSearch, setProductSearch] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [selectedOptions, setSelectedOptions] = useState<Record<number, number>>({});
  const [selectedAttributes, setSelectedAttributes] = useState<Record<number, { valueIds: number[] }>>({});
  const [clientSearch, setClientSearch] = useState("");
  const [clientId, setClientId] = useState("");
  const [paymentPlan, setPaymentPlan] = useState<"integral" | "sinal_50">("integral");
  const [clientDialog, setClientDialog] = useState(false);
  const [newClient, setNewClient] = useState({ name: "", email: "", phone: "", cpfCnpj: "" });
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [productionDays, setProductionDays] = useState(5);
  const [selectedDelivery, setSelectedDelivery] = useState<DeliveryOption | null>(null);
  const [artFile, setArtFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { state: uploadState, upload } = useChunkedUpload();

  const { data: variationTypes = [] } = trpc.variations.getByProduct.useQuery({ productId: selectedProduct?.id ?? 0 }, { enabled: Boolean(selectedProduct?.id) });
  const { data: productAttributes = [] } = trpc.attributes.getProductAttributes.useQuery(selectedProduct?.id ?? 0, { enabled: Boolean(selectedProduct?.id) });
  const { data: productRules = [] } = trpc.attributes.getProductRules.useQuery(selectedProduct?.id ?? 0, { enabled: Boolean(selectedProduct?.id) });
  const { data: deliveryOptions = [] } = trpc.deliveryOptions.getByProduct.useQuery({ productId: selectedProduct?.id ?? 0 }, { enabled: Boolean(selectedProduct?.id) });
  const createOrder = trpc.sellers.seller.createOrder.useMutation();
  const createClient = trpc.sellers.seller.createClient.useMutation();

  const catalogProducts = useMemo(() => {
    const source = (selectedSegmentId === null ? products : segmentProducts) as Product[];
    const term = productSearch.trim().toLocaleLowerCase();
    return source.filter(product => product.isActive !== false && (!term || product.name.toLocaleLowerCase().includes(term)));
  }, [products, segmentProducts, selectedSegmentId, productSearch]);
  const filteredClients = useMemo(() => {
    const term = clientSearch.trim().toLocaleLowerCase();
    if (!term) return (clients as Client[]).slice(0, 8);
    return (clients as Client[]).filter(client => [client.name, client.email, client.phone, client.whatsapp].some(value => value?.toLocaleLowerCase().includes(term))).slice(0, 8);
  }, [clients, clientSearch]);
  const attributeState = useMemo(() => {
    const attributes = productAttributes as ProductAttribute[];
    const selectedValues = new Map<number, number>();
    Object.entries(selectedAttributes).forEach(([attributeId, selected]) => selectedValues.set(Number(attributeId), selected.valueIds[0]));
    return processRules(productRules as any[], selectedValues, generateInitialState(attributes.map(attribute => attribute.attributeId)));
  }, [productAttributes, productRules, selectedAttributes]);
  const visibleProductAttributes = useMemo(() => (productAttributes as ProductAttribute[]).filter(attribute => attributeState[attribute.attributeId]?.visible !== false), [productAttributes, attributeState]);
  const rawArea = number(width) * number(height);
  const billedArea = Math.max(rawArea, 1);
  const deadlineSurcharge = getProductionDeadlineSurcharge({ rate: selectedDelivery?.pricePerM2, calculationType: selectedProduct?.calculationType, billedArea: rawArea > 0 ? billedArea : 0, linearMeters: number(width) });
  const productPrice = useMemo(() => {
    if (!selectedProduct) return 0;
    const base = getProductPaymentPrices(selectedProduct as any, "final").pix.value;
    const isM2 = selectedProduct.calculationType === "m2";
    const isLinear = selectedProduct.calculationType === "metro_linear";
    let totalPrice = isM2 ? base * billedArea : isLinear ? base * Math.max(number(width), 1) : base;
    (variationTypes as any[]).forEach(type => {
      const option = (type.options ?? type.variationOptions ?? []).find((item: any) => item.id === selectedOptions[type.id]);
      if (!option) return;
      const modifier = number(option.priceModifier ?? option.price);
      if (isLinear) totalPrice += modifier;
      else if (option.calculationType === "m2") totalPrice += modifier * billedArea;
      else if (option.calculationType === "linear") totalPrice += modifier * Math.max(number(width) / 100, 1);
      else totalPrice += modifier;
    });
    (productAttributes as ProductAttribute[]).forEach(attribute => {
      const value = attribute.values.find(item => item.id === selectedAttributes[attribute.attributeId]?.valueIds[0]);
      totalPrice += number(value?.priceModifier);
    });
    if (selectedDelivery) totalPrice += deadlineSurcharge;
    return Math.max(0, totalPrice);
  }, [selectedProduct, variationTypes, selectedOptions, productAttributes, selectedAttributes, selectedDelivery, deadlineSurcharge, width, billedArea]);
  const deliverySurcharge = number(selectedDelivery?.price);
  const unitPrice = productPrice;
  const total = unitPrice * quantity + deliverySurcharge;
  const signal = total / 2;
  const selectedClient = (clients as Client[]).find(client => String(client.id) === clientId);
  const catalogLoading = loadingProducts || (selectedSegmentId !== null && loadingSegmentProducts);
  const dimensionsRequired = Boolean(selectedProduct?.minWidth || selectedProduct?.minHeight || selectedProduct?.requiresAreaCalculation);
  const requiredVariationsComplete = (variationTypes as any[]).filter(type => type.isRequired !== false).every(type => Boolean(selectedOptions[type.id]));
  const requiredAttributesComplete = visibleProductAttributes.filter(attribute => attribute.isRequired).every(attribute => Boolean(selectedAttributes[attribute.attributeId]));
  const configurationComplete = Boolean(selectedProduct && clientId && artFile && selectedDelivery && productionDays > 0 && requiredVariationsComplete && requiredAttributesComplete && (!dimensionsRequired || (number(width) > 0 && number(height) > 0)));

  const chooseSegment = (segmentId: number | null) => { setSelectedSegmentId(segmentId); setSelectedProduct(null); setProductSearch(""); setSelectedOptions({}); setSelectedAttributes({}); setSelectedDelivery(null); setArtFile(null); };
  const chooseProduct = (product: Product) => {
    setSelectedProduct(product); setSelectedOptions({}); setSelectedAttributes({}); setQuantity(1); setSelectedDelivery(null); setArtFile(null);
    setWidth(""); setHeight(""); setProductionDays(number(product.productionDays) || 5);
  };
  const acceptFile = (file?: File) => { if (file) setArtFile(file); };

  const createQuickClient = async () => {
    if (!newClient.name.trim()) return toast.error("Informe o nome do cliente.");
    try {
      const created = await createClient.mutateAsync(newClient);
      await utils.sellers.seller.clients.invalidate();
      setClientId(String((created as any).id ?? (created as any).insertId)); setClientSearch(newClient.name); setClientDialog(false);
      setNewClient({ name: "", email: "", phone: "", cpfCnpj: "" }); toast.success("Cliente cadastrado e associado à venda.");
    } catch (error: any) { toast.error(error?.message ?? "Não foi possível cadastrar o cliente."); }
  };

  const finalizeSale = async () => {
    if (!selectedProduct) return toast.error("Selecione um produto.");
    if (!clientId) return toast.error("Associe um cliente antes de fechar a venda.");
    if (!artFile) return toast.error("Envie a arte do cliente antes de fechar a venda.");
    if (!selectedDelivery) return toast.error("Escolha uma opção de entrega.");
    if (dimensionsRequired && (number(width) <= 0 || number(height) <= 0)) return toast.error("Informe largura e altura em metros.");
    try {
      const uploaded = await upload(artFile, { context: "seller-sale", productId: String(selectedProduct.id) });
      const specifications = JSON.stringify({ origem: "Venda de balcão", segmento: selectedSegmentId ? (segments as Segment[]).find(segment => segment.id === selectedSegmentId)?.name : undefined, medidas: { largura: width || null, altura: height || null, unidade: "m" }, prazoProducaoDias: productionDays, entrega: { id: selectedDelivery.id, nome: selectedDelivery.name ?? selectedDelivery.label, valor: deliverySurcharge }, arte: { nome: artFile.name, url: uploaded.url, key: uploaded.key }, variacoes: (variationTypes as any[]).map(type => { const option = (type.options ?? type.variationOptions ?? []).find((item: any) => item.id === selectedOptions[type.id]); return option ? { type: type.name, option: option.name } : null; }).filter(Boolean), atributos: (productAttributes as ProductAttribute[]).map(attribute => { const value = attribute.values.find(item => item.id === selectedAttributes[attribute.attributeId]?.valueIds[0]); return value ? { type: attribute.attribute?.name, option: value.value } : null; }).filter(Boolean) });
      const result = await createOrder.mutateAsync({ clientId: Number(clientId), paymentPlan, paymentMethod: paymentPlan === "sinal_50" ? "sinal_50" : "pix", items: [{ productId: selectedProduct.id, productName: selectedProduct.name, quantity, unitPrice, totalPrice: unitPrice * quantity, specifications }], discountAmount: 0, shippingPrice: deliverySurcharge, notes: paymentPlan === "sinal_50" ? `Sinal de 50%: ${money(signal)}. Saldo na entrega: ${money(signal)}.` : undefined });
      await Promise.all([utils.sellers.seller.orders.invalidate(), utils.sellers.seller.summary.invalidate(), utils.sellers.seller.commissions.invalidate()]);
      toast.success(paymentPlan === "sinal_50" ? "Venda criada aguardando confirmação do sinal." : "Venda criada e liberada para análise.", { description: result.orderNumber }); navigate("/vendedor/pedidos");
    } catch (error: any) { toast.error(error?.message ?? "Não foi possível fechar a venda."); }
  };

  return <SellerLayout title="Vendas" description="Venda rápida de balcão com o mesmo catálogo da loja online.">
    <div className="space-y-6">
      <Card className="border-pink-100 bg-gradient-to-r from-white to-pink-50/60 shadow-sm"><CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-end"><div className="flex-1 space-y-2"><Label>Associar Cliente</Label><div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><Input value={clientSearch} onChange={event => { setClientSearch(event.target.value); if (!event.target.value) setClientId(""); }} placeholder="Nome, e-mail, telefone ou CPF/CNPJ" className="pl-9" />{clientSearch && !clientId && <div className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-xl border bg-white p-1 shadow-xl">{filteredClients.map(client => <button type="button" key={client.id} onClick={() => { setClientId(String(client.id)); setClientSearch(client.name); }} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-pink-50"><span className="font-medium">{client.name}</span><span className="text-xs text-slate-400">{client.email ?? client.phone ?? ""}</span></button>)}{filteredClients.length === 0 && <p className="p-3 text-sm text-slate-500">Nenhum cliente encontrado.</p>}</div>}</div>{selectedClient && <p className="text-xs text-emerald-700"><Check className="mr-1 inline h-3.5 w-3.5" />{selectedClient.name} associado</p>}</div><Button variant="outline" className="h-10 border-pink-200 text-pink-700 hover:bg-pink-50" onClick={() => setClientDialog(true)}><UserPlus className="mr-2 h-4 w-4" />Cadastrar Cliente</Button></CardContent></Card>

      <div className="grid gap-6 xl:grid-cols-[220px_minmax(520px,2.25fr)_minmax(360px,0.9fr)_300px]">
        <Card className="h-fit"><CardHeader className="pb-3"><CardTitle className="text-base">Segmentos</CardTitle><CardDescription>Filtre o catálogo por categoria.</CardDescription></CardHeader><CardContent className="space-y-2 p-3"><Button type="button" variant={selectedSegmentId === null ? "default" : "outline"} className={`w-full justify-start ${selectedSegmentId === null ? "bg-pink-600 hover:bg-pink-700" : ""}`} onClick={() => chooseSegment(null)}>Todos os segmentos</Button>{loadingSegments ? <p className="px-2 py-3 text-xs text-slate-500">Carregando segmentos...</p> : (segments as Segment[]).map(segment => <Button key={segment.id} type="button" variant="outline" className={`w-full justify-start ${selectedSegmentId === segment.id ? "border-pink-500 bg-pink-50 text-pink-700" : ""}`} onClick={() => chooseSegment(segment.id)}>{segment.name}</Button>)}</CardContent></Card>

        <Card className="min-w-0"><CardHeader className="pb-3"><CardTitle>Catálogo rápido</CardTitle><CardDescription>Escolha um produto para abrir o configurador de balcão.</CardDescription><div className="relative pt-2"><Search className="absolute left-3 top-4 h-4 w-4 text-slate-400" /><Input value={productSearch} onChange={event => setProductSearch(event.target.value)} placeholder="Buscar produto..." className="pl-9" aria-label="Buscar produto no catálogo" /></div><p className="text-xs font-medium text-pink-600">{catalogLoading ? "Carregando produtos..." : `${catalogProducts.length} produto(s) encontrado(s)`}</p></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{catalogLoading ? <p className="text-sm text-slate-500">Carregando produtos...</p> : catalogProducts.length === 0 ? <div className="col-span-full rounded-xl bg-pink-50 p-4 text-sm text-pink-700">Nenhum produto encontrado para esse segmento e busca.</div> : catalogProducts.map(product => <button type="button" key={product.id} onClick={() => chooseProduct(product)} className={`group rounded-2xl border p-3 text-left transition-all hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-md ${selectedProduct?.id === product.id ? "border-pink-500 bg-pink-50 ring-2 ring-pink-100" : "border-slate-200 bg-white"}`}><div className="flex h-28 items-center justify-center overflow-hidden rounded-xl bg-slate-100">{product.imageUrl ? <img src={product.imageUrl} alt="" className="h-full w-full object-cover" /> : <ImageIcon className="h-8 w-8 text-slate-300" />}</div><p className="mt-3 font-semibold text-slate-800">{product.name}</p><p className="mt-1 text-sm text-pink-700">A partir de {getProductPaymentPrices(product as any, "final").pix.label}</p><p className="mt-1 text-xs text-slate-500">{product.cardDescription ?? "Configuração personalizada"}</p></button>)}</CardContent></Card>

        <Card className="min-h-[420px]"><CardHeader><CardTitle>{selectedProduct ? selectedProduct.name : "Configurador"}</CardTitle><CardDescription>{selectedProduct ? "Configure como na loja online e veja o preço atualizado." : "Selecione um produto no catálogo para começar."}</CardDescription></CardHeader><CardContent className="space-y-3">{selectedProduct ? <><div className="overflow-hidden rounded-2xl border border-pink-100 bg-gradient-to-r from-pink-50 to-white"><div className="flex items-center gap-3 p-3">{selectedProduct.imageUrl ? <img src={selectedProduct.imageUrl} alt="" className="h-16 w-20 rounded-xl object-cover" /> : <div className="flex h-16 w-20 items-center justify-center rounded-xl bg-white"><ImageIcon className="h-7 w-7 text-slate-300" /></div>}<div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-pink-600">Configure seu produto</p><p className="truncate text-sm font-semibold text-slate-800">{selectedProduct.name}</p></div></div></div><div className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-slate-500">Preço reativo</p><p className="mt-1 text-2xl font-bold text-slate-900">{money(total)}</p><p className="text-xs text-slate-500">{money(unitPrice)} por unidade × {quantity}{deliverySurcharge ? ` + ${money(deliverySurcharge)} entrega` : ""}</p></div><details open className="group rounded-xl border border-slate-200"><summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-pink-500 text-[10px] font-bold text-white">1</span><ListFilter className="h-4 w-4 text-pink-600" />Variações do produto<ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" /></summary><div className="grid gap-2 border-t p-3">{(variationTypes as any[]).map(type => <div key={type.id}><p className="mb-1 text-xs font-semibold text-slate-600">{type.name}</p>{(type.options ?? type.variationOptions ?? []).map((option: any) => <label key={option.id} className={`mb-1 flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-sm ${selectedOptions[type.id] === option.id ? "border-pink-300 bg-pink-50" : "border-slate-100"}`}><span>{option.name}</span><input type="radio" name={`variation-${type.id}`} checked={selectedOptions[type.id] === option.id} onChange={() => setSelectedOptions(current => ({ ...current, [type.id]: option.id }))} /></label>)}</div>)}</div></details><>{visibleProductAttributes.map(attribute => <details open key={attribute.attributeId} className="group rounded-xl border border-slate-200"><summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold"><ListFilter className="h-4 w-4 text-pink-600" />{attribute.attribute?.name ?? "Opções adicionais"}<ChevronDown className="ml-auto h-4 w-4 transition-transform group-open:rotate-180" /></summary><div className="grid gap-2 border-t p-3">{attribute.values.map(value => <button type="button" key={value.id} onClick={() => setSelectedAttributes(current => ({ ...current, [attribute.attributeId]: { valueIds: [value.id] } }))} className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-sm ${selectedAttributes[attribute.attributeId]?.valueIds[0] === value.id ? "border-pink-300 bg-pink-50" : "border-slate-100"}`}><span>{value.value}</span><span className="text-xs text-slate-500">{number(value.priceModifier) ? `+ ${money(number(value.priceModifier))}` : "Incluso"}</span></button>)}</div></details>)}</><details className="group rounded-xl border border-slate-200" open><summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold"><Ruler className="h-4 w-4 text-pink-600" />Medidas (metros)<ChevronDown className="ml-auto h-4 w-4 transition-transform group-open:rotate-180" /></summary><div className="grid grid-cols-2 gap-2 border-t p-3"><div><Label htmlFor="seller-width">Largura</Label><Input id="seller-width" type="number" min="0" step="0.01" value={width} onChange={event => setWidth(event.target.value)} placeholder={selectedProduct.minWidth ? `Mín. ${selectedProduct.minWidth}` : "0,00"} /></div><div><Label htmlFor="seller-height">Altura</Label><Input id="seller-height" type="number" min="0" step="0.01" value={height} onChange={event => setHeight(event.target.value)} placeholder={selectedProduct.minHeight ? `Mín. ${selectedProduct.minHeight}` : "0,00"} /></div><p className="col-span-2 text-[11px] text-slate-500">{dimensionsRequired ? "Obrigatório para este produto." : "Informe se a arte tiver medida personalizada."}</p></div></details><details className="group rounded-xl border border-slate-200"><summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold"><FileUp className="h-4 w-4 text-pink-600" />Enviar Arquivo{artFile && <span className="truncate text-xs font-normal text-emerald-700">— {artFile.name}</span>}<ChevronDown className="ml-auto h-4 w-4 transition-transform group-open:rotate-180" /></summary><div className="border-t p-3"><input ref={fileInputRef} type="file" className="hidden" accept=".pdf,.ai,.cdr,.psd,.eps,.jpg,.jpeg,.png,.tiff,.tif,.svg" onChange={event => acceptFile(event.target.files?.[0])} /><button type="button" onClick={() => fileInputRef.current?.click()} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); acceptFile(event.dataTransfer.files?.[0]); }} className="flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-pink-300 bg-pink-50/50 px-3 py-5 text-center text-sm hover:bg-pink-50"><FileUp className="mb-2 h-6 w-6 text-pink-600" /><span>{artFile ? "Trocar arquivo" : "Arraste a arte ou clique para enviar"}</span><span className="mt-1 text-xs text-slate-500">PDF, AI, CDR, PSD, EPS, JPG ou PNG</span></button>{uploadState.isUploading && <p className="mt-2 text-xs text-pink-700">Enviando arte: {uploadState.progress}%</p>}</div></details><details className="group rounded-xl border border-slate-200" open><summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold"><Clock3 className="h-4 w-4 text-pink-600" />Prazo de produção<ChevronDown className="ml-auto h-4 w-4 transition-transform group-open:rotate-180" /></summary><div className="border-t p-3"><Label htmlFor="seller-production-days">Dias úteis</Label><select id="seller-production-days" value={productionDays} onChange={event => { const days = Number(event.target.value); setProductionDays(days); const option = (deliveryOptions as DeliveryOption[]).find(item => Number(item.daysToDeliver ?? item.deliveryDays) === days); if (option) setSelectedDelivery(option); }} className="mt-1 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm">{(deliveryOptions as DeliveryOption[]).length > 0 ? (deliveryOptions as DeliveryOption[]).map(option => <option key={option.id} value={option.daysToDeliver ?? option.deliveryDays ?? 5}>{option.name ?? option.label ?? `${option.daysToDeliver ?? option.deliveryDays ?? 5} dias úteis`}</option>) : <option value={number(selectedProduct.productionDays) || 5}>{number(selectedProduct.productionDays) || 5} dias úteis — padrão do produto</option>}</select><p className="mt-1 text-[11px] text-slate-500">Prazo aplicado à ficha de produção.</p></div></details><details className="group rounded-xl border border-slate-200" open><summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold"><Truck className="h-4 w-4 text-pink-600" />Opções de Entrega<ChevronDown className="ml-auto h-4 w-4 transition-transform group-open:rotate-180" /></summary><div className="grid gap-2 border-t p-3">{(deliveryOptions as DeliveryOption[]).length > 0 ? (deliveryOptions as DeliveryOption[]).map(option => <button type="button" key={option.id} onClick={() => setSelectedDelivery(option)} className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-sm ${selectedDelivery?.id === option.id ? "border-pink-300 bg-pink-50" : "border-slate-100"}`}><span>{option.name ?? option.label ?? option.type ?? "Entrega"}</span><span className="text-xs text-slate-500">{number(option.price) ? money(number(option.price)) : "Grátis"}</span></button>) : <button type="button" onClick={() => setSelectedDelivery({ id: "retirada", name: "Retirada na gráfica", price: 0 })} className={`rounded-lg border px-3 py-2 text-left text-sm ${selectedDelivery?.id === "retirada" ? "border-pink-300 bg-pink-50" : "border-slate-100"}`}>Retirada na gráfica — Grátis</button>}</div></details><div className="space-y-2"><Label htmlFor="seller-quantity">Quantidade</Label><Input id="seller-quantity" type="number" min={1} value={quantity} onChange={event => setQuantity(Math.max(1, Number(event.target.value) || 1))} /></div></> : <div className="flex h-64 flex-col items-center justify-center text-center text-slate-400"><ShoppingBag className="mb-3 h-10 w-10" /><p>Selecione um produto no catálogo para começar.</p></div>}</CardContent></Card>

        <Card className="h-fit border-slate-200 shadow-sm"><CardHeader><CardTitle>Fechar venda</CardTitle><CardDescription>O pedido fica vinculado a {selectedClient?.name ?? "um cliente"}.</CardDescription></CardHeader><CardContent className="space-y-4"><div className="space-y-2"><Label>Forma de pagamento</Label><div className="grid gap-2"><button type="button" onClick={() => setPaymentPlan("integral")} className={`rounded-xl border p-3 text-left text-sm ${paymentPlan === "integral" ? "border-pink-500 bg-pink-50" : "border-slate-200"}`}><span className="font-semibold">Pagamento total</span><span className="block text-xs text-slate-500">Libera após registrar a venda</span></button><button type="button" onClick={() => setPaymentPlan("sinal_50")} className={`rounded-xl border p-3 text-left text-sm ${paymentPlan === "sinal_50" ? "border-pink-500 bg-pink-50" : "border-slate-200"}`}><span className="font-semibold">Sinal de 50%</span><span className="block text-xs text-slate-500">{money(signal)} agora · {money(signal)} na entrega</span></button></div></div><div className="border-t pt-4"><div className="flex justify-between text-sm text-slate-500"><span>Total</span><span>{money(total)}</span></div>{paymentPlan === "sinal_50" && <div className="mt-2 flex justify-between text-sm font-medium text-amber-700"><span>A confirmar no caixa</span><span>{money(signal)}</span></div>}</div><Button className="w-full bg-pink-600 hover:bg-pink-700" disabled={!configurationComplete || createOrder.isPending || uploadState.isUploading} onClick={finalizeSale}>{uploadState.isUploading ? `Enviando arte ${uploadState.progress}%` : createOrder.isPending ? "Registrando..." : "Fechar venda"}</Button>{selectedProduct && !configurationComplete && <p className="text-center text-xs text-amber-700">Preencha cliente, medidas quando exigidas, arquivo e entrega para liberar a venda.</p>}<Button variant="ghost" className="w-full" onClick={() => navigate("/vendedor/pedidos")}>Ver minhas vendas</Button></CardContent></Card>
      </div>
    </div>

    <Dialog open={clientDialog} onOpenChange={setClientDialog}><DialogContent><DialogHeader><DialogTitle>Cadastrar cliente rapidamente</DialogTitle></DialogHeader><div className="grid gap-4 py-2"><div className="space-y-2"><Label>Nome completo</Label><Input value={newClient.name} onChange={event => setNewClient({ ...newClient, name: event.target.value })} /></div><div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label>E-mail</Label><Input type="email" value={newClient.email} onChange={event => setNewClient({ ...newClient, email: event.target.value })} /></div><div className="space-y-2"><Label>Telefone</Label><Input value={newClient.phone} onChange={event => setNewClient({ ...newClient, phone: event.target.value })} /></div></div><div className="space-y-2"><Label>CPF/CNPJ</Label><Input value={newClient.cpfCnpj} onChange={event => setNewClient({ ...newClient, cpfCnpj: event.target.value })} /></div></div><DialogFooter><Button variant="outline" onClick={() => setClientDialog(false)}>Cancelar</Button><Button className="bg-pink-600 hover:bg-pink-700" disabled={createClient.isPending} onClick={createQuickClient}>{createClient.isPending ? "Salvando..." : "Cadastrar e associar"}</Button></DialogFooter></DialogContent></Dialog>
  </SellerLayout>;
}
