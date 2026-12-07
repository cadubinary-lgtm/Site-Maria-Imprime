import { evaluateFreeShippingApplication, type FreeShippingApplicationInput } from "@shared/free-shipping-rules";

export type PricedShippingQuote = {
  id?: string | number | null; name?: string; company?: string; fixedType?: string; isFixed?: boolean;
  price?: number | string | null; originalPrice?: number | string | null; freeShippingApplied?: boolean; globalFreeShippingApplied?: boolean;
};

export function deliveryStateFromAddress(address: unknown, fallback?: unknown): string {
  let value: any = address;
  if (typeof address === "string") {
    try { value = JSON.parse(address); } catch { value = { state: address.match(/(?:^|[\s,\/–—-])([A-Z]{2})(?=\s*(?:$|[—–,]|Ref:))/i)?.[1] }; }
  }
  const state = String(value?.state ?? value?.uf ?? fallback ?? "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(state) ? state : "";
}

/** Não transforma ausência de distância em zero quilômetros. */
export function resolvedShippingDistance(value: unknown): number | null {
  return value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value)) ? Number(value) : null;
}

/** O custo cobrado e o preço riscado sempre pertencem à mesma modalidade. */
export function getEffectiveFreeShipping(input: FreeShippingApplicationInput & {
  quote: PricedShippingQuote | null;
  quotes?: PricedShippingQuote[];
  allProductsGlobalFreeShippingEligible?: boolean;
}) {
  const quote = input.quote;
  const rawPrice = Number(quote?.price ?? 0);
  const originalPrice = Number(quote?.originalPrice ?? rawPrice);
  const carrierQuotes = (input.quotes ?? []).filter(option => !option.isFixed && !/moto|motoboy|carro|entrega local|retirar|retirada|pickup/i.test(`${option.id ?? ""} ${option.name ?? ""} ${option.fixedType ?? ""}`));
  const cheapest = [...carrierQuotes].sort((a, b) => Number(a.originalPrice ?? a.price ?? 0) - Number(b.originalPrice ?? b.price ?? 0))[0];
  const application = evaluateFreeShippingApplication({ ...input, carrierIsCheapest: cheapest ? String(cheapest.id) === String(quote?.id) : quote?.freeShippingApplied === true });
  const isPickup = /retirar|retirada|pickup/i.test(`${input.shippingMethod ?? ""} ${input.shippingLabel ?? ""} ${quote?.fixedType ?? ""}`);
  // Frete global já autorizado pela cotação continua sendo respeitado.
  const eligible = !isPickup && (application.eligible || (quote?.globalFreeShippingApplied === true && input.allProductsGlobalFreeShippingEligible !== false));
  return { eligible, originalPrice, price: eligible && originalPrice > 0 ? 0 : quote?.freeShippingApplied ? originalPrice : rawPrice };
}
