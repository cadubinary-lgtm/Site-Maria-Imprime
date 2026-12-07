import { normalizeFreeShippingRules } from "./free-shipping-rules";

export const DEFAULT_FREE_SHIPPING_BANNER = {
  imageUrl: "/manus-storage/public/home-frete-gratis-original_eaafcab8.png",
  isActive: true,
};

export const promotionFlag = (value: unknown) => value === true || value === 1 || value === "1" || value === "true";

/** Projeção informativa das campanhas cadastradas. Não avalia pedidos ou cotações. */
export function getPromotionParticipant(product: {
  id: number; name: string; cardSubtitle?: string | null; isActive: unknown;
  freeShippingRules: unknown; globalFreeShippingEligible?: unknown;
}, globalEnabled: boolean) {
  if (!promotionFlag(product.isActive)) return null;
  const rules = normalizeFreeShippingRules(product.freeShippingRules);
  const local = rules.localEnabled ? rules.local : [];
  const carriers = rules.carriersEnabled ? rules.carriers : [];
  const global = globalEnabled && (product.globalFreeShippingEligible == null || promotionFlag(product.globalFreeShippingEligible));
  if (!local.length && !carriers.length && !global) return null;
  return {
    id: product.id,
    name: [product.name, product.cardSubtitle].filter(Boolean).join(" "),
    local, carriers, global,
  };
}
