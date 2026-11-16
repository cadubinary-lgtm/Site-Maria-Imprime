import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DEFAULT_LOCAL_DISTANCE_BANDS, parseLocalDistanceBands, normalizeCoordinates } from "../server/local-distance";
import { buildCartShippingRequest } from "../client/src/lib/cart-shipping-request";

describe("local delivery distance configuration", () => {
  it("uses editable bands and orders them by minimum distance", () => {
    const bands = parseLocalDistanceBands(JSON.stringify([
      { minKm: 10, maxKm: 20, motoPrice: 30, carPrice: 50, deliveryDays: 2 },
      { minKm: 0, maxKm: 10, motoPrice: 15, carPrice: 35, deliveryDays: 1 },
    ]));
    expect(bands).toEqual([
      { minKm: 0, maxKm: 10, motoPrice: 15, carPrice: 35, deliveryDays: 1 },
      { minKm: 10, maxKm: 20, motoPrice: 30, carPrice: 50, deliveryDays: 2 },
    ]);
  });

  it("falls back to safe commercial bands when saved JSON is invalid", () => {
    expect(parseLocalDistanceBands("not-json")).toEqual(DEFAULT_LOCAL_DISTANCE_BANDS);
    expect(parseLocalDistanceBands([])).toEqual(DEFAULT_LOCAL_DISTANCE_BANDS);
  });

  it("accepts valid coordinates and rejects invalid map values", () => {
    expect(normalizeCoordinates("-22.89", "-42.02")).toEqual({ latitude: -22.89, longitude: -42.02 });
    expect(normalizeCoordinates(91, 0)).toBeNull();
    expect(normalizeCoordinates(0, "abc")).toBeNull();
  });

  it("rebuilds the route payload when the cart CEP or confirmed address changes", () => {
    const first = buildCartShippingRequest([
      { quantity: 2, customDimensions: "1x2", shippingWeight: 3, productWidth: 30, productHeight: 5, productLength: 40 },
    ], "28908-200", "Rua A, 10, Cabo Frio - RJ");
    const second = buildCartShippingRequest([
      { quantity: 2, customDimensions: "1x2", shippingWeight: 3, productWidth: 30, productHeight: 5, productLength: 40 },
    ], "28909-000", "Rua B, 20, Cabo Frio - RJ");
    expect(first).toMatchObject({ destinationCep: "28908200", destinationAddress: "Rua A, 10, Cabo Frio - RJ", itemCount: 1 });
    expect(second.destinationCep).toBe("28909000");
    expect(second.destinationAddress).toBe("Rua B, 20, Cabo Frio - RJ");
  });

  it("keeps the distance card in Regras de Frete, not Configurações", () => {
    const settingsPage = readFileSync(resolve(process.cwd(), "client/src/pages/admin/CorreiosSettings.tsx"), "utf8");
    const rulesPage = readFileSync(resolve(process.cwd(), "client/src/pages/admin/ShippingRulesManager.tsx"), "utf8");
    expect(settingsPage).not.toContain("Entrega local por distância");
    expect(rulesPage).toContain("Entrega local por distância");
    expect(rulesPage.indexOf("Entrega Local — Bairros e Regiões")).toBeLessThan(rulesPage.indexOf("Entrega local por distância"));
    expect(rulesPage.indexOf("Entrega local por distância")).toBeLessThan(rulesPage.indexOf("Simulador de Frete"));
    const mapComponent = readFileSync(resolve(process.cwd(), "client/src/components/admin/LocalOriginMap.tsx"), "utf8");
    expect(mapComponent).toContain("draggable: true");
    expect(mapComponent).toContain("map.on('click'");
    expect(mapComponent).toContain("marker.on('dragend'");
    expect(rulesPage).toContain("<LocalOriginMap");
  });
});
