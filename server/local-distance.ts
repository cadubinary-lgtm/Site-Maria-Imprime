import type { LogisticsSettings } from "../drizzle/schema";

export type LocalDistanceBand = {
  minKm: number;
  maxKm: number;
  motoPrice: number;
  carPrice: number;
  deliveryDays: number;
};

export const DEFAULT_LOCAL_DISTANCE_BANDS: LocalDistanceBand[] = [
  { minKm: 0, maxKm: 5, motoPrice: 15, carPrice: 35, deliveryDays: 1 },
  { minKm: 5, maxKm: 15, motoPrice: 25, carPrice: 45, deliveryDays: 1 },
  { minKm: 15, maxKm: 30, motoPrice: 40, carPrice: 70, deliveryDays: 2 },
  { minKm: 30, maxKm: 50, motoPrice: 60, carPrice: 100, deliveryDays: 3 },
];

export function parseLocalDistanceBands(value: unknown): LocalDistanceBand[] {
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    if (!Array.isArray(parsed)) return DEFAULT_LOCAL_DISTANCE_BANDS;
    const bands = parsed
      .map((band) => ({
        minKm: Number(band?.minKm),
        maxKm: Number(band?.maxKm),
        motoPrice: Number(band?.motoPrice),
        carPrice: Number(band?.carPrice),
        deliveryDays: Math.max(0, Math.round(Number(band?.deliveryDays))),
      }))
      .filter((band) => Number.isFinite(band.minKm) && Number.isFinite(band.maxKm) && band.maxKm > band.minKm && band.minKm >= 0 && Number.isFinite(band.motoPrice) && Number.isFinite(band.carPrice));
    return bands.length ? bands.sort((a, b) => a.minKm - b.minKm) : DEFAULT_LOCAL_DISTANCE_BANDS;
  } catch {
    return DEFAULT_LOCAL_DISTANCE_BANDS;
  }
}

export function normalizeCoordinates(latitude: unknown, longitude: unknown) {
  const lat = Number(latitude);
  const lon = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { latitude: lat, longitude: lon };
}

async function fetchJson(url: string, timeoutMs = 7000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "MariaImprime/1.0 (logistica)" },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json() as any;
  } finally {
    clearTimeout(timer);
  }
}

export async function geocodeDestination(query: string) {
  const normalized = query.trim();
  if (!normalized) return null;
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "1");
  url.searchParams.set("countrycodes", "br");
  url.searchParams.set("q", normalized.includes("Brasil") ? normalized : `${normalized}, Brasil`);
  const result = await fetchJson(url.toString());
  const first = Array.isArray(result) ? result[0] : null;
  return normalizeCoordinates(first?.lat, first?.lon);
}

export async function routeDistanceKm(origin: { latitude: number; longitude: number }, destination: { latitude: number; longitude: number }) {
  const coordinates = `${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}`;
  const url = `https://router.project-osrm.org/route/v1/driving/${coordinates}?overview=false&alternatives=false&steps=false`;
  const result = await fetchJson(url);
  const meters = Number(result?.routes?.[0]?.distance);
  return Number.isFinite(meters) && meters >= 0 ? meters / 1000 : null;
}

export async function resolveDistanceForSettings(settings: LogisticsSettings | null | undefined, destination: { latitude?: unknown; longitude?: unknown; query?: string }) {
  const origin = normalizeCoordinates(settings?.localOriginLatitude, settings?.localOriginLongitude);
  if (!origin) return null;
  const direct = normalizeCoordinates(destination.latitude, destination.longitude);
  const target = direct ?? (destination.query ? await geocodeDestination(destination.query) : null);
  if (!target) return null;
  const distanceKm = await routeDistanceKm(origin, target);
  if (distanceKm === null) return null;
  const radiusKm = Number(settings?.localDeliveryRadiusKm ?? 50);
  if (Number.isFinite(radiusKm) && distanceKm > radiusKm) return { distanceKm, band: null, withinRadius: false };
  const band = parseLocalDistanceBands(settings?.localDistanceBands).find((candidate) => distanceKm >= candidate.minKm && distanceKm <= candidate.maxKm);
  return { distanceKm, band: band ?? null, withinRadius: true };
}
