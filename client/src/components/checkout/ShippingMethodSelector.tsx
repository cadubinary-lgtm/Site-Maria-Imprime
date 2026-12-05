import React, { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AlertCircle, Truck, MapPin, Store, Bike, CarFront } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { HOME_PRIMARY_ACTION_CLASS } from "@/lib/homeActionStyles";
import { filterShippingOptions } from "@/lib/shipping-option-filter";
import { getShippingPresentation, type ShippingIconKind } from "@/lib/shipping-option-presentation";
import { getEffectiveCartWeight } from "@/lib/print-run-weight";
import { getLocalMotoRestrictionReason, getLocalDeliveryEligibility, DEFAULT_LOCAL_MOTO_LIMITS, parseCustomDimensionsCm, parseCustomDimensionsM, getLocalMotoDimensionMode, getLocalMotoItemLimits } from "@/lib/local-delivery-eligibility";
import { DeliveryLocationModal } from "@/components/checkout/DeliveryLocationModal";
import type { ReverseGeocodedLocation } from "@/lib/reverse-geocoding";

interface CartItem {
  productId: number;
  quantity: number;
  calculationType?: string | null;
  customDimensions?: string | null;
  variationSnapshot?: string | null;
  shippingMethod?: string;
  productionDays?: number;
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
  globalFreeShippingEligible?: boolean | null;
}

interface ShippingMethod {
  id: string;
  name: string;
  description: string;
  price: number;
  estimatedDays: number;
  estimatedHours: number;
  initialStatus: string;
  carrierId?: number;
  shippingIcon?: ShippingIconKind;
}

interface ShippingMethodSelectorProps {
  cartItems: CartItem[];
  preSelectedMethod?: string;
  preSelectedLabel?: string;
  preSelectedPrice?: number;
  preSelectedCep?: string;
  destinationAddress?: string;
  onMethodSelected: (method: ShippingMethod, zipCode: string) => void;
  onDestinationAddressResolved?: (address: ReverseGeocodedLocation, coordinates: { latitude: number; longitude: number }) => void;
  disabled?: boolean;
}

const PICKUP_METHOD: ShippingMethod = {
  id: "retirada",
  name: "Retirar na Loja",
  description: "Retire seu pedido diretamente em nossa loja. Gratuito!",
  price: 0,
  estimatedDays: 0,
  estimatedHours: 0,
  initialStatus: "awaiting_pickup",
};

export function ShippingMethodSelector({
  cartItems,
  preSelectedMethod,
  preSelectedLabel,
  preSelectedPrice,
  preSelectedCep,
  destinationAddress,
  onMethodSelected,
  onDestinationAddressResolved,
  disabled = false,
}: ShippingMethodSelectorProps) {
  // Pré-carregar CEP: primeiro do carrinho, depois do localStorage
  const savedCep = typeof window !== "undefined" ? localStorage.getItem("checkout_cep") ?? "" : "";
  const initialCep = (preSelectedCep?.replace(/\D/g, "") || savedCep).slice(0, 8);
  const [zipCode, setZipCode] = useState(initialCep);
  const [selectedMethod, setSelectedMethod] = useState<string | null>(null);
  const [deliveryMethods, setDeliveryMethods] = useState<ShippingMethod[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasCalculated, setHasCalculated] = useState(false);
  const [autoConfirmed, setAutoConfirmed] = useState(false);
  const [localDeliveryNotice, setLocalDeliveryNotice] = useState<string | null>(null);
  const [destinationLocation, setDestinationLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [destinationAddressInput, setDestinationAddressInput] = useState("");
  const [showDestinationMap, setShowDestinationMap] = useState(false);
  const [routeDistanceKm, setRouteDistanceKm] = useState<number | null>(null);

  const hasCartItems = cartItems && cartItems.length > 0;
  const calculateMutation = trpc.logistics.shipping.calculate.useMutation();
  const { data: motoLimits = DEFAULT_LOCAL_MOTO_LIMITS } = trpc.logistics.settings.getMotoLimits.useQuery();

  // Auto-confirmar se o cliente já selecionou entrega na configuração do produto
  const preSelectedFromCart = cartItems?.[0]?.shippingMethod;
  const productionDays = Math.max(0, ...(cartItems ?? []).map((item) => Number(item.productionDays ?? 0)));
  const cartItemCount = (cartItems ?? []).length;
  const cartWeight = (cartItems ?? []).reduce((total, item) => total + getEffectiveCartWeight(item) * Math.max(1, Number(item.quantity ?? 1)), 0);
  const cartDimensions = (key: "productWidth" | "productHeight" | "productLength") => Math.max(0, ...(cartItems ?? []).map((item) => {
    if (key === "productWidth") return parseCustomDimensionsCm(item.customDimensions)?.[0] ?? Number(item.productWidth ?? 0);
    if (key === "productHeight") return parseCustomDimensionsCm(item.customDimensions)?.[1] ?? Number(item.productHeight ?? 0);
    return Number(item.productLength ?? 0);
  }));
  const localMotoRestrictionReason = getLocalMotoRestrictionReason({
    totalWeightKg: cartWeight,
    dimensionsCm: [cartDimensions("productWidth"), cartDimensions("productHeight"), cartDimensions("productLength")],
    itemCount: cartItemCount,
    limits: motoLimits,
    items: (cartItems ?? []).map((item) => ({
      allowMotoExpress: item.allowMotoExpress,
      totalWeightKg: getEffectiveCartWeight(item) * Math.max(1, Number(item.quantity ?? 1)),
      carMaxWeightKg: Number(item.carMaxWeightKg ?? 0),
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
  const localDeliveryEligibility = getLocalDeliveryEligibility({
    totalWeightKg: cartWeight,
    dimensionsCm: [cartDimensions("productWidth"), cartDimensions("productHeight"), cartDimensions("productLength")],
    itemCount: cartItemCount,
    limits: motoLimits,
    items: (cartItems ?? []).map((item) => ({
      allowMotoExpress: item.allowMotoExpress,
      totalWeightKg: getEffectiveCartWeight(item) * Math.max(1, Number(item.quantity ?? 1)),
      carMaxWeightKg: Number(item.carMaxWeightKg ?? 0),
      dimensionsCm: [parseCustomDimensionsCm(item.customDimensions)?.[0] ?? Number(item.productWidth ?? 0), parseCustomDimensionsCm(item.customDimensions)?.[1] ?? Number(item.productHeight ?? 0), Number(item.productLength ?? 0)],
      dimensionsM: [parseCustomDimensionsM(item.customDimensions)?.[0] ?? Number(item.productWidth ?? 0) / 100, parseCustomDimensionsM(item.customDimensions)?.[1] ?? Number(item.productHeight ?? 0) / 100, Number(item.productLength ?? 0) / 100],
      dimensionMode: getLocalMotoDimensionMode(item.calculationType),
      quantity: item.quantity,
      ...getLocalMotoItemLimits(item, motoLimits),
    })),
  });
  const isMotoMethod = (method: ShippingMethod) => method.shippingIcon === "moto" || /\bmoto\b|motocicleta/i.test(method.name);
  const isCarMethod = (method: ShippingMethod) => method.shippingIcon === "car" || /\bcarro\b/i.test(method.name);
  const cartShippingSignature = JSON.stringify([destinationAddress ?? "", ...(cartItems ?? []).map((item) => [
    item.productId, item.quantity, item.shippingMethod, item.shippingWeight, item.productWeight, item.productWidth,
    item.productHeight, item.productLength, item.allowMotoExpress, item.customDimensions,
    item.motoMaxWeightKg, item.motoMaxWidthM, item.motoMaxHeightM, item.motoMaxLengthM, item.motoMaxCartItems, item.carMaxWeightKg,
  ])]);
  const previousCartShippingSignatureRef = React.useRef("");
  useEffect(() => {
    const methodToUse = preSelectedFromCart || preSelectedMethod;
    if (!methodToUse || autoConfirmed) return;

    // Retirada na loja
    if (methodToUse === "pickup" || methodToUse === "retirada") {
      setSelectedMethod("retirada");
      setAutoConfirmed(true);
      setTimeout(() => onMethodSelected(PICKUP_METHOD, ""), 100);
      return;
    }

    // Transportadora já selecionada — recriar o objeto e confirmar automaticamente
    if (preSelectedLabel && preSelectedPrice !== undefined) {
      const reconstructed: ShippingMethod = {
        id: methodToUse,
        name: preSelectedLabel,
        description: "",
        price: preSelectedPrice,
        estimatedDays: 0,
        estimatedHours: 0,
        initialStatus: "awaiting_shipment",
      };
      setSelectedMethod(methodToUse);
      setAutoConfirmed(true);
      setTimeout(() => onMethodSelected(reconstructed, initialCep), 100);
    }
  }, [preSelectedFromCart, preSelectedMethod, preSelectedLabel, preSelectedPrice]); // eslint-disable-line react-hooks/exhaustive-deps

  // Se há CEP do carrinho ou do localStorage, calcular automaticamente ao montar
  useEffect(() => {
    if (initialCep && initialCep.length === 8 && hasCartItems) {
      handleCalculateShipping(initialCep);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCalculateShipping = async (cepOverride?: string, locationOverride?: { latitude: number; longitude: number } | null) => {
    const cepToUse = (cepOverride ?? zipCode).replace(/\D/g, "");
    if (!hasCartItems) {
      setError("Carrinho vazio. Adicione produtos antes de calcular o frete.");
      return;
    }
    if (!cepToUse || cepToUse.length < 8) {
      setError("CEP inválido. Digite 8 dígitos.");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const quotes = await calculateMutation.mutateAsync({
        destinationCep: cepToUse,
        weight: cartWeight,
        height: cartDimensions("productHeight") || 5,
        width: cartDimensions("productWidth") || 30,
        length: cartDimensions("productLength") || 40,
        itemCount: cartItemCount,
        destinationLatitude: locationOverride === null ? undefined : locationOverride?.latitude ?? destinationLocation?.latitude,
        destinationLongitude: locationOverride === null ? undefined : locationOverride?.longitude ?? destinationLocation?.longitude,
        destinationAddress: destinationAddressInput.trim() || destinationAddress,
        subtotal: (cartItems ?? []).reduce((sum, item: any) => sum + Number(item.priceAtCart ?? 0) * Math.max(1, Number(item.quantity ?? 1)), 0),
        allProductsGlobalFreeShippingEligible: (cartItems ?? []).every((item) => item.globalFreeShippingEligible !== false),
        productFreeShippingRules: (cartItems ?? []).map((item: any) => item.freeShippingRules ? (typeof item.freeShippingRules === "string" ? JSON.parse(item.freeShippingRules) : item.freeShippingRules) : {}),
      });

      const rawQuotes = quotes as any;
      if (rawQuotes.destinationLocation) {
        setDestinationLocation(rawQuotes.destinationLocation);
        if (!destinationAddress && !destinationAddressInput) setShowDestinationMap(true);
      }
      setRouteDistanceKm(Number.isFinite(Number(rawQuotes.distanceKm)) ? Number(rawQuotes.distanceKm) : null);
      const rawQuotesArray = filterShippingOptions(
        (Array.isArray(rawQuotes) ? rawQuotes : (rawQuotes.quotes ?? [])) as any[],
      );
      const eligibleQuotes = rawQuotesArray.filter((quote: any) => {
        const icon = getShippingPresentation(quote, productionDays).icon;
        return (icon !== "moto" || localDeliveryEligibility.motoEligible)
          && (icon !== "car" || localDeliveryEligibility.carEligible);
      });
      const hasEligibleLocal = eligibleQuotes.some((quote: any) => quote.fixedType === "local" || /entrega local/i.test(`${quote.name ?? ""} ${quote.company ?? ""}`));
      const quotesArray = hasEligibleLocal && localDeliveryEligibility.hasLocalDelivery
        ? eligibleQuotes.filter((quote: any) => quote.fixedType === "pickup" || /retirar na loja|entrega local/i.test(`${quote.name ?? ""} ${quote.company ?? ""}`))
        : eligibleQuotes;

      // Montar métodos de entrega (transportadoras) — sem retirada na loja (ela é fixa)
      const methods: ShippingMethod[] = quotesArray
        .filter((q: any) => q.fixedType !== "pickup" && q.id !== "retirada")
        .map((q: any) => {
          const presentation = getShippingPresentation(q, productionDays);
          return {
            id: String(q.id),
            name: presentation.title,
            description: presentation.deadline,
            price: q.price,
            estimatedDays: q.deliveryDays,
            estimatedHours: 0,
            initialStatus: "awaiting_shipment",
            shippingIcon: presentation.icon,
          };
        });

      const visibleMethods = methods.filter((method) =>
        (!isMotoMethod(method) || localDeliveryEligibility.motoEligible)
        && (!isCarMethod(method) || localDeliveryEligibility.carEligible),
      );
      setDeliveryMethods(visibleMethods);
      if (localMotoRestrictionReason) {
        const previousWasMoto = preSelectedFromCart && /moto/i.test(`${preSelectedFromCart} ${preSelectedLabel ?? ""}`);
        const selectedWasMoto = selectedMethod && methods.some((method) => method.id === selectedMethod && isMotoMethod(method));
        const carMethod = visibleMethods.find(isCarMethod);
        if ((previousWasMoto || selectedWasMoto) && carMethod) {
          setSelectedMethod(carMethod.id);
          setAutoConfirmed(true);
          onMethodSelected(carMethod, cepToUse);
          setLocalDeliveryNotice("A entrega por Moto é exclusiva para pedidos com apenas 1 item. Seu frete foi atualizado automaticamente para Carro.");
        } else if (cartItemCount > 1) {
          setLocalDeliveryNotice("A entrega por Moto é exclusiva para pedidos com apenas 1 item. Para 2 ou mais produtos, utilize Carro ou outra transportadora.");
        } else {
          setLocalDeliveryNotice(localMotoRestrictionReason);
        }
      } else {
        setLocalDeliveryNotice(null);
      }
      setHasCalculated(true);
      // Salvar CEP no localStorage
      localStorage.setItem("checkout_cep", cepToUse);
    } catch (err: any) {
      setError(err.message || "Erro ao calcular frete. Tente novamente.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!hasCartItems || !hasCalculated || zipCode.replace(/\D/g, "").length !== 8) {
      previousCartShippingSignatureRef.current = cartShippingSignature;
      return;
    }
    if (previousCartShippingSignatureRef.current === cartShippingSignature) return;
    previousCartShippingSignatureRef.current = cartShippingSignature;
    void handleCalculateShipping(zipCode);
  }, [cartShippingSignature, hasCalculated, hasCartItems, zipCode, destinationAddress]);

  const handleConfirmMethod = () => {
    if (!selectedMethod) {
      setError("Selecione um método de entrega.");
      return;
    }

    if (selectedMethod === "retirada") {
      onMethodSelected(PICKUP_METHOD, "");
      return;
    }

    const method = deliveryMethods.find((m) => m.id === selectedMethod);
    if (method) {
      onMethodSelected(method, zipCode.replace(/\D/g, ""));
    }
  };

  const formatPrice = (price: number) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(price);

  const getMethodIcon = (method: ShippingMethod) => {
    const presentation = method.shippingIcon
      ? { icon: method.shippingIcon }
      : getShippingPresentation({ name: method.name, deliveryDays: method.estimatedDays }, productionDays);
    if (method.id === "retirada" || method.id === "pickup") return <Store className="w-5 h-5 text-pink-600" />;
    if (presentation.icon === "moto") return <Bike className="w-5 h-5 text-pink-600" />;
    if (presentation.icon === "car") return <CarFront className="w-5 h-5 text-pink-600" />;
    return <Truck className="w-5 h-5" />;
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Truck className="w-5 h-5" />
            Escolha sua forma de entrega
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {!hasCartItems && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>Seu carrinho está vazio. Adicione produtos para continuar.</AlertDescription>
            </Alert>
          )}

          {/* Banner de seleção pré-confirmada do produto */}
          {autoConfirmed && selectedMethod && (
            <div className="flex items-center gap-2 p-3 bg-green-50 border border-green-200 rounded-lg">
              <div className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center flex-shrink-0">
                <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-green-800">
                  {selectedMethod === "retirada" ? "Retirar na Loja" : preSelectedLabel ?? "Entrega selecionada"}
                </p>
                <p className="text-xs text-green-600">Seleção da configuração do produto — você pode alterar abaixo</p>
              </div>
              {preSelectedPrice !== undefined && preSelectedPrice > 0 && (
                <span className="text-sm font-bold text-green-800">{formatPrice(preSelectedPrice)}</span>
              )}
              {(preSelectedPrice === 0 || selectedMethod === "retirada") && (
                <span className="text-sm font-bold text-green-600">Grátis</span>
              )}
            </div>
          )}

          {/* ─── Opção fixa: Retirada na Loja ─── */}
          <button
            type="button"
            aria-pressed={selectedMethod === "retirada"}
            aria-label="Retirar o pedido na loja, grátis"
            onClick={() => {
              if (disabled) return;
              setSelectedMethod("retirada");
              // Confirmar automaticamente ao selecionar retirada
              onMethodSelected(PICKUP_METHOD, "");
            }}
            disabled={disabled}
            className={`flex w-full items-start gap-3 p-4 rounded-xl border-2 text-left transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
              selectedMethod === "retirada"
                ? "border-pink-600 bg-pink-50"
                : "border-gray-200 hover:border-pink-300 bg-white"
            }`}
          >
            <div className="mt-0.5">
              <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                selectedMethod === "retirada" ? "border-pink-600" : "border-gray-400"
              }`}>
                {selectedMethod === "retirada" && (
                  <div className="w-2 h-2 rounded-full bg-pink-600" />
                )}
              </div>
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <Store className="w-5 h-5 text-pink-600" />
                <span className="font-semibold text-gray-800">Retirar na Loja</span>
                <span className="ml-auto text-sm font-bold text-green-600">Grátis</span>
              </div>
              <p className="text-sm text-gray-500">Retire seu pedido diretamente em nossa loja. Você será avisado quando estiver pronto.</p>
            </div>
          </button>

          {/* ─── Separador ─── */}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-gray-200" />
            <span className="text-xs text-gray-400 font-medium">ou calcule o frete</span>
            <div className="flex-1 h-px bg-gray-200" />
          </div>

          {/* ─── CEP Input ─── */}
          <div className="space-y-2">
            <Label htmlFor="zipCodeShipping">CEP de Entrega</Label>
            <div className="flex gap-2">
              <Input
                id="zipCodeShipping"
                type="text"
                placeholder="00000-000"
                value={zipCode.length > 5 ? `${zipCode.slice(0, 5)}-${zipCode.slice(5)}` : zipCode}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/\D/g, "");
                  setZipCode(cleaned);
                }}
                maxLength={9}
                disabled={disabled || isLoading || !hasCartItems}
                className="flex-1"
              />
              <Button
                type="button"
                onClick={() => handleCalculateShipping()}
                disabled={disabled || isLoading || zipCode.replace(/\D/g, "").length < 8 || !hasCartItems}
                className={HOME_PRIMARY_ACTION_CLASS}
              >
                {isLoading ? "Calculando..." : "Calcular"}
              </Button>
            </div>
            {savedCep && !hasCalculated && (
              <p className="text-xs text-blue-600">CEP {savedCep.slice(0,5)}-{savedCep.slice(5)} carregado automaticamente</p>
            )}
            {routeDistanceKm !== null && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                <span>Distância estimada: {routeDistanceKm.toFixed(1).replace('.', ',')} km</span>
                <button type="button" className="font-semibold text-pink-600 hover:underline" onClick={() => setShowDestinationMap(true)}>
                  Abrir mapa para marcar localização
                </button>
              </div>
            )}
            {showDestinationMap && destinationLocation && <DeliveryLocationModal
              open={showDestinationMap}
              onOpenChange={setShowDestinationMap}
              addressInput={destinationAddressInput}
              onAddressInputChange={setDestinationAddressInput}
              onSearch={() => { void handleCalculateShipping(undefined, null); }}
              latitude={destinationLocation.latitude}
              longitude={destinationLocation.longitude}
              distanceKm={routeDistanceKm}
              onPositionChange={(latitude, longitude, address) => {
                const next = { latitude, longitude };
                setDestinationLocation(next);
                if (address) {
                  const typedNumber = destinationAddressInput.match(/(?:,|\s|n[ºo]?\.?\s*)?(\d{1,6})(?:\s|$)/i)?.[1] ?? "";
                  const resolvedAddress = address.number ? address : { ...address, number: typedNumber };
                  setDestinationAddressInput(resolvedAddress.formatted || destinationAddressInput);
                  if (resolvedAddress.postcode.length === 8) {
                    setZipCode(`${resolvedAddress.postcode.slice(0, 5)}-${resolvedAddress.postcode.slice(5)}`);
                    localStorage.setItem("checkout_cep", resolvedAddress.postcode);
                  }
                  onDestinationAddressResolved?.(resolvedAddress, next);
                }
                void handleCalculateShipping(undefined, next);
              }}
            />}
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* ─── Opções de entrega calculadas ─── */}
          {hasCalculated && deliveryMethods.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-700">Opções de entrega para {zipCode.slice(0,5)}-{zipCode.slice(5)}:</p>
              <RadioGroup
                aria-label="Opções de entrega calculadas"
                value={selectedMethod ?? ""}
                onValueChange={(v) => {
                  if (v !== "retirada") {
                    setSelectedMethod(v);
                    // Ao trocar transportadora, confirmar imediatamente
                    const method = deliveryMethods.find((m) => m.id === v);
                    if (method) onMethodSelected(method, zipCode.replace(/\D/g, ""));
                  }
                }}
              >
                {deliveryMethods.map((method) => (
                  <div
                    key={method.id}
                    className={`flex items-start gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                      selectedMethod === method.id
                        ? "border-pink-600 bg-pink-50"
                        : "border-gray-200 hover:border-pink-300 bg-white"
                    }`}
                    onClick={() => setSelectedMethod(method.id)}
                  >
                    <RadioGroupItem value={method.id} id={method.id} className="mt-1" />
                    <Label htmlFor={method.id} className="block min-w-0 flex-1 cursor-pointer">
                      <div className="flex min-w-0 items-start justify-between gap-3">
                        <span className="flex min-w-0 items-center gap-2 font-semibold leading-tight">
                          <span className="shrink-0">{getMethodIcon(method)}</span>
                          <span className="min-w-0 break-words">{method.name}</span>
                        </span>
                        <span className="shrink-0 text-right text-sm font-bold text-gray-800">{formatPrice(method.price)}</span>
                      </div>
                      <p className="mt-1 text-sm leading-5 text-gray-500">{method.description}</p>
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </div>
          )}

          {hasCalculated && deliveryMethods.length === 0 && (
            <p className="text-sm text-center text-gray-500 py-2">
              Nenhuma transportadora disponível para este CEP. Selecione "Retirar na Loja" ou tente outro CEP.
            </p>
          )}

          {localDeliveryNotice && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{localDeliveryNotice}</AlertDescription>
            </Alert>
          )}

          {/* ─── Botão Confirmar ─── */}
          <Button
            type="button"
            onClick={handleConfirmMethod}
            disabled={!selectedMethod || disabled}
            className={`w-full ${HOME_PRIMARY_ACTION_CLASS}`}
            size="lg"
          >
            Confirmar Entrega
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
