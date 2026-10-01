export function calculateCardPriceFromBase(basePrice: number, feePercentage: number): number {
  const safeBase = Number.isFinite(basePrice) ? Math.max(0, basePrice) : 0;
  const safeFee = Number.isFinite(feePercentage) ? Math.max(0, feePercentage) : 0;
  return Math.round(safeBase * (1 + safeFee / 100) * 100) / 100;
}
