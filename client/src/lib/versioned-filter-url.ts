export const ADMIN_FILTER_URL_VERSION = "v1";

export function readVersionedFilter<T extends string>(allowed: readonly T[], fallback: T, key: string): T {
  if (typeof window === "undefined") return fallback;
  const params = new URLSearchParams(window.location.search);
  if (params.get(`${key}_v`) !== ADMIN_FILTER_URL_VERSION) return fallback;
  const value = params.get(key);
  return value && allowed.includes(value as T) ? (value as T) : fallback;
}

export function writeVersionedFilter(value: string | null, key: string): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (value) {
    url.searchParams.set(`${key}_v`, ADMIN_FILTER_URL_VERSION);
    url.searchParams.set(key, value);
  } else {
    url.searchParams.delete(`${key}_v`);
    url.searchParams.delete(key);
  }
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
}
