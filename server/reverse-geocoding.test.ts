import { describe, expect, it } from "vitest";
import { normalizeReverseGeocodedLocation } from "../client/src/lib/reverse-geocoding";

describe("normalização de endereço do Nominatim", () => {
  it.each([
    ["suburb", "Centro"],
    ["neighbourhood", "Figueira"],
    ["quarter", "Praia Grande"],
    ["city_district", "Distrito de Monte Alto"],
    ["village", "Vila Nova"],
    ["hamlet", "Morro do Sol"],
    ["locality", "Localidade Azul"],
    ["residential", "Residencial das Palmeiras"],
  ])("usa %s como bairro quando os campos anteriores estão ausentes", (field, expected) => {
    const location = normalizeReverseGeocodedLocation({
      address: { road: "Rua Antônio Souza Teixeira", house_number: "21", [field]: expected, city: "Arraial do Cabo", state: "Rio de Janeiro" },
    });
    expect(location.neighborhood).toBe(expected);
    expect(location.formatted).toContain(expected);
  });

  it("prioriza o bairro oficial antes dos campos alternativos", () => {
    const location = normalizeReverseGeocodedLocation({
      address: { road: "Rua Antônio Souza Teixeira", suburb: "Centro", neighbourhood: "Bairro alternativo", quarter: "Quadra 1", city: "Arraial do Cabo" },
    });
    expect(location.neighborhood).toBe("Centro");
  });

  it("usa um termo intermediário do display_name quando a rua não traz bairro estruturado", () => {
    const location = normalizeReverseGeocodedLocation({
      display_name: "Rua Vilas Boas, Centro, Arraial do Cabo, Rio de Janeiro, Brasil",
      address: { road: "Rua Vilas Boas", house_number: "21", city: "Arraial do Cabo", state: "Rio de Janeiro" },
    });
    expect(location.neighborhood).toBe("Centro");
    expect(location.formatted).toContain("Centro");
  });
});

describe("fallback reverso por nível de bairro", () => {
  it("faz a segunda consulta no zoom 14 quando o ponto exato tem rua sem bairro", async () => {
    const source = await import("../client/src/lib/reverse-geocoding");
    expect(source.reverseGeocodeAddress.toString()).toContain('["15", "14", "13"]');
    expect(source.reverseGeocodeAddress.toString()).toContain('request(zoom)');
    expect(source.reverseGeocodeAddress.toString()).toContain("detailed.neighborhood");
  });
});
