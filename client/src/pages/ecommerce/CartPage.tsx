import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { useCustomerAuth } from "@/contexts/CustomerAuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  ArrowLeft,
  Package,
  AlertCircle,
  FileImage,
  Link as LinkIcon,
  MapPin,
  Info,
  Pencil,
} from "lucide-react";
import { toast } from "sonner";
import { OrderItemSpecs } from "@/components/OrderItemSpecs";
import { filterShippingOptions } from "@/lib/shipping-option-filter";
import { getShippingPresentation } from "@/lib/shipping-option-presentation";
import { getEffectiveCartWeight } from "@/lib/print-run-weight";
import { buildCartShippingRequest, getCartItemDimensionsCm } from "@/lib/cart-shipping-request";
import { getLocalMotoRestrictionReason, getLocalDeliveryEligibility, DEFAULT_LOCAL_MOTO_LIMITS, parseCustomDimensionsCm, parseCustomDimensionsM, getLocalMotoDimensionMode, getLocalMotoItemLimits } from "@/lib/local-delivery-eligibility";
import { DeliveryLocationModal } from "@/components/checkout/DeliveryLocationModal";
import { DeliveryAddressModal } from "@/components/checkout/DeliveryAddressModal";
import { DeliveryQuickFields } from "@/components/checkout/DeliveryQuickFields";
import type { ReverseGeocodedLocation } from "@/lib/reverse-geocoding";
import { geocodeAddress, geocodeAddressCascade } from "@/lib/reverse-geocoding";
import { DEFAULT_DELIVERY_MAP_LOCATION } from "@/lib/delivery-map-defaults";
import { formatDeliveryAddressLabel } from "@/lib/delivery-address";
import { getCartDeliveryForecast, getCartShippingDisplayLabel, getShippingDaysFromLabel } from "@/lib/cart-delivery-summary";
import { getNextQuantityShippingWarning, getShippingRuleTooltip } from "@/lib/shipping-category";
import { resolveCartShippingOptions } from "@/lib/cart-shipping-selection";
import { getSavedCartDeliveryCoordinates, getSavedCartDeliverySnapshot, resolveCartDeliveryCoordinates } from "@/lib/cart-delivery-location";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface CartItem {
  id: number;
  userId: number;
  productId: number;
  quantity: number;
  selectedAttributes: string | null;
  customDimensions: string | null;
  priceAtCart: string;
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

function formatCurrency(value: number | string) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(value));
}

function parseAttributes(json: string | null): Record<string, string> {
  if (!json) return {};
  try {
    return JSON.parse(json);
  } catch {
    return {};
  }
}

function parseVariations(json: string | null): Array<{name: string; value: string}> {
  if (!json) return [];
  try { return JSON.parse(json); } catch { return []; }
}

function CartItemCard({
  item,
  onUpdateQuantity,
  onRemove,
  isUpdating,
  isRecalculating,
  quantityWarning,
  onEdit,
  itemPosition,
  totalItems,
  onRebuy,
}: {
  item: CartItem;
  onUpdateQuantity: (id: number, qty: number) => void;
  onRemove: (id: number) => void;
  isUpdating: boolean;
  isRecalculating: boolean;
  quantityWarning: string | null;
  onEdit: (item: CartItem) => void;
  itemPosition: number;
  totalItems: number;
  onRebuy: (item: CartItem) => void;
}) {
  const subtotal = Number(item.priceAtCart) * item.quantity;
  const isPickupShipping = /retirar|retirada|pickup/i.test(`${item.shippingMethod ?? ""} ${item.shippingLabel ?? ""}`);
  const [isNewProductInfoOpen, setIsNewProductInfoOpen] = useState(false);

  return (
    <div className="flex gap-3 lg:gap-4 py-3 lg:py-4 flex-col sm:flex-row">
      {/* Imagem */}
      <div className="w-20 h-20 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0 mx-auto sm:mx-0">
        {item.productImage ? (
          <img
            src={item.productImage}
            alt={item.productName}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-400">
            <Package className="h-8 w-8" />
          </div>
        )}
      </div>

      {/* Detalhes */}
      <div className="flex-1 min-w-0 text-center sm:text-left">
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="inline-flex rounded-full bg-pink-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-pink-600">
            Item {itemPosition} de {totalItems}
          </span>
          <div className="flex shrink-0 items-center gap-x-2.5">
            <button type="button" onClick={() => onEdit(item)} className="inline-flex items-center gap-1 text-xs font-medium text-pink-600 hover:text-pink-700" aria-label={`Editar ${item.productName}`}>
              <Pencil className="h-3.5 w-3.5" /> Editar item
            </button>
            <button type="button" onClick={() => onRebuy(item)} className="inline-flex items-center gap-1 text-xs font-medium text-pink-600 hover:text-pink-700" aria-label={`Adicionar novo produto baseado em ${item.productName}`}>
              <span className="text-sm leading-none">+</span> Novo produto
            </button>
            <Tooltip open={isNewProductInfoOpen} onOpenChange={setIsNewProductInfoOpen}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => setIsNewProductInfoOpen((open) => !open)}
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
        <p className="font-medium text-gray-900 line-clamp-2">{item.productName}</p>

        {/* Especificações padronizadas em bloco vertical */}
        <div className="mt-2 mb-2">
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
            forecastLabel={isPickupShipping ? item.forecastLabel : undefined}
          />
        </div>

        {/* Preço unitário */}
        <p className="text-sm text-gray-500 mt-1">
          {formatCurrency(item.priceAtCart)} / {item.unit}
        </p>
        {/* Indicador de recálculo de frete */}
        {isRecalculating && (
          <p className="text-xs text-blue-500 mt-1 animate-pulse">
            🔄 Recalculando frete...
          </p>
        )}

        {/* Controles de quantidade e subtotal */}
        <div className="flex items-center justify-between mt-2">
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 mr-1">Quantidade:</span>
            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7"
              onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
              disabled={item.quantity <= 1 || isUpdating}
              aria-label={`Diminuir quantidade de ${item.productName}`}
            >
              <Minus className="h-3 w-3" />
            </Button>
            <span className="w-8 text-center font-medium text-sm">{item.quantity}</span>
            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7"
              onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
              disabled={isUpdating}
              aria-label={`Aumentar quantidade de ${item.productName}`}
            >
              <Plus className="h-3 w-3" />
            </Button>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-semibold text-orange-600" style={{ display: "none" }}>
              {formatCurrency(subtotal)}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-red-500 hover:text-red-700 hover:bg-red-50"
              onClick={() => onRemove(item.id)}
              disabled={isUpdating}
              aria-label={`Remover ${item.productName} do carrinho`}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
        {quantityWarning && <p className="mt-2 rounded-md bg-amber-50 px-2 py-1 text-[11px] leading-snug text-amber-700">{quantityWarning}</p>}
      </div>
    </div>
  );
}

export default function CartPage() {
  const [, setLocation] = useLocation();
  const { data: customerProfile } = trpc.customerAuth.getProfile.useQuery(undefined, { staleTime: 5 * 60 * 1000 });
  const updateCustomerProfile = trpc.customerAuth.updateProfile.useMutation();
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  // Carrinho funciona para todos: visitantes (cart_session), clientes (customer_session) e admin (session_token)
  const { data: items, isLoading, refetch } = trpc.cart.getItems.useQuery();
  const { data: motoLimits = DEFAULT_LOCAL_MOTO_LIMITS } = trpc.logistics.settings.getMotoLimits.useQuery();

  const [recalculating, setRecalculating] = useState<number | null>(null);
  const autoMotoFallbackRef = useRef(false);

  const updateQty = trpc.cart.updateQuantity.useMutation({
    onSuccess: async (result, variables) => {
      await refetch();
      // Usa a confirmação do servidor para não depender de dados anteriores ao refetch.
      const item = cartItems.find(i => i.id === variables.id);
      if (item?.cepDestino && item?.shippingMethod && item.shippingMethod !== 'retirada' && !item.shippingMethod.startsWith('local_')) {
        if (result.shippingRecalculated) {
          toast.success("Quantidade e frete atualizados!");
        } else {
          toast.warning("Quantidade atualizada. Não foi possível recalcular o frete agora; tente alterar a forma de envio.");
        }
      }
      setRecalculating(null);
    },
    onError: () => {
      toast.error("Erro ao atualizar quantidade");
      setRecalculating(null);
    },
  });

  const removeItem = trpc.cart.removeItem.useMutation({
    onSuccess: () => {
      refetch();
      toast.success("Item removido do carrinho");
    },
    onError: () => toast.error("Erro ao remover item"),
  });

  const clearCart = trpc.cart.clear.useMutation({
    onSuccess: () => {
      refetch();
      toast.success("Carrinho limpo");
    },
    onError: () => toast.error("Erro ao limpar carrinho"),
  });

  const calculateShipping = trpc.logistics.shipping.calculate.useMutation();
  const updateShipping = trpc.cart.updateShipping.useMutation();

  const handleUpdateQuantity = async (id: number, qty: number) => {
    if (qty < 1) return;
    setUpdatingId(id);
    // Verificar se o item tem frete por transportadora para mostrar indicador de recálculo
    const item = cartItems.find(i => i.id === id);
    if (item?.cepDestino && item?.shippingMethod && item.shippingMethod !== 'retirada' && !item.shippingMethod.startsWith('local_')) {
      setRecalculating(id);
    }
    try {
      await updateQty.mutateAsync({ id, quantity: qty });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRemove = async (id: number) => {
    setUpdatingId(id);
    try {
      await removeItem.mutateAsync({ id });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRebuy = (item: CartItem) => {
    // Sem editCartItem: ProductDetail inicia um novo configurador e o carrinho
    // existente continua fornecendo apenas o frete global já definido.
    setLocation(`/produto/${item.productId}?recomprar=1&t=${Date.now()}`);
  };

  // Carrinho agora é público - não bloqueia visitantes

  const cartItems = (items ?? []) as CartItem[];
  const [displayShipping, setDisplayShipping] = useState<{ method: string; price: number; label: string } | null>(null);
  const subtotalItems = cartItems.reduce(
    (sum, item) => sum + Number(item.priceAtCart) * item.quantity,
    0
  );
  // Usar shippingPrice do primeiro item (todos os itens do mesmo pedido têm o mesmo frete)
  const firstItem = cartItems[0];
  const shippingPrice = displayShipping?.price ?? (firstItem ? Number(firstItem.shippingPrice ?? 0) : 0);
  const shippingLabel = displayShipping?.label ?? firstItem?.shippingLabel ?? null;
  const activeShippingMethod = displayShipping?.method ?? firstItem?.shippingMethod ?? "";
  const isPickupShipping = /retirar|retirada|pickup/i.test(`${activeShippingMethod} ${shippingLabel ?? ""}`);
  const total = subtotalItems + shippingPrice;
  const itemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const deliveryForecast = getCartDeliveryForecast(cartItems, getShippingDaysFromLabel(shippingLabel, firstItem?.forecastLabel), firstItem?.shippingMethod, shippingLabel);
  const shippingRuleTooltip = getShippingRuleTooltip(cartItems, firstItem?.shippingMethod, shippingLabel);
  const [localDeliveryNotice, setLocalDeliveryNotice] = useState<string | null>(null);
  const [routeDistanceKm, setRouteDistanceKm] = useState<number | null>(null);
  const [destinationLocation, setDestinationLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [showDestinationMap, setShowDestinationMap] = useState(false);
  const [mapNeedsConfirmation, setMapNeedsConfirmation] = useState(false);
  const [destinationAddressInput, setDestinationAddressInput] = useState("");
  const [cartCep, setCartCep] = useState("");
  const [deliveryNumber, setDeliveryNumber] = useState("");
  const [deliveryNeighborhood, setDeliveryNeighborhood] = useState("");
  const [deliveryReference, setDeliveryReference] = useState("");
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [availableShippingQuotes, setAvailableShippingQuotes] = useState<any[]>([]);
  const clearDeliverySnapshot = () => {
    setDestinationAddressInput("");
    setDestinationLocation(null);
    setDeliveryNumber("");
    setDeliveryNeighborhood("");
    setDeliveryReference("");
    setRouteDistanceKm(null);
    setShowDestinationMap(false);
    setShowAddressModal(false);
    localStorage.removeItem("checkout_delivery_address");
    localStorage.removeItem("checkout_cep");
  };
  const scrollToDeliveryOptions = () => {
    window.requestAnimationFrame(() => document.getElementById("cart-delivery-options-anchor")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  useEffect(() => {
    const saved = getSavedCartDeliverySnapshot();
    const initialCep = String(saved.zipCode || firstItem?.cepDestino || "").replace(/\D/g, "").slice(0, 8);
    if (initialCep && !cartCep) setCartCep(initialCep);
    if (saved.number && !deliveryNumber) setDeliveryNumber(String(saved.number));
    if (saved.neighborhood && !deliveryNeighborhood) setDeliveryNeighborhood(String(saved.neighborhood));
    if (saved.reference && !deliveryReference) setDeliveryReference(String(saved.reference));
    if (saved.street || saved.city) {
      setDestinationAddressInput([saved.street, saved.number, saved.neighborhood, saved.city, saved.state].filter(Boolean).join(", "));
      const coordinates = getSavedCartDeliveryCoordinates();
      if (coordinates) setDestinationLocation(coordinates);
    }
  }, [firstItem?.cepDestino]);

  useEffect(() => {
    const first = cartItems[0];
    const currentShippingText = `${first?.shippingMethod ?? ""} ${first?.shippingLabel ?? ""}`;
    const motoWasSelected = Boolean(first && /moto|motoboy/i.test(currentShippingText));
    const routeRequest = buildCartShippingRequest(cartItems, String(first?.cepDestino ?? ""), first?.deliveryAddress);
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
        dimensionsCm: getCartItemDimensionsCm(item),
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
          maxWidthM: Number(item.motoMaxWidthM) > 0 ? Number(item.motoMaxWidthM) : motoLimits.maxWidthCm / 100,
          maxHeightM: Number(item.motoMaxHeightM) > 0 ? Number(item.motoMaxHeightM) : motoLimits.maxHeightCm / 100,
          maxLengthM: Number(item.motoMaxLengthM) > 0 ? Number(item.motoMaxLengthM) : motoLimits.maxLengthCm / 100,
        },
        quantity: item.quantity,
      })),
    });
    if (!first || updateShipping.isPending) {
      if (!restrictionReason || !motoWasSelected) setLocalDeliveryNotice(null);
      return;
    }
    if (mapNeedsConfirmation) return;
    const destinationCep = routeRequest.destinationCep;
    if (destinationCep.length !== 8) {
      setLocalDeliveryNotice(`${restrictionReason} Escolha Carro ou outra transportadora no checkout.`);
      return;
    }
    let cancelled = false;
    void (async () => {
      const activeCoordinates = await resolveCartDeliveryCoordinates();
      if (cancelled) return;
      const result: any = await calculateShipping.mutateAsync({
        ...routeRequest,
        itemCount,
        destinationLatitude: activeCoordinates?.latitude,
        destinationLongitude: activeCoordinates?.longitude,
      });
      if (cancelled) return;
      if (result.destinationLocation) setDestinationLocation(result.destinationLocation);
      setRouteDistanceKm(Number.isFinite(Number(result.distanceKm)) ? Number(result.distanceKm) : null);
      const productionDays = Math.max(...cartItems.map((item) => Number(item.prazoHours ?? 0) / 24), 0);
      const rawQuotes = filterShippingOptions((Array.isArray(result) ? result : (result.quotes ?? [])) as any[]);
      const eligibility = getLocalDeliveryEligibility({
        totalWeightKg: weight,
        dimensionsCm: [width, height, length],
        itemCount,
        limits: motoLimits,
        items: cartItems.map((item) => ({
          allowMotoExpress: item.allowMotoExpress,
          totalWeightKg: getEffectiveCartWeight(item) * item.quantity,
          carMaxWeightKg: Number(item.carMaxWeightKg ?? 0),
          dimensionsCm: getCartItemDimensionsCm(item),
          quantity: item.quantity,
          ...getLocalMotoItemLimits(item, motoLimits),
        })),
      });
      const { quotes, selected: targetQuote } = resolveCartShippingOptions(rawQuotes, eligibility, productionDays);
      setAvailableShippingQuotes(quotes);
      const currentIsCar = /carro/i.test(`${first.shippingMethod ?? ""} ${first.shippingLabel ?? ""}`);
      const currentIsPickup = /retirada|pickup/i.test(currentShippingText);
      if (currentIsPickup) return;
      // O recálculo anterior mantinha const matchingQuote = quotes.find(...)
      // e comparava matchingLabel === first.shippingLabel; agora a cotação é
      // escolhida novamente pela categoria válida do conjunto atual.
      if (!targetQuote) return;
      const presentation = getShippingPresentation(targetQuote, productionDays);
      const label = `${presentation.title}${presentation.deadline ? ` — ${presentation.deadline}` : ""}`;
      void updateShipping.mutateAsync({ shippingMethod: String(targetQuote.id), shippingPrice: Number(targetQuote.price ?? 0), shippingLabel: label }).then(() => {
        if (cancelled) return;
        autoMotoFallbackRef.current = Boolean(restrictionReason && motoWasSelected);
        void refetch();
      });
    })().catch(() => {
      if (!cancelled) setLocalDeliveryNotice(`${restrictionReason} Escolha Carro ou outra transportadora no checkout.`);
    });
    return () => { cancelled = true; };
  }, [cartItems, itemCount, firstItem?.deliveryAddress, motoLimits, mapNeedsConfirmation, updateShipping.isPending]);

  const persistCartDelivery = (zipCode: string, address: ReverseGeocodedLocation | null, number: string, reference: string, coordinates?: { latitude: number; longitude: number }, neighborhoodOverride?: string) => {
    const previous = JSON.parse(localStorage.getItem("checkout_delivery_address") || "{}");
    const snapshot = {
      ...previous,
      customerId: customerProfile?.id ?? previous.customerId,
      zipCode: zipCode || previous.zipCode || "",
      street: address?.street ?? previous.street ?? "",
      number: address?.number || number || previous.number || "",
      reference,
      neighborhood: neighborhoodOverride ?? address?.neighborhood ?? previous.neighborhood ?? "",
      city: address?.city ?? previous.city ?? "",
      state: address?.state ?? previous.state ?? "",
      latitude: coordinates?.latitude ?? previous.latitude,
      longitude: coordinates?.longitude ?? previous.longitude,
    };
    localStorage.setItem("checkout_delivery_address", JSON.stringify(snapshot));
    localStorage.setItem("cart_delivery_address", JSON.stringify(snapshot));
    if (zipCode.length === 8) localStorage.setItem("checkout_cep", zipCode);
  };

  const recalculateCartShipping = async (cepOverride: string, addressText?: string, coordinates?: { latitude: number; longitude: number }) => {
    const cleanCep = cepOverride.replace(/\D/g, "").slice(0, 8);
    if (cleanCep.length !== 8 || !cartItems.length) return;
    const request = buildCartShippingRequest(cartItems, cleanCep, addressText || firstItem?.deliveryAddress);
    const activeCoordinates = coordinates ?? await resolveCartDeliveryCoordinates();
    const result: any = await calculateShipping.mutateAsync({ ...request, itemCount, destinationLatitude: activeCoordinates?.latitude, destinationLongitude: activeCoordinates?.longitude });
    if (result.destinationLocation) setDestinationLocation(result.destinationLocation);
    setRouteDistanceKm(Number.isFinite(Number(result.distanceKm)) ? Number(result.distanceKm) : null);
    const rawQuotes = filterShippingOptions((Array.isArray(result) ? result : (result.quotes ?? [])) as any[]);
    const eligibility = getLocalDeliveryEligibility({
      totalWeightKg: request.weight,
      dimensionsCm: [request.width, request.height, request.length],
      itemCount,
      limits: motoLimits,
      items: cartItems.map((item) => ({
        allowMotoExpress: item.allowMotoExpress,
        totalWeightKg: getEffectiveCartWeight(item) * item.quantity,
        carMaxWeightKg: Number(item.carMaxWeightKg ?? 0),
          dimensionsCm: getCartItemDimensionsCm(item),
          ...getLocalMotoItemLimits(item, motoLimits),
      })),
    });
    const productionDays = Math.max(...cartItems.map((item) => Number(item.prazoHours ?? 0) / 24), 0);
    const { quotes, selected } = resolveCartShippingOptions(rawQuotes, eligibility, productionDays);
    setAvailableShippingQuotes(quotes);
    if (selected && firstItem) {
      const presentation = getShippingPresentation(selected, productionDays);
      const label = `${presentation.title}${presentation.deadline ? ` — ${presentation.deadline}` : ""}`;
      setDisplayShipping({ method: String(selected.id), price: Number(selected.price ?? 0), label });
      await updateShipping.mutateAsync({
        shippingMethod: String(selected.id),
        shippingPrice: Number(selected.price ?? 0),
        shippingLabel: label,
        destinationCep: cleanCep,
      });
      await refetch();
    }
  };

  const handleSelectShippingOption = async (quote: any) => {
    if (!firstItem) return;
    const productionDays = Math.max(...cartItems.map((item) => Number(item.prazoHours ?? 0) / 24), 0);
    const presentation = getShippingPresentation(quote, productionDays);
    const method = String(quote.fixedType === "pickup" ? "retirada" : quote.id);
    const label = quote.fixedType === "pickup" ? "Retirar na Loja" : `${presentation.title}${presentation.deadline ? ` — ${presentation.deadline}` : ""}`;
    setDisplayShipping({ method, price: Number(quote.price ?? 0), label });
    try {
      await updateShipping.mutateAsync({
        shippingMethod: method,
        shippingPrice: Number(quote.price ?? 0),
        shippingLabel: label,
        destinationCep: cartCep.replace(/\D/g, "").length === 8 ? cartCep.replace(/\D/g, "") : undefined,
      });
      await refetch();
    } catch {
      toast.error("Não foi possível atualizar a forma de envio.");
    }
  };

  // Perfil autenticado: iniciar o carrinho com o endereço padrão sem abrir modais.
  useEffect(() => {
    if (!customerProfile || !customerProfile.addressZipCode || !customerProfile.addressStreet || !customerProfile.addressNumber || !customerProfile.addressNeighborhood || !customerProfile.addressCity || !customerProfile.addressState || !cartItems.length) return;
    const saved = JSON.parse(localStorage.getItem("checkout_delivery_address") || "null") as { customerId?: number } | null;
    if (saved?.customerId === customerProfile.id) return;
    const clean = customerProfile.addressZipCode.replace(/\D/g, "").slice(0, 8);
    if (clean.length !== 8) return;
    let cancelled = false;
    const hydrate = async () => {
      const addressText = [customerProfile.addressStreet, customerProfile.addressNumber, customerProfile.addressNeighborhood, customerProfile.addressCity, customerProfile.addressState].filter(Boolean).join(", ");
      setCartCep(clean);
      setDestinationAddressInput(addressText);
      setDeliveryNumber(String(customerProfile.addressNumber));
      setDeliveryNeighborhood(String(customerProfile.addressNeighborhood));
      setDeliveryReference(String(customerProfile.addressReference || ""));
      setMapNeedsConfirmation(false);
      setShowDestinationMap(false);
      setShowAddressModal(false);
      localStorage.setItem("checkout_cep", clean);
      try {
        const coordinates = await geocodeAddressCascade({
          street: customerProfile.addressStreet,
          neighborhood: customerProfile.addressNeighborhood,
          city: customerProfile.addressCity,
          state: customerProfile.addressState,
        });
        if (cancelled) return;
        setDestinationLocation(coordinates);
        persistCartDelivery(clean, { street: String(customerProfile.addressStreet), number: String(customerProfile.addressNumber), neighborhood: String(customerProfile.addressNeighborhood), city: String(customerProfile.addressCity), state: String(customerProfile.addressState), postcode: clean, formatted: addressText }, String(customerProfile.addressNumber), "", coordinates, String(customerProfile.addressNeighborhood));
        await recalculateCartShipping(clean, addressText, coordinates);
      } catch {
        if (!cancelled) toast.error("Não foi possível calcular o frete para o endereço cadastrado.");
      }
    };
    void hydrate();
    return () => { cancelled = true; };
  }, [customerProfile, cartItems.length]);

  const handleCartCepSearch = async (value: string) => {
    const clean = value.replace(/\D/g, "").slice(0, 8);
    if (clean.length !== 8) return;
    clearDeliverySnapshot();
    setMapNeedsConfirmation(true);
    try {
      const response = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
      const data = await response.json();
      const hasDetailedStreet = Boolean(data?.logradouro);
      if (!hasDetailedStreet) {
        const cityLocation = await geocodeAddress(`${data?.localidade || ""}, ${data?.uf || ""}`);
        setDestinationLocation(cityLocation);
        setMapNeedsConfirmation(true);
        setRouteDistanceKm(null);
        setShowDestinationMap(true);
        localStorage.setItem("checkout_cep", clean);
        return;
      }
      const address = [data.logradouro, data.bairro, data.localidade, data.uf].filter(Boolean).join(", ");
      setDestinationAddressInput(address);
      setDeliveryNeighborhood(data.bairro || "");
      setDestinationLocation(null);
      setMapNeedsConfirmation(false);
      persistCartDelivery(clean, {
        street: data.logradouro || "",
        number: "",
        neighborhood: data.bairro || "",
        city: data.localidade || "",
        state: data.uf || "",
        postcode: clean,
        formatted: address,
      }, "", "");
      await recalculateCartShipping(clean, address);
      setShowAddressModal(true);
    } catch {
      toast.error("Não foi possível consultar este CEP. Tente novamente.");
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-6 lg:py-8 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <h1 className="text-2xl lg:text-3xl font-bold text-gray-900 flex items-center gap-2">
            <ShoppingCart className="h-6 w-6 text-pink-600" />
            Meu Carrinho
            {itemCount > 0 && (
              <Badge className="bg-pink-600 text-white">{itemCount}</Badge>
            )}
          </h1>
        </div>

        {/* Loading */}
        {isLoading && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6">
            <div className="lg:col-span-2 space-y-4">
              {[1, 2, 3].map((i) => (
                <Card key={i}>
                  <CardContent className="p-4">
                    <div className="flex gap-4">
                      <Skeleton className="w-20 h-20 rounded-lg" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-3 w-1/2" />
                        <Skeleton className="h-8 w-32" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            <Skeleton className="h-64 rounded-xl" />
          </div>
        )}

        {/* Carrinho vazio */}
        {!isLoading && cartItems.length === 0 && (
          <div className="text-center py-16">
            <ShoppingCart className="h-16 w-16 text-gray-300 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-gray-700 mb-2">
              Seu carrinho está vazio
            </h2>
            <p className="text-gray-500 mb-6">
              Adicione produtos ao carrinho para continuar
            </p>
            <Button
              className="bg-pink-600 hover:bg-pink-700"
              onClick={() => setLocation("/catalogo")}
            >
              Ver Produtos
            </Button>
          </div>
        )}

        {/* Carrinho com itens */}
        {!isLoading && cartItems.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6">
            {/* Lista de itens */}
            <div className="lg:col-span-2">
              <Card>
                <CardHeader className="pb-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                  <CardTitle className="text-base lg:text-lg">
                    {cartItems.length} {cartItems.length === 1 ? "item" : "itens"}
                  </CardTitle>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-red-500 hover:text-red-700 hover:bg-red-50"
                        disabled={clearCart.isPending}
                      >
                        <Trash2 className="h-4 w-4 mr-1" />
                        Limpar carrinho
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Limpar todo o carrinho?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Esta ação removerá todos os itens adicionados. Você poderá incluir novos produtos novamente pelo catálogo.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction
                          className="bg-red-600 text-white hover:bg-red-700"
                          onClick={() => clearCart.mutate()}
                          disabled={clearCart.isPending}
                        >
                          {clearCart.isPending ? "Limpando..." : "Limpar carrinho"}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </CardHeader>
                <CardContent>
                  {cartItems.map((item, index) => (
                    <div key={item.id}>
                      <CartItemCard
                        item={item}
                        onUpdateQuantity={handleUpdateQuantity}
                        onRemove={handleRemove}
                        isUpdating={updatingId === item.id}
                        isRecalculating={recalculating === item.id}
                        quantityWarning={getNextQuantityShippingWarning(cartItems, item.id, motoLimits)}
                        onEdit={(selectedItem) => setLocation(`/produto/${selectedItem.productId}?editCartItemId=${selectedItem.id}&t=${Date.now()}`)}
                        itemPosition={index + 1}
                        totalItems={cartItems.length}
                        onRebuy={handleRebuy}
                      />
                      {index < cartItems.length - 1 && <Separator />}
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            {/* Resumo do pedido */}
            <div className="space-y-4">
              <Card className="sticky top-4">
                <CardHeader>
                  <CardTitle className="text-lg">Resumo do Pedido</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between text-sm text-gray-600">
                    <span>Subtotal ({itemCount} {itemCount === 1 ? "item" : "itens"})</span>
                    <span>{formatCurrency(subtotalItems)}</span>
                  </div>
                  <div className="flex justify-between text-sm text-gray-500">
                    <span className="inline-flex items-center gap-1">Frete: {getCartShippingDisplayLabel(firstItem?.shippingMethod, shippingLabel)} <Tooltip><TooltipTrigger asChild><button type="button" className="inline-flex rounded-full" aria-label="Ver regra do frete"><Info className="h-3.5 w-3.5 text-gray-400" /></button></TooltipTrigger><TooltipContent side="top" className="max-w-[280px]">{shippingRuleTooltip}</TooltipContent></Tooltip></span>
                    {shippingPrice === 0 ? (
                      <span className="text-green-600">Grátis</span>
                    ) : (
                      <span>{formatCurrency(shippingPrice)}</span>
                    )}
                  </div>
                  {localDeliveryNotice && (
                    <div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-800" role="status">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{localDeliveryNotice}</span>
                    </div>
                  )}
                  {deliveryForecast && (
                    <div className="border-t border-gray-100 pt-2 text-sm text-gray-700">
                      <div className="flex justify-between gap-3">
                        <span>Previsão de entrega</span>
                        <span className="text-right font-medium">{deliveryForecast.label.replace("Previsão de entrega: ", "")}</span>
                      </div>
                      {deliveryForecast.note && <p className="mt-1 text-right text-xs text-gray-400">{deliveryForecast.note}</p>}
                    </div>
                  )}
                  <div id="cart-delivery-options-anchor" className="scroll-mt-24">
                  {!isPickupShipping && <DeliveryQuickFields
                    idPrefix="cart-delivery"
                    cep={cartCep || String(firstItem?.cepDestino ?? "")}
                    onCepChange={(value) => {
                      setCartCep(value);
                      clearDeliverySnapshot();
                      if (value.length === 8) setTimeout(() => { void handleCartCepSearch(value); }, 100);
                    }}
                    onCepSubmit={() => { void handleCartCepSearch(cartCep || String(firstItem?.cepDestino ?? "")); }}
                    onOpenMap={() => {
                      if (!destinationLocation) setDestinationLocation(DEFAULT_DELIVERY_MAP_LOCATION);
                      setDestinationAddressInput(destinationAddressInput || "Cabo Frio, RJ");
                      setShowDestinationMap(true);
                    }}
                    onLocationStart={clearDeliverySnapshot}
                    loading={calculateShipping.isPending || updateShipping.isPending}
                    onUseLocation={async (address: ReverseGeocodedLocation, coordinates) => {
                      clearDeliverySnapshot();
                      const clean = address.postcode.replace(/\D/g, "").slice(0, 8);
                      setCartCep(clean);
                      setDestinationLocation(coordinates);
                      setDestinationAddressInput(address.formatted);
                      setDeliveryNumber(address.number || "");
                      setShowDestinationMap(clean.length !== 8);
                      setMapNeedsConfirmation(clean.length !== 8);
                      persistCartDelivery(clean, address, address.number || "", "", coordinates);
                      await recalculateCartShipping(clean, address.formatted, coordinates);
                      if (clean.length === 8) setShowAddressModal(true);
                    }}
                  />}
                  {!isPickupShipping && destinationLocation && (destinationAddressInput || routeDistanceKm !== null || showDestinationMap) && (<>
                    <div className="mt-3.5 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-700">
                      <div className="flex items-start gap-2">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-green-600" />
                        <p className="min-w-0 flex-1 leading-5">{formatDeliveryAddressLabel(destinationAddressInput || firstItem?.deliveryAddress || "Endereço localizado", deliveryNeighborhood, deliveryNumber, deliveryReference)}</p>
                      </div>
                      <div className="mt-2 flex justify-end border-t border-green-200 pt-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs font-semibold text-pink-700 hover:bg-white/70 hover:text-pink-800"
                          onClick={() => setShowAddressModal(true)}
                          aria-label="Editar endereço de entrega"
                        >
                          Editar
                        </Button>
                      </div>
                    </div>
                    {showDestinationMap && <DeliveryLocationModal
                        open={showDestinationMap}
                        onOpenChange={setShowDestinationMap}
                        addressInput={destinationAddressInput}
                        onAddressInputChange={setDestinationAddressInput}
                        onSearch={async () => {
                          const cleanCep = (cartCep || String(firstItem?.cepDestino ?? "")).replace(/\D/g, "");
                          if ((mapNeedsConfirmation || !cleanCep) && destinationAddressInput.trim()) {
                            try { setDestinationLocation(await geocodeAddress(destinationAddressInput.trim())); } catch { toast.error("Não foi possível localizar esse endereço. Tente outro termo."); }
                            return;
                          }
                          if (mapNeedsConfirmation) return;
                          const request = buildCartShippingRequest(cartItems, cleanCep, destinationAddressInput || firstItem?.deliveryAddress);
                          void calculateShipping.mutateAsync({ ...request, itemCount }).then((result: any) => { if (result.destinationLocation) setDestinationLocation(result.destinationLocation); setRouteDistanceKm(Number.isFinite(Number(result.distanceKm)) ? Number(result.distanceKm) : null); }).catch(() => {});
                        }}
                        latitude={destinationLocation.latitude}
                        longitude={destinationLocation.longitude}
                        distanceKm={routeDistanceKm}
                        onPositionChange={(latitude, longitude, address) => {
                          const next = { latitude, longitude };
                          setDestinationLocation(next);
                          const normalizedPostcode = address?.postcode?.replace(/\D/g, "").slice(0, 8) ?? "";
                          const previousCep = String(firstItem?.cepDestino ?? "").replace(/\D/g, "");
                          const sameCityAsPreviousCep = !address?.city || !firstItem?.deliveryAddress || firstItem.deliveryAddress.toLocaleLowerCase().includes(address.city.toLocaleLowerCase());
                          const nextCep = normalizedPostcode.length === 8 ? normalizedPostcode : sameCityAsPreviousCep ? previousCep : "";
                          if (normalizedPostcode.length === 8) localStorage.setItem("checkout_cep", normalizedPostcode);
                          if (address) {
                            const typedNumber = destinationAddressInput.match(/(?:,|\s|n[ºo]?\.?\s*)?(\d{1,6})(?:\s|$)/i)?.[1] ?? "";
                            setDeliveryNumber(address.number || typedNumber || deliveryNumber);
                            setDeliveryNeighborhood("");
                            setDestinationAddressInput([address.street && `${address.street}${address.number ? `, ${address.number}` : typedNumber ? `, ${typedNumber}` : ""}`, address.city, address.state].filter(Boolean).join(", "));
                            localStorage.setItem("checkout_delivery_address", JSON.stringify({
                              customerId: customerProfile?.id,
                              zipCode: nextCep,
                              street: address.street,
                              number: address.number || typedNumber || deliveryNumber,
                              reference: deliveryReference,
                              neighborhood: "",
                              city: address.city,
                              state: address.state,
                              latitude,
                              longitude,
                            }));
                          }
                          if (!nextCep || mapNeedsConfirmation) return;
                          const request = buildCartShippingRequest(cartItems, nextCep, firstItem?.deliveryAddress);
                          void calculateShipping.mutateAsync({ ...request, destinationLatitude: latitude, destinationLongitude: longitude, itemCount }).then((result: any) => {
                            if (result.destinationLocation) setDestinationLocation(result.destinationLocation);
                            setRouteDistanceKm(Number.isFinite(Number(result.distanceKm)) ? Number(result.distanceKm) : null);
                            if (normalizedPostcode.length === 8) {
                              void updateShipping.mutateAsync({
                                shippingMethod: String(firstItem?.shippingMethod ?? "retirada"),
                                shippingPrice: Number(firstItem?.shippingPrice ?? 0),
                                shippingLabel: String(firstItem?.shippingLabel ?? "Retirar na Loja"),
                                destinationCep: normalizedPostcode,
                              });
                            }
                          }).catch(() => {});
                        }}
                        onConfirm={() => {
                          const confirmedCep = (cartCep || String(firstItem?.cepDestino ?? "")).replace(/\D/g, "");
                          setMapNeedsConfirmation(false);
                          if (confirmedCep.length === 8 && destinationLocation) {
                            void recalculateCartShipping(confirmedCep, destinationAddressInput, destinationLocation)
                              .then(() => setShowAddressModal(true))
                              .catch(() => toast.error("Não foi possível calcular o frete para esta localização."));
                          } else {
                            setShowAddressModal(true);
                          }
                        }}
                    />}
                    <DeliveryAddressModal
                      open={showAddressModal}
                      onOpenChange={setShowAddressModal}
                      addressLabel={formatDeliveryAddressLabel(destinationAddressInput || firstItem?.deliveryAddress || "Endereço localizado", deliveryNeighborhood, deliveryNumber, deliveryReference)}
                      neighborhood={deliveryNeighborhood}
                      number={deliveryNumber}
                      reference={deliveryReference}
                      onNeighborhoodChange={(value) => {
                        setDeliveryNeighborhood(value);
                        persistCartDelivery((cartCep || String(firstItem?.cepDestino ?? "")).replace(/\D/g, ""), null, deliveryNumber, deliveryReference, destinationLocation ?? undefined, value);
                      }}
                      onNumberChange={(value) => {
                        setDeliveryNumber(value);
                        persistCartDelivery((cartCep || String(firstItem?.cepDestino ?? "")).replace(/\D/g, ""), null, value, deliveryReference, destinationLocation ?? undefined);
                      }}
                      onReferenceChange={(value) => {
                        setDeliveryReference(value);
                        persistCartDelivery((cartCep || String(firstItem?.cepDestino ?? "")).replace(/\D/g, ""), null, deliveryNumber, value, destinationLocation ?? undefined);
                      }}
                      onSave={() => {
                        persistCartDelivery(
                          (cartCep || String(firstItem?.cepDestino ?? "")).replace(/\D/g, ""),
                          null,
                          deliveryNumber,
                          deliveryReference,
                          destinationLocation ?? undefined,
                          deliveryNeighborhood.trim(),
                        );
                        setShowAddressModal(false);
                        if (customerProfile) {
                          void updateCustomerProfile.mutateAsync({ addressReference: deliveryReference, addressNumber: deliveryNumber, addressNeighborhood: deliveryNeighborhood });
                        }
                        scrollToDeliveryOptions();
                      }}
                      onFillLater={() => { setShowAddressModal(false); scrollToDeliveryOptions(); }}
                    />
                  </>)}
                  {!isPickupShipping && <div className="mt-3 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    <span>Peso total considerado no frete</span>
                    <strong className="text-slate-800">{buildCartShippingRequest(cartItems, cartCep || String(firstItem?.cepDestino ?? ""), firstItem?.deliveryAddress).weight.toFixed(2)} kg</strong>
                  </div>}
                  <div className="space-y-2 border-t border-slate-100 pt-3" aria-label="Opções de frete disponíveis">
                    <p className="text-xs font-semibold text-slate-700">Opções de entrega</p>
                    <button type="button" onClick={() => void handleSelectShippingOption({ id: "retirada", fixedType: "pickup", name: "Retirar na Loja", price: 0, deliveryDays: 0 })} className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition ${firstItem?.shippingMethod === "retirada" ? "border-pink-300 bg-pink-50" : "border-slate-200 hover:border-pink-200"}`}>
                      <span>Retirar na Loja</span><strong className="text-green-600">Grátis</strong>
                    </button>
                    {availableShippingQuotes.filter((quote) => quote.fixedType !== "pickup").map((quote) => {
                      const productionDays = Math.max(...cartItems.map((item) => Number(item.prazoHours ?? 0) / 24), 0);
                      const presentation = getShippingPresentation(quote, productionDays);
                      const selected = String(firstItem?.shippingMethod ?? "") === String(quote.id);
                      return <button key={String(quote.id)} type="button" onClick={() => void handleSelectShippingOption(quote)} className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition ${selected ? "border-pink-300 bg-pink-50" : "border-slate-200 hover:border-pink-200"}`}><span className="min-w-0 truncate"><strong className="mr-1">{presentation.title}</strong>{presentation.deadline && <span className="text-slate-500">— {presentation.deadline}</span>}</span><strong className="ml-2 whitespace-nowrap text-pink-700">{Number(quote.price ?? 0) > 0 ? formatCurrency(Number(quote.price)) : "Grátis"}</strong></button>;
                    })}
                    {availableShippingQuotes.length === 0 && <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">Informe um CEP para carregar as opções disponíveis.</p>}
                  </div>
                  </div>
                  <Separator />
                  <div className="flex justify-between font-bold text-lg">
                    <span>Total</span>
                    <span className="text-pink-600">{formatCurrency(total)}</span>
                  </div>

                  <Button
                    className="w-full bg-pink-600 hover:bg-pink-700 mt-2"
                    size="lg"
                    onClick={() => setLocation("/checkout")}
                  >
                    Finalizar Pedido
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    className="w-full rounded-full border-pink-200 text-pink-700 hover:border-pink-400 hover:bg-pink-50"
                    onClick={() => setLocation("/catalogo")}
                  >
                    <ArrowLeft className="mr-1 h-4 w-4" />
                    Continuar comprando
                  </Button>

                  <p className="text-xs text-gray-400 text-center">
                    Pagamento e entrega serão confirmados na próxima etapa
                  </p>
                </CardContent>
              </Card>

            </div>
          </div>
        )}
      </div>
    </div>
  );
}
