import { describe, expect, it } from "vitest";
import {
  createProductLogisticsSignature,
  shouldAutoSaveProductLogistics,
} from "../client/src/lib/product-logistics-autosave";

const savedDraft = {
  weight: "0.4",
  width: "0.10",
  height: "0.10",
  length: "1.00",
  selectedCarriers: [3, 1],
  freeShippingRules: {
    localEnabled: false,
    local: [],
    carriersEnabled: false,
    carriers: [],
  },
};

describe("autosave da logística do produto", () => {
  it("não agenda salvamento durante a hidratação inicial", () => {
    expect(shouldAutoSaveProductLogistics(false, createProductLogisticsSignature(savedDraft), savedDraft)).toBe(false);
  });

  it("não considera apenas a ordem dos transportadores uma alteração", () => {
    const reordered = { ...savedDraft, selectedCarriers: [1, 3] };
    expect(createProductLogisticsSignature(reordered)).toBe(createProductLogisticsSignature(savedDraft));
    expect(shouldAutoSaveProductLogistics(true, createProductLogisticsSignature(savedDraft), reordered)).toBe(false);
  });

  it("agenda salvamento depois que o usuário altera uma dimensão", () => {
    const changed = { ...savedDraft, width: "0.25" };
    expect(shouldAutoSaveProductLogistics(true, createProductLogisticsSignature(savedDraft), changed)).toBe(true);
  });

  it("agenda salvamento ao ativar ou editar uma regra de frete grátis", () => {
    const changed = {
      ...savedDraft,
      freeShippingRules: {
        localEnabled: true,
        local: [{ minDistanceKm: 0, maxDistanceKm: 15, minOrderValue: 100, maxWeightKg: 2, pickupDiscount: 10 }],
        carriersEnabled: false,
        carriers: [],
      },
    };
    expect(shouldAutoSaveProductLogistics(true, createProductLogisticsSignature(savedDraft), changed)).toBe(true);
  });
});
