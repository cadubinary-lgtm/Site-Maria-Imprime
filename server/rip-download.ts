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

/** Transforma o valor exibido em um segmento seguro para o RIP, em caixa alta. */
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

function parseVariationSnapshot(raw?: string | null): AttributeEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item): AttributeEntry[] => {
      if (!item || typeof item !== "object") return [];
      const record = item as Record<string, unknown>;
      const name = valueToString(record.name ?? record.label ?? record.type ?? record.key);
      const value = valueToString(record.value ?? record.option ?? record.selected ?? record.answer);
      return name && value ? [{ name, value }] : [];
    });
  } catch {
    return [];
  }
}

function parseSelectedAttributes(raw?: string | null): AttributeEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return [];
    return Object.entries(parsed as Record<string, unknown>).flatMap(([name, value]): AttributeEntry[] => {
      const normalizedValue = valueToString(value);
      return normalizedValue ? [{ name, value: normalizedValue }] : [];
    });
  } catch {
    return [];
  }
}

function isDimensional(name: string): boolean {
  const normalized = normalizeKey(name);
  return ["peso", "weight", "weightkg", "largura", "altura", "dimensao"].some((term) => normalized.includes(term));
}

function isQuantityLabel(name: string): boolean {
  const normalized = normalizeKey(name);
  return ["quantidade", "unidades", "tiragem", "qtd"].some((term) => normalized.includes(term));
}

/** Replica os rótulos que o componente OrderItemSpecs agrupa visualmente na tela. */
function screenLabelKey(name: string): string {
  const normalized = normalizeKey(name);
  if (normalized.includes("impressao")) return "impressao";
  if (normalized.includes("material")) return "material";
  if (normalized.includes("gramatura") || normalized.includes("espessura")) return "espessura";
  if (normalized.includes("acabamento")) return "acabamento";
  if (normalized.includes("laminacao")) return "laminacao";
  if (normalized.includes("verniz")) return "verniz";
  if (normalized.includes("cor")) return "cor";
  if (normalized.includes("papel")) return "papel";
  if (normalized.includes("formato")) return "formato";
  if (normalized.includes("dobra")) return "dobra";
  if (normalized.includes("furo")) return "furo";
  if (normalized.includes("ilhos")) return "ilhos";
  if (normalized.includes("bastao")) return "bastao";
  if (normalized.includes("reforco")) return "reforco";
  if (normalized.includes("colagem") || normalized.includes("cola")) return "colagem";
  if (normalized.includes("corte")) return "corte";
  return normalized || name.trim();
}

/**
 * Mesma ordem do bloco ESPECIFICAÇÕES: variações agrupadas primeiro, atributos extras depois.
 * Não remove material, espessura, acabamento, bastão ou qualquer outro valor mostrado ao operador.
 */
function collectScreenSpecificationValues(variationSnapshot?: string | null, selectedAttributes?: string | null): AttributeEntry[] {
  const grouped = new Map<string, AttributeEntry>();
  for (const entry of parseVariationSnapshot(variationSnapshot)) {
    if (isDimensional(entry.name)) continue;
    const key = screenLabelKey(entry.name);
    const current = grouped.get(key);
    grouped.set(key, current ? { name: current.name, value: `${current.value} + ${entry.value}` } : entry);
  }

  const allSpecs = Array.from(grouped.values());
  const seen = new Set(grouped.keys());
  for (const entry of parseSelectedAttributes(selectedAttributes)) {
    if (isDimensional(entry.name)) continue;
    const key = screenLabelKey(entry.name);
    if (!seen.has(key)) {
      allSpecs.push(entry);
      seen.add(key);
    }
  }
  return allSpecs;
}

function parseUnitQuantity(value?: string): number | undefined {
  const digits = String(value ?? "").replace(/\D/g, "");
  const quantity = Number(digits);
  return Number.isFinite(quantity) && quantity > 0 ? Math.round(quantity) : undefined;
}

/** A tela mostra medidas em metros; o RIP recebe apenas LARGURAXALTURAM. */
export function formatRipDimensions(value?: string | null): string | undefined {
  if (!value) return undefined;
  const parts = String(value).split(/[xX×]/).map((part) => part.trim()).filter(Boolean);
  if (parts.length < 2) return undefined;
  const width = parts[0].match(/\d+(?:[.,]\d+)?/)?.[0];
  const height = parts[1].match(/\d+(?:[.,]\d+)?/)?.[0];
  return width && height ? `${width}X${height}M` : undefined;
}

/**
 * Produz os detalhes do nome RIP na ordem literal que o operador enxerga:
 * produto, medidas, Impressão, Material, Espessura, Acabamento, Bastão, Prazo e QTD.
 */
export function getRipDownloadDetails(input: {
  productName?: string | null;
  customDimensions?: string | null;
  selectedAttributes?: string | null;
  variationSnapshot?: string | null;
  prazoName?: string | null;
  itemQuantity?: number | string | null;
}): RipDownloadDetails {
  const productName = input.productName?.trim() || "Produto";
  const specifications = collectScreenSpecificationValues(input.variationSnapshot, input.selectedAttributes);
  const quantityEntry = specifications.find((entry) => isQuantityLabel(entry.name));
  const specificationParts = specifications
    .filter((entry) => !isQuantityLabel(entry.name))
    .map((entry) => entry.value)
    .filter(Boolean);

  if (input.prazoName?.trim()) specificationParts.push(input.prazoName.trim());

  return {
    productName,
    dimensions: formatRipDimensions(input.customDimensions),
    specificationParts,
    quantity: parseUnitQuantity(quantityEntry?.value) || Math.max(1, Number(input.itemQuantity) || 1),
  };
}

/** Extrai uma extensão válida mesmo com query string, fragmento ou URL codificada. */
export function getOriginalFileExtension(value?: string | null): string | undefined {
  try {
    const sanitized = decodeURIComponent(String(value ?? "").split(/[?#]/)[0]);
    const match = sanitized.match(/\.([a-z0-9]{1,12})$/i);
    return match ? `.${match[1].toLowerCase()}` : undefined;
  } catch {
    return undefined;
  }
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
 * Nome RIP final: ID-PRODUTO-MEDIDAS-[todas as especificações visíveis]-QTD-QUANTIDADE.extensão.
 * O nome original do cliente é usado exclusivamente para obter a extensão original.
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
