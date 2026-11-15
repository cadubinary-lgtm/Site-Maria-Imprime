export const LOCAL_MOTO_MAX_WEIGHT_KG = 10;
export const LOCAL_MOTO_MAX_DIMENSION_CM = 100;

export interface LocalDeliveryEligibilityInput {
  allowMotoExpress?: boolean | null;
  totalWeightKg: number;
  dimensionsCm: Array<number | null | undefined>;
  itemCount?: number;
}

export function getLocalMotoRestrictionReason(input: LocalDeliveryEligibilityInput): string | null {
  if (input.itemCount !== undefined && input.itemCount > 1) {
    return "A entrega por Moto é exclusiva para pedidos com apenas 1 item.";
  }
  if (input.allowMotoExpress === false) {
    return "Este produto permite somente entrega por Carro.";
  }
  if (input.totalWeightKg > LOCAL_MOTO_MAX_WEIGHT_KG) {
    return "A entrega por Moto não está disponível acima de 10 kg.";
  }
  if (input.dimensionsCm.some((dimension) => Number(dimension ?? 0) > LOCAL_MOTO_MAX_DIMENSION_CM)) {
    return "A entrega por Moto não está disponível para dimensões acima de 1 metro.";
  }
  return null;
}

export function canUseLocalMoto(input: LocalDeliveryEligibilityInput): boolean {
  return getLocalMotoRestrictionReason(input) === null;
}
