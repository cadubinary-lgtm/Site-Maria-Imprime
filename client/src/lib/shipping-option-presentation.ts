export type ShippingIconKind = "pickup" | "moto" | "car" | "carrier";

export interface ShippingPresentationOption {
  title: string;
  deadline: string;
  transportNote?: string;
  icon: ShippingIconKind;
  isLocal: boolean;
}

interface ShippingOptionPresentationInput {
  name?: string | null;
  company?: string | null;
  fixedType?: string | null;
  deliveryDays?: number | null;
}

function normalize(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function addBusinessDays(start: Date, days: number): Date {
  const date = new Date(start);
  let added = 0;
  while (added < days) {
    date.setDate(date.getDate() + 1);
    if (date.getDay() !== 0 && date.getDay() !== 6) added += 1;
  }
  return date;
}

function formatDayMonth(date: Date): string {
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function carrierName(option: ShippingOptionPresentationInput): string {
  const name = String(option.name ?? "").trim();
  const company = String(option.company ?? "").trim();
  const normalizedName = normalize(name);
  const normalizedCompany = normalize(company);

  if (/\bsedex\b/.test(normalizedName)) return "SEDEX";
  if (/\bpac\b/.test(normalizedName)) return "PAC";
  if (normalizedCompany) return company.toUpperCase();
  const afterSlash = name.split("/").pop()?.trim();
  return (afterSlash || name).toUpperCase();
}

export function getShippingPresentation(
  option: ShippingOptionPresentationInput,
  productionDays = 0,
): ShippingPresentationOption {
  const name = normalize(option.name);
  const company = normalize(option.company);
  const text = `${name} ${company}`;
  const isPickup = option.fixedType === "pickup" || option.fixedType === "retirada" || text.includes("retirar na loja");
  if (isPickup) return { title: "Retirar na Loja", deadline: "Retirada na loja", icon: "pickup", isLocal: false };

  const isLocal = option.fixedType === "local" || text.includes("entrega local");
  if (isLocal) {
    const isCar = text.includes("carro");
    const title = isCar ? "CARRO" : "MOTO";
    const normalizedProductionDays = Math.max(0, Math.round(Number(productionDays ?? 0)));
    const normalizedDeliveryDays = Math.max(0, Math.round(Number(option.deliveryDays ?? 0)));
    const totalDays = normalizedProductionDays + normalizedDeliveryDays;
    const deadline = totalDays === 0
      ? "Receba Hoje"
      : totalDays === 1
        ? "Receba Amanhã"
        : `Previsão: ${formatDayMonth(addBusinessDays(new Date(), totalDays))}`;
    const transportNote = normalizedProductionDays > 0
      ? `${normalizedProductionDays}d produção + ${normalizedDeliveryDays === 0 ? "entrega no mesmo dia" : `${normalizedDeliveryDays}d transporte`}`
      : normalizedDeliveryDays === 0 ? "Entrega no mesmo dia" : `${normalizedDeliveryDays}d transporte`;
    return { title, deadline, transportNote, icon: isCar ? "car" : "moto", isLocal: true };
  }

  const days = Math.max(0, Math.round(Number(option.deliveryDays ?? 0)));
  return {
    title: carrierName(option),
    deadline: `Previsão: até ${days} ${days === 1 ? "dia útil" : "dias úteis"}`,
    icon: "carrier",
    isLocal: false,
  };
}
