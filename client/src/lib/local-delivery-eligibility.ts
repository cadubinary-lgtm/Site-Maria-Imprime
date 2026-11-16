export const LOCAL_MOTO_MAX_WEIGHT_KG = 10;
export const LOCAL_MOTO_MAX_DIMENSION_CM = 100;

export interface LocalMotoLimits {
  maxWeightKg: number;
  maxWidthCm: number;
  maxHeightCm: number;
  maxLengthCm: number;
  maxCartItems: number;
}

export const DEFAULT_LOCAL_MOTO_LIMITS: LocalMotoLimits = {
  maxWeightKg: LOCAL_MOTO_MAX_WEIGHT_KG,
  maxWidthCm: LOCAL_MOTO_MAX_DIMENSION_CM,
  maxHeightCm: LOCAL_MOTO_MAX_DIMENSION_CM,
  maxLengthCm: LOCAL_MOTO_MAX_DIMENSION_CM,
  maxCartItems: 1,
};

export interface LocalDeliveryEligibilityInput {
  allowMotoExpress?: boolean | null;
  totalWeightKg: number;
  dimensionsCm: Array<number | null | undefined>;
  itemCount?: number;
  limits?: Partial<LocalMotoLimits>;
  items?: LocalMotoItem[];
}

export interface LocalMotoItem {
  allowMotoExpress?: boolean | null;
  totalWeightKg: number;
  dimensionsCm: Array<number | null | undefined>;
  limits?: Partial<LocalMotoLimits>;
}

export function mergeLocalMotoLimits(base: LocalMotoLimits, specific?: Partial<LocalMotoLimits>): LocalMotoLimits {
  if (!specific) return base;
  return {
    maxWeightKg: Math.min(base.maxWeightKg, specific.maxWeightKg ?? base.maxWeightKg),
    maxWidthCm: Math.min(base.maxWidthCm, specific.maxWidthCm ?? base.maxWidthCm),
    maxHeightCm: Math.min(base.maxHeightCm, specific.maxHeightCm ?? base.maxHeightCm),
    maxLengthCm: Math.min(base.maxLengthCm, specific.maxLengthCm ?? base.maxLengthCm),
    maxCartItems: Math.min(base.maxCartItems, specific.maxCartItems ?? base.maxCartItems),
  };
}

function getSingleRestrictionReason(input: Omit<LocalDeliveryEligibilityInput, "items">, limits: LocalMotoLimits): string | null {
  if (input.allowMotoExpress === false) {
    return "Este produto permite somente entrega por Carro.";
  }
  if (input.totalWeightKg > limits.maxWeightKg) {
    return `A entrega por Moto não está disponível acima de ${limits.maxWeightKg} kg.`;
  }
  if (input.dimensionsCm.some((dimension, index) => Number(dimension ?? 0) > [limits.maxWidthCm, limits.maxHeightCm, limits.maxLengthCm][index])) {
    const defaultLimit = limits.maxWidthCm === 100 && limits.maxHeightCm === 100 && limits.maxLengthCm === 100;
    return defaultLimit
      ? "A entrega por Moto não está disponível para dimensões acima de 1 metro."
      : "A entrega por Moto não está disponível para as dimensões máximas configuradas.";
  }
  return null;
}

export function getLocalMotoRestrictionReason(input: LocalDeliveryEligibilityInput): string | null {
  const limits = { ...DEFAULT_LOCAL_MOTO_LIMITS, ...input.limits };
  if (input.itemCount !== undefined && input.itemCount > limits.maxCartItems) {
    return limits.maxCartItems === 1
      ? "A entrega por Moto é exclusiva para pedidos com apenas 1 item."
      : `A entrega por Moto é exclusiva para pedidos com até ${limits.maxCartItems} itens.`;
  }
  if (input.items?.length) {
    for (const item of input.items) {
      const itemLimits = mergeLocalMotoLimits(limits, item.limits);
      const itemReason = getSingleRestrictionReason(item, itemLimits);
      if (itemReason) return itemReason;
      if (input.itemCount !== undefined && input.itemCount > itemLimits.maxCartItems) {
        return itemLimits.maxCartItems === 1
          ? "A entrega por Moto é exclusiva para pedidos com apenas 1 item."
          : `A entrega por Moto é exclusiva para pedidos com até ${itemLimits.maxCartItems} itens.`;
      }
    }
    return null;
  }
  return getSingleRestrictionReason(input, limits);
}

export function canUseLocalMoto(input: LocalDeliveryEligibilityInput): boolean {
  return getLocalMotoRestrictionReason(input) === null;
}

export function parseCustomDimensionsCm(value: unknown): [number, number] | null {
  const text = String(value ?? "").trim();
  if (!text || !/\bm\b|metro/i.test(text) || /\bcm\b/i.test(text)) return null;
  const values = (text.match(/\d+(?:[.,]\d+)?/g) ?? [])
    .slice(0, 2)
    .map((part) => Number(part.replace(",", ".")))
    .filter((part) => Number.isFinite(part));
  return values.length === 2 ? [values[0] * 100, values[1] * 100] : null;
}
