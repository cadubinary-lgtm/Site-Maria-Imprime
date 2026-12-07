export type LocalFreeShippingRule = {
  minDistanceKm: number;
  maxDistanceKm: number;
  minOrderValue: number;
  maxWeightKg: number;
  pickupDiscount?: number;
};

export type CarrierFreeShippingRule = {
  state: string;
  minOrderValue: number;
  maxWeightKg: number;
};

export type ProductFreeShippingRules = {
  localEnabled: boolean;
  local: LocalFreeShippingRule[];
  carriersEnabled: boolean;
  carriers: CarrierFreeShippingRule[];
};

export const EMPTY_FREE_SHIPPING_RULES: ProductFreeShippingRules = {
  localEnabled: false,
  local: [],
  carriersEnabled: false,
  carriers: [],
};

/** Combina snapshot legado e campos separados, priorizando os campos presentes. */
export function mergeFreeShippingRuleFields(
  value: unknown,
  fields?: { localEnabled?: unknown; localRules?: unknown; carrierEnabled?: unknown; carrierRules?: unknown },
): ProductFreeShippingRules {
  const base = normalizeFreeShippingRules(value);
  if (!fields) return base;
  const parseArray = (candidate: unknown) => {
    if (candidate === undefined || candidate === null || candidate === "") return undefined;
    if (Array.isArray(candidate)) return candidate;
    if (typeof candidate === "string") {
      try { const parsed = JSON.parse(candidate); return Array.isArray(parsed) ? parsed : undefined; } catch { return undefined; }
    }
    return undefined;
  };
  const local = parseArray(fields.localRules);
  const carriers = parseArray(fields.carrierRules);
  return normalizeFreeShippingRules({
    localEnabled: fields.localEnabled === undefined ? base.localEnabled : Boolean(Number(fields.localEnabled)),
    local: local ?? base.local,
    carriersEnabled: fields.carrierEnabled === undefined ? base.carriersEnabled : Boolean(Number(fields.carrierEnabled)),
    carriers: carriers ?? base.carriers,
  });
}

const finite = (value: unknown, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

export function normalizeFreeShippingRules(value: unknown): ProductFreeShippingRules {
  let raw: any = value;
  if (typeof raw === "string") {
    try { raw = JSON.parse(raw); } catch { raw = null; }
  }
  if (!raw || typeof raw !== "object") return EMPTY_FREE_SHIPPING_RULES;
  const local = Array.isArray(raw.local) ? raw.local : Array.isArray(raw.localRules) ? raw.localRules : [];
  const carriers = Array.isArray(raw.carriers) ? raw.carriers : Array.isArray(raw.carrierRules) ? raw.carrierRules : [];
  return {
    localEnabled: raw.localEnabled === true || raw.enabledLocal === true,
    local: local.map((rule: any) => ({
      minDistanceKm: Math.max(0, finite(rule.minDistanceKm ?? rule.minKm)),
      maxDistanceKm: Math.max(0, finite(rule.maxDistanceKm ?? rule.maxKm)),
      minOrderValue: Math.max(0, finite(rule.minOrderValue)),
      maxWeightKg: Math.max(0, finite(rule.maxWeightKg)),
      ...(rule.pickupDiscount !== undefined && rule.pickupDiscount !== "" ? { pickupDiscount: Math.max(0, finite(rule.pickupDiscount)) } : {}),
    })).filter((rule: LocalFreeShippingRule) => rule.maxDistanceKm >= rule.minDistanceKm),
    carriers: carriers.map((rule: any) => ({
      state: String(rule.state ?? "").trim().toUpperCase(),
      minOrderValue: Math.max(0, finite(rule.minOrderValue)),
      maxWeightKg: Math.max(0, finite(rule.maxWeightKg)),
    })).filter((rule: CarrierFreeShippingRule) => /^[A-Z]{2}$/.test(rule.state)),
    carriersEnabled: raw.carriersEnabled === true || raw.enabledCarriers === true,
  };
}

export function validateFreeShippingRules(rules: unknown): ProductFreeShippingRules {
  const normalized = normalizeFreeShippingRules(rules);
  const local = [...normalized.local].sort((a, b) => a.minDistanceKm - b.minDistanceKm);
  for (let i = 1; i < local.length; i++) {
    if (local[i].minDistanceKm < local[i - 1].maxDistanceKm) throw new Error("As faixas locais não podem se sobrepor.");
  }
  const states = new Set<string>();
  for (const rule of normalized.carriers) {
    if (states.has(rule.state)) throw new Error(`A UF ${rule.state} foi cadastrada mais de uma vez.`);
    states.add(rule.state);
  }
  return { ...normalized, local };
}

export function findLocalFreeShippingRule(rules: ProductFreeShippingRules, distanceKm: number, subtotal: number, weightKg: number) {
  if (!rules.localEnabled) return undefined;
  return rules.local.find(rule => distanceKm >= rule.minDistanceKm - 0.001 && distanceKm <= rule.maxDistanceKm + 0.001 && subtotal >= rule.minOrderValue && weightKg <= rule.maxWeightKg + 0.001);
}

export function findCarrierFreeShippingRule(rules: ProductFreeShippingRules, state: string, subtotal: number, weightKg: number) {
  if (!rules.carriersEnabled) return undefined;
  const uf = state.trim().toUpperCase();
  return rules.carriers.find(rule => rule.state === uf && subtotal >= rule.minOrderValue && weightKg <= rule.maxWeightKg + 0.001);
}

export type FreeShippingApplicationInput = {
  ruleValues: unknown[];
  subtotal: number;
  weightKg: number;
  distanceKm?: number | null;
  state?: string;
  shippingMethod?: string | null;
  shippingLabel?: string | null;
  carrierIsCheapest?: boolean;
};

/** Avalia o benefício para a modalidade efetivamente selecionada, nunca apenas pela barra de progresso. */
export function evaluateFreeShippingApplication(input: FreeShippingApplicationInput) {
  const shippingText = `${input.shippingMethod ?? ""} ${input.shippingLabel ?? ""}`.toLowerCase();
  if (!shippingText.trim() || /retirar|retirada|pickup/.test(shippingText)) return { eligible: false, kind: null as "local" | "carrier" | null, rule: undefined };
  const rules = input.ruleValues.map(normalizeFreeShippingRules);
  if (!rules.length) return { eligible: false, kind: null as "local" | "carrier" | null, rule: undefined };
  const subtotal = Math.max(0, finite(input.subtotal));
  const weightKg = Math.max(0, finite(input.weightKg));
  const distanceKm = input.distanceKm == null ? null : finite(input.distanceKm, NaN);
  const state = String(input.state ?? "").trim().toUpperCase();
  const isLocal = /moto|motoboy|carro|entrega local|local-distance/.test(shippingText);

  if (isLocal && distanceKm != null && Number.isFinite(distanceKm) && rules.every(rule => rule.localEnabled)) {
    const matches = rules.map(rule => findLocalFreeShippingRule(rule, distanceKm, subtotal, weightKg));
    if (matches.every(Boolean)) return { eligible: true, kind: "local" as const, rule: matches.find(Boolean) };
  }

  if (!isLocal && input.carrierIsCheapest === true && /^[A-Z]{2}$/.test(state) && rules.every(rule => rule.carriersEnabled)) {
    const matches = rules.map(rule => findCarrierFreeShippingRule(rule, state, subtotal, weightKg));
    if (matches.every(Boolean)) return { eligible: true, kind: "carrier" as const, rule: matches.find(Boolean) };
  }

  return { eligible: false, kind: null as "local" | "carrier" | null, rule: undefined };
}

/** A distância é necessária para regras por km, mesmo com CEP local já encontrado. */
export function shouldResolveDistanceForFreeShipping(
  matchedLocalCepRule: boolean,
  globalFreeShippingEnabled: boolean | undefined,
  productRuleValues: unknown[],
) {
  const hasProductLocalDistanceRule = productRuleValues
    .map(normalizeFreeShippingRules)
    .some(rules => rules.localEnabled && rules.local.length > 0);
  return !matchedLocalCepRule || globalFreeShippingEnabled === true || hasProductLocalDistanceRule;
}

export function chooseCheapestShippingOption<T extends { price?: number | string; name?: string; company?: string }>(options: T[]) {
  return [...options].sort((a, b) => Number(a.price ?? 0) - Number(b.price ?? 0))[0];
}

/** Retorna a menor meta de subtotal entre as regras configuradas para todos os itens. */
export function getFreeShippingProgressTarget(
  ruleValues: unknown[],
  subtotal: number,
  weightKg: number,
  distanceKm?: number | null,
  state?: string,
) {
  const rules = ruleValues.map(normalizeFreeShippingRules);
  if (!rules.length) return null;
  const targets: number[] = [];
  const normalizedState = String(state ?? "").trim().toUpperCase();
  const localRules = rules.map(rule => rule.localEnabled ? rule.local.filter(item =>
    (distanceKm == null || (distanceKm >= item.minDistanceKm - 0.001 && distanceKm <= item.maxDistanceKm + 0.001)) &&
    weightKg <= item.maxWeightKg + 0.001
  ) : []);
  if (rules.every(rule => rule.localEnabled) && localRules.every(items => items.length > 0)) {
    targets.push(Math.max(...localRules.map(items => Math.min(...items.map(item => item.minOrderValue)))));
  }
  const carrierRules = rules.map(rule => rule.carriersEnabled ? rule.carriers.filter(item =>
    (!normalizedState || item.state === normalizedState) && weightKg <= item.maxWeightKg + 0.001
  ) : []);
  if (rules.every(rule => rule.carriersEnabled) && carrierRules.every(items => items.length > 0)) {
    targets.push(Math.max(...carrierRules.map(items => Math.min(...items.map(item => item.minOrderValue)))));
  }
  const target = Math.min(...targets.filter(value => Number.isFinite(value) && value > 0));
  return Number.isFinite(target) ? { target, current: Math.max(0, subtotal), remaining: Math.max(0, target - subtotal), progress: Math.min(100, (subtotal / target) * 100), reached: subtotal >= target } : null;
}
