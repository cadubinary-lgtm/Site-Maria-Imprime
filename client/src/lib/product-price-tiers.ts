export type ProductPriceTierLike = { minQuantity: number | string; maxQuantity: number | string | null; unitPrice: number | string };

export function resolveTierPrice(tiers: ProductPriceTierLike[], quantity: number): number | null {
  const safeQuantity = Math.max(1, Math.floor(quantity));
  const eligible = tiers
    .filter((tier) => safeQuantity >= Number(tier.minQuantity) && (tier.maxQuantity == null || safeQuantity <= Number(tier.maxQuantity)))
    .sort((a, b) => Number(b.minQuantity) - Number(a.minQuantity));
  return eligible[0] ? Number(eligible[0].unitPrice) : null;
}

export function getNextTierMessage(tiers: ProductPriceTierLike[], quantity: number): string | null {
  const safeQuantity = Math.max(1, Math.floor(quantity));
  const next = tiers.filter((tier) => Number(tier.minQuantity) > safeQuantity).sort((a, b) => Number(a.minQuantity) - Number(b.minQuantity))[0];
  if (!next) return null;
  return `Adicione mais ${Number(next.minQuantity) - safeQuantity} unidades para ativar o preço de atacado e pagar menos por unidade!`;
}
