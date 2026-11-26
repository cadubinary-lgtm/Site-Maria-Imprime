import { getShippingPresentation } from "./shipping-option-presentation";
import type { LocalDeliveryEligibility } from "./local-delivery-eligibility";

export type CartShippingQuote = {
  id: string | number;
  name?: string | null;
  company?: string | null;
  price?: number | string | null;
  fixedType?: string | null;
  [key: string]: unknown;
};

function quoteText(quote: CartShippingQuote) {
  return `${quote.name ?? ""} ${quote.company ?? ""}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function isPickup(quote: CartShippingQuote) {
  return quote.fixedType === "pickup" || /retirar na loja|retirada/.test(quoteText(quote));
}

function isLocal(quote: CartShippingQuote) {
  const text = quoteText(quote);
  return quote.fixedType === "local" || /entrega local|\bmoto\b|\bcarro\b|motoboy/.test(text);
}

function kind(quote: CartShippingQuote, productionDays: number) {
  const presentation = getShippingPresentation(quote as any, productionDays);
  const text = quoteText(quote);
  if (presentation.icon === "moto" || /\bmoto\b|motoboy/.test(text)) return "moto" as const;
  if (presentation.icon === "car" || /\bcarro\b/.test(text)) return "car" as const;
  return "carrier" as const;
}

/**
 * Única regra de escolha usada pelo CartPage, painel lateral e modal.
 * A lista recebida já deve vir da cotação oficial do backend; aqui apenas
 * filtramos elegibilidade e escolhemos a categoria substitutiva correta.
 */
export function resolveCartShippingOptions(
  rawQuotes: CartShippingQuote[],
  eligibility: LocalDeliveryEligibility,
  productionDays: number,
) {
  const quotes = rawQuotes.filter((quote) => {
    const category = kind(quote, productionDays);
    return (category !== "moto" || eligibility.motoEligible)
      && (category !== "car" || eligibility.carEligible);
  });
  const hasLocal = quotes.some(isLocal);
  const visible = hasLocal && eligibility.hasLocalDelivery
    ? quotes.filter((quote) => isPickup(quote) || isLocal(quote))
    : quotes;
  const pickup = visible.find(isPickup);
  const moto = visible.find((quote) => kind(quote, productionDays) === "moto");
  const car = visible.find((quote) => kind(quote, productionDays) === "car");
  const carriers = visible
    .filter((quote) => !isPickup(quote) && kind(quote, productionDays) === "carrier")
    .sort((a, b) => Number(a.price ?? Infinity) - Number(b.price ?? Infinity));
  const selected = eligibility.motoEligible && moto
    ? moto
    : eligibility.carEligible && car
      ? car
      : carriers[0] ?? pickup ?? visible[0] ?? null;
  return { quotes: visible, selected };
}
