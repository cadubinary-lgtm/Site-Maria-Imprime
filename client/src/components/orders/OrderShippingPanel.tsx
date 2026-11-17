import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Truck, MapPin, DollarSign, ClipboardCheck } from "lucide-react";
import { formatCpf } from "@/lib/inputMasks";

interface OrderShippingPanelProps {
  shippingMethod?: string;
  shippingLabel?: string;
  shippingPrice?: number | string;
  shippingEstimatedDays?: number | null;
  deliveryZipCode?: string;
  deliveryStreet?: string;
  deliveryNumber?: string;
  deliveryComplement?: string;
  deliveryReference?: string;
  deliveryNeighborhood?: string;
  deliveryCity?: string;
  deliveryState?: string;
  deliveryLatitude?: number | string | null;
  deliveryLongitude?: number | string | null;
  deliveryFullName?: string;
  deliveryProtocol?: string | {
    pickupType: "cliente" | "terceiros";
    responsibleName: string;
    cpf: string;
    relationship?: string;
    deliveredAt: string;
    deliveredBy?: string;
  } | null;
}

const SHIPPING_METHODS: Record<string, { label: string }> = {
  pickup: { label: "Retirada na loja" },
  moto_express: { label: "Moto express" },
  carrier_1: { label: "Transportadora 1" },
  carrier_2: { label: "Transportadora 2" },
  carrier_3: { label: "Transportadora 3" },
};

export function OrderShippingPanel({
  shippingMethod,
  shippingLabel,
  shippingPrice,
  shippingEstimatedDays,
  deliveryZipCode,
  deliveryStreet,
  deliveryNumber,
  deliveryComplement,
  deliveryReference,
  deliveryNeighborhood,
  deliveryCity,
  deliveryState,
  deliveryLatitude,
  deliveryLongitude,
  deliveryFullName,
  deliveryProtocol,
}: OrderShippingPanelProps) {
  const configuredMethod = SHIPPING_METHODS[shippingMethod || ""];
  const methodLabel = shippingMethod === "pickup" || /pickup|retirada/i.test(String(shippingMethod || shippingLabel || ""))
    ? "Retirar na Loja"
    : shippingLabel?.trim() || configuredMethod?.label || shippingMethod || "Não informado";
  const isPickup = [shippingMethod, shippingLabel].filter(Boolean).some((method) => /pickup|retirada/i.test(String(method)));
  const shippingAmount = Number(shippingPrice ?? 0);
  const formattedPrice = isPickup
    ? new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(shippingAmount)
    : Number.isFinite(shippingAmount) && shippingAmount > 0
      ? new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(shippingAmount)
      : "Grátis (R$ 0,00)";
  const hasAddress = Boolean(deliveryStreet || deliveryZipCode || deliveryCity);
  const latitude = Number(deliveryLatitude);
  const longitude = Number(deliveryLongitude);
  const hasCoordinates = Number.isFinite(latitude) && Number.isFinite(longitude);
  const mapUrl = hasCoordinates
    ? `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=18/${latitude}/${longitude}`
    : null;
  const cityState = [deliveryCity, deliveryState].filter(Boolean).join(", ");
  let protocol: {
    pickupType?: "cliente" | "terceiros";
    responsibleName?: string;
    cpf?: string;
    relationship?: string;
    deliveredAt?: string;
    deliveredBy?: string;
  } | null = null;
  try {
    protocol = typeof deliveryProtocol === "string" ? JSON.parse(deliveryProtocol) : deliveryProtocol;
  } catch {
    protocol = null;
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <Truck className="w-5 h-5 text-pink-600" aria-hidden="true" />
          Logística e entrega
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-gray-50" role="list" aria-label="Informações de logística e entrega">
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <div className="flex items-center gap-2 border-b border-gray-100 bg-white px-4 py-3 sm:border-b-0 sm:border-r" role="listitem">
              <Truck className="h-3.5 w-3.5 flex-shrink-0 text-pink-500" aria-hidden="true" />
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Método de entrega:</p>
              <span className="text-sm font-semibold text-gray-800">{methodLabel}</span>
            </div>
            <div className="flex items-center gap-2 bg-white px-4 py-3" role="listitem">
              <DollarSign className="h-3.5 w-3.5 flex-shrink-0 text-emerald-500" aria-hidden="true" />
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Frete:</p>
              <span className={`text-sm font-semibold ${shippingAmount > 0 ? "text-gray-800" : "text-emerald-700"}`}>{formattedPrice}</span>
              {!isPickup && shippingEstimatedDays && shippingEstimatedDays > 0 && (
                <span className="text-xs text-gray-500">(previsão: até {shippingEstimatedDays} dia{shippingEstimatedDays !== 1 ? "s úteis" : " útil"})</span>
              )}
            </div>
          </div>

          {!isPickup && hasAddress && (
            <div className="border-t border-gray-100 bg-white px-4 py-3" role="listitem">
              <div className="mb-3 flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-pink-500" aria-hidden="true" />
                <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Endereço de entrega</p>
              </div>
              <div className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2" role="list" aria-label="Endereço de entrega">
                {deliveryFullName && <div role="listitem"><p className="text-xs text-gray-500">Destinatário</p><p className="mt-0.5 font-medium text-gray-900">{deliveryFullName}</p></div>}
                {deliveryZipCode && <div role="listitem"><p className="text-xs text-gray-500">CEP</p><p className="mt-0.5 font-mono font-semibold text-gray-900">{deliveryZipCode}</p></div>}
                {deliveryStreet && <div className="sm:col-span-2" role="listitem"><p className="text-xs text-gray-500">Endereço</p><p className="mt-0.5 text-gray-900">{deliveryStreet}{deliveryNumber ? `, ${deliveryNumber}` : ""}{deliveryComplement ? ` — ${deliveryComplement}` : ""}</p></div>}
                {deliveryReference && <div className="sm:col-span-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2" role="listitem"><p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Ponto de referência</p><p className="mt-0.5 font-medium text-amber-900">{deliveryReference}</p></div>}
                {deliveryNeighborhood && <div role="listitem"><p className="text-xs text-gray-500">Bairro</p><p className="mt-0.5 text-gray-900">{deliveryNeighborhood}</p></div>}
                {cityState && <div role="listitem"><p className="text-xs text-gray-500">Cidade/UF</p><p className="mt-0.5 text-gray-900">{cityState}</p></div>}
                {mapUrl && <div role="listitem" className="sm:col-span-2"><a href={mapUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-pink-600 hover:text-pink-700 hover:underline"><MapPin className="h-4 w-4" aria-hidden="true" />Abrir localização no mapa</a><p className="mt-1 text-xs text-gray-400">Localização confirmada no checkout</p></div>}
              </div>
            </div>
          )}
          {!isPickup && !hasAddress && <div className="border-t border-gray-100 bg-white px-4 py-3 text-sm text-gray-600" role="listitem">O endereço de entrega ainda não foi informado no pedido.</div>}

          {isPickup && (
            <div className="border-t border-gray-100 bg-white px-4 py-3" role="listitem">
              <div className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 flex-shrink-0 text-emerald-500" aria-hidden="true" />
                <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Local de retirada:</p>
                <span className="text-sm font-semibold text-emerald-800">Avenida Antonio Ferreira dos Santos, 651 — Braga - Cabo Frio - RJ</span>
              </div>
            </div>
          )}
          {isPickup && protocol && (
            <div className="border-t border-gray-100 bg-white px-4 py-3" role="listitem">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-600">
                <ClipboardCheck className="h-3.5 w-3.5 text-pink-600" aria-hidden="true" />
                PROTOCOLO DE ENTREGA
              </p>
              <ul className="mt-2 space-y-2 pl-4 text-xs text-gray-700" role="list" aria-label="Protocolo de entrega">
                <li className="py-1"><strong>Tipo de Retirada:</strong> {protocol.pickupType === "terceiros" ? "Terceiros" : "Cliente"}</li>
                <li className="py-1"><strong>Retirado por:</strong> {protocol.responsibleName || "—"}</li>
                <li className="py-1"><strong>CPF:</strong> {protocol.cpf ? formatCpf(protocol.cpf) : "—"}</li>
                {protocol.relationship && <li className="py-1"><strong>Relação:</strong> {protocol.relationship}</li>}
                <li className="py-1"><strong>Entregue por:</strong> {protocol.deliveredBy || "Sistema"}</li>
                <li className="py-1"><strong>Entregue em:</strong> {protocol.deliveredAt ? new Date(protocol.deliveredAt).toLocaleString("pt-BR") : "—"}</li>
              </ul>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
