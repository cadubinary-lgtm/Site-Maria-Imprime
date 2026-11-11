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

function parseDate(value: unknown): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : new Date(value.getTime());
  if (typeof value === "number" || typeof value === "string") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return null;
}

function formatShortDate(date: Date): string {
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });
}

function addBusinessDays(start: Date, days: number): Date {
  const result = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  let remaining = Math.max(0, Math.floor(days));
  while (remaining > 0) {
    result.setDate(result.getDate() + 1);
    const weekday = result.getDay();
    if (weekday !== 0 && weekday !== 6) remaining -= 1;
  }
  return result;
}

/** Calcula a previsão amigável somente para telas pós-compra. */
export function formatProductionForecast(name?: unknown, hours?: unknown, purchaseDate?: unknown): string {
  const rawName = String(name ?? "").trim();
  const normalizedName = rawName.toLowerCase();
  const numericHours = Number(hours);
  const date = parseDate(purchaseDate);
  if (!date) return formatProductionDeadlineDisplay(name, hours);

  if (normalizedName.includes("mesmo dia") || normalizedName.includes("mesmo-dia")) return "Para hoje";
  if (numericHours === 24 || normalizedName.includes("24 hora")) {
    const tomorrow = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    return `Amanhã (${formatShortDate(tomorrow)})`;
  }

  let businessDays = Number.isFinite(numericHours) && numericHours > 0 && numericHours % 24 === 0
    ? numericHours / 24
    : NaN;
  if (!Number.isFinite(businessDays)) {
    const match = normalizedName.match(/(\d+)\s*dia/);
    businessDays = match ? Number(match[1]) : NaN;
  }
  if (Number.isFinite(businessDays) && businessDays > 0) {
    return formatShortDate(addBusinessDays(date, businessDays));
  }
  return formatProductionDeadlineDisplay(name, hours);
}
