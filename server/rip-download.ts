const UNSAFE_FILENAME_CHARS = /[<>:"/\\|?*\u0000-\u001F]/g;

type AttributeEntry = { name: string; value: string };

export type RipItemAttributes = {
  material?: string;
  orientation?: string;
  colors?: string;
  coverage?: string;
  finish?: string;
  quantity?: number;
};

function stripAccents(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function normalizeKey(value: unknown): string {
  return stripAccents(value).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** Formata um atributo interno do RIP: sem espaços, em caixa alta e sem símbolos inseguros. */
function cleanRipPart(value: unknown): string {
  return stripAccents(value)
    .replace(UNSAFE_FILENAME_CHARS, "")
    .replace(/[^a-zA-Z0-9]+/g, "")
    .toUpperCase();
}

function cleanDimensions(value: unknown): string {
  return cleanRipPart(String(value ?? "").replace(/[×]/g, "x"));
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
    // A arte continua baixável mesmo que um snapshot antigo esteja inválido.
  }
  return [];
}

function includesAny(value: string, terms: string[]): boolean {
  return terms.some((term) => value.includes(term));
}

function appendDistinctValue(base?: string, addition?: string): string | undefined {
  const normalizedBase = String(base ?? "").trim();
  const normalizedAddition = String(addition ?? "").trim();
  if (!normalizedBase) return normalizedAddition || undefined;
  if (!normalizedAddition) return normalizedBase;
  return normalizeKey(normalizedBase).includes(normalizeKey(normalizedAddition))
    ? normalizedBase
    : `${normalizedBase} ${normalizedAddition}`;
}

function parseUnitQuantity(value?: string): number | undefined {
  if (!value) return undefined;
  const digits = String(value).replace(/\D/g, "");
  const quantity = Number(digits);
  return Number.isFinite(quantity) && quantity > 0 ? Math.round(quantity) : undefined;
}

function colorsFromPrintSide(value?: string): string | undefined {
  const normalized = normalizeKey(value);
  if (!normalized) return undefined;
  if (/(^| )4 ?x ?4( |$)/.test(normalized) || normalized.includes("frente e verso") || normalized.includes("frente verso")) return "4x4";
  if (/(^| )4 ?x ?0( |$)/.test(normalized) || normalized.includes("so frente") || normalized.includes("somente frente")) return "4x0";
  return undefined;
}

/**
 * Lê atributos de qualquer produto (objeto de seleção ou snapshot de variações)
 * e devolve somente as especificações relevantes para o RIP, em ordem estável.
 */
export function parseItemAttributes(selectedAttributes?: string | null, variationSnapshot?: string | null): RipItemAttributes {
  const entries = [
    ...parseAttributeEntries(selectedAttributes),
    ...parseAttributeEntries(variationSnapshot),
  ];
  const find = (terms: string[]) => entries.find((entry) => includesAny(normalizeKey(entry.name), terms))?.value;

  const paper = find(["tipo de papel", "papel"]);
  const substrate = find(["material", "midia", "substrato"]);
  const grammage = find(["gramatura", "peso do papel"]);
  const rawExplicitColors = find(["cores", "cor impressao", "impressao", "coloracao"]);
  const explicitColors = colorsFromPrintSide(rawExplicitColors) || rawExplicitColors;
  const inferredColors = entries.map((entry) => colorsFromPrintSide(entry.value)).find(Boolean);
  const selectedQuantity = parseUnitQuantity(find(["quantidade", "unidades", "tiragem", "qtd"]));

  return {
    material: appendDistinctValue(substrate || paper, grammage),
    orientation: find(["enquadramento", "orientacao", "formato", "posicao"]),
    colors: explicitColors || inferredColors,
    coverage: find(["cobertura", "laminacao", "revestimento"]),
    finish: find(["acabamento", "finish", "verniz", "ilhós", "ilhos", "bastao", "bastão"]),
    ...(selectedQuantity ? { quantity: selectedQuantity } : {}),
  };
}

/**
 * Alguns produtos antigos não têm snapshot de atributos. Para eles, aproveita
 * apenas informações técnicas reconhecíveis do nome comercial, sem carregar
 * descrições de marketing ou o nome do arquivo do cliente para o RIP.
 */
export function getProductRipFallback(productName?: string | null): Pick<RipItemAttributes, "material" | "coverage"> {
  const normalizedName = normalizeKey(productName);
  if (!normalizedName) return {};

  if (normalizedName.includes("lona")) {
    const coverage = ["fosca", "brilho", "backlight", "frontlight", "perfurada", "sanet", "blackout"]
      .find((value) => normalizedName.includes(value));
    return { material: "Lona", coverage };
  }

  const paperMatch = normalizedName.match(/(couche|offset|kraft|reciclato|supremo|duplex|triplex)\s*(\d{2,3}\s*g)?/);
  if (paperMatch) {
    const paperName = paperMatch[1] || "";
    const weight = paperMatch[2]?.replace(/\s+/g, "") || "";
    return { material: `${paperName} ${weight}`.trim() };
  }

  const substrate = ["pvc", "acrilico", "acm", "mdf", "vinil", "adesivo", "ps"]
    .find((value) => normalizedName.includes(value));
  return { material: substrate || productName?.trim() || undefined };
}

export function originalFileNameFromUrl(url: string): string {
  try {
    const raw = decodeURIComponent(url.split("/").pop() || "arquivo");
    const withoutTimestamp = raw.replace(/^\d{10,}-/, "");
    return withoutTimestamp.replace(/_[0-9a-f]{8}(\.[^.]+)$/, "$1") || "arquivo";
  } catch {
    return "arquivo";
  }
}

/**
 * Produz um nome RIP limpo, sem o nome do arquivo do cliente:
 * ID-MEDIDAS-MATERIAL-ENQUADRAMENTO-CORES-COBERTURA-ACABAMENTO-QTD.ext
 */
export function buildRipDownloadName(input: {
  orderId: number | string;
  dimensions?: string | null;
  material?: string | null;
  orientation?: string | null;
  colors?: string | null;
  coverage?: string | null;
  finish?: string | null;
  quantity?: number | null;
  originalFileName: string;
}): string {
  const extensionMatch = input.originalFileName.match(/(\.[^.]+)$/);
  const extension = extensionMatch?.[1].toLowerCase() || "";
  const parts = [
    cleanOrderIdentifier(input.orderId),
    cleanDimensions(input.dimensions),
    cleanRipPart(input.material),
    cleanRipPart(input.orientation),
    cleanRipPart(input.colors),
    cleanRipPart(input.coverage),
    cleanRipPart(input.finish || "Sem acabamento"),
    `QTD${Math.max(1, Number(input.quantity) || 1)}`,
  ].filter(Boolean);

  return `${Array.from(new Set(parts)).join("-")}${extension}`;
}
