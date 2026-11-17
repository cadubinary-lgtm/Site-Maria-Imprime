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
  const neighborhood = address.suburb || address.neighbourhood || address.village || address.hamlet || "";
  const city = address.city || address.town || address.municipality || "";
  const state = address.state_code?.replace(/^BR-/i, "") || address.state || "";
  const postcode = (address.postcode || "").replace(/\D/g, "").slice(0, 8);
  const formatted = [street && `${street}${number ? `, ${number}` : ""}`, neighborhood, city, state].filter(Boolean).join(", ");
  return { street, number, neighborhood, city, state, postcode, formatted: formatted || data.display_name || "" };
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
