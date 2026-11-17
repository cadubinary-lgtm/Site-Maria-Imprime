export type ReverseGeocodedLocation = {
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
  formatted: string;
};

export function normalizeReverseGeocodedLocation(data: { display_name?: string; address?: Record<string, string> }): ReverseGeocodedLocation {
  const address = data.address ?? {};
  const street = address.road || address.pedestrian || address.highway || address.path || "";
  const number = address.house_number || "";
  const neighborhood = address.suburb || address.neighbourhood || address.village || address.hamlet || "";
  const city = address.city || address.town || address.municipality || "";
  const state = address.state_code?.replace(/^BR-/i, "") || address.state || "";
  const formatted = [street && `${street}${number ? `, ${number}` : ""}`, neighborhood, city, state].filter(Boolean).join(", ");
  return { street, number, neighborhood, city, state, formatted: formatted || data.display_name || "" };
}
