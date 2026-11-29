export const LOCAL_MOTO_MAX_WEIGHT_KG = 10;
export const LOCAL_MOTO_MAX_DIMENSION_CM = 100;
const MOTO_LIMIT_TOLERANCE = 0.001;

export interface LocalMotoLimits {
  maxWeightKg: number;
  maxWidthCm: number;
  maxHeightCm: number;
  maxLengthCm: number;
  maxCartItems: number;
}

export type LocalMotoDimensionMode = "none" | "width-height" | "all";
type LocalMotoMeterLimits = { maxWidthM?: number; maxHeightM?: number; maxLengthM?: number };

export function getLocalMotoDimensionMode(calculationType?: string | null): LocalMotoDimensionMode {
  if (calculationType === "m2" || calculationType === "metro_linear") return "width-height";
  if (calculationType === "unidade" || calculationType === "pacote") return "none";
  return "all";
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
  carMaxWeightKg?: number | null;
  dimensionsCm: Array<number | null | undefined>;
  dimensionsM?: Array<number | null | undefined>;
  dimensionMode?: LocalMotoDimensionMode;
  itemCount?: number;
  limits?: Partial<LocalMotoLimits>;
  limitsM?: LocalMotoMeterLimits;
  items?: LocalMotoItem[];
}

export interface LocalMotoItem {
  /** Quantidade deste produto, não a quantidade total de linhas do carrinho. */
  quantity?: number;
  allowMotoExpress?: boolean | null;
  totalWeightKg: number;
  carMaxWeightKg?: number | null;
  dimensionsCm: Array<number | null | undefined>;
  dimensionsM?: Array<number | null | undefined>;
  dimensionMode?: LocalMotoDimensionMode;
  limits?: Partial<LocalMotoLimits>;
  limitsM?: LocalMotoMeterLimits;
}

/**
 * Converte os limites salvos em um item para a estrutura compartilhada de
 * elegibilidade. O limite de itens permanece próprio desta linha/produto;
 * ele nunca deve ser reduzido pelo limite de outro produto do carrinho.
 */
export function getLocalMotoItemLimits(item?: {
  motoMaxWeightKg?: number | string | null;
  motoMaxWidthM?: number | string | null;
  motoMaxHeightM?: number | string | null;
  motoMaxLengthM?: number | string | null;
  motoMaxCartItems?: number | string | null;
  limits?: Partial<LocalMotoLimits> & {
    motoMaxWeightKg?: number | string | null;
    motoMaxWidthM?: number | string | null;
    motoMaxHeightM?: number | string | null;
    motoMaxLengthM?: number | string | null;
    motoMaxCartItems?: number | string | null;
    maxWeightKg?: number | string | null;
    maxWidthM?: number | string | null;
    maxHeightM?: number | string | null;
    maxLengthM?: number | string | null;
    maxCartItems?: number | string | null;
  };
}, base: LocalMotoLimits = DEFAULT_LOCAL_MOTO_LIMITS): { limits: LocalMotoLimits; limitsM: LocalMotoMeterLimits } {
  const safeItem = item ?? {};
  const nestedLimits = safeItem.limits ?? {};
  const widthM = Number(nestedLimits.motoMaxWidthM ?? nestedLimits.maxWidthM ?? safeItem.motoMaxWidthM ?? 0);
  const heightM = Number(nestedLimits.motoMaxHeightM ?? nestedLimits.maxHeightM ?? safeItem.motoMaxHeightM ?? 0);
  const lengthM = Number(nestedLimits.motoMaxLengthM ?? nestedLimits.maxLengthM ?? safeItem.motoMaxLengthM ?? 0);
  const weightKg = Number(nestedLimits.motoMaxWeightKg ?? nestedLimits.maxWeightKg ?? safeItem.motoMaxWeightKg ?? 0);
  const maxCartItems = Number(nestedLimits.motoMaxCartItems ?? nestedLimits.maxCartItems ?? safeItem.motoMaxCartItems ?? 0);
  const safeBase = base ?? DEFAULT_LOCAL_MOTO_LIMITS;
  return {
    limits: {
      maxWeightKg: weightKg > 0 ? weightKg : safeBase.maxWeightKg,
      maxWidthCm: (widthM > 0 ? widthM : safeBase.maxWidthCm / 100) * 100,
      maxHeightCm: (heightM > 0 ? heightM : safeBase.maxHeightCm / 100) * 100,
      maxLengthCm: (lengthM > 0 ? lengthM : safeBase.maxLengthCm / 100) * 100,
      maxCartItems: maxCartItems > 0 ? maxCartItems : safeBase.maxCartItems,
    },
    limitsM: {
      maxWidthM: widthM > 0 ? widthM : safeBase.maxWidthCm / 100,
      maxHeightM: heightM > 0 ? heightM : safeBase.maxHeightCm / 100,
      maxLengthM: lengthM > 0 ? lengthM : safeBase.maxLengthCm / 100,
    },
  };
}

export function mergeLocalMotoLimits(base: LocalMotoLimits, specific?: Partial<LocalMotoLimits>): LocalMotoLimits {
  if (!specific) return base;
  const positiveOrBase = (value: number | undefined, fallback: number) =>
    value !== undefined && Number.isFinite(value) && value > 0 ? value : fallback;
  return {
    maxWeightKg: Math.min(base.maxWeightKg, positiveOrBase(specific.maxWeightKg, base.maxWeightKg)),
    maxWidthCm: Math.min(base.maxWidthCm, positiveOrBase(specific.maxWidthCm, base.maxWidthCm)),
    maxHeightCm: Math.min(base.maxHeightCm, positiveOrBase(specific.maxHeightCm, base.maxHeightCm)),
    maxLengthCm: Math.min(base.maxLengthCm, positiveOrBase(specific.maxLengthCm, base.maxLengthCm)),
    // Diferentemente de peso e dimensões, o limite de itens pertence ao
    // produto da linha. Nunca aplicar o menor limite de outro produto.
    maxCartItems: positiveOrBase(specific.maxCartItems, base.maxCartItems),
  };
}

function getSingleRestrictionReason(input: Omit<LocalDeliveryEligibilityInput, "items">, limits: LocalMotoLimits): string | null {
  if (input.allowMotoExpress === false) {
    return "Este produto permite somente entrega por Carro.";
  }
  if (input.totalWeightKg > limits.maxWeightKg + MOTO_LIMIT_TOLERANCE) {
    return `A entrega por Moto não está disponível acima de ${limits.maxWeightKg} kg.`;
  }
  const dimensionMode = input.dimensionMode ?? "all";
  if (dimensionMode === "width-height" && input.dimensionsM) {
    const widthLimitM = input.limitsM?.maxWidthM ?? limits.maxWidthCm / 100;
    const firstDimensionM = Number(input.dimensionsM[0] ?? 0);
    const secondDimensionM = Number(input.dimensionsM[1] ?? 0);
    const rolledWidthM = Math.min(firstDimensionM, secondDimensionM);
    // Lonas e materiais em rolo são enrolados pelo menor lado e podem ser
    // empilhados no carrinho. Neste modo, somente a largura do rolo e o peso
    // participam da elegibilidade; altura máxima vale para produtos rígidos,
    // tratados pelo modo "all".
    if (rolledWidthM > widthLimitM + MOTO_LIMIT_TOLERANCE) {
      return "A entrega por Moto não está disponível para as dimensões máximas configuradas.";
    }
    return null;
  }
  const dimensionLimitsM = dimensionMode === "none"
    ? []
    : dimensionMode === "width-height"
      ? [input.limitsM?.maxWidthM ?? limits.maxWidthCm / 100, input.limitsM?.maxHeightM ?? limits.maxHeightCm / 100]
      : [input.limitsM?.maxWidthM ?? limits.maxWidthCm / 100, input.limitsM?.maxHeightM ?? limits.maxHeightCm / 100, input.limitsM?.maxLengthM ?? limits.maxLengthCm / 100];
  const rawDimensionsM = (input.dimensionsM?.length ? input.dimensionsM : input.dimensionsCm.map((dimension) => Number(dimension ?? 0) / 100))
    .map((dimension) => Number(dimension ?? 0));
  const dimensionsM = rawDimensionsM.length >= 2
    ? [Math.min(rawDimensionsM[0], rawDimensionsM[1]), Math.max(rawDimensionsM[0], rawDimensionsM[1]), ...rawDimensionsM.slice(2)]
    : rawDimensionsM;
  const dimensionsToCompareM = dimensionsM.slice(0, dimensionLimitsM.length);
  if (dimensionsToCompareM.some((dimension, index) => dimension > Number(dimensionLimitsM[index] ?? 0) + MOTO_LIMIT_TOLERANCE)) {
    const defaultLimit = limits.maxWidthCm === 100 && limits.maxHeightCm === 100 && limits.maxLengthCm === 100;
    return defaultLimit
      ? "A entrega por Moto não está disponível para dimensões acima de 1 metro."
      : "A entrega por Moto não está disponível para as dimensões máximas configuradas.";
  }
  return null;
}

export function getLocalMotoRestrictionReason(input: LocalDeliveryEligibilityInput): string | null {
  const limits = { ...DEFAULT_LOCAL_MOTO_LIMITS, ...input.limits };
  // Em carrinhos mistos, o limite de itens é por produto; o total global
  // continua sendo usado apenas quando não há itens detalhados disponíveis.
  if (!input.items?.length && input.itemCount !== undefined && input.itemCount > limits.maxCartItems) {
    return limits.maxCartItems === 1
      ? "A entrega por Moto é exclusiva para pedidos com apenas 1 item."
      : `A entrega por Moto é exclusiva para pedidos com até ${limits.maxCartItems} itens.`;
  }
  if (input.items?.length) {
    const minimumItemWeightLimit = Math.min(
      ...input.items.map((item) => mergeLocalMotoLimits(limits, item.limits).maxWeightKg),
    );
    if (input.totalWeightKg > minimumItemWeightLimit) {
      return `A entrega por Moto não está disponível acima de ${minimumItemWeightLimit} kg.`;
    }
    for (const item of input.items) {
      const itemLimits = mergeLocalMotoLimits(limits, item.limits);
      const itemReason = getSingleRestrictionReason(item, itemLimits);
      if (itemReason) return itemReason;
      const itemQuantity = Math.max(0, Number(item.quantity ?? 1));
      if (itemQuantity > itemLimits.maxCartItems) {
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

export interface LocalDeliveryEligibility {
  motoEligible: boolean;
  carEligible: boolean;
  hasLocalDelivery: boolean;
  motoReason: string | null;
  carReason: string | null;
}

/** O limite 0/nulo do Carro é ilimitado para manter compatibilidade com produtos existentes. */
export function getLocalDeliveryEligibility(input: LocalDeliveryEligibilityInput): LocalDeliveryEligibility {
  const motoReason = getLocalMotoRestrictionReason(input);
  const items = input.items?.length ? input.items : [input];
  const carLimits = items
    .map((item) => Number(item.carMaxWeightKg ?? input.carMaxWeightKg ?? 0))
    .filter((limit) => Number.isFinite(limit) && limit > 0);
  const carMaxWeight = carLimits.length ? Math.min(...carLimits) : Number.POSITIVE_INFINITY;
  const carEligible = input.totalWeightKg <= carMaxWeight;
  return {
    motoEligible: !motoReason,
    carEligible,
    hasLocalDelivery: !motoReason || carEligible,
    motoReason,
    carReason: carEligible ? null : `A entrega local por Carro não está disponível acima de ${carMaxWeight} kg.`,
  };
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

export function parseCustomDimensionsM(value: unknown): [number, number] | null {
  const parsed = parseCustomDimensionsCm(value);
  return parsed ? [parsed[0] / 100, parsed[1] / 100] : null;
}
