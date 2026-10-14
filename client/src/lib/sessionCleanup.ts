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
