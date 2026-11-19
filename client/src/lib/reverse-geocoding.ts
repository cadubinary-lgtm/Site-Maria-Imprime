export type ReverseGeocodedLocation = {
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
  postcode: string;
  formatted: string;
};

export function normalizeReverseGeocodedLocation(data: { display_name?: string; address?: Record<string, string> }): ReverseGeocodedLocation {
  const address = data.address ?? {};
  const street = address.road || address.pedestrian || address.highway || address.path || "";
  const number = address.house_number || "";
  const city = address.city || address.town || address.municipality || "";
  const state = address.state_code?.replace(/^BR-/i, "") || address.state || "";
  const postcode = (address.postcode || "").replace(/\D/g, "").slice(0, 8);
  const structuredNeighborhood = address.suburb || address.neighbourhood || address.quarter || address.city_district || address.village || address.hamlet || address.locality || address.residential || "";
  const displayParts = String(data.display_name || "").split(",").map((part) => part.trim()).filter(Boolean);
  const streetIndex = street ? displayParts.findIndex((part) => part.toLocaleLowerCase().startsWith(street.toLocaleLowerCase())) : -1;
  const cityIndex = city ? displayParts.findIndex((part) => part.toLocaleLowerCase() === city.toLocaleLowerCase()) : -1;
  const displayNeighborhood = !structuredNeighborhood && streetIndex >= 0 && cityIndex > streetIndex + 1
    ? displayParts.slice(streetIndex + 1, cityIndex).find((part) => part && !/^\d+$/.test(part)) || ""
    : "";
  const neighborhood = structuredNeighborhood || displayNeighborhood;
  const formatted = [street && `${street}${number ? `, ${number}` : ""}`, neighborhood, city, state].filter(Boolean).join(", ");
  return { street, number, neighborhood, city, state, postcode, formatted: formatted || data.display_name || "" };
}

type ReverseResponse = { display_name?: string; address?: Record<string, string> };

export async function reverseGeocodeAddress(latitude: number, longitude: number): Promise<ReverseGeocodedLocation> {
  const request = async (zoom: string) => {
    const params = new URLSearchParams({ format: "jsonv2", lat: String(latitude), lon: String(longitude), zoom, addressdetails: "1" });
    const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("reverse geocoding failed");
    return normalizeReverseGeocodedLocation(await response.json() as ReverseResponse);
  };

  const detailed = await request("18");
  if (detailed.neighborhood || !detailed.street) return detailed;
  for (const zoom of ["15", "14", "13"]) {
    try {
      const neighborhoodLevel = await request(zoom);
      if (!neighborhoodLevel.neighborhood) continue;
      const formatted = [detailed.street && `${detailed.street}${detailed.number ? `, ${detailed.number}` : ""}`, neighborhoodLevel.neighborhood, detailed.city || neighborhoodLevel.city, detailed.state || neighborhoodLevel.state].filter(Boolean).join(", ");
      return { ...detailed, neighborhood: neighborhoodLevel.neighborhood, city: detailed.city || neighborhoodLevel.city, state: detailed.state || neighborhoodLevel.state, formatted: formatted || detailed.formatted };
    } catch {
      // Tente o próximo nível de zoom antes de desistir.
    }
  }
  return detailed;
}

export async function geocodeAddress(query: string): Promise<{ latitude: number; longitude: number }> {
  const normalizedQuery = /brasil/i.test(query) ? query : `${query}, Brasil`;
  const params = new URLSearchParams({ q: normalizedQuery, format: "jsonv2", addressdetails: "1", limit: "1", countrycodes: "br" });
  const response = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error("Não foi possível localizar o endereço.");
  const results = await response.json() as Array<{ lat: string; lon: string }>;
  if (!results[0]) throw new Error("Endereço não encontrado.");
  return { latitude: Number(results[0].lat), longitude: Number(results[0].lon) };
}

/** Geocodifica o endereço cadastrado sem complemento/número e usa fallbacks municipais. */
export async function geocodeAddressCascade(input: {
  street?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
}): Promise<{ latitude: number; longitude: number }> {
  const street = String(input.street ?? "").replace(/\s+/g, " ").trim();
  const neighborhood = String(input.neighborhood ?? "").replace(/\s+/g, " ").trim();
  const city = String(input.city ?? "").replace(/\s+/g, " ").trim();
  const state = String(input.state ?? "").replace(/\s+/g, " ").trim();
  const queries = [
    [street, neighborhood, city, state, "Brasil"],
    [neighborhood, city, state, "Brasil"],
    [city, state, "Brasil"],
  ]
    .map((parts) => parts.filter(Boolean).join(", "))
    .filter((query, index, all) => query && all.indexOf(query) === index);

  let lastError: unknown;
  for (const query of queries) {
    try {
      return await geocodeAddress(query);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Endereço não encontrado.");
}
