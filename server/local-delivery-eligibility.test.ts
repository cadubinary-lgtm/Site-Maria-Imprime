import { describe, expect, it } from "vitest";
import { canUseLocalMoto, getLocalDeliveryEligibility, getLocalMotoRestrictionReason, getLocalMotoDimensionMode, parseCustomDimensionsCm, getLocalMotoItemLimits, getLocalMotoItemDimensions, DEFAULT_LOCAL_MOTO_LIMITS } from "../client/src/lib/local-delivery-eligibility";

describe("local delivery moto eligibility", () => {
  it("allows moto for a single small product", () => {
    expect(canUseLocalMoto({ allowMotoExpress: true, totalWeightKg: 2, dimensionsCm: [30, 40, 50], itemCount: 1 })).toBe(true);
  });

  it("blocks moto when the product is configured as car only", () => {
    expect(getLocalMotoRestrictionReason({ allowMotoExpress: false, totalWeightKg: 1, dimensionsCm: [30, 40, 50], itemCount: 1 })).toContain("somente entrega por Carro");
  });

  it("blocks moto over the weight or dimension limits", () => {
    expect(getLocalMotoRestrictionReason({ allowMotoExpress: true, totalWeightKg: 10.01, dimensionsCm: [30, 40, 50], itemCount: 1 })).toContain("10 kg");
    expect(getLocalMotoRestrictionReason({ allowMotoExpress: true, totalWeightKg: 1, dimensionsCm: [101, 40, 50], itemCount: 1 })).toContain("1 metro");
  });

  it("blocks moto for carts with two line items", () => {
    expect(getLocalMotoRestrictionReason({ allowMotoExpress: true, totalWeightKg: 2, dimensionsCm: [30, 40, 50], itemCount: 2 })).toContain("apenas 1 item");
  });

  it("uses saved limits instead of fixed values", () => {
    const limits = { maxWeightKg: 3, maxWidthCm: 80, maxHeightCm: 90, maxLengthCm: 120, maxCartItems: 2 };
    expect(canUseLocalMoto({ allowMotoExpress: true, totalWeightKg: 3, dimensionsCm: [80, 90, 120], itemCount: 2, limits })).toBe(true);
    expect(getLocalMotoRestrictionReason({ allowMotoExpress: true, totalWeightKg: 3.01, dimensionsCm: [80, 90, 120], itemCount: 1, limits })).toContain("3 kg");
    expect(getLocalMotoRestrictionReason({ allowMotoExpress: true, totalWeightKg: 1, dimensionsCm: [81, 90, 120], itemCount: 1, limits })).toContain("dimensões máximas");
    expect(getLocalMotoRestrictionReason({ allowMotoExpress: true, totalWeightKg: 3, dimensionsCm: [80, 90, 120], itemCount: 3, limits })).toContain("até 2 itens");
  });

  it("applies the strictest product-specific limits to a multi-item cart", () => {
    expect(getLocalMotoRestrictionReason({
      totalWeightKg: 4,
      dimensionsCm: [80, 80, 80],
      itemCount: 1,
      limits: { maxWeightKg: 10, maxWidthCm: 100, maxHeightCm: 100, maxLengthCm: 100, maxCartItems: 3 },
      items: [{
        allowMotoExpress: true,
        totalWeightKg: 4,
        dimensionsCm: [80, 80, 80],
        limits: { maxWeightKg: 3, maxWidthCm: 100, maxHeightCm: 100, maxLengthCm: 100, maxCartItems: 1 },
      }],
    })).toContain("3 kg");
  });

  it("uses each product quantity for max cart items instead of the global cart count", () => {
    expect(canUseLocalMoto({
      totalWeightKg: 2,
      dimensionsCm: [80, 80, 80],
      itemCount: 2,
      limits: { maxWeightKg: 5, maxWidthCm: 100, maxHeightCm: 100, maxLengthCm: 100, maxCartItems: 5 },
      items: [
        { quantity: 1, totalWeightKg: 1, dimensionsCm: [80, 80, 80], limits: { maxCartItems: 5 } },
        { quantity: 1, totalWeightKg: 1, dimensionsCm: [80, 80, 80], limits: { maxCartItems: 1 } },
      ],
    })).toBe(true);
  });

  it("does not crash with an undefined legacy item or nested limits", () => {
    expect(() => getLocalMotoItemLimits(undefined, DEFAULT_LOCAL_MOTO_LIMITS)).not.toThrow();
    expect(getLocalMotoItemLimits({ limits: { motoMaxWidthM: 1.5, motoMaxHeightM: 5, motoMaxCartItems: 2 } }, DEFAULT_LOCAL_MOTO_LIMITS)).toMatchObject({
      limits: { maxWidthCm: 150, maxHeightCm: 500, maxCartItems: 2 },
    });
  });

  it("parses product dimensions in meters into centimeters", () => {
    expect(parseCustomDimensionsCm("1,20 x 0,80 m")).toEqual([120, 80]);
    expect(parseCustomDimensionsCm("2x2m")).toEqual([200, 200]);
    expect(parseCustomDimensionsCm("120 x 80 cm")).toBeNull();
  });

  it("converts centimeter dimensions before comparing meter limits", () => {
    expect(canUseLocalMoto({
      allowMotoExpress: true,
      totalWeightKg: 2,
      dimensionsCm: [100, 200, 40],
      dimensionMode: "width-height",
      limits: { maxWidthCm: 150, maxHeightCm: 500, maxLengthCm: 100, maxCartItems: 5 },
      limitsM: { maxWidthM: 1.5, maxHeightM: 5 },
      itemCount: 2,
    })).toBe(true);
    expect(canUseLocalMoto({
      allowMotoExpress: true,
      totalWeightKg: 2,
      dimensionsCm: [151, 200, 40],
      dimensionMode: "width-height",
      limits: { maxWidthCm: 150, maxHeightCm: 500, maxLengthCm: 100, maxCartItems: 5 },
      limitsM: { maxWidthM: 1.5, maxHeightM: 5 },
      itemCount: 2,
    })).toBe(false);
  });

  it("respeita a largura informada e bloqueia 2 x 1 m acima de 1,5 m", () => {
    const input = {
      allowMotoExpress: true,
      totalWeightKg: 1,
      dimensionMode: "width-height" as const,
      limits: { maxWidthCm: 150, maxHeightCm: 500, maxLengthCm: 100, maxCartItems: 5 },
      limitsM: { maxWidthM: 1.5, maxHeightM: 5 },
      itemCount: 1,
    };
    expect(canUseLocalMoto({ ...input, dimensionsCm: [200, 100, 40], dimensionsM: [2, 1, 0.4] })).toBe(false);
    expect(canUseLocalMoto({ ...input, dimensionsCm: [100, 200, 40], dimensionsM: [1, 2, 0.4] })).toBe(true);
    expect(canUseLocalMoto({ ...input, dimensionsCm: [150.2, 100, 40], dimensionsM: [1.502, 1, 0.4] })).toBe(false);
  });

  it("usa o snapshot customDimensions mesmo quando o item legado não traz calculationType", () => {
    const limits = { maxWeightKg: 5, maxWidthCm: 150, maxHeightCm: 500, maxLengthCm: 100, maxCartItems: 5 };
    const dimensions = getLocalMotoItemDimensions({ customDimensions: "2x2m", calculationType: undefined });
    expect(dimensions).toMatchObject({ dimensionsM: [2, 2, 0], dimensionMode: "width-height" });
    expect(canUseLocalMoto({
      totalWeightKg: 2,
      dimensionsCm: dimensions.dimensionsCm,
      dimensionsM: dimensions.dimensionsM,
      dimensionMode: dimensions.dimensionMode,
      limits,
      limitsM: { maxWidthM: 1.5, maxHeightM: 5 },
      itemCount: 1,
    })).toBe(false);
  });

  it("bloqueia MOTO no carrinho misto quando qualquer item salvo é 2 x 2 m", () => {
    const limits = { maxWeightKg: 5, maxWidthCm: 150, maxHeightCm: 500, maxLengthCm: 100, maxCartItems: 5 };
    const items = ["1x2m", "2x2m"].map((customDimensions, index) => {
      const dimensions = getLocalMotoItemDimensions({ customDimensions });
      return { quantity: 1, totalWeightKg: index === 0 ? 1 : 2, ...dimensions, limits, limitsM: { maxWidthM: 1.5, maxHeightM: 5 }, carMaxWeightKg: 8, allowMotoExpress: true };
    });
    expect(getLocalDeliveryEligibility({ totalWeightKg: 3, dimensionsCm: [200, 200, 0], items, limits })).toMatchObject({ motoEligible: false, carEligible: true });
  });

  it("uses only width and height for square-meter and linear-meter products", () => {
    expect(getLocalMotoDimensionMode("m2")).toBe("width-height");
    expect(getLocalMotoDimensionMode("metro_linear")).toBe("width-height");
    expect(canUseLocalMoto({
      allowMotoExpress: true,
      totalWeightKg: 1,
      dimensionsCm: [100, 200, 999],
      dimensionsM: [1, 2, 999],
      dimensionMode: "width-height",
      limits: { maxWidthCm: 110, maxHeightCm: 500, maxLengthCm: 1, maxCartItems: 1 },
      limitsM: { maxWidthM: 1.1, maxHeightM: 5, maxLengthM: 0.01 },
      itemCount: 1,
    })).toBe(true);
  });

  it("does not validate dimensions for unit or package products", () => {
    expect(getLocalMotoDimensionMode("unidade")).toBe("none");
    expect(getLocalMotoDimensionMode("pacote")).toBe("none");
    expect(canUseLocalMoto({
      allowMotoExpress: true,
      totalWeightKg: 1,
      dimensionsCm: [999, 999, 999],
      dimensionMode: "none",
      limits: { maxWidthCm: 1, maxHeightCm: 1, maxLengthCm: 1, maxCartItems: 1 },
      itemCount: 1,
    })).toBe(true);
  });

  it("keeps Moto and Carro within both configured limits", () => {
    const result = getLocalDeliveryEligibility({
      allowMotoExpress: true,
      totalWeightKg: 5,
      dimensionsCm: [30, 40, 50],
      itemCount: 1,
      carMaxWeightKg: 20,
    });
    expect(result).toMatchObject({ motoEligible: true, carEligible: true, hasLocalDelivery: true });
  });

  it("blocks Moto for a 2 x 2 m roll when the configured roll width limit is 1.5 m", () => {
    const result = getLocalDeliveryEligibility({
      totalWeightKg: 3,
      dimensionsCm: [200, 200, 0],
      items: [{
        quantity: 1,
        totalWeightKg: 3,
        dimensionsCm: [200, 200, 0],
        dimensionsM: [2, 2],
        dimensionMode: "width-height",
        limits: { maxWeightKg: 5, maxCartItems: 5 },
        limitsM: { maxWidthM: 1.5, maxHeightM: 5 },
        carMaxWeightKg: 8,
      }],
    });
    expect(result.motoEligible).toBe(false);
    expect(result.carEligible).toBe(true);
  });

  it("keeps only Carro between the Moto and Carro limits", () => {
    const result = getLocalDeliveryEligibility({
      allowMotoExpress: true,
      totalWeightKg: 12,
      dimensionsCm: [30, 40, 50],
      itemCount: 1,
      carMaxWeightKg: 20,
    });
    expect(result.motoEligible).toBe(false);
    expect(result.carEligible).toBe(true);
    expect(result.hasLocalDelivery).toBe(true);
  });

  it("removes both local modes above the Carro limit", () => {
    const result = getLocalDeliveryEligibility({
      allowMotoExpress: true,
      totalWeightKg: 21,
      dimensionsCm: [30, 40, 50],
      itemCount: 1,
      carMaxWeightKg: 20,
    });
    expect(result.motoEligible).toBe(false);
    expect(result.carEligible).toBe(false);
    expect(result.hasLocalDelivery).toBe(false);
  });

  it("treats zero Carro limit as unlimited for legacy products", () => {
    const result = getLocalDeliveryEligibility({
      allowMotoExpress: false,
      totalWeightKg: 250,
      dimensionsCm: [300, 300, 300],
      itemCount: 1,
      carMaxWeightKg: 0,
    });
    expect(result.carEligible).toBe(true);
  });

  it("uses the strictest Carro limit across a cart", () => {
    const result = getLocalDeliveryEligibility({
      totalWeightKg: 16,
      dimensionsCm: [30, 40, 50],
      itemCount: 2,
      items: [
        { totalWeightKg: 8, dimensionsCm: [30, 40, 50], carMaxWeightKg: 25 },
        { totalWeightKg: 8, dimensionsCm: [30, 40, 50], carMaxWeightKg: 15 },
      ],
    });
    expect(result.carEligible).toBe(false);
  });
});
