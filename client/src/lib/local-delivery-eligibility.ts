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
}

export function getLocalMotoRestrictionReason(input: LocalDeliveryEligibilityInput): string | null {
  const limits = { ...DEFAULT_LOCAL_MOTO_LIMITS, ...input.limits };
  if (input.itemCount !== undefined && input.itemCount > limits.maxCartItems) {
    return limits.maxCartItems === 1
      ? "A entrega por Moto é exclusiva para pedidos com apenas 1 item."
      : `A entrega por Moto é exclusiva para pedidos com até ${limits.maxCartItems} itens.`;
  }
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

export function canUseLocalMoto(input: LocalDeliveryEligibilityInput): boolean {
  return getLocalMotoRestrictionReason(input) === null;
}
