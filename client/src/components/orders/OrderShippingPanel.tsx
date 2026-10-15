import type { ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface OrderShippingPanelProps {
  shippingMethod?: string;
  shippingLabel?: string;
  shippingPrice?: number | string;
  shippingEstimatedDays?: number | null;
  deliveryZipCode?: string;
  deliveryStreet?: string;
  deliveryNumber?: string;
  deliveryComplement?: string;
  deliveryNeighborhood?: string;
  deliveryCity?: string;
  deliveryState?: string;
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
  pickup: { label: "Retirar na Loja" },
  moto_express: { label: "Moto express" },
  carrier_1: { label: "Transportadora 1" },
  carrier_2: { label: "Transportadora 2" },
  carrier_3: { label: "Transportadora 3" },
};

function InfoLine({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-md bg-white px-4 py-3 text-sm" role="listitem">
      <span className="font-bold text-gray-800">{title}</span>
      <span className="text-gray-700">{children}</span>
    </div>
  );
}

export function OrderShippingPanel({
  shippingMethod,
  shippingLabel,
  shippingPrice,
  shippingEstimatedDays,
  deliveryZipCode,
  deliveryStreet,
  deliveryNumber,
  deliveryComplement,
  deliveryNeighborhood,
  deliveryCity,
  deliveryState,
  deliveryFullName,
  deliveryProtocol,
}: OrderShippingPanelProps) {
  const configuredMethod = SHIPPING_METHODS[shippingMethod || ""];
  const methodLabel = shippingMethod === "pickup" || /pickup|retirada/i.test(String(shippingMethod || shippingLabel || ""))
    ? "Retirar na Loja"
    : shippingLabel?.trim() || configuredMethod?.label || shippingMethod || "Não informado";
  const shippingAmount = Number(shippingPrice ?? 0);
  const formattedPrice = Number.isFinite(shippingAmount) && shippingAmount > 0
    ? new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(shippingAmount)
    : "Grátis (R$ 0,00)";
  const isPickup = [shippingMethod, shippingLabel]
    .filter(Boolean)
    .some((method) => /pickup|retirada/i.test(String(method)));
  const hasAddress = Boolean(deliveryStreet || deliveryZipCode || deliveryCity);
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
        <CardTitle className="text-lg">Logística e entrega</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-gray-50" role="list" aria-label="Informações de logística e entrega">
          <div className="space-y-px bg-gray-200">
            <InfoLine title="Método de Entrega:">{methodLabel}</InfoLine>
            <InfoLine title="Frete:">
              {formattedPrice}
              {shippingEstimatedDays && shippingEstimatedDays > 0 && (
                <span className="ml-1 text-xs text-gray-500">(previsão: até {shippingEstimatedDays} dia{shippingEstimatedDays !== 1 ? "s úteis" : " útil"})</span>
              )}
            </InfoLine>
          </div>

          {!isPickup && hasAddress && (
            <div className="mt-px space-y-px bg-gray-200" role="list" aria-label="Endereço de entrega">
              {deliveryFullName && <InfoLine title="Destinatário:">{deliveryFullName}</InfoLine>}
              {deliveryZipCode && <InfoLine title="CEP:">{deliveryZipCode}</InfoLine>}
              {deliveryStreet && <InfoLine title="Endereço:">{deliveryStreet}{deliveryNumber ? `, ${deliveryNumber}` : ""}{deliveryComplement ? ` — ${deliveryComplement}` : ""}</InfoLine>}
              {deliveryNeighborhood && <InfoLine title="Bairro:">{deliveryNeighborhood}</InfoLine>}
              {cityState && <InfoLine title="Cidade/UF:">{cityState}</InfoLine>}
            </div>
          )}

          {!isPickup && !hasAddress && (
            <div className="mt-px bg-white px-4 py-3 text-sm text-gray-600" role="listitem">
              O endereço de entrega ainda não foi informado no pedido.
            </div>
          )}

          {isPickup && (
            <div className="mt-px space-y-3 bg-gray-50 p-3" role="group" aria-label="Local de retirada">
              <InfoLine title="Local de Retirada:">Retirada na loja</InfoLine>
              {protocol ? (
                <ul className="space-y-2" role="list" aria-label="Protocolo de entrega">
                  <li className="flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-md bg-neutral-50 px-4 py-3 text-sm" role="listitem"><span className="font-bold text-gray-800">Tipo de Retirada:</span><span className="text-gray-700">{protocol.pickupType === "terceiros" ? "Terceiros" : "Cliente"}</span></li>
                  <li className="flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-md bg-neutral-50 px-4 py-3 text-sm" role="listitem"><span className="font-bold text-gray-800">Retirado por:</span><span className="text-gray-700">{protocol.responsibleName || "—"}</span></li>
                  <li className="flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-md bg-neutral-50 px-4 py-3 text-sm" role="listitem"><span className="font-bold text-gray-800">CPF:</span><span className="text-gray-700">{protocol.cpf || "—"}</span></li>
                  {protocol.relationship && <li className="flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-md bg-neutral-50 px-4 py-3 text-sm" role="listitem"><span className="font-bold text-gray-800">Relação:</span><span className="text-gray-700">{protocol.relationship}</span></li>}
                  <li className="flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-md bg-neutral-50 px-4 py-3 text-sm" role="listitem"><span className="font-bold text-gray-800">Entregue por:</span><span className="text-gray-700">{protocol.deliveredBy || "Sistema"}</span></li>
                  <li className="flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-md bg-neutral-50 px-4 py-3 text-sm" role="listitem"><span className="font-bold text-gray-800">Entregue em:</span><span className="text-gray-700">{protocol.deliveredAt ? new Date(protocol.deliveredAt).toLocaleString("pt-BR") : "—"}</span></li>
                </ul>
              ) : (
                <p className="px-4 text-xs text-gray-600">O pedido será disponibilizado para retirada após a confirmação de produção.</p>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
