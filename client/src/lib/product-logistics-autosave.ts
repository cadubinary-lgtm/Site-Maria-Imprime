export interface ProductLogisticsDraft {
  weight: string;
  width: string;
  height: string;
  length: string;
  selectedCarriers: number[];
  allowMotoExpress?: boolean;
  motoMaxWeightKg?: string;
  motoMaxWidthM?: string;
  motoMaxHeightM?: string;
  motoMaxLengthM?: string;
  motoMaxCartItems?: string;
  carMaxWeightKg?: string;
  freeShippingRules?: unknown;
  globalFreeShippingEligible?: boolean;
}

// Comparar valores equivalentes sem tratar formatação decimal como alteração.
export function createProductLogisticsSignature(draft: ProductLogisticsDraft): string {
  const normalize = (value: string) => {
    if (value.trim() === "") return "";
    const number = Number(value);
    return Number.isFinite(number) ? number : value;
  };
  return JSON.stringify({
    weight: normalize(draft.weight),
    width: normalize(draft.width),
    height: normalize(draft.height),
    length: normalize(draft.length),
    selectedCarriers: [...draft.selectedCarriers].sort((a, b) => a - b),
    allowMotoExpress: draft.allowMotoExpress !== false,
    motoMaxWeightKg: normalize(draft.motoMaxWeightKg ?? "10"),
    motoMaxWidthM: normalize(draft.motoMaxWidthM ?? "1.00"),
    motoMaxHeightM: normalize(draft.motoMaxHeightM ?? "1.00"),
    motoMaxLengthM: normalize(draft.motoMaxLengthM ?? "1.00"),
    motoMaxCartItems: normalize(draft.motoMaxCartItems ?? "1"),
    carMaxWeightKg: normalize(draft.carMaxWeightKg ?? "0"),
    freeShippingRules: draft.freeShippingRules ?? null,
    globalFreeShippingEligible: draft.globalFreeShippingEligible !== false,
  });
}

export function shouldAutoSaveProductLogistics(
  hasUserEdited: boolean,
  savedSignature: string | null,
  draft: ProductLogisticsDraft,
): boolean {
  return hasUserEdited && savedSignature !== null && savedSignature !== createProductLogisticsSignature(draft);
}
