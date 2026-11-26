export type CartDeliveryCoordinates = {
  latitude: number;
  longitude: number;
};

function readSnapshot(key: string): Record<string, unknown> {
  if (typeof window === "undefined") return {};
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) || "{}");
    return parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

function parseCoordinates(snapshot: Record<string, unknown>): CartDeliveryCoordinates | null {
  const latitude = Number(snapshot.latitude ?? snapshot.lat);
  const longitude = Number(snapshot.longitude ?? snapshot.lng);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;
  return { latitude, longitude };
}

/**
 * O snapshot do carrinho é a fonte de verdade do endereço confirmado durante a
 * compra. O fallback no checkout mantém compatibilidade com sessões anteriores.
 */
export function getSavedCartDeliveryCoordinates(): CartDeliveryCoordinates | null {
  return parseCoordinates(readSnapshot("cart_delivery_address"))
    ?? parseCoordinates(readSnapshot("checkout_delivery_address"));
}

export function getSavedCartDeliverySnapshot(): Record<string, unknown> {
  const cart = readSnapshot("cart_delivery_address");
  return Object.keys(cart).length ? cart : readSnapshot("checkout_delivery_address");
}

/** Recupera ou completa as coordenadas antes de qualquer cotação do carrinho. */
export async function resolveCartDeliveryCoordinates(): Promise<CartDeliveryCoordinates | null> {
  const existing = getSavedCartDeliveryCoordinates();
  if (existing) return existing;
  const snapshot = getSavedCartDeliverySnapshot();
  const street = String(snapshot.street ?? "").trim();
  const neighborhood = String(snapshot.neighborhood ?? "").trim();
  const city = String(snapshot.city ?? "").trim();
  const state = String(snapshot.state ?? "").trim();
  if (!street && !city) return null;
  try {
    const coordinates = await geocodeAddressCascade({ street, neighborhood, city, state });
    if (typeof window !== "undefined") {
      const next = { ...snapshot, latitude: coordinates.latitude, longitude: coordinates.longitude, updatedAt: Date.now() };
      window.localStorage.setItem("cart_delivery_address", JSON.stringify(next));
      window.localStorage.setItem("checkout_delivery_address", JSON.stringify(next));
    }
    return coordinates;
  } catch {
    return null;
  }
}
import { geocodeAddressCascade } from "@/lib/reverse-geocoding";
