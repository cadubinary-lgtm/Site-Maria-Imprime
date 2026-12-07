import { useEffect, useMemo, useState } from "react";
import { Check, Loader2, MapPin, Package, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DeliveryQuickFields } from "@/components/checkout/DeliveryQuickFields";
import { DeliveryLocationModal } from "@/components/checkout/DeliveryLocationModal";
import { DeliveryAddressModal } from "@/components/checkout/DeliveryAddressModal";
import type { ReverseGeocodedLocation } from "@/lib/reverse-geocoding";
import { geocodeAddress } from "@/lib/reverse-geocoding";
import { DEFAULT_DELIVERY_MAP_LOCATION } from "@/lib/delivery-map-defaults";
import { buildCartShippingRequest, getCartItemDimensionsCm } from "@/lib/cart-shipping-request";
import { filterShippingOptions } from "@/lib/shipping-option-filter";
import { getShippingPresentation } from "@/lib/shipping-option-presentation";
import { getEffectiveCartWeight } from "@/lib/print-run-weight";
import { getLocalDeliveryEligibility, DEFAULT_LOCAL_MOTO_LIMITS, getLocalMotoItemLimits, getLocalMotoItemDimensions } from "@/lib/local-delivery-eligibility";
import { trpc } from "@/lib/trpc";
import { getCartItemFreeShippingRules } from "@/lib/cart-free-shipping-rules";
import { toast } from "sonner";
import { formatDeliveryAddressLabel } from "@/lib/delivery-address";
import { resolveCartShippingOptions } from "@/lib/cart-shipping-selection";
import { getSavedCartDeliveryCoordinates, resolveCartDeliveryCoordinates } from "@/lib/cart-delivery-location";
import { useCustomerAuth } from "@/contexts/CustomerAuthContext";

type CartShippingItem = {
  quantity: number;
  priceAtCart?: number | string | null;
  freeShippingRules?: string | Record<string, unknown> | null;
  freeShippingLocalEnabled?: boolean | number | null;
  freeShippingLocalRules?: string | unknown[] | null;
  freeShippingCarrierEnabled?: boolean | number | null;
  freeShippingCarrierRules?: string | unknown[] | null;
  globalFreeShippingEligible?: boolean | null;
  shippingWeight?: number | string | null;
  productWeight?: number | string | null;
  productWidth?: number | string | null;
  productHeight?: number | string | null;
  productLength?: number | string | null;
  customDimensions?: string | null;
  calculationType?: string | null;
  allowMotoExpress?: boolean | null;
  motoMaxWeightKg?: number | string | null;
  motoMaxWidthM?: number | string | null;
  motoMaxHeightM?: number | string | null;
  motoMaxLengthM?: number | string | null;
  motoMaxCartItems?: number | string | null;
  carMaxWeightKg?: number | string | null;
  shippingMethod?: string | null;
  shippingPrice?: number | string | null;
  shippingLabel?: string | null;
  cepDestino?: string | null;
  deliveryAddress?: string | null;
  prazoHours?: number | null;
};

type ShippingQuote = {
  id: string | number;
  name?: string;
  company?: string;
  price?: number;
  deliveryDays?: number;
  daysToDeliver?: number;
  fixedType?: string;
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

function quoteText(quote: ShippingQuote) {
  return `${quote.name ?? ""} ${quote.company ?? ""}`;
}

export function CartShippingChangeModal({
  open,
  onOpenChange,
  items,
  motoLimits,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: CartShippingItem[];
  motoLimits: typeof DEFAULT_LOCAL_MOTO_LIMITS;
}) {
  const utils = trpc.useUtils();
  const calculateShipping = trpc.logistics.shipping.calculate.useMutation();
  const updateShipping = trpc.cart.updateShipping.useMutation();
  const { data: customerProfile } = trpc.customerAuth.getProfile.useQuery(undefined, { staleTime: 5 * 60 * 1000 });
  const { customer, isLoading: isCustomerLoading } = useCustomerAuth();
  const firstItem = items[0];
  const [cep, setCep] = useState("");
  const [address, setAddress] = useState("");
  const [coordinates, setCoordinates] = useState<{ latitude: number; longitude: number } | null>(null);
  const [distanceKm, setDistanceKm] = useState<number | null>(null);
  const [quotes, setQuotes] = useState<ShippingQuote[]>([]);
  const [selectedId, setSelectedId] = useState<string | number | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [loadingQuotes, setLoadingQuotes] = useState(false);
  const [mapAddress, setMapAddress] = useState("");
  const [addressDetails, setAddressDetails] = useState({ number: "", neighborhood: "", complement: "", reference: "" });
  const [detailsOpen, setDetailsOpen] = useState(false);

  const persistDeliverySnapshot = (snapshot: Record<string, unknown>) => {
    const normalized = {
      ...snapshot,
      ...(customer?.id != null ? { customerId: customer.id } : {}),
      confirmed: snapshot.confirmed ?? Boolean(snapshot.street || snapshot.city || snapshot.latitude || snapshot.longitude),
      updatedAt: Date.now(),
    };
    localStorage.setItem("cart_delivery_address", JSON.stringify(normalized));
    localStorage.setItem("checkout_delivery_address", JSON.stringify(normalized));
  };

  const pickupQuote: ShippingQuote = { id: "retirada", fixedType: "pickup", name: "Retirar na Loja", price: 0, deliveryDays: 0 };

  const request = useMemo(() => buildCartShippingRequest(items, cep, address), [items, cep, address]);
  const itemCount = items.reduce((sum, item) => sum + Math.max(0, Number(item.quantity) || 0), 0);
  const selectedQuote = quotes.find((quote) => String(quote.id) === String(selectedId)) ?? null;
  const isPickupShipping = /retirada|pickup/i.test(`${selectedId ?? firstItem?.shippingMethod ?? ""} ${selectedQuote?.name ?? ""} ${selectedQuote?.fixedType ?? ""}`);
  const hasAddressData = Boolean(cep || address || coordinates);
  const showAddressFields = !isPickupShipping || !hasAddressData;

  const calculateQuotes = async (nextCep: string, nextAddress = address, nextCoordinates = coordinates) => {
    const cleanCep = nextCep.replace(/\D/g, "").slice(0, 8);
    if (cleanCep.length !== 8) return;
    setLoadingQuotes(true);
    try {
      const nextRequest = buildCartShippingRequest(items, cleanCep, nextAddress);
      const activeCoordinates = nextCoordinates ?? await resolveCartDeliveryCoordinates();
      if (activeCoordinates && !nextCoordinates) setCoordinates(activeCoordinates);
      const destinationState = String(((nextAddress as any)?.state ?? (nextAddress as any)?.uf ?? (typeof nextAddress === "string" ? nextAddress.match(/\b([A-Za-z]{2})\s*$/)?.[1] : "") ?? "")).trim().toUpperCase();
      const result: any = await calculateShipping.mutateAsync({
        ...nextRequest,
        itemCount,
        subtotal: items.reduce((sum, item) => sum + Number(item.priceAtCart ?? 0) * Number(item.quantity ?? 1), 0),
        destinationState: destinationState.length === 2 ? destinationState : undefined,
        productFreeShippingRules: items.map((item) => getCartItemFreeShippingRules(item)),
        allProductsGlobalFreeShippingEligible: items.every((item) => item.globalFreeShippingEligible !== false),
        destinationLatitude: activeCoordinates?.latitude,
        destinationLongitude: activeCoordinates?.longitude,
      });
      const rawQuotes = filterShippingOptions((Array.isArray(result) ? result : (result.quotes ?? [])) as any[]) as ShippingQuote[];
      const productionDays = Math.max(...items.map((item) => Number(item.prazoHours ?? 0) / 24), 0);
      const eligibility = getLocalDeliveryEligibility({
        totalWeightKg: nextRequest.weight,
        dimensionsCm: [nextRequest.width, nextRequest.height, nextRequest.length],
        itemCount,
        limits: motoLimits,
        items: items.map((item) => ({
          allowMotoExpress: item.allowMotoExpress,
          totalWeightKg: getEffectiveCartWeight(item) * item.quantity,
          carMaxWeightKg: Number(item.carMaxWeightKg ?? 0),
          ...getLocalMotoItemDimensions(item),
          ...getLocalMotoItemLimits(item, motoLimits),
        })),
      });
      const { quotes: visibleTransportOptions, selected } = resolveCartShippingOptions(rawQuotes, eligibility, productionDays);
      const returnedPickup = rawQuotes.find((quote) => quote.fixedType === "pickup" || String(quote.id) === "retirada");
      const visible = [returnedPickup ?? pickupQuote, ...visibleTransportOptions.filter((quote) => quote.fixedType !== "pickup")];
      setQuotes(visible as ShippingQuote[]);
      setDistanceKm(Number.isFinite(Number(result.distanceKm)) ? Number(result.distanceKm) : null);
      const currentVisible = visible.find((quote) => String(quote.id) === String(firstItem?.shippingMethod));
      const selectedVisible = visible.find((quote) => String(quote.id) === String(selected?.id));
      setSelectedId(currentVisible?.id ?? selectedVisible?.id ?? visible[0]?.id ?? null);
    } catch {
      toast.error("Não foi possível atualizar as opções de entrega.");
    } finally {
      setLoadingQuotes(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    let saved: Record<string, any> = {};
    try {
      saved = JSON.parse(localStorage.getItem("cart_delivery_address") || localStorage.getItem("checkout_delivery_address") || "{}");
    } catch {
      saved = {};
    }
    const profile = customerProfile as any;
    const savedCustomerId = Number(saved.customerId);
    const belongsToAnotherCustomer = !isCustomerLoading && Number.isFinite(savedCustomerId) && savedCustomerId > 0 && savedCustomerId !== customer?.id;
    const anonymousSnapshotWhileLogged = !isCustomerLoading && customer?.id != null && !Number.isFinite(savedCustomerId);
    if (belongsToAnotherCustomer || anonymousSnapshotWhileLogged) {
      localStorage.removeItem("cart_delivery_address");
      localStorage.removeItem("checkout_delivery_address");
      localStorage.removeItem("checkout_cep");
      saved = {};
    }
    const hasSavedSnapshot = Boolean(
      saved.confirmed === true ||
      (saved.street && saved.zipCode && getSavedCartDeliveryCoordinates()),
    );
    const source = hasSavedSnapshot ? saved : profile?.addressStreet ? {
      zipCode: profile.addressZipCode,
      street: profile.addressStreet,
      number: profile.addressNumber,
      complement: profile.addressComplement || "",
      neighborhood: profile.addressNeighborhood,
      city: profile.addressCity,
      state: profile.addressState,
      reference: profile.addressReference || "",
      latitude: undefined,
      longitude: undefined,
    } : saved;
    // Nunca use cepDestino/deliveryAddress do item como fallback: itens criados
    // para Retirar na Loja podem carregar valores legados ou placeholders.
    const initialCep = String(source.zipCode || "").replace(/\D/g, "");
    const sourceBase = [source.street, source.city, source.state].filter(Boolean).join(", ");
    setCep(initialCep);
    setAddress(sourceBase);
    setCoordinates(Number.isFinite(Number(source.latitude)) && Number.isFinite(Number(source.longitude)) ? { latitude: Number(source.latitude), longitude: Number(source.longitude) } : null);
    setAddressDetails({ number: String(source.number ?? ""), neighborhood: String(source.neighborhood ?? ""), complement: String(source.complement ?? ""), reference: String(source.reference ?? "") });
    if (source.street || source.city || source.zipCode) persistDeliverySnapshot(source);
    const hasRealAddress = Boolean(initialCep.length === 8 && (source.street || source.city) || source.latitude || source.longitude);
    setSelectedId(hasRealAddress ? (firstItem?.shippingMethod ?? null) : "retirada");
    setQuotes([pickupQuote]);
    if (initialCep.length === 8) void calculateQuotes(initialCep, sourceBase, getSavedCartDeliveryCoordinates());
  }, [open, firstItem?.cepDestino, firstItem?.deliveryAddress, firstItem?.shippingMethod, customerProfile]);

  const handleCepChange = (value: string) => {
    const clean = value.replace(/\D/g, "").slice(0, 8);
    if (clean !== cep) {
      setAddress("");
      setCoordinates(null);
      setQuotes([pickupQuote]);
      setSelectedId("retirada");
      setAddressDetails({ number: "", neighborhood: "", complement: "", reference: "" });
      persistDeliverySnapshot({ zipCode: clean, street: "", number: "", neighborhood: "", complement: "", city: "", state: "", reference: "", latitude: null, longitude: null });
    }
    setCep(clean);
    if (clean.length === 8) {
      void fetch(`https://viacep.com.br/ws/${clean}/json/`).then((response) => response.json()).then((data) => {
        const nextAddress = [data?.logradouro, data?.bairro, data?.localidade, data?.uf].filter(Boolean).join(", ");
        setAddress(nextAddress);
        setAddressDetails((previous) => {
          const next = { ...previous, neighborhood: String(data?.bairro || previous.neighborhood) };
          persistDeliverySnapshot({ zipCode: clean, street: data?.logradouro || "", neighborhood: next.neighborhood, city: data?.localidade || "", state: data?.uf || "", number: next.number, complement: next.complement, reference: next.reference, latitude: coordinates?.latitude, longitude: coordinates?.longitude });
          return next;
        });
        if (!data?.bairro || !addressDetails.number) setDetailsOpen(true);
        void calculateQuotes(clean, nextAddress);
      }).catch(() => toast.error("Não foi possível consultar este CEP."));
    }
  };

  const handleUseLocation = async (location: ReverseGeocodedLocation, nextCoordinates: { latitude: number; longitude: number }) => {
    const nextCep = location.postcode.replace(/\D/g, "").slice(0, 8);
    const clearedDetails = { number: location.number || "", neighborhood: "", complement: "", reference: "" };
    setAddressDetails(clearedDetails);
    setAddress(location.formatted);
    setCoordinates(nextCoordinates);
    persistDeliverySnapshot({ zipCode: nextCep, street: location.street || location.formatted, number: clearedDetails.number, neighborhood: clearedDetails.neighborhood, complement: clearedDetails.complement, city: location.city, state: location.state, reference: clearedDetails.reference, latitude: nextCoordinates.latitude, longitude: nextCoordinates.longitude });
    if (nextCep.length === 8) {
      setCep(nextCep);
      await calculateQuotes(nextCep, location.formatted, nextCoordinates);
    }
  };

  const handleConfirm = async () => {
    if (!selectedQuote) return;
    try {
      const productionDays = Math.max(...items.map((item) => Number(item.prazoHours ?? 0) / 24), 0);
      const presentation = getShippingPresentation(selectedQuote, productionDays);
      await updateShipping.mutateAsync({
        shippingMethod: String(selectedQuote.id),
        shippingPrice: Number(selectedQuote.price ?? 0),
        shippingLabel: `${presentation.title}${presentation.deadline ? ` — ${presentation.deadline}` : ""}`,
        destinationCep: cep.length === 8 ? cep : undefined,
      });
      await utils.cart.getItems.invalidate();
      onOpenChange(false);
    } catch {
      toast.error("Não foi possível confirmar a forma de envio.");
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/45 p-3 sm:p-6" role="dialog" aria-modal="true" aria-labelledby="cart-shipping-modal-title">
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-4">
          <div><h2 id="cart-shipping-modal-title" className="text-lg font-bold text-slate-900">Alterar forma de envio</h2><p className="text-xs text-slate-500">Escolha o frete para todo o carrinho.</p></div>
          <button type="button" onClick={() => onOpenChange(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Fechar alteração de envio"><X className="h-5 w-5" /></button>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {showAddressFields && <DeliveryQuickFields
            idPrefix="cart-shipping-modal"
            cep={cep}
            onCepChange={handleCepChange}
            onCepSubmit={() => void calculateQuotes(cep)}
            onOpenMap={() => { setMapAddress(address || ""); setMapOpen(true); }}
            onUseLocation={handleUseLocation}
            loading={loadingQuotes || updateShipping.isPending}
          />}
          {!isPickupShipping && address && <div className="mt-3.5 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
            <div className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0" /><span className="min-w-0 flex-1 whitespace-normal leading-5">{formatDeliveryAddressLabel(firstItem?.deliveryAddress || address, addressDetails.neighborhood, addressDetails.number, addressDetails.reference, addressDetails.complement)}</span></div>
            <div className="mt-2 flex justify-end border-t border-green-200 pt-2"><Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs font-semibold text-pink-700 hover:bg-white/70 hover:text-pink-800" onClick={() => setDetailsOpen(true)} aria-label="Editar endereço de entrega">Editar</Button></div>
          </div>}
          {showAddressFields && <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600"><span className="flex items-center gap-2"><Package className="h-4 w-4" />Peso total considerado no frete</span><strong className="text-slate-800">{request.weight.toFixed(2)} kg</strong></div>}
          <div className="space-y-2">
            {loadingQuotes && <div className="flex items-center justify-center gap-2 py-6 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />Calculando opções...</div>}
            {!loadingQuotes && quotes.map((quote) => {
              const presentation = getShippingPresentation(quote, Math.max(...items.map((item) => Number(item.prazoHours ?? 0) / 24), 0));
              const selected = String(selectedId) === String(quote.id);
              const price = Number(quote.price ?? 0);
              const priceLabel = price < 0 ? `Desconto de ${formatCurrency(Math.abs(price))}` : price === 0 ? "Grátis" : formatCurrency(price);
              return <button key={String(quote.id)} type="button" onClick={() => setSelectedId(quote.id)} className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${selected ? "border-pink-400 bg-pink-50 ring-1 ring-pink-200" : "border-slate-200 hover:border-pink-200"}`}><span className="flex min-w-0 items-center gap-2"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-slate-300">{selected && <Check className="h-3.5 w-3.5 text-pink-600" />}</span><span className="min-w-0"><strong className="block truncate text-sm text-slate-800">{presentation.title}</strong><small className="text-xs text-slate-500">{presentation.deadline || "Disponível para o seu carrinho"}</small></span></span><strong className="ml-3 whitespace-nowrap text-sm text-pink-700">{priceLabel}</strong></button>;
            })}
            {!loadingQuotes && quotes.length === 0 && <p className="rounded-lg bg-slate-50 px-3 py-4 text-center text-sm text-slate-500">Digite seu CEP ou use sua localização para calcular o frete.</p>}
          </div>
        </div>
        <div className="flex shrink-0 justify-end gap-2 border-t border-slate-100 p-4"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button><Button type="button" className="bg-pink-600 text-white hover:bg-pink-700" disabled={!selectedQuote || updateShipping.isPending} onClick={() => void handleConfirm()}>{updateShipping.isPending ? "Salvando..." : "Confirmar envio"}</Button></div>
      </div>
          <DeliveryLocationModal open={mapOpen} onOpenChange={setMapOpen} addressInput={mapAddress} onAddressInputChange={setMapAddress} onSearch={async () => { try { const next = await geocodeAddress(mapAddress); const clearedDetails = { number: "", neighborhood: "", complement: "", reference: "" }; setAddressDetails(clearedDetails); setCoordinates(next); setAddress(mapAddress); persistDeliverySnapshot({ zipCode: cep, street: mapAddress, number: "", neighborhood: "", city: "", state: "", complement: addressDetails.complement, reference: "", latitude: next.latitude, longitude: next.longitude }); } catch { toast.error("Não foi possível localizar esse endereço."); } }} latitude={coordinates?.latitude ?? DEFAULT_DELIVERY_MAP_LOCATION.latitude} longitude={coordinates?.longitude ?? DEFAULT_DELIVERY_MAP_LOCATION.longitude} distanceKm={distanceKm} onPositionChange={(latitude, longitude, nextAddress) => { const clearedDetails = { number: nextAddress?.number || "", neighborhood: "", complement: "", reference: "" }; setAddressDetails(clearedDetails); setCoordinates({ latitude, longitude }); if (nextAddress?.formatted) setAddress(nextAddress.formatted); persistDeliverySnapshot({ zipCode: cep, street: nextAddress?.street || nextAddress?.formatted || address, number: clearedDetails.number, neighborhood: "", city: nextAddress?.city || "", state: nextAddress?.state || "", complement: clearedDetails.complement, reference: "", latitude, longitude }); }} onConfirm={() => { setMapOpen(false); persistDeliverySnapshot({ zipCode: cep, street: address, number: addressDetails.number, neighborhood: addressDetails.neighborhood, city: "", state: "", complement: addressDetails.complement, reference: addressDetails.reference, latitude: coordinates?.latitude, longitude: coordinates?.longitude }); setDetailsOpen(true); if (cep.length === 8) void calculateQuotes(cep, address, coordinates ?? undefined); }} />
          <DeliveryAddressModal
            open={detailsOpen}
            onOpenChange={setDetailsOpen}
            addressLabel={formatDeliveryAddressLabel(firstItem?.deliveryAddress || address, addressDetails.neighborhood, addressDetails.number, addressDetails.reference, addressDetails.complement)}
            neighborhood={addressDetails.neighborhood}
            number={addressDetails.number}
            complement={addressDetails.complement}
            reference={addressDetails.reference}
            onNeighborhoodChange={(value) => setAddressDetails((previous) => ({ ...previous, neighborhood: value }))}
            onNumberChange={(value) => setAddressDetails((previous) => ({ ...previous, number: value }))}
            onComplementChange={(value) => setAddressDetails((previous) => ({ ...previous, complement: value }))}
            onReferenceChange={(value) => setAddressDetails((previous) => ({ ...previous, reference: value }))}
            onSave={() => {
              persistDeliverySnapshot({ zipCode: cep, street: address, number: addressDetails.number, neighborhood: addressDetails.neighborhood, complement: addressDetails.complement, city: "", state: "", reference: addressDetails.reference, latitude: coordinates?.latitude, longitude: coordinates?.longitude });
              setDetailsOpen(false);
              if (cep.length === 8) void calculateQuotes(cep, address, coordinates ?? undefined);
            }}
            onFillLater={() => setDetailsOpen(false)}
          />
    </div>
  );
}
