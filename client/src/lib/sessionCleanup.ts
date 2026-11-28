/**
 * Remove marcadores e credenciais não-HTTP-only do navegador ao encerrar uma sessão.
 * Cookies HTTP-only são invalidados pelas mutações de logout no servidor.
 */
export function clearBrowserSessionState() {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.clear();
    window.sessionStorage.clear();
  } catch {
    // Alguns navegadores podem bloquear storage; o logout do servidor continua válido.
  }

  document.cookie.split(";").forEach((cookie) => {
    const name = cookie.split("=")[0]?.trim();
    if (!name) return;
    document.cookie = `${name}=; Max-Age=0; path=/`;
  });
}

const DELIVERY_STORAGE_KEYS = [
  "cart_delivery_address",
  "checkout_delivery_address",
  "checkout_cep",
] as const;

/** Remove todo o estado de endereço de uma compra, usado ao limpar o carrinho. */
export function clearDeliverySnapshots() {
  if (typeof window === "undefined") return;
  for (const key of DELIVERY_STORAGE_KEYS) window.localStorage.removeItem(key);
}

/**
 * Remove somente snapshots que pertencem ao cliente que saiu.
 * Snapshots sem customerId são mantidos para não apagar um endereço digitado
 * por um visitante durante a compra atual.
 */
export function clearCustomerDeliverySnapshots(customerId: number | null | undefined) {
  if (typeof window === "undefined" || customerId == null) return;
  const baseSnapshots = [
    window.localStorage.getItem("cart_delivery_address"),
    window.localStorage.getItem("checkout_delivery_address"),
  ];
  const belongsToCustomer = baseSnapshots.some((value) => {
    try { return value ? Number(JSON.parse(value)?.customerId) === customerId : false; } catch { return false; }
  });
  if (belongsToCustomer) window.localStorage.removeItem("checkout_cep");

  for (const key of DELIVERY_STORAGE_KEYS) {
    const raw = window.localStorage.getItem(key);
    if (key === "checkout_cep") {
      continue;
    }
    try {
      if (raw && Number(JSON.parse(raw)?.customerId) === customerId) window.localStorage.removeItem(key);
    } catch {
      // Um snapshot inválido não deve interromper o logout.
    }
  }
}
