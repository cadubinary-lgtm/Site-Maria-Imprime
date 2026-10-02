const UNSAFE_FILENAME_CHARS = /[<>:"/\\|?*\u0000-\u001F]/g;

function cleanPart(value: unknown, fallback: string): string {
  const normalized = String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(UNSAFE_FILENAME_CHARS, "-")
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-zA-Z0-9.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return normalized || fallback;
}

function cleanDimensions(value: unknown): string {
  const compact = String(value ?? "")
    .replace(/\s*[xX×]\s*/g, "x")
    .replace(/\s*(m|cm|mm)\b/gi, "$1");
  return cleanPart(compact, "sem-medida");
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

export function buildRipDownloadName(input: {
  orderId: number | string;
  dimensions?: string | null;
  material?: string | null;
  finish?: string | null;
  quantity?: number | null;
  originalFileName: string;
}): string {
  const extensionMatch = input.originalFileName.match(/(\.[^.]+)$/);
  const extension = extensionMatch?.[1].toLowerCase() || "";
  const baseName = input.originalFileName.replace(/\.[^.]+$/, "").replace(/_[0-9a-f]{8}$/i, "");
  const parts = [
    cleanPart(input.orderId, "pedido"),
    cleanDimensions(input.dimensions),
    cleanPart(input.material, "sem-material"),
    cleanPart(input.finish, "sem-acabamento"),
    `Qtd${Math.max(1, Number(input.quantity) || 1)}`,
    cleanPart(baseName, "arquivo"),
  ];
  return `${parts.join("-")}${extension}`;
}

export function parseItemAttributes(selectedAttributes?: string | null, variationSnapshot?: string | null) {
  let attributes: Record<string, unknown> = {};
  let variations: Array<{ name?: string; value?: string }> = [];
  try { if (selectedAttributes) attributes = JSON.parse(selectedAttributes); } catch { /* mantém vazio */ }
  try { if (variationSnapshot) variations = JSON.parse(variationSnapshot); } catch { /* mantém vazio */ }
  const find = (terms: string[]) => {
    const entry = Object.entries(attributes).find(([key]) => terms.some(term => key.toLowerCase().includes(term)));
    if (entry) return String(entry[1]);
    const variation = variations.find(item => terms.some(term => String(item.name || "").toLowerCase().includes(term)));
    return variation?.value ? String(variation.value) : undefined;
  };
  return {
    material: find(["material", "midia", "substrato"]),
    finish: find(["acabamento", "finish"]),
  };
}
