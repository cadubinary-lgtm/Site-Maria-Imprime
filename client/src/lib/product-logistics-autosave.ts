export interface ProductLogisticsDraft {
  weight: string;
  width: string;
  height: string;
  length: string;
  selectedCarriers: number[];
  allowMotoExpress?: boolean;
  motoMaxWeightKg?: string;
  motoMaxWidthCm?: string;
  motoMaxHeightCm?: string;
  motoMaxLengthCm?: string;
  motoMaxCartItems?: string;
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
    motoMaxWidthCm: normalize(draft.motoMaxWidthCm ?? "100"),
    motoMaxHeightCm: normalize(draft.motoMaxHeightCm ?? "100"),
    motoMaxLengthCm: normalize(draft.motoMaxLengthCm ?? "100"),
    motoMaxCartItems: normalize(draft.motoMaxCartItems ?? "1"),
  });
}

export function shouldAutoSaveProductLogistics(
  hasUserEdited: boolean,
  savedSignature: string | null,
  draft: ProductLogisticsDraft,
): boolean {
  return hasUserEdited && savedSignature !== null && savedSignature !== createProductLogisticsSignature(draft);
}
