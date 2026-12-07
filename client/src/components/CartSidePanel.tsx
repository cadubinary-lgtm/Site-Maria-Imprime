import { useCartDrawer } from "@/contexts/CartDrawerContext";
import { trpc } from "@/lib/trpc";
import { getCartItemFreeShippingRules } from "@/lib/cart-free-shipping-rules";
import { useLocation } from "wouter";
import { useEffect, useRef, useState } from "react";
import { X, ShoppingCart, Minus, Plus, Trash2, Package, ChevronDown, Info, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OrderItemSpecs } from "@/components/OrderItemSpecs";
import { filterShippingOptions } from "@/lib/shipping-option-filter";
import { getShippingPresentation } from "@/lib/shipping-option-presentation";
import { getEffectiveCartWeight } from "@/lib/print-run-weight";
import { buildCartShippingRequest, getCartItemDimensionsCm } from "@/lib/cart-shipping-request";
import { getLocalMotoRestrictionReason, getLocalDeliveryEligibility, DEFAULT_LOCAL_MOTO_LIMITS, parseCustomDimensionsCm, parseCustomDimensionsM, getLocalMotoDimensionMode, getLocalMotoItemLimits, getLocalMotoItemDimensions } from "@/lib/local-delivery-eligibility";
import { toast } from "sonner";
import { getCartDeliveryForecast, getCartShippingDisplayLabel, getShippingDaysFromLabel } from "@/lib/cart-delivery-summary";
import { CartShippingChangeModal } from "@/components/CartShippingChangeModal";
import { getCartMotoWeightLimit, getNextQuantityShippingWarning, getShippingRuleTooltip } from "@/lib/shipping-category";
import { resolveCartShippingOptions } from "@/lib/cart-shipping-selection";
import { getSavedCartDeliverySnapshot, resolveCartDeliveryCoordinates } from "@/lib/cart-delivery-location";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getFreeShippingProgressTarget } from "../../../shared/free-shipping-rules";
import { deliveryStateFromAddress, getEffectiveFreeShipping, resolvedShippingDistance, type PricedShippingQuote } from "@/lib/effective-free-shipping";

interface CartItem {
  id: number;
  productId: number;
  quantity: number;
  selectedAttributes: string | null;
  customDimensions: string | null;
  priceAtCart: string;
  freeShippingRules?: string | Record<string, unknown> | null;
  freeShippingLocalEnabled?: boolean | number | null;
  freeShippingLocalRules?: string | unknown[] | null;
  freeShippingCarrierEnabled?: boolean | number | null;
  freeShippingCarrierRules?: string | unknown[] | null;
  pixPriceAtCart?: string | null;
  cardPriceAtCart?: string | null;
  artFileUrl: string | null;
  showArtworkUpload?: boolean | null;
  artworkUploadMode?: string | null;
  notes: string | null;
  productName: string;
  productImage: string | null;
  calculationType: string;
  unit: string;
  shippingMethod: string | null;
  shippingPrice: string | null;
  shippingLabel: string | null;
  variationSnapshot: string | null;
  prazoName: string | null;
  prazoHours: number | null;
  urgencyRate: string | null;
  urgencyMultiplier: string | null;
  urgencyUnit: string | null;
  urgencySurcharge: string | null;
  forecastDate: string | null;
  forecastLabel: string | null;
  cepDestino: string | null;
  deliveryAddress?: string | null;
  productWeight?: number | string | null;
  shippingWeight?: number | string | null;
  productWidth?: number | string | null;
  productHeight?: number | string | null;
  productLength?: number | string | null;
  allowMotoExpress?: boolean | null;
  motoMaxWeightKg?: number | string | null;
  motoMaxWidthM?: number | string | null;
  motoMaxHeightM?: number | string | null;
  motoMaxLengthM?: number | string | null;
  motoMaxCartItems?: number | string | null;
  carMaxWeightKg?: number | string | null;
}

function fmt(v: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);
}

export function CartSidePanel() {
  const { isOpen, closeCart } = useCartDrawer();
  const [location, setLocation] = useLocation();
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [expandedItems, setExpandedItems] = useState<Set<number>>(new Set());
  const [newProductInfoItemId, setNewProductInfoItemId] = useState<number | null>(null);
  const [routeDistanceKm, setRouteDistanceKm] = useState<number | null>(null);
  const [isShippingModalOpen, setIsShippingModalOpen] = useState(false);
  const [displayShipping, setDisplayShipping] = useState<{ method: string; price: number; label: string; originalPrice?: number; freeShippingApplied?: boolean; globalFreeShippingApplied?: boolean } | null>(null);
  const autoMotoFallbackRef = useRef(false);
  const utils = trpc.useUtils();

  useEffect(() => {
    if (!isOpen || typeof window === "undefined") return;
    const isMobile = window.matchMedia("(max-width: 1023px)").matches;
    if (!isMobile) return;

    let closedByBrowserBack = false;
    window.history.pushState({ ...(window.history.state ?? {}), cartDrawer: true }, "", window.location.href);
    const handleBrowserBack = () => {
      closedByBrowserBack = true;
      closeCart();
    };
    window.addEventListener("popstate", handleBrowserBack);

    const publicScrollContainer = document.getElementById("public-site-scroll-container");
    const previousBodyOverflow = document.body.style.overflow;
    const previousContainerOverflow = publicScrollContainer?.style.overflow ?? "";
    document.body.style.overflow = "hidden";
    if (publicScrollContainer) publicScrollContainer.style.overflow = "hidden";

    return () => {
      window.removeEventListener("popstate", handleBrowserBack);
      if (!closedByBrowserBack && window.history.state?.cartDrawer) window.history.back();
      document.body.style.overflow = previousBodyOverflow;
      if (publicScrollContainer) publicScrollContainer.style.overflow = previousContainerOverflow;
    };
  }, [isOpen, closeCart]);

  const { data: items = [], isLoading } = trpc.cart.getItems.useQuery(undefined, {
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });
  const { data: motoLimits = DEFAULT_LOCAL_MOTO_LIMITS } = trpc.logistics.settings.getMotoLimits.useQuery();
  const { data: publicPaymentSettings } = trpc.payment.getPublicSettings.useQuery();
  const acceptsCard = publicPaymentSettings?.cardEnabled === true;

  const updateQty = trpc.cart.updateQuantity.useMutation({
    onSuccess: () => {
      void utils.cart.getItems.invalidate();
      void utils.cart.getCount.invalidate();
    },
  });

  const removeItem = trpc.cart.removeItem.useMutation({
    onSuccess: () => {
      void utils.cart.getItems.invalidate();
      void utils.cart.getCount.invalidate();
      toast.success("Produto removido do carrinho.", { id: "cart-item-removed", duration: 3500 });
    },
  });

  const calculateShipping = trpc.logistics.shipping.calculate.useMutation();
  const updateShipping = trpc.cart.updateShipping.useMutation();

  const cartItems = items as CartItem[];
  const subtotal = cartItems.reduce((sum, item) => sum + Number(item.priceAtCart) * item.quantity, 0);
  const pixSubtotal = cartItems.reduce((sum, item) => sum + Number(item.pixPriceAtCart ?? item.priceAtCart) * item.quantity, 0);
  const cardSubtotal = cartItems.reduce((sum, item) => sum + Number(item.cardPriceAtCart ?? item.priceAtCart) * item.quantity, 0);
  const firstItem = cartItems[0];
  const savedDeliveryState = deliveryStateFromAddress(firstItem?.deliveryAddress, getSavedCartDeliverySnapshot().state);
  const [chargeQuotes, setChargeQuotes] = useState<PricedShippingQuote[]>([]);
  const shippingLabel = displayShipping?.label ?? firstItem?.shippingLabel ?? null;
  const shippingMethod = displayShipping?.method ?? firstItem?.shippingMethod ?? null;
  const shippingFreeShipping = getEffectiveFreeShipping({
    quote: { id: shippingMethod, price: displayShipping?.price ?? Number(firstItem?.shippingPrice ?? 0), originalPrice: displayShipping?.originalPrice, freeShippingApplied: displayShipping?.freeShippingApplied, globalFreeShippingApplied: displayShipping?.globalFreeShippingApplied },
    quotes: chargeQuotes,
    allProductsGlobalFreeShippingEligible: cartItems.every(item => (item as any).globalFreeShippingEligible !== false),
    ruleValues: cartItems.map(item => getCartItemFreeShippingRules(item)),
    subtotal: acceptsCard ? subtotal : pixSubtotal,
    weightKg: buildCartShippingRequest(cartItems, String(firstItem?.cepDestino ?? ""), firstItem?.deliveryAddress).weight,
    distanceKm: routeDistanceKm,
    state: savedDeliveryState,
    shippingMethod,
    shippingLabel,
  });
  const originalShippingPrice = shippingFreeShipping.originalPrice;
  const shippingPrice = shippingFreeShipping.price;
  const total = subtotal + shippingPrice;
  const pixTotal = pixSubtotal + shippingPrice;
  const cardTotal = cardSubtotal + shippingPrice;
  const itemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const totalShippingWeightKg = buildCartShippingRequest(cartItems, String(firstItem?.cepDestino ?? ""), firstItem?.deliveryAddress).weight;
  const motoWeightLimitKg = getCartMotoWeightLimit(cartItems, motoLimits);
  const motoWeightRemainingKg = Math.max(0, motoWeightLimitKg - totalShippingWeightKg);
  const motoWeightProgress = motoWeightLimitKg > 0 ? Math.min(100, (totalShippingWeightKg / motoWeightLimitKg) * 100) : 0;
  const freeShippingProgress = getFreeShippingProgressTarget(
    cartItems.map(item => getCartItemFreeShippingRules(item)),
    acceptsCard ? subtotal : pixSubtotal,
    totalShippingWeightKg,
    routeDistanceKm,
    savedDeliveryState,
  );
  const deliveryForecast = getCartDeliveryForecast(cartItems, getShippingDaysFromLabel(shippingLabel, firstItem?.forecastLabel), shippingMethod, shippingLabel);
  const shippingRuleTooltip = getShippingRuleTooltip(cartItems, shippingMethod, shippingLabel);

  useEffect(() => {
    const routeRequest = buildCartShippingRequest(cartItems, String(firstItem?.cepDestino ?? ""), firstItem?.deliveryAddress);
    const currentShippingText = `${firstItem?.shippingMethod ?? ""} ${firstItem?.shippingLabel ?? ""}`;
    const hasShipping = Boolean(firstItem && firstItem.shippingMethod && !/retirada|pickup/i.test(currentShippingText));
    const { weight, width, height, length } = routeRequest;
    const restrictionReason = getLocalMotoRestrictionReason({
      totalWeightKg: weight,
      dimensionsCm: [width, height, length],
      itemCount,
      limits: motoLimits,
      items: cartItems.map((item) => ({
        allowMotoExpress: item.allowMotoExpress,
        totalWeightKg: getEffectiveCartWeight(item) * item.quantity,
        carMaxWeightKg: Number(item.carMaxWeightKg ?? 0),
          ...getLocalMotoItemDimensions(item),
        // Os limites da MOTO pertencem ao produto. Não usar somente o
        // fallback global aqui: isso mantinha MOTO elegível (e o preço antigo)
        // quando o peso consolidado já ultrapassava, por exemplo, 5 kg.
        ...getLocalMotoItemLimits(item, motoLimits),
        quantity: item.quantity,
      })),
    });
    if (!isOpen || !hasShipping) return;
    const cep = String(firstItem.cepDestino ?? "").replace(/\D/g, "");
    if (cep.length !== 8) {
      return;
    }
    let cancelled = false;
    void (async () => {
      const activeCoordinates = await resolveCartDeliveryCoordinates();
      if (cancelled) return;
      const destinationState = savedDeliveryState.trim().toUpperCase();
      const result: any = await calculateShipping.mutateAsync({
        ...routeRequest,
        destinationCep: cep,
        itemCount,
        subtotal: cartItems.reduce((sum, item) => sum + Number(item.priceAtCart ?? 0) * Number(item.quantity ?? 1), 0),
        destinationState: destinationState.length === 2 ? destinationState : undefined,
        productFreeShippingRules: cartItems.map((item) => getCartItemFreeShippingRules(item)),
        allProductsGlobalFreeShippingEligible: cartItems.every((item) => (item as any).globalFreeShippingEligible !== false),
        destinationLatitude: activeCoordinates?.latitude,
        destinationLongitude: activeCoordinates?.longitude,
      });
      if (cancelled) return;
      setRouteDistanceKm(resolvedShippingDistance(result.distanceKm));
      const rawQuotes = filterShippingOptions((Array.isArray(result) ? result : (result.quotes ?? [])) as any[]);
      setChargeQuotes(rawQuotes);
      const productionDays = Math.max(...cartItems.map((item) => Number(item.prazoHours ?? 0) / 24), 0);
      const eligibility = getLocalDeliveryEligibility({
        totalWeightKg: weight,
        dimensionsCm: [width, height, length],
        itemCount,
        limits: motoLimits,
        items: cartItems.map((item) => ({
          allowMotoExpress: item.allowMotoExpress,
          totalWeightKg: getEffectiveCartWeight(item) * item.quantity,
          carMaxWeightKg: Number(item.carMaxWeightKg ?? 0),
          ...getLocalMotoItemDimensions(item),
          quantity: item.quantity,
          ...getLocalMotoItemLimits(item, motoLimits),
        })),
      });
      const { quotes, selected } = resolveCartShippingOptions(rawQuotes, eligibility, productionDays);
      if (!selected) return;
      const currentIsMoto = /moto|motoboy/i.test(currentShippingText);
      const currentIsCar = /carro/i.test(currentShippingText);
      const currentIsPickup = /retirada|pickup/i.test(currentShippingText);
      // Compatibilidade da regra anterior: !restrictionReason && currentIsCar
      // agora é coberta pelo recálculo completo, que também restaura Carro → Moto.
      if (currentIsPickup) return;
      // O antigo recálculo usava: const matchingQuote = quotes.find(...).
      // A seleção abaixo substitui esse caminho para permitir rebaixamento.
      const currentIsLocal = /moto|motoboy|carro|entrega local/i.test(currentShippingText);
      const presentation = getShippingPresentation(selected as any, productionDays);
      const label = `${presentation.title}${presentation.deadline ? ` — ${presentation.deadline}` : ""}`;
      const selectedMethod = String(selected.id);
      const selectedPrice = Number(selected.price ?? 0);
      setDisplayShipping({ method: selectedMethod, price: selectedPrice, label, originalPrice: Number((selected as any).originalPrice ?? selectedPrice), freeShippingApplied: (selected as any).freeShippingApplied, globalFreeShippingApplied: (selected as any).globalFreeShippingApplied });
      if (firstItem.shippingMethod === selectedMethod && Number(firstItem.shippingPrice ?? 0) === selectedPrice && firstItem.shippingLabel === label) return;
      void updateShipping.mutateAsync({ shippingMethod: selectedMethod, shippingPrice: selectedPrice, shippingLabel: label }).then(() => {
        if (cancelled) return;
        autoMotoFallbackRef.current = Boolean(restrictionReason && currentIsMoto);
        void utils.cart.getItems.invalidate();
      });
    })().catch(() => undefined);
    return () => { cancelled = true; };
  }, [cartItems, firstItem, firstItem?.deliveryAddress, isOpen, itemCount, motoLimits]);

  if (!isOpen) return null;

  const handleUpdateQuantity = async (id: number, qty: number) => {
    if (qty < 1) return;
    setUpdatingId(id);
    try {
      await updateQty.mutateAsync({ id, quantity: qty });
    } catch {
      toast.error("Não foi possível atualizar a quantidade. Tente novamente.", { id: "cart-quantity-error" });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRemove = async (id: number) => {
    setUpdatingId(id);
    try {
      await removeItem.mutateAsync({ id });
    } catch {
      toast.error("Não foi possível remover o produto. Tente novamente.", { id: "cart-remove-error" });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCheckout = () => {
    closeCart();
    setLocation("/checkout");
  };

  const handleChangeShipping = () => {
    setIsShippingModalOpen(true);
  };

  const handleContinueShopping = () => {
    closeCart();
    setLocation("/catalogo");
  };

  const handleRebuy = (item: CartItem) => {
    closeCart();
    setLocation(`/produto/${item.productId}?recomprar=1&t=${Date.now()}`);
  };

  return (
    <>
    <div className="fixed inset-x-0 top-[52px] z-40 flex h-[calc(100dvh-52px)] w-full min-w-0 max-w-none flex-shrink-0 flex-col overflow-x-hidden overflow-y-auto overscroll-contain border-t border-gray-200 bg-white shadow-2xl transition-transform duration-300 ease-out animate-in slide-in-from-right lg:animate-none lg:static lg:top-auto lg:z-auto lg:h-screen lg:w-[30%] lg:min-w-[320px] lg:max-w-[420px] lg:overflow-hidden lg:border-l lg:border-t-0 lg:shadow-lg">
      {/* Header */}
      <div className="flex flex-shrink-0 items-center justify-between border-b border-gray-100 bg-white px-5 py-4">
        <div className="flex items-center gap-2">
          <ShoppingCart className="w-5 h-5 text-pink-500" />
          <h2 className="font-bold text-gray-900">Meu Carrinho</h2>
          {itemCount > 0 && (
            <span className="bg-pink-100 text-pink-600 text-xs font-bold px-2 py-0.5 rounded-full">
              {itemCount} {itemCount === 1 ? "item" : "itens"}
            </span>
          )}
        </div>
        <button
          onClick={closeCart}
          className="p-2 hover:bg-gray-100 rounded-lg transition text-gray-500"
          title="Fechar carrinho"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Items */}
      <div className="flex-none overflow-visible overscroll-contain px-4 py-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-6 h-6 border-2 border-pink-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : cartItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <ShoppingCart className="w-12 h-12 text-gray-200 mb-3" />
            <p className="text-gray-500 font-medium">Seu carrinho está vazio</p>
            <p className="text-sm text-gray-400 mt-1">Adicione produtos para continuar</p>
            <button
              onClick={handleContinueShopping}
              className="mt-4 text-sm text-pink-600 hover:text-pink-700 font-medium underline"
            >
              Continuar comprando
            </button>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {cartItems.map((item, index) => {
              const isPendingSync = item.id < 0;
              const isUpdating = updatingId === item.id || isPendingSync;
              const subtotalItem = Number(item.priceAtCart) * item.quantity;
              const isExpanded = expandedItems.has(item.id);
              const toggleExpand = () => setExpandedItems(prev => {
                const next = new Set(prev);
                if (next.has(item.id)) next.delete(item.id);
                else next.add(item.id);
                return next;
              });
              return (
                <div key={`cart-item-${item.id}-${item.productId}-${index}`} className="py-4">
                  {/* Produto: imagem + nome */}
                  <div className="flex gap-3 mb-3">
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0">
                      {item.productImage ? (
                        <img
                          src={item.productImage}
                          alt={item.productName}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-400">
                          <Package className="w-6 h-6" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="mb-1.5 pr-1 flex items-center justify-between gap-2">
                        <span className="inline-flex rounded-full bg-pink-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-pink-600">
                          Item {index + 1} de {cartItems.length}
                        </span>
                        <div className="flex shrink-0 items-center gap-x-2.5">
                          <button
                            type="button"
                            onClick={() => { closeCart(); setLocation(`/produto/${item.productId}?editCartItemId=${item.id}&t=${Date.now()}`); }}
                            className="inline-flex items-center gap-1 text-xs font-medium text-pink-600 hover:text-pink-700"
                            aria-label={`Editar ${item.productName}`}
                          >
                            <Pencil className="h-3.5 w-3.5" /> Editar item
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRebuy(item)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-pink-600 hover:text-pink-700"
                            aria-label={`Adicionar novo produto baseado em ${item.productName}`}
                          >
                            <span className="text-sm leading-none">+</span> Novo produto
                          </button>
                          <Tooltip
                            open={newProductInfoItemId === item.id}
                            onOpenChange={(open) => setNewProductInfoItemId(open ? item.id : null)}
                          >
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                onClick={() => setNewProductInfoItemId((current) => current === item.id ? null : item.id)}
                                className="inline-flex rounded-full text-gray-400 transition-colors hover:text-pink-600 focus-visible:text-pink-600"
                                aria-label="Sobre adicionar um novo produto"
                              >
                                <Info className="h-3.5 w-3.5" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent side="top" className="max-w-[280px] text-center">
                              Clique aqui para adicionar outra unidade deste mesmo produto com novas configurações.
                            </TooltipContent>
                          </Tooltip>
                        </div>
                      </div>
                      <button
                        onClick={toggleExpand}
                        className="flex items-center gap-1 w-full text-left"
                      >
                        <p className="font-semibold text-gray-900 text-sm leading-tight flex-1">{item.productName}</p>
                        <ChevronDown className={`w-4 h-4 text-gray-400 flex-shrink-0 transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`} />
                      </button>
                      <p className="text-xs text-gray-500 mt-0.5">{fmt(Number(item.priceAtCart))} / {item.unit}</p>
                    </div>
                  </div>

                  {/* Especificações detalhadas — recolhidas por padrão */}
                  {isExpanded && (
                    <div className="mb-3 min-h-0">
                      <div className="pt-1 text-xs">
                        <OrderItemSpecs
                          customDimensions={item.customDimensions}
                          variationSnapshot={item.variationSnapshot}
                          selectedAttributes={item.selectedAttributes}
                          artFileUrl={item.artFileUrl}
                          showArtworkUpload={item.showArtworkUpload} artworkUploadMode={item.artworkUploadMode}
                          notes={item.notes}
                          prazoName={item.prazoName}
                          prazoHours={item.prazoHours}
                          formatDeadlineForDisplay
                          urgencyRate={item.urgencyRate}
                          urgencyMultiplier={item.urgencyMultiplier}
                          urgencyUnit={item.urgencyUnit}
                          urgencySurcharge={item.urgencySurcharge}
                          quantity={item.quantity}
                          deliveryAddress={item.deliveryAddress}
                        />
                      </div>
                    </div>
                  )}

                  {/* Quantidade + subtotal + remover */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => handleUpdateQuantity(item.id, Math.max(1, Number(item.quantity) - 1))}
                        disabled={Number(item.quantity) <= 1 || isUpdating}
                        aria-label={`Diminuir quantidade de ${item.productName}`}
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="w-7 text-center font-semibold text-sm">{item.quantity}</span>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => handleUpdateQuantity(item.id, Number(item.quantity) + 1)}
                        disabled={isUpdating}
                        aria-label={`Aumentar quantidade de ${item.productName}`}
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-pink-600 text-sm">{fmt(subtotalItem)}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-red-400 hover:text-red-600 hover:bg-red-50"
                        onClick={() => handleRemove(item.id)}
                        disabled={isUpdating}
                        aria-label={`Remover ${item.productName} do carrinho`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  {getNextQuantityShippingWarning(cartItems, item.id, motoLimits, shippingMethod, shippingLabel) && (
                    <p className="mt-2 rounded-md bg-amber-50 px-2 py-1 text-[11px] leading-snug text-amber-700">
                      {getNextQuantityShippingWarning(cartItems, item.id, motoLimits, shippingMethod, shippingLabel)}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer com totais e checkout */}
      {cartItems.length > 0 && (
        <div className="flex-shrink-0 space-y-3 border-t border-gray-100 bg-white px-5 py-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5" aria-label="Peso total e limite da entrega via MOTO">
            <div className="flex items-center justify-between gap-3 text-xs text-slate-600">
              <span className="font-medium">Peso total no carrinho</span>
              <span className="font-semibold text-slate-800">{totalShippingWeightKg.toFixed(2).replace(".", ",")} kg</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
              <div className={`h-full rounded-full transition-all ${totalShippingWeightKg > motoWeightLimitKg ? "bg-amber-500" : "bg-pink-500"}`} style={{ width: `${motoWeightProgress}%` }} />
            </div>
            <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
              {totalShippingWeightKg > motoWeightLimitKg
                ? `A MOTO foi ultrapassada em ${(totalShippingWeightKg - motoWeightLimitKg).toFixed(2).replace(".", ",")} kg.`
                : `Faltam ${motoWeightRemainingKg.toFixed(2).replace(".", ",")} kg para o limite de ${motoWeightLimitKg.toFixed(2).replace(".", ",")} kg da MOTO.`}
            </p>
          </div>
          {freeShippingProgress && (
            <div className="rounded-lg border border-emerald-100 bg-emerald-50/70 px-3 py-2.5" aria-label="Progresso para frete grátis">
              <div className="flex items-center justify-between gap-3 text-xs text-emerald-800">
                <span className="font-medium">Progresso para frete grátis</span>
                <span className="font-semibold">{Math.round(freeShippingProgress.progress)}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-emerald-100" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(freeShippingProgress.progress)}>
                <div className="h-full rounded-full bg-emerald-500 transition-all duration-500" style={{ width: `${freeShippingProgress.progress}%` }} />
              </div>
              <p className="mt-1.5 text-[11px] leading-snug text-emerald-700">
                {freeShippingProgress.reached
                  ? "Você já atingiu o valor para concorrer ao frete grátis."
                  : `Faltam ${fmt(freeShippingProgress.remaining)} para atingir ${fmt(freeShippingProgress.target)}.`}
              </p>
            </div>
          )}
          <div className="space-y-2 text-sm">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal ({itemCount} {itemCount === 1 ? "item" : "itens"})</span>
                <span className="font-medium">{fmt(acceptsCard ? subtotal : pixSubtotal)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              {/* <span>Frete: {getCartShippingDisplayLabel(firstItem?.shippingMethod, shippingLabel)}</span> mantém o contrato estrutural legado. */}
              <span className="inline-flex items-center gap-1">Frete: {getCartShippingDisplayLabel(shippingMethod, shippingLabel)} <Tooltip><TooltipTrigger asChild><button type="button" className="inline-flex rounded-full" aria-label="Ver regra do frete"><Info className="h-3.5 w-3.5 text-gray-400" /></button></TooltipTrigger><TooltipContent side="top" className="max-w-[280px]">{shippingRuleTooltip}</TooltipContent></Tooltip></span>
              <span className={shippingPrice <= 0 ? "text-green-600 font-medium" : "font-medium"}>
                {shippingFreeShipping.eligible && originalShippingPrice > 0 ? <><span className="mr-2 text-gray-400 line-through">{fmt(originalShippingPrice)}</span><span className="font-semibold text-emerald-600">Frete Grátis</span></> : shippingPrice < 0 ? `Desconto de ${fmt(Math.abs(shippingPrice))}` : shippingPrice === 0 ? "Grátis" : fmt(shippingPrice)}
              </span>
            </div>
            {deliveryForecast && (
              <div className="border-t border-gray-100 pt-2 text-gray-700">
                <div className="flex justify-between gap-3">
                  <span>Previsão de entrega</span>
                  <span className="text-right font-medium">{deliveryForecast.label.replace("Previsão de entrega: ", "")}</span>
                </div>
                {deliveryForecast.note && <p className="mt-1 text-right text-[11px] text-gray-400">{deliveryForecast.note}</p>}
              </div>
            )}
            <div className="border-t border-gray-100 pt-2">
              <div className="flex justify-between font-bold text-base">
                <span>Total no PIX (à vista)</span>
                <span className="text-green-600">{fmt(pixTotal)}</span>
              </div>
              {acceptsCard && <div className="mt-1 flex justify-between text-sm text-gray-600">
                <span>ou {fmt(cardTotal)} no Cartão</span>
              </div>}
            </div>
          </div>
          <button
            type="button"
            onClick={handleChangeShipping}
            className="w-full rounded-lg border border-[#e6007e] bg-white px-3 py-2 text-xs font-semibold text-[#e6007e] transition hover:bg-[#e6007e]/5 active:scale-[0.99]"
          >
            Alterar forma de envio
          </button>
          <button
            onClick={handleCheckout}
            disabled={cartItems.some(item => item.id < 0)}
            className="w-full bg-pink-600 hover:bg-pink-700 active:bg-pink-800 disabled:cursor-not-allowed disabled:opacity-60 text-white font-bold py-3 px-4 rounded-xl transition-colors text-sm"
          >
            {cartItems.some(item => item.id < 0) ? "Adicionando item..." : "Finalizar Pedido →"}
          </button>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleContinueShopping}
              className="min-h-10 rounded-full border border-pink-200 bg-white px-3 text-xs font-bold text-pink-700 transition hover:border-pink-400 hover:bg-pink-50"
            >
              Continuar comprando
            </button>
            <button
              type="button"
              onClick={() => {
                closeCart();
                setLocation("/carrinho");
              }}
              className="min-h-10 rounded-full border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
            >
              Ver carrinho completo
            </button>
          </div>
        </div>
      )}
    </div>
    <CartShippingChangeModal open={isShippingModalOpen} onOpenChange={setIsShippingModalOpen} items={cartItems} motoLimits={motoLimits} />
    </>
  );
}
