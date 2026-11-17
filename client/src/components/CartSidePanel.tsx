import { useCartDrawer } from "@/contexts/CartDrawerContext";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { useEffect, useState } from "react";
import { X, ShoppingCart, Minus, Plus, Trash2, Package, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DeliveryLocationModal } from "@/components/checkout/DeliveryLocationModal";
import { OrderItemSpecs } from "@/components/OrderItemSpecs";
import { filterShippingOptions } from "@/lib/shipping-option-filter";
import { getShippingPresentation } from "@/lib/shipping-option-presentation";
import { getEffectiveCartWeight } from "@/lib/print-run-weight";
import { buildCartShippingRequest } from "@/lib/cart-shipping-request";
import { getLocalMotoRestrictionReason, DEFAULT_LOCAL_MOTO_LIMITS, parseCustomDimensionsCm, parseCustomDimensionsM, getLocalMotoDimensionMode } from "@/lib/local-delivery-eligibility";
import { toast } from "sonner";

interface CartItem {
  id: number;
  productId: number;
  quantity: number;
  selectedAttributes: string | null;
  customDimensions: string | null;
  priceAtCart: string;
  artFileUrl: string | null;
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
}

function fmt(v: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);
}

export function CartSidePanel() {
  const { isOpen, closeCart } = useCartDrawer();
  const [, setLocation] = useLocation();
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [expandedItems, setExpandedItems] = useState<Set<number>>(new Set());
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

  if (!isOpen) return null;

  const cartItems = items as CartItem[];
  const subtotal = cartItems.reduce((sum, item) => sum + Number(item.priceAtCart) * item.quantity, 0);
  const firstItem = cartItems[0];
  const shippingPrice = firstItem ? Number(firstItem.shippingPrice ?? 0) : 0;
  const shippingLabel = firstItem?.shippingLabel ?? null;
  const total = subtotal + shippingPrice;
  const itemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const distinctItemCount = cartItems.length;
  const [localDeliveryNotice, setLocalDeliveryNotice] = useState<string | null>(null);
  const [routeDistanceKm, setRouteDistanceKm] = useState<number | null>(null);
  const [destinationLocation, setDestinationLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [showDestinationMap, setShowDestinationMap] = useState(false);
  const [destinationAddressInput, setDestinationAddressInput] = useState("");

  useEffect(() => {
    const routeRequest = buildCartShippingRequest(cartItems, String(firstItem?.cepDestino ?? ""), firstItem?.deliveryAddress);
    const hasLocalShipping = Boolean(firstItem && /moto|motoboy|carro|entrega local/i.test(`${firstItem.shippingMethod ?? ""} ${firstItem.shippingLabel ?? ""}`));
    const { weight, width, height, length } = routeRequest;
    const restrictionReason = getLocalMotoRestrictionReason({
      totalWeightKg: weight,
      dimensionsCm: [width, height, length],
      itemCount: distinctItemCount,
      limits: motoLimits,
      items: cartItems.map((item) => ({
        allowMotoExpress: item.allowMotoExpress,
        totalWeightKg: getEffectiveCartWeight(item) * item.quantity,
        dimensionsCm: [parseCustomDimensionsCm(item.customDimensions)?.[0] ?? Number(item.productWidth ?? 0), parseCustomDimensionsCm(item.customDimensions)?.[1] ?? Number(item.productHeight ?? 0), Number(item.productLength ?? 0)],
        dimensionsM: [parseCustomDimensionsM(item.customDimensions)?.[0] ?? Number(item.productWidth ?? 0) / 100, parseCustomDimensionsM(item.customDimensions)?.[1] ?? Number(item.productHeight ?? 0) / 100, Number(item.productLength ?? 0) / 100],
        dimensionMode: getLocalMotoDimensionMode(item.calculationType),
        limits: {
          maxWeightKg: Number(item.motoMaxWeightKg ?? motoLimits.maxWeightKg),
          maxWidthCm: Number(item.motoMaxWidthM ?? (motoLimits.maxWidthCm / 100)) * 100,
          maxHeightCm: Number(item.motoMaxHeightM ?? (motoLimits.maxHeightCm / 100)) * 100,
          maxLengthCm: Number(item.motoMaxLengthM ?? (motoLimits.maxLengthCm / 100)) * 100,
          maxCartItems: Number(item.motoMaxCartItems ?? motoLimits.maxCartItems),
        },
        limitsM: {
          maxWidthM: Number(item.motoMaxWidthM ?? motoLimits.maxWidthCm / 100),
          maxHeightM: Number(item.motoMaxHeightM ?? motoLimits.maxHeightCm / 100),
          maxLengthM: Number(item.motoMaxLengthM ?? motoLimits.maxLengthCm / 100),
        },
      })),
    });
    if (!isOpen || !hasLocalShipping || updateShipping.isPending) return;
    const cep = String(firstItem.cepDestino ?? "").replace(/\D/g, "");
    if (cep.length !== 8) {
      setLocalDeliveryNotice(`${restrictionReason} Escolha Carro ou outra transportadora no checkout.`);
      return;
    }
    let cancelled = false;
    void calculateShipping.mutateAsync({ ...routeRequest, destinationCep: cep, itemCount: distinctItemCount }).then((result: any) => {
      if (cancelled) return;
      if (result.destinationLocation) setDestinationLocation(result.destinationLocation);
      setRouteDistanceKm(Number.isFinite(Number(result.distanceKm)) ? Number(result.distanceKm) : null);
      if (!restrictionReason || !/moto|motoboy/i.test(`${firstItem.shippingMethod ?? ""} ${firstItem.shippingLabel ?? ""}`)) return;
      const quotes = filterShippingOptions((Array.isArray(result) ? result : (result.quotes ?? [])) as any[]);
      const productionDays = Math.max(...cartItems.map((item) => Number(item.prazoHours ?? 0) / 24), 0);
      const car = quotes.find((quote: any) => {
        const presentation = getShippingPresentation(quote, productionDays);
        return presentation.icon === "car" || /carro/i.test(`${quote.name ?? ""} ${quote.company ?? ""}`);
      });
      if (!car) {
        setLocalDeliveryNotice(`${restrictionReason} Escolha Carro ou outra transportadora no checkout.`);
        return;
      }
      const presentation = getShippingPresentation(car, productionDays);
      const label = `${presentation.title}${presentation.deadline ? ` — ${presentation.deadline}` : ""}`;
      void updateShipping.mutateAsync({ shippingMethod: String(car.id), shippingPrice: Number(car.price ?? 0), shippingLabel: label }).then(() => {
        if (cancelled) return;
        setLocalDeliveryNotice(`${restrictionReason} Seu frete foi atualizado automaticamente para Carro.`);
        void utils.cart.getItems.invalidate();
      });
    }).catch(() => {
      if (!cancelled) setLocalDeliveryNotice(`${restrictionReason} Escolha Carro ou outra transportadora no checkout.`);
    });
    return () => { cancelled = true; };
  }, [cartItems, distinctItemCount, firstItem, firstItem?.deliveryAddress, isOpen, itemCount, motoLimits, updateShipping.isPending]);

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

  const handleContinueShopping = () => {
    closeCart();
    setLocation("/catalogo");
  };

  const handleRebuy = () => {
    if (!firstItem) return;
    closeCart();
    setLocation(`/produto/${firstItem.productId}`);
  };

  return (
    <div className="fixed inset-x-0 top-[52px] z-40 flex h-[calc(100dvh-52px)] w-full min-w-0 max-w-none flex-shrink-0 flex-col overflow-hidden overscroll-contain border-t border-gray-200 bg-white shadow-2xl lg:static lg:top-auto lg:z-auto lg:h-screen lg:w-[30%] lg:min-w-[320px] lg:max-w-[420px] lg:border-l lg:border-t-0 lg:shadow-lg">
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
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
                      <span className="mb-1 inline-flex rounded-full bg-pink-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-pink-600">
                        Item {index + 1} de {cartItems.length}
                      </span>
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
                          notes={item.notes}
                          prazoName={item.prazoName}
                          prazoHours={item.prazoHours}
                          formatDeadlineForDisplay
                          urgencyRate={item.urgencyRate}
                          urgencyMultiplier={item.urgencyMultiplier}
                          urgencyUnit={item.urgencyUnit}
                          urgencySurcharge={item.urgencySurcharge}
                          quantity={item.quantity}
                          forecastLabel={item.forecastLabel}
                          shippingLabel={item.shippingLabel}
                          shippingPrice={item.shippingPrice}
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
                        onClick={() => handleUpdateQuantity(item.id, item.quantity - 1)}
                        disabled={item.quantity <= 1 || isUpdating}
                        aria-label={`Diminuir quantidade de ${item.productName}`}
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="w-7 text-center font-semibold text-sm">{item.quantity}</span>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => handleUpdateQuantity(item.id, item.quantity + 1)}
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
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer com totais e checkout */}
      {cartItems.length > 0 && (
        <div className="flex-shrink-0 space-y-3 border-t border-gray-100 bg-white px-5 py-4">
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal ({itemCount} {itemCount === 1 ? "item" : "itens"})</span>
              <span className="font-medium">{fmt(subtotal)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Frete</span>
              <span className={shippingPrice === 0 ? "text-green-600 font-medium" : "font-medium"}>
                {shippingPrice === 0
                  ? shippingLabel ?? "A calcular"
                  : fmt(shippingPrice)}
              </span>
            </div>
            {localDeliveryNotice && (
              <div className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-800" role="status">
                {localDeliveryNotice}
              </div>
            )}
            {routeDistanceKm !== null && destinationLocation && (
              <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                <div className="flex items-center justify-between gap-2"><span>Distância estimada: {routeDistanceKm.toFixed(1).replace('.', ',')} km</span><button type="button" className="font-semibold text-pink-600 hover:underline" onClick={() => setShowDestinationMap(true)}>Abrir mapa para marcar localização</button></div>
                {showDestinationMap && <DeliveryLocationModal
                  open={showDestinationMap}
                  onOpenChange={setShowDestinationMap}
                  addressInput={destinationAddressInput}
                  onAddressInputChange={setDestinationAddressInput}
                  onSearch={() => { const request = buildCartShippingRequest(cartItems, String(firstItem?.cepDestino ?? ""), destinationAddressInput || firstItem?.deliveryAddress); void calculateShipping.mutateAsync({ ...request, itemCount: distinctItemCount }).then((result: any) => { if (result.destinationLocation) setDestinationLocation(result.destinationLocation); setRouteDistanceKm(Number.isFinite(Number(result.distanceKm)) ? Number(result.distanceKm) : null); }).catch(() => {}); }}
                  latitude={destinationLocation.latitude}
                  longitude={destinationLocation.longitude}
                  distanceKm={routeDistanceKm}
                  onPositionChange={(latitude, longitude, address) => { const typedNumber = destinationAddressInput.match(/(?:,|\s|n[ºo]?\.?\s*)?(\d{1,6})(?:\s|$)/i)?.[1] ?? ""; const displayAddress = address ? (address.number ? address.formatted : `${address.formatted}${typedNumber ? `, ${typedNumber}` : ""}`) : destinationAddressInput; if (address) setDestinationAddressInput(displayAddress); const request = buildCartShippingRequest(cartItems, String(firstItem?.cepDestino ?? ""), displayAddress || firstItem?.deliveryAddress); void calculateShipping.mutateAsync({ ...request, destinationLatitude: latitude, destinationLongitude: longitude, itemCount: distinctItemCount }).then((result: any) => { if (result.destinationLocation) setDestinationLocation(result.destinationLocation); setRouteDistanceKm(Number.isFinite(Number(result.distanceKm)) ? Number(result.distanceKm) : null); }).catch(() => {}); }}
                />}
              </div>
            )}
            <div className="flex justify-between font-bold text-base pt-1 border-t border-gray-100">
              <span>Total</span>
              <span className="text-pink-600">{fmt(total)}</span>
            </div>
          </div>
          <button
            onClick={handleCheckout}
            disabled={cartItems.some(item => item.id < 0)}
            className="w-full bg-pink-600 hover:bg-pink-700 active:bg-pink-800 disabled:cursor-not-allowed disabled:opacity-60 text-white font-bold py-3 px-4 rounded-xl transition-colors text-sm"
          >
            {cartItems.some(item => item.id < 0) ? "Adicionando item..." : "Finalizar Pedido →"}
          </button>
          <button
            type="button"
            onClick={handleRebuy}
            className="min-h-10 w-full rounded-full border border-pink-200 bg-white px-3 text-xs font-bold text-pink-700 transition hover:border-pink-400 hover:bg-pink-50"
            aria-label={`Recomprar ${firstItem?.productName ?? "produto"} sem configurações anteriores`}
          >
            Recomprar produto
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
  );
}
