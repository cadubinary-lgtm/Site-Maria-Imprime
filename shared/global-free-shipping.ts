export type GlobalFreeShippingSettings = {
  freeShippingEnabled?: boolean | number | string | null;
  freeShippingMinOrderValue?: number | string | null;
  freeShippingMaxWeightKg?: number | string | null;
  freeShippingMaxDistanceKm?: number | string | null;
};

export type GlobalFreeShippingEvaluation = {
  enabled: boolean;
  eligible: boolean;
  reason: "disabled" | "product_not_eligible" | "minimum_order_value" | "maximum_weight" | "maximum_distance" | "distance_unknown" | "eligible";
  minOrderValue: number;
  maxWeightKg: number;
  maxDistanceKm: number;
  subtotal: number;
  weightKg: number;
  distanceKm: number | null;
};

const finite = (value: unknown, fallback = 0) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

const isEnabled = (value: unknown) => value === true || value === 1 || value === "1" || value === "true";

/**
 * Avalia o pedido inteiro. Limites iguais a zero significam “não configurado”
 * para permitir ativar a camada gradualmente sem bloquear pedidos existentes.
 */
export function evaluateGlobalFreeShipping(
  settings: GlobalFreeShippingSettings | null | undefined,
  subtotal: number,
  weightKg: number,
  distanceKm?: number | null,
  allProductsEligible = true,
): GlobalFreeShippingEvaluation {
  const minOrderValue = Math.max(0, finite(settings?.freeShippingMinOrderValue));
  const maxWeightKg = Math.max(0, finite(settings?.freeShippingMaxWeightKg));
  const maxDistanceKm = Math.max(0, finite(settings?.freeShippingMaxDistanceKm));
  const normalizedSubtotal = Math.max(0, finite(subtotal));
  const normalizedWeight = Math.max(0, finite(weightKg));
  const normalizedDistance = distanceKm == null || !Number.isFinite(Number(distanceKm)) ? null : Number(distanceKm);
  const enabled = isEnabled(settings?.freeShippingEnabled);

  if (!enabled) return { enabled, eligible: false, reason: "disabled", minOrderValue, maxWeightKg, maxDistanceKm, subtotal: normalizedSubtotal, weightKg: normalizedWeight, distanceKm: normalizedDistance };
  if (!allProductsEligible) return { enabled, eligible: false, reason: "product_not_eligible", minOrderValue, maxWeightKg, maxDistanceKm, subtotal: normalizedSubtotal, weightKg: normalizedWeight, distanceKm: normalizedDistance };
  if (minOrderValue > 0 && normalizedSubtotal + 0.001 < minOrderValue) return { enabled, eligible: false, reason: "minimum_order_value", minOrderValue, maxWeightKg, maxDistanceKm, subtotal: normalizedSubtotal, weightKg: normalizedWeight, distanceKm: normalizedDistance };
  if (maxWeightKg > 0 && normalizedWeight > maxWeightKg + 0.001) return { enabled, eligible: false, reason: "maximum_weight", minOrderValue, maxWeightKg, maxDistanceKm, subtotal: normalizedSubtotal, weightKg: normalizedWeight, distanceKm: normalizedDistance };
  if (maxDistanceKm > 0 && normalizedDistance == null) return { enabled, eligible: false, reason: "distance_unknown", minOrderValue, maxWeightKg, maxDistanceKm, subtotal: normalizedSubtotal, weightKg: normalizedWeight, distanceKm: normalizedDistance };
  if (maxDistanceKm > 0 && normalizedDistance! > maxDistanceKm + 0.001) return { enabled, eligible: false, reason: "maximum_distance", minOrderValue, maxWeightKg, maxDistanceKm, subtotal: normalizedSubtotal, weightKg: normalizedWeight, distanceKm: normalizedDistance };
  return { enabled, eligible: true, reason: "eligible", minOrderValue, maxWeightKg, maxDistanceKm, subtotal: normalizedSubtotal, weightKg: normalizedWeight, distanceKm: normalizedDistance };
}

export function globalFreeShippingReasonMessage(evaluation: GlobalFreeShippingEvaluation): string {
  switch (evaluation.reason) {
    case "minimum_order_value": return `Faltam R$ ${(evaluation.minOrderValue - evaluation.subtotal).toFixed(2).replace(".", ",")} para o frete grátis.`;
    case "product_not_eligible": return "Um dos produtos do pedido não participa do frete grátis.";
    case "maximum_weight": return `O pedido ultrapassou o limite de ${evaluation.maxWeightKg.toFixed(2).replace(".", ",")} kg para frete grátis.`;
    case "maximum_distance": return `A distância ultrapassa o limite de ${evaluation.maxDistanceKm.toFixed(2).replace(".", ",")} km para frete grátis.`;
    case "distance_unknown": return "Informe uma localização válida para verificar o frete grátis.";
    case "eligible": return "Frete grátis aplicado ao pedido.";
    default: return "Frete grátis indisponível para este pedido.";
  }
}
