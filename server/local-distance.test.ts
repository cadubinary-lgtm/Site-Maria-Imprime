import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DEFAULT_LOCAL_DISTANCE_BANDS, parseLocalDistanceBands, normalizeCoordinates, buildGeocodeQueries, resolveDistanceForSettings } from "../server/local-distance";
import { buildCartShippingRequest } from "../client/src/lib/cart-shipping-request";
import { normalizeReverseGeocodedLocation } from "../client/src/lib/reverse-geocoding";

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

  it("uses the cascade for CEP 28972-696 and returns the 30-50 km band", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("viacep.com.br")) return new Response(JSON.stringify({ logradouro: "Estrada de Praia Seca", bairro: "Veneza", localidade: "Araruama", uf: "RJ" }), { status: 200 });
      if (url.includes("nominatim.openstreetmap.org") && decodeURIComponent(url).includes("Estrada de Praia Seca")) return new Response("[]", { status: 200 });
      if (url.includes("nominatim.openstreetmap.org")) return new Response(JSON.stringify([{ lat: "-22.87", lon: "-42.33" }]), { status: 200 });
      return new Response(JSON.stringify({ routes: [{ distance: 35200 }] }), { status: 200 });
    });
    const result = await resolveDistanceForSettings({ localOriginLatitude: "-22.88", localOriginLongitude: "-42.02", localDeliveryRadiusKm: "50", localDistanceBands: JSON.stringify(DEFAULT_LOCAL_DISTANCE_BANDS) } as any, { postalCode: "28972-696" });
    expect(result).toMatchObject({ withinRadius: true, distanceKm: 35.2, destination: { latitude: -22.87, longitude: -42.33 }, band: { motoPrice: 60, carPrice: 100 } });
    fetchMock.mockRestore();
  });

  it("falls back to the municipality for generic CEP 28930-000", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("viacep.com.br")) return new Response(JSON.stringify({ erro: true }), { status: 200 });
      if (url.includes("brasilapi.com.br")) return new Response(JSON.stringify({ city: "Arraial do Cabo", state: "RJ", street: "", neighborhood: "" }), { status: 200 });
      if (url.includes("nominatim.openstreetmap.org")) return new Response(JSON.stringify([{ lat: "-22.97", lon: "-42.03" }]), { status: 200 });
      return new Response(JSON.stringify({ routes: [{ distance: 12000 }] }), { status: 200 });
    });
    const result = await resolveDistanceForSettings({ localOriginLatitude: "-22.88", localOriginLongitude: "-42.02", localDeliveryRadiusKm: "50", localDistanceBands: JSON.stringify(DEFAULT_LOCAL_DISTANCE_BANDS) } as any, { postalCode: "28930-000" });
    expect(result).toMatchObject({ withinRadius: true, distanceKm: 12, destination: { latitude: -22.97, longitude: -42.03 }, band: { motoPrice: 25, carPrice: 45 } });
    expect(buildGeocodeQueries({ city: "Arraial do Cabo", state: "RJ" })).toContain("Arraial do Cabo, RJ, Brasil");
    fetchMock.mockRestore();
  });

  it("normalizes reverse geocoding from a moved pin into the customer address", () => {
    const location = normalizeReverseGeocodedLocation({
      display_name: "Estrada de Figueira, Figueira, Arraial do Cabo - RJ, Brasil",
      address: {
        road: "Estrada de Figueira",
        house_number: "120",
        suburb: "Figueira",
        city: "Arraial do Cabo",
        state_code: "BR-RJ",
      },
    });
    expect(location).toEqual({
      street: "Estrada de Figueira",
      number: "120",
      neighborhood: "Figueira",
      city: "Arraial do Cabo",
      state: "RJ",
      postcode: "",
      formatted: "Estrada de Figueira, 120, Figueira, Arraial do Cabo, RJ",
    });
    const generic = normalizeReverseGeocodedLocation({ address: { village: "Figueira", town: "Arraial do Cabo", state: "Rio de Janeiro" } });
    expect(generic.formatted).toContain("Figueira");
    expect(generic.formatted).toContain("Arraial do Cabo");
  });

  it("rebuilds the route payload when the cart CEP or confirmed address changes", () => {
    const first = buildCartShippingRequest([
      { quantity: 2, customDimensions: "1x2", shippingWeight: 3, productWidth: 30, productHeight: 5, productLength: 40 },
    ], "28908-200", "Rua A, 10, Cabo Frio - RJ");
    const second = buildCartShippingRequest([
      { quantity: 2, customDimensions: "1x2", shippingWeight: 3, productWidth: 30, productHeight: 5, productLength: 40 },
    ], "28909-000", "Rua B, 20, Cabo Frio - RJ");
    expect(first).toMatchObject({ destinationCep: "28908200", destinationAddress: "Rua A, 10, Cabo Frio - RJ", itemCount: 2 });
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
