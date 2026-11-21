export interface ShippingOptionForFilter {
  id: string | number;
  name?: string | null;
  company?: string | null;
  price?: number | null;
  deliveryDays?: number | null;
  fixedType?: string | null;
  isFixed?: boolean;
}

function normalizedText(option: ShippingOptionForFilter): string {
  return `${option.company ?? ""} ${option.name ?? ""}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function isPickup(option: ShippingOptionForFilter): boolean {
  const text = normalizedText(option);
  return option.fixedType === "pickup" || option.fixedType === "retirada" || text.includes("retirar na loja");
}

function isLocal(option: ShippingOptionForFilter): boolean {
  const text = normalizedText(option);
  return option.fixedType === "local" || text.includes("entrega local");
}

function isCorreiosPac(option: ShippingOptionForFilter): boolean {
  const text = normalizedText(option);
  return text.includes("correios") && /\bpac\b/.test(text);
}

function isCorreiosSedex(option: ShippingOptionForFilter): boolean {
  const text = normalizedText(option);
  return text.includes("correios") && /\bsedex\b/.test(text);
}

function isFasterPrivateOption(candidate: ShippingOptionForFilter, current: ShippingOptionForFilter | undefined): boolean {
  if (!current) return true;
  const candidateDays = Number(candidate.deliveryDays ?? Number.POSITIVE_INFINITY);
  const currentDays = Number(current.deliveryDays ?? Number.POSITIVE_INFINITY);
  if (candidateDays !== currentDays) return candidateDays < currentDays;
  return Number(candidate.price ?? Number.POSITIVE_INFINITY) < Number(current.price ?? Number.POSITIVE_INFINITY);
}

/**
 * Mantém a ordem original e limita as opções de transportadora à seleção comercial:
 * locais, PAC, SEDEX e a transportadora privada mais rápida.
 */
export function filterShippingOptions<T extends ShippingOptionForFilter>(options: T[], prioritizeLocal = false): T[] {
  if (prioritizeLocal) {
    return options.filter((option) => isPickup(option) || isLocal(option));
  }
  const allowed = new Set<string | number>();
  let fastestPrivate: T | undefined;

  for (const option of options) {
    if (isPickup(option) || isLocal(option) || isCorreiosPac(option) || isCorreiosSedex(option)) {
      allowed.add(option.id);
      continue;
    }
    if (isFasterPrivateOption(option, fastestPrivate)) fastestPrivate = option;
  }

  if (fastestPrivate) allowed.add(fastestPrivate.id);
  return options.filter((option) => allowed.has(option.id));
}
