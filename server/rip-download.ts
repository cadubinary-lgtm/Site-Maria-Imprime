const UNSAFE_FILENAME_CHARS = /[<>:"/\\|?*\u0000-\u001F]/g;

type AttributeEntry = { name: string; value: string };

export type RipDownloadDetails = {
  productName: string;
  dimensions?: string;
  specificationParts: string[];
  quantity: number;
};

function stripAccents(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function normalizeKey(value: unknown): string {
  return stripAccents(value).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** Transforma qualquer texto exibido em um segmento RIP seguro, limpo e em caixa alta. */
function cleanRipPart(value: unknown): string {
  return stripAccents(value)
    .replace(UNSAFE_FILENAME_CHARS, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toUpperCase();
}

function cleanOrderIdentifier(value: unknown): string {
  const withoutPrefix = String(value ?? "").replace(/^\s*PD[-\s]*/i, "");
  return withoutPrefix.match(/\d+/)?.[0] || cleanRipPart(value) || "PEDIDO";
}

function valueToString(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value).trim();
  if (Array.isArray(value)) return value.map(valueToString).filter(Boolean).join(" ");
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    return valueToString(record.value ?? record.label ?? record.name ?? "");
  }
  return "";
}

function parseAttributeEntries(raw?: string | null): AttributeEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.flatMap((item): AttributeEntry[] => {
        if (!item || typeof item !== "object") return [];
        const record = item as Record<string, unknown>;
        const name = valueToString(record.name ?? record.label ?? record.type ?? record.key);
        const value = valueToString(record.value ?? record.option ?? record.selected ?? record.answer);
        return name && value ? [{ name, value }] : [];
      });
    }
    if (parsed && typeof parsed === "object") {
      return Object.entries(parsed as Record<string, unknown>)
        .flatMap(([name, value]): AttributeEntry[] => {
          const normalizedValue = valueToString(value);
          return normalizedValue ? [{ name, value: normalizedValue }] : [];
        });
    }
  } catch {
    // Um snapshot legado inválido não pode impedir o download da arte.
  }
  return [];
}

function parseUnitQuantity(value?: string): number | undefined {
  const digits = String(value ?? "").replace(/\D/g, "");
  const quantity = Number(digits);
  return Number.isFinite(quantity) && quantity > 0 ? Math.round(quantity) : undefined;
}

function isQuantityLabel(label: string): boolean {
  const normalized = normalizeKey(label);
  return ["quantidade", "unidades", "tiragem", "qtd"].some((term) => normalized.includes(term));
}

/** A tela mostra medidas em metros; o RIP recebe somente LARGURAXALTURAM. */
export function formatRipDimensions(value?: string | null): string | undefined {
  if (!value) return undefined;
  const parts = String(value).split(/[xX×]/).map((part) => part.trim()).filter(Boolean);
  if (parts.length < 2) return undefined;
  const width = parts[0].match(/\d+(?:[.,]\d+)?/)?.[0];
  const height = parts[1].match(/\d+(?:[.,]\d+)?/)?.[0];
  return width && height ? `${width}X${height}M` : undefined;
}

function takeFirstOption(value: string): string {
  return value.split(/[+]/)[0]?.trim() || value.trim();
}

function conciseMaterial(value: string): string {
  return value
    .replace(/\bpromocional\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function removeLabelFromValue(label: string, value: string): string {
  const normalizedLabel = normalizeKey(label);
  const words = normalizedLabel.split(" ").filter((word) => word.length >= 4);
  let result = stripAccents(value);
  for (const word of words) {
    result = result.replace(new RegExp(`\\b${word}\\b`, "ig"), " ");
  }
  return result.replace(/\s+/g, " ").trim();
}

function isTechnicalLine(name: string): boolean {
  const normalized = normalizeKey(name);
  return ["material", "espessura", "acabamento", "verniz", "laminacao", "bastao", "ilhos", "reforco", "corte"].some((term) => normalized.includes(term));
}

function normalizeTechnicalLine(entry: AttributeEntry, productName: string): string[] {
  const label = normalizeKey(entry.name);
  const value = takeFirstOption(entry.value);
  const normalizedValue = normalizeKey(value);

  if (label.includes("material")) {
    const material = conciseMaterial(value);
    return material ? [material] : [];
  }

  if (label.includes("espessura")) {
    // Em lonas o valor "280g - Lona Promocional" replica o próprio produto,
    // por isso é descartado. Em outros itens a espessura continua sendo útil.
    if (normalizeKey(productName).includes("lona") && normalizedValue.includes("lona")) return [];
    return value ? [value] : [];
  }

  if (label.includes("acabamento")) {
    // "Sem acabamento" não deve ocupar espaço no arquivo técnico.
    if (normalizedValue.startsWith("sem acabamento")) return [];
    return value ? [value] : [];
  }

  if (label.includes("bastao")) {
    const option = removeLabelFromValue("bastao", value);
    return option ? ["Bastão", option] : ["Bastão"];
  }

  if (isTechnicalLine(entry.name)) return value ? [value] : [];
  return [];
}

/**
 * Reproduz o conteúdo técnico visível na tela: título do card, medidas e,
 * em seguida, as linhas relevantes de Material, Espessura, Acabamento e Bastão.
 */
export function getRipDownloadDetails(input: {
  productName?: string | null;
  customDimensions?: string | null;
  selectedAttributes?: string | null;
  variationSnapshot?: string | null;
  itemQuantity?: number | string | null;
}): RipDownloadDetails {
  const productName = input.productName?.trim() || "Produto";
  const entries = [
    ...parseAttributeEntries(input.variationSnapshot),
    ...parseAttributeEntries(input.selectedAttributes),
  ];
  const quantityEntry = entries.find((entry) => isQuantityLabel(entry.name));
  const specificationParts = entries.flatMap((entry) => normalizeTechnicalLine(entry, productName));

  return {
    productName,
    dimensions: formatRipDimensions(input.customDimensions),
    specificationParts,
    quantity: parseUnitQuantity(quantityEntry?.value) || Math.max(1, Number(input.itemQuantity) || 1),
  };
}

/** Extrai uma extensão válida mesmo quando a URL possui query string ou fragmento. */
export function getOriginalFileExtension(value?: string | null): string | undefined {
  const sanitized = decodeURIComponent(String(value ?? "").split(/[?#]/)[0]);
  const match = sanitized.match(/\.([a-z0-9]{1,12})$/i);
  return match ? `.${match[1].toLowerCase()}` : undefined;
}

export function originalFileNameFromUrl(url: string): string {
  try {
    const raw = decodeURIComponent(url.split("/").pop() || "arquivo").split(/[?#]/)[0];
    const withoutTimestamp = raw.replace(/^\d{10,}-/, "");
    return withoutTimestamp.replace(/_[0-9a-f]{8}(\.[^.]+)$/i, "$1") || "arquivo";
  } catch {
    return "arquivo";
  }
}

/**
 * Nome RIP final: ID-PRODUTO-MEDIDAS-MATERIAL-ACABAMENTOS-QTD-QUANTIDADE.extensão
 * O nome original do cliente jamais é usado como conteúdo, somente como fonte da extensão.
 */
export function buildRipDownloadName(input: {
  orderId: number | string;
  productName?: string | null;
  dimensions?: string | null;
  specificationParts?: string[];
  quantity?: number | string | null;
  originalFileName?: string | null;
  sourceUrl?: string | null;
}): string {
  const extension = getOriginalFileExtension(input.originalFileName)
    || getOriginalFileExtension(input.sourceUrl)
    || ".bin";
  const parts = [
    cleanOrderIdentifier(input.orderId),
    cleanRipPart(input.productName),
    cleanRipPart(input.dimensions),
    ...(input.specificationParts ?? []).map(cleanRipPart),
    "QTD",
    String(Math.max(1, Number(input.quantity) || 1)),
  ].filter(Boolean);

  return `${parts.join("-")}${extension}`;
}
