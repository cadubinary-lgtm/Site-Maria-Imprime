export type PrintRunVariationType = {
  name?: unknown;
  options?: Array<{ name?: unknown }>;
};

/** Converts labels such as "1.000", "10 000" and "500" to an integer run size. */
export function parsePrintRunValue(value: unknown): number | null {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (!digits) return null;
  const parsed = Number(digits);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function isPrintRunType(name: unknown): boolean {
  return String(name ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase() === "tiragem";
}

/** Returns selected run / smallest configured run, or 1 when no Tiragem is present. */
export function getPrintRunWeightMultiplier(
  variationTypes: PrintRunVariationType[] | null | undefined,
  selectedVariations: Record<number, number> | null | undefined,
): number {
  const printRunType = (variationTypes ?? []).find(type => isPrintRunType(type.name));
  if (!printRunType) return 1;
  const options = (printRunType.options ?? [])
    .map(option => parsePrintRunValue(option.name))
    .filter((value): value is number => value !== null);
  if (options.length === 0) return 1;
  const baseRun = Math.min(...options);
  const selectedOptionId = selectedVariations?.[Number((printRunType as any).id)];
  const selectedOption = (printRunType.options ?? []).find((option: any) => option.id === selectedOptionId);
  const selectedRun = parsePrintRunValue(selectedOption?.name) ?? baseRun;
  return selectedRun / baseRun;
}

/** Same calculation for the JSON snapshot saved in cart/order records. */
export function getPrintRunMultiplierFromSnapshot(snapshot: unknown): number {
  if (!snapshot) return 1;
  try {
    const values = typeof snapshot === "string" ? JSON.parse(snapshot) : snapshot;
    const run = Array.isArray(values)
      ? values.find((item: any) => isPrintRunType(item?.name ?? item?.type))
      : null;
    const selected = parsePrintRunValue(run?.value ?? run?.option);
    return selected ? selected / (parsePrintRunValue(run?.baseValue) ?? selected) : 1;
  } catch {
    return 1;
  }
}

/** Returns the effective unit/package weight stored in the cart, with a Tiragem fallback for legacy rows. */
export function getEffectiveCartWeight(item: {
  shippingWeight?: unknown;
  productWeight?: unknown;
  variationSnapshot?: unknown;
}): number {
  const storedWeight = Number(item.shippingWeight);
  const printRunMultiplier = getPrintRunMultiplierFromSnapshot(item.variationSnapshot);
  // Itens com Tiragem precisam usar o peso-base do produto e a proporção da
  // tiragem selecionada. Isso corrige linhas antigas que salvaram apenas o
  // peso da menor tiragem em shippingWeight.
  if (printRunMultiplier !== 1) {
    const baseWeight = Number(item.productWeight);
    const safeBaseWeight = Number.isFinite(baseWeight) && baseWeight > 0
      ? baseWeight
      : (Number.isFinite(storedWeight) && storedWeight > 0 ? storedWeight : 0.5);
    return safeBaseWeight * printRunMultiplier;
  }
  if (Number.isFinite(storedWeight) && storedWeight > 0) return storedWeight;
  const baseWeight = Number(item.productWeight);
  const safeBaseWeight = Number.isFinite(baseWeight) && baseWeight > 0 ? baseWeight : 0.5;
  return safeBaseWeight;
}
