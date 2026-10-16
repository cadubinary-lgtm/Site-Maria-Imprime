export function readDashboardFilter<T extends string>(allowed: readonly T[], fallback: T, key = "filter"): T {
  if (typeof window === "undefined") return fallback;
  const value = new URLSearchParams(window.location.search).get(key);
  return value && allowed.includes(value as T) ? (value as T) : fallback;
}

export function writeDashboardFilter(value: string | null, key = "filter") {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (value) url.searchParams.set(key, value);
  else url.searchParams.delete(key);
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
}
