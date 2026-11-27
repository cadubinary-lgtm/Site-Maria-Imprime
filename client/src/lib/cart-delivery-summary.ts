export type CartForecastItem = {
  prazoHours?: number | string | null;
  forecastDate?: string | null;
  forecastLabel?: string | null;
};

export function getCartShippingDisplayLabel(shippingMethod?: string | null, shippingLabel?: string | null): string {
  const text = `${shippingMethod ?? ""} ${shippingLabel ?? ""}`.toLowerCase();
  if (text.includes("retirada") || text.includes("pickup")) return "Retirar na Loja";
  if (text.includes("moto") || text.includes("motoboy")) return "Moto";
  if (text.includes("carro")) return "Carro";
  const label = String(shippingLabel ?? "").trim();
  if (label) return label;
  return String(shippingMethod ?? "Frete").trim() || "Frete";
}

export function getShippingDaysFromLabel(shippingLabel?: string | null, forecastLabel?: string | null): number {
  const text = `${String(shippingLabel ?? "")} ${String(forecastLabel ?? "")}`.toLowerCase();
  if (text.includes("hoje")) return 0;
  if (text.includes("amanhã") || text.includes("amanha")) return 1;
  const transportMatch = text.match(/(\d+)d\s+transporte/i);
  if (transportMatch) return Math.max(0, Number(transportMatch[1]));
  const match = text.match(/(?:até|em)\s+(\d+)/i);
  return match ? Math.max(0, Number(match[1])) : 0;
}

function parseForecastDate(value: unknown): Date | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const br = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const date = br ? new Date(Number(br[3]), Number(br[2]) - 1, Number(br[1])) : new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

function addBusinessDays(start: Date, days: number): Date {
  const result = new Date(start);
  let remaining = Math.max(0, Math.ceil(days));
  while (remaining > 0) {
    result.setDate(result.getDate() + 1);
    if (result.getDay() !== 0 && result.getDay() !== 6) remaining -= 1;
  }
  return result;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

/** Consolida a data final usando sempre o item com maior prazo de produção. */
export function getCartDeliveryForecast(items: CartForecastItem[], shippingDays = 0, shippingMethod?: string | null, shippingLabel?: string | null): {
  label: string;
  note: string | null;
  productionDays: number;
  date: Date;
} | null {
  if (!items.length) return null;
  const productionDays = Math.max(...items.map(item => Number(item.prazoHours ?? 0) / 24), 0);
  const savedDates = items.map(item => parseForecastDate(item.forecastDate)).filter((date): date is Date => Boolean(date));
  const productionDate = savedDates.length
    ? new Date(Math.max(...savedDates.map(date => date.getTime())))
    : addBusinessDays(new Date(), productionDays);
  // forecastDate é salvo pelo configurador como data final (produção + envio).
  // Quando não existe snapshot, aplicamos o prazo atual da modalidade ao prazo de produção.
  const finalDate = savedDates.length ? productionDate : addBusinessDays(productionDate, shippingDays);
  const distinctProductionDays = new Set(items.map(item => Number(item.prazoHours ?? 0))).size;
  const shippingText = `${shippingMethod ?? ""} ${shippingLabel ?? ""}`;
  const isPickup = /retirada|pickup/i.test(shippingText);
  const isLocal = /moto|motoboy|carro|entrega local/i.test(shippingText);
  const transportNote = isLocal && productionDays > 0
    ? `${productionDays === 1 ? "1d" : `${productionDays}d`} produção + ${shippingDays === 0 ? "entrega no mesmo dia" : `${shippingDays}d transporte`}`
    : null;
  return {
    label: isPickup ? "Conforme prazo individual de cada item" : `Previsão de entrega: ${formatDate(finalDate)}`,
    note: transportNote ?? (isPickup
      ? (items.length > 1 ? `Datas individuais: ${formatDate(productionDate)} em diante` : null)
      : (items.length > 1 && distinctProductionDays > 1 ? "Considera o item com maior prazo de produção" : null)),
    productionDays,
    date: finalDate,
  };
}
