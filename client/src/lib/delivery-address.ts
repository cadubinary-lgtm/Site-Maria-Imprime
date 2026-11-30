type DeliveryAddressParts = {
  baseAddress: string;
  neighborhood?: string;
  number?: string;
  reference?: string;
};

const STATE_ABBREVIATIONS: Record<string, string> = {
  "acre": "AC", "alagoas": "AL", "amapá": "AP", "amazonas": "AM", "bahia": "BA",
  "ceará": "CE", "distrito federal": "DF", "espírito santo": "ES", "goiás": "GO",
  "maranhão": "MA", "mato grosso": "MT", "mato grosso do sul": "MS", "minas gerais": "MG",
  "pará": "PA", "paraíba": "PB", "paraná": "PR", "pernambuco": "PE", "piauí": "PI",
  "rio de janeiro": "RJ", "rio grande do norte": "RN", "rio grande do sul": "RS",
  "rondônia": "RO", "roraima": "RR", "santa catarina": "SC", "são paulo": "SP",
  "sergipe": "SE", "tocantins": "TO",
};

function normalizePart(value: string) {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
}

function isSamePart(value: string, expected: string) {
  return Boolean(expected) && normalizePart(value) === normalizePart(expected);
}

function removeRepeatedAddressParts(parts: string[], neighborhood: string, number: string) {
  const cleaned: string[] = [];
  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;
    const beforeDash = part.split(/\s[—-]\s/)[0].trim();
    if (number && (isSamePart(part, number) || isSamePart(beforeDash, number))) continue;
    if (neighborhood && isSamePart(beforeDash, neighborhood)) {
      const afterDash = part.match(/\s[—-]\s(.+)$/)?.[1]?.trim();
      if (afterDash) cleaned.push(afterDash);
      continue;
    }
    if (cleaned.some((existing) => isSamePart(existing, part))) continue;
    cleaned.push(part);
  }
  return cleaned;
}

function formatCityAndState(parts: string[]) {
  if (!parts.length) return "";
  const last = parts[parts.length - 1];
  const slashMatch = last.match(/^(.+?)\s*\/\s*([A-Za-z]{2})$/);
  if (slashMatch) return `${slashMatch[1].trim()}/${slashMatch[2].toUpperCase()}`;

  const normalizedState = normalizePart(last);
  const state = STATE_ABBREVIATIONS[normalizedState] ?? (/^[A-Za-z]{2}$/.test(last) ? last.toUpperCase() : "");
  if (state && parts.length >= 2) {
    const city = parts[parts.length - 2].trim();
    return `${city}/${state}`;
  }
  return parts.join(", ");
}

/**
 * Formata a faixa verde a partir da rua, número, complemento, bairro, cidade/UF e referência.
 * O texto-base só conserva a localização; número e bairro são reconstruídos
 * pelos campos estruturados para impedir duplicidades.
 */
export function formatDeliveryAddressLabel(
  baseAddress: string | null | undefined,
  neighborhood = "",
  number = "",
  reference = "",
  complement = "",
) {
  const base = baseAddress?.trim() || "Endereço localizado";
  const bairro = neighborhood.trim();
  const numero = number.trim();
  const complemento = complement.trim();
  const referencia = reference.trim();
  const parts = removeRepeatedAddressParts(base.split(","), bairro, numero);
  const street = parts.shift() || base;
  const location = formatCityAndState(parts);
  const streetWithNumber = numero ? `${street}, ${numero}${complemento ? `, ${complemento}` : ""}` : street;
  const streetWithNeighborhood = bairro ? `${streetWithNumber} - ${bairro}` : streetWithNumber;
  const formatted = [streetWithNeighborhood, location].filter(Boolean).join(", ");
  return referencia ? `${formatted} — Ref: ${referencia}` : formatted;
}

export type { DeliveryAddressParts };
