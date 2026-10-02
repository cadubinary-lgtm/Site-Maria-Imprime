const UNSAFE_FILENAME_CHARS = /[<>:"/\\|?*\u0000-\u001F]/g;

type AttributeEntry = { name: string; value: string };
type DisplaySpecification = { label: string; value: string };

export type SequentialRipDetails = {
  productName?: string;
  option?: string;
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

/** Mantém palavras separadas por hífen para o RIP e padroniza em caixa alta. */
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
    // Um snapshot legado inválido não pode bloquear o download da arte.
  }
  return [];
}

/** Replica os rótulos e a exclusão de dimensionais do bloco OrderItemSpecs. */
function normalizeSpecificationLabel(name: string): string {
  const normalized = name.toLowerCase().trim();
  if (normalized.includes("impressão") || normalized.includes("impressao") || normalized.includes("tipo de impressão") || normalized.includes("tipo de impressao")) return "Impressão";
  if (normalized.includes("material") || normalized.includes("tipo de material")) return "Material";
  if (normalized.includes("gramatura")) return "Gramatura";
  if (normalized.includes("acabamento") || normalized.includes("tipo de acabamento")) return "Acabamento";
  if (normalized.includes("laminação") || normalized.includes("laminacao")) return "Laminação";
  if (normalized.includes("verniz")) return "Verniz";
  if (normalized.includes("cor")) return "Cor";
  if (normalized.includes("papel")) return "Papel";
  if (normalized.includes("formato")) return "Formato";
  if (normalized.includes("dobra")) return "Dobra";
  if (normalized.includes("furo")) return "Furo";
  if (normalized.includes("ilhós") || normalized.includes("ilhos")) return "Ilhós";
  if (normalized.includes("bastão") || normalized.includes("bastao")) return "Bastão";
  if (normalized.includes("reforço") || normalized.includes("reforco")) return "Reforço";
  if (normalized.includes("colagem") || normalized.includes("cola")) return "Colagem";
  if (normalized.includes("corte")) return "Corte";
  return name.trim();
}

function isDimensional(name: string): boolean {
  const normalized = name.toLowerCase();
  return ["peso", "weight", "weightkg", "largura", "altura", "dimensão", "dimensao"].some((term) => normalized.includes(term));
}

function isQuantityLabel(label: string): boolean {
  const normalized = normalizeKey(label);
  return ["quantidade", "unidades", "tiragem", "qtd"].some((term) => normalized.includes(term));
}

function parseUnitQuantity(value?: string): number | undefined {
  const digits = String(value ?? "").replace(/\D/g, "");
  const quantity = Number(digits);
  return Number.isFinite(quantity) && quantity > 0 ? Math.round(quantity) : undefined;
}

/**
 * Reproduz a ordem de cima para baixo do bloco visual "Especificações":
 * variações agrupadas primeiro e atributos adicionais depois.
 */
export function getDisplayedSpecifications(selectedAttributes?: string | null, variationSnapshot?: string | null): DisplaySpecification[] {
  const grouped = new Map<string, string[]>();
  for (const entry of parseAttributeEntries(variationSnapshot)) {
    if (isDimensional(entry.name)) continue;
    const label = normalizeSpecificationLabel(entry.name);
    if (!grouped.has(label)) grouped.set(label, []);
    grouped.get(label)!.push(entry.value);
  }

  const displayed = Array.from(grouped.entries()).map(([label, values]) => ({
    label,
    value: values.join(" + "),
  }));
  const seen = new Set(displayed.map((item) => item.label));

  for (const entry of parseAttributeEntries(selectedAttributes)) {
    if (isDimensional(entry.name)) continue;
    const label = normalizeSpecificationLabel(entry.name);
    if (seen.has(label)) continue;
    seen.add(label);
    displayed.push({ label, value: entry.value });
  }

  return displayed;
}

/**
 * Seleciona o primeiro bloco técnico exibido e sua opção associada. A quantidade
 * sempre prioriza a linha "Quantidade" do mesmo bloco visual, com fallback no item.
 */
export function getSequentialRipDetails(input: {
  productName?: string | null;
  selectedAttributes?: string | null;
  variationSnapshot?: string | null;
  itemQuantity?: number | string | null;
}): SequentialRipDetails {
  const specifications = getDisplayedSpecifications(input.selectedAttributes, input.variationSnapshot);
  const firstTechnicalSpecification = specifications.find((specification) => !isQuantityLabel(specification.label));
  const quantitySpecification = specifications.find((specification) => isQuantityLabel(specification.label));

  return {
    productName: firstTechnicalSpecification?.label || input.productName || undefined,
    option: firstTechnicalSpecification?.value || undefined,
    quantity: parseUnitQuantity(quantitySpecification?.value) || Math.max(1, Number(input.itemQuantity) || 1),
  };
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
 * Nome compacto e previsível para RIP:
 * ID-NOME-DO-PRODUTO-OPÇÃO-DA-ESPECIFICAÇÃO-QTD-QUANTIDADE.extensão
 * O arquivo original do cliente é usado exclusivamente para preservar a extensão.
 */
export function buildRipDownloadName(input: {
  orderId: number | string;
  productName?: string | null;
  option?: string | null;
  quantity?: number | string | null;
  originalFileName: string;
}): string {
  const extensionMatch = input.originalFileName.match(/(\.[^.]+)$/);
  const extension = extensionMatch?.[1].toLowerCase() || "";
  const parts = [
    cleanOrderIdentifier(input.orderId),
    cleanRipPart(input.productName),
    cleanRipPart(input.option),
    "QTD",
    String(Math.max(1, Number(input.quantity) || 1)),
  ].filter(Boolean);

  return `${parts.join("-")}${extension}`;
}
