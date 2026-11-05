/**
 * Converte o prazo técnico persistido em uma apresentação amigável.
 * Uso exclusivo de exibição: não altera prazoName, prazoHours ou cálculos.
 */
export function formatProductionDeadlineDisplay(name?: unknown, hours?: unknown): string {
  const rawName = String(name ?? "").trim();
  const normalizedName = rawName.toLowerCase();
  const numericHours = Number(hours);

  if (normalizedName.includes("mesmo dia") || normalizedName.includes("mesmo-dia")) {
    return "Mesmo dia";
  }
  if (numericHours === 24 || normalizedName.includes("24 hora")) {
    return "24 horas";
  }
  if (Number.isFinite(numericHours) && numericHours > 0 && numericHours % 24 === 0) {
    const days = numericHours / 24;
    return `${days} ${days === 1 ? "dia útil" : "dias úteis"}`;
  }
  if (Number.isFinite(numericHours) && numericHours > 0) {
    return `${numericHours} horas`;
  }

  if (!rawName) return "";
  if (normalizedName === "prazo normal") return "Prazo de produção";
  return rawName;
}
