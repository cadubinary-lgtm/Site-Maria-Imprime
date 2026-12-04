import { buildCartShippingRequest, getCartItemDimensionsCm } from "@/lib/cart-shipping-request";
import { getEffectiveCartWeight } from "@/lib/print-run-weight";
import { getLocalDeliveryEligibility, type LocalMotoLimits, getLocalMotoDimensionMode, parseCustomDimensionsM } from "@/lib/local-delivery-eligibility";

export type ShippingCategory = "moto" | "carro" | "transportadora" | "retirada";

export function getShippingCategory(method?: string | null, label?: string | null): ShippingCategory {
  const text = `${method ?? ""} ${label ?? ""}`.toLowerCase();
  if (/retirada|pickup/.test(text)) return "retirada";
  if (/moto|motoboy/.test(text)) return "moto";
  if (/carro/.test(text)) return "carro";
  return "transportadora";
}

function eligibilityFor(items: any[], limits: LocalMotoLimits) {
  const request = buildCartShippingRequest(items, "00000000");
  return getLocalDeliveryEligibility({
    totalWeightKg: request.weight,
    dimensionsCm: [request.width, request.height, request.length],
    itemCount: request.itemCount,
    limits,
    items: items.map((item) => ({
      allowMotoExpress: item.allowMotoExpress,
      totalWeightKg: getEffectiveCartWeight(item) * Math.max(1, Number(item.quantity ?? 1)),
      carMaxWeightKg: Number(item.carMaxWeightKg ?? 0),
      dimensionsCm: getCartItemDimensionsCm(item),
      dimensionsM: [
        parseCustomDimensionsM(item.customDimensions)?.[0] ?? Number(item.productWidth ?? 0) / 100,
        parseCustomDimensionsM(item.customDimensions)?.[1] ?? Number(item.productHeight ?? 0) / 100,
        Number(item.productLength ?? 0) / 100,
      ],
      dimensionMode: getLocalMotoDimensionMode(item.calculationType),
      limits: {
        maxWeightKg: Number(item.motoMaxWeightKg ?? limits.maxWeightKg),
        maxWidthCm: Number(item.motoMaxWidthM ?? limits.maxWidthCm / 100) * 100,
        maxHeightCm: Number(item.motoMaxHeightM ?? limits.maxHeightCm / 100) * 100,
        maxLengthCm: Number(item.motoMaxLengthM ?? limits.maxLengthCm / 100) * 100,
        maxCartItems: Number(item.motoMaxCartItems ?? limits.maxCartItems),
      },
      limitsM: {
        maxWidthM: Number(item.motoMaxWidthM) > 0 ? Number(item.motoMaxWidthM) : limits.maxWidthCm / 100,
        maxHeightM: Number(item.motoMaxHeightM) > 0 ? Number(item.motoMaxHeightM) : limits.maxHeightCm / 100,
        maxLengthM: Number(item.motoMaxLengthM) > 0 ? Number(item.motoMaxLengthM) : limits.maxLengthCm / 100,
      },
      quantity: item.quantity,
    })),
  });
}

export function getNextQuantityShippingWarning(items: any[], itemId: number, limits: LocalMotoLimits, effectiveMethod?: string | null, effectiveLabel?: string | null): string | null {
  const current = items.find((item) => Number(item.id) === Number(itemId));
  if (!current) return null;
  const active = getShippingCategory(effectiveMethod ?? items[0]?.shippingMethod, effectiveLabel ?? items[0]?.shippingLabel);
  // Aumentar a quantidade nunca transforma uma transportadora em uma
  // modalidade local; a ordem válida é sempre Moto → Carro → Transportadora.
  if (active === "retirada" || active === "transportadora") return null;
  const currentEligibility = eligibilityFor(items, limits);
  // O alerta é somente preventivo: se a modalidade atual já está inválida,
  // não faz sentido simular mais uma unidade nem mostrar uma transição futura.
  // A recotação do carrinho deve substituir a modalidade efetiva por Carro ou
  // Transportadora antes de qualquer novo aviso.
  if ((active === "moto" && !currentEligibility.motoEligible)
    || (active === "carro" && !currentEligibility.carEligible)) return null;
  const nextItems = items.map((item) => item.id === current.id ? { ...item, quantity: Number(item.quantity ?? 1) + 1 } : item);
  const nextEligibility = eligibilityFor(nextItems, limits);
  const next: ShippingCategory = nextEligibility.motoEligible
    ? "moto"
    : nextEligibility.carEligible
      ? "carro"
      : "transportadora";
  const categoryRank: Record<ShippingCategory, number> = {
    retirada: -1,
    moto: 0,
    carro: 1,
    transportadora: 2,
  };
  // Aumentar quantidade só pode subir na hierarquia Moto → Carro →
  // Transportadora. Nunca mostre alertas invertidos, mesmo que um estado
  // antigo do carrinho ainda esteja temporariamente dessincronizado.
  if (active === next || categoryRank[next] <= categoryRank[active]) return null;
  const from = active === "moto" ? "Moto" : active === "carro" ? "Carro" : "Transportadora";
  const to = next === "moto" ? "Moto" : next === "carro" ? "Carro" : "Transportadora";
  return `Adicionar +1 unidade alterará o envio de ${from} para ${to} conforme o limite de peso/itens.`;
}

export function getCartMotoWeightLimit(items: any[], fallback: LocalMotoLimits): number {
  const configuredLimits = items
    .map((item) => Number(item?.motoMaxWeightKg ?? 0))
    .filter((value) => Number.isFinite(value) && value > 0);
  return configuredLimits.length ? Math.min(...configuredLimits) : Math.max(0, Number(fallback.maxWeightKg ?? 0));
}

export function getShippingRuleTooltip(items: any[], method?: string | null, label?: string | null): string {
  const request = buildCartShippingRequest(items, "00000000");
  const category = getShippingCategory(method, label);
  const mode = category === "moto" ? "Moto" : category === "carro" ? "Carro" : category === "retirada" ? "Retirada na Loja" : "Transportadora";
  const variableDimensions = items
    .filter((item) => item?.calculationType === "m2" || item?.calculationType === "metro_linear")
    .map(getCartItemDimensionsCm)
    .filter(([width, height]) => width > 0 || height > 0);
  const dimensionText = variableDimensions.length
    ? `, maior dimensão individual de ${Math.max(...variableDimensions.map(([width]) => width)).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} × ${Math.max(...variableDimensions.map(([, height]) => height)).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} cm`
    : "";
  return `Modalidade ${mode} definida com base no peso total de ${request.weight.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kg${dimensionText} e ${request.itemCount} item(ns), conforme as regras de entrega.`;
}
