/**
 * OrderItemSpecs — Componente padronizado de especificações de item de pedido.
 *
 * Usado em: CartPage, OrderDetailPage (cliente) e AdminOrderDetail (admin).
 * Rótulos curtos e limpos conforme padrão definido.
 *
 * Layout: Rótulo (cinza, caixa alta) acima do valor (preto, destaque)
 *
 * Rótulos padrão:
 *   Medidas: 1x1
 *   Impressão: Solvente
 *   Material: Adesivo Brilho Promocional
 *   Gramatura: 280g - Lona Promocional
 *   Acabamento: Bastão Vertical + Ilhós nas Laterais
 *   Arte: [Nome do arquivo ou link]
 *   Prazo: Mesmo Dia
 *   Previsão: Disponível para retirada: sáb., 25/07
 *   Entrega: Retirar na Loja – Grátis
 */

import { FileText } from "lucide-react";
import { formatProductionDeadlineSurcharge } from "@/lib/production-deadline-pricing";
import { formatProductionDeadlineDisplay, formatProductionForecast } from "@/lib/productionDeadlineDisplay";
import { normalizeArtworkUploadMode, artworkModeLabel, type ArtworkUploadMode } from "@/lib/artwork-upload-mode";

// ─── Tipos ───────────────────────────────────────────────────────────────────

export interface OrderItemSpecsProps {
  /** Dimensões brutas: "1x1", "0.5x2" etc. */
  customDimensions?: unknown;
  /** JSON string de variações: [{name, value}] */
  variationSnapshot?: unknown;
  /** JSON string de atributos extras: {key: value} */
  selectedAttributes?: unknown;
  /** URL ou nome do arquivo de arte */
  artFileUrl?: unknown;
  /** Snapshot/atributo atual do produto; ausente mantém o comportamento legado (arte exigida). */
  showArtworkUpload?: boolean | null;
  artworkUploadMode?: ArtworkUploadMode | string | null;
  /** Observações do cliente */
  notes?: unknown;
  /** Nome do prazo (ex: "Mesmo Dia") */
  prazoName?: unknown;
  /** Horas técnicas persistidas, usadas somente para apresentação em dias/horas. */
  prazoHours?: unknown;
  /** Ativa a apresentação amigável apenas nas telas autorizadas. */
  formatDeadlineForDisplay?: boolean;
  /** Calcula e rotula o prazo como Previsão nas telas pós-compra. */
  postPurchaseDisplay?: boolean;
  purchaseDate?: unknown;
  /** Label de previsão (ex: "Disponível para retirada: sáb., 25/07") */
  forecastLabel?: unknown;
  /** Label de entrega (ex: "Retirar na Loja") */
  shippingLabel?: unknown;
  /** Preço do frete (0 = Grátis) */
  shippingPrice?: number | string | null;
  /** Endereço de entrega persistido no carrinho, normalmente como JSON. */
  deliveryAddress?: unknown;
  /** Composição persistida da taxa de urgência escolhida. */
  urgencyRate?: number | string | null;
  urgencyMultiplier?: number | string | null;
  urgencyUnit?: string | null;
  urgencySurcharge?: number | string | null;
  /** Mantido no pré-compra; as telas pós-compra passam false. */
  showUrgency?: boolean;
  quantity?: number | string | null;
  /** Modo compacto (sem bloco cinza, apenas linhas) — usado no CartPage */
  compact?: boolean;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function displayValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(displayValue).filter(Boolean).join(", ");
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of ["label", "name", "value", "title", "url", "text"]) {
      if (record[key] !== undefined && record[key] !== null) return displayValue(record[key]);
    }
    return Object.values(record).map(displayValue).filter(Boolean).join(" · ");
  }
  return "";
}

function parseJsonValue(raw: unknown): unknown {
  if (typeof raw !== "string") return raw;
  try { return JSON.parse(raw); } catch { return raw; }
}

function formatDeliveryAddress(raw: unknown): string {
  const parsed = parseJsonValue(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return displayValue(raw);
  const address = parsed as Record<string, unknown>;
  const street = displayValue(address.street ?? address.logradouro);
  const number = displayValue(address.number ?? address.deliveryNumber);
  const complement = displayValue(address.complement ?? address.complemento);
  const reference = displayValue(address.reference ?? address.deliveryReference);
  const neighborhood = displayValue(address.neighborhood ?? address.bairro);
  const city = displayValue(address.city ?? address.cidade);
  const state = displayValue(address.state ?? address.uf);
  const zipCode = displayValue(address.zipCode ?? address.cep ?? address.postcode);
  const firstLine = [street && `${street}${number ? `, ${number}` : ""}`, complement, reference && `Ref.: ${reference}`].filter(Boolean).join(" — ");
  const secondLine = [neighborhood, city && `${city}${state ? `/${state}` : ""}`, zipCode].filter(Boolean).join(" — ");
  return [firstLine, secondLine].filter(Boolean).join(" · ") || displayValue(raw);
}

function parseVariations(raw?: unknown): { name: string; value: string }[] {
  const parsed = parseJsonValue(raw);
  if (Array.isArray(parsed)) {
    return parsed.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const record = item as Record<string, unknown>;
      const name = displayValue(record.name ?? record.label ?? record.title);
      const value = displayValue(record.value ?? record.text ?? record.option);
      return name || value ? [{ name: name || "Variação", value }] : [];
    });
  }
  if (parsed && typeof parsed === "object") {
    return Object.entries(parsed as Record<string, unknown>).map(([name, value]) => ({ name, value: displayValue(value) }));
  }
  return [];
}

function parseAttrObj(raw?: unknown): Record<string, unknown> {
  const parsed = parseJsonValue(raw);
  return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
}

function parseDimensions(dims?: unknown): { largura: string; altura: string } {
  const parsed = parseJsonValue(dims);
  if (!parsed) return { largura: "", altura: "" };
  if (typeof parsed === "object" && !Array.isArray(parsed)) {
    const record = parsed as Record<string, unknown>;
    return {
      largura: displayValue(record.largura ?? record.width ?? record.w ?? record.x),
      altura: displayValue(record.altura ?? record.height ?? record.h ?? record.y),
    };
  }
  const parts = displayValue(parsed).split(/[xX×]/);
  if (parts.length >= 2) return { largura: parts[0].trim(), altura: parts[1].trim() };
  return { largura: "", altura: "" };
}

/** Normaliza o nome do rótulo para um label curto e padronizado */
function normalizeLabel(name: string): string {
  const n = name.toLowerCase().trim();
  if (n.includes("impressão") || n.includes("impressao") || n.includes("tipo de impressão") || n.includes("tipo de impressao")) return "Impressão";
  if (n.includes("material") || n.includes("tipo de material")) return "Material";
  if (n.includes("gramatura")) return "Gramatura";
  if (n.includes("acabamento") || n.includes("tipo de acabamento")) return "Acabamento";
  if (n.includes("laminação") || n.includes("laminacao")) return "Laminação";
  if (n.includes("verniz")) return "Verniz";
  if (n.includes("cor")) return "Cor";
  if (n.includes("papel")) return "Papel";
  if (n.includes("formato")) return "Formato";
  if (n.includes("dobra")) return "Dobra";
  if (n.includes("furo")) return "Furo";
  if (n.includes("ilhós") || n.includes("ilhos")) return "Ilhós";
  if (n.includes("bastão") || n.includes("bastao")) return "Bastão";
  if (n.includes("reforço") || n.includes("reforco")) return "Reforço";
  if (n.includes("colagem") || n.includes("cola")) return "Colagem";
  if (n.includes("corte")) return "Corte";
  if (n.includes("frente") || n.includes("verso")) return name; // manter original
  return name; // fallback: nome original
}

/** Verifica se é um atributo dimensional (deve ser ignorado — já exibido em Medidas) */
function isDimensional(name: string): boolean {
  const n = name.toLowerCase();
  return ["peso", "weight", "weightkg", "largura", "altura", "dimensão", "dimensao"].some(k => n.includes(k));
}

/** Agrupa variações por label normalizado, concatenando valores com " + " */
function groupVariations(variations: { name: string; value: string }[]): { label: string; value: string }[] {
  const map = new Map<string, string[]>();
  for (const v of variations) {
    if (isDimensional(v.name)) continue;
    const label = normalizeLabel(v.name);
    if (!map.has(label)) map.set(label, []);
    map.get(label)!.push(v.value);
  }
  return Array.from(map.entries()).map(([label, values]) => ({ label, value: values.join(" + ") }));
}

/** Formata o nome do arquivo de arte para exibição */
function formatArtFileName(url: string): string {
  const raw = url.split('/').pop() ?? url;
  return raw.replace(/^\d+-/, '').replace(/%20/g, ' ');
}

/** Formata o preço do frete sem repetir o rótulo "Entrega" na linha de especificação. */
export function formatShipping(label: string, price?: number | string | null): string {
  const normalizedLabel = label.replace(/^entrega\s*/i, "").trim() || label;
  const p = Number(price ?? 0);
  if (p > 0) return `${normalizedLabel} — R$ ${p.toFixed(2).replace('.', ',')}`;
  return `${normalizedLabel} — Grátis`;
}

// ─── Componente ──────────────────────────────────────────────────────────────

export function OrderItemSpecs({
  customDimensions,
  variationSnapshot,
  selectedAttributes,
  artFileUrl,
  showArtworkUpload,
  artworkUploadMode,
  notes,
  prazoName,
  prazoHours,
  formatDeadlineForDisplay = false,
  postPurchaseDisplay = false,
  purchaseDate,
  forecastLabel,
  shippingLabel,
  shippingPrice,
  deliveryAddress,
  urgencyRate,
  urgencyMultiplier,
  urgencyUnit,
  urgencySurcharge,
  quantity,
  showUrgency = true,
  compact = false,
}: OrderItemSpecsProps) {
  const { largura, altura } = parseDimensions(customDimensions);
  const variations = parseVariations(variationSnapshot);
  const attrObj = parseAttrObj(selectedAttributes);
  const urgencyBreakdown = showUrgency ? formatProductionDeadlineSurcharge({
    rate: urgencyRate,
    multiplier: urgencyMultiplier,
    unit: urgencyUnit,
    surcharge: urgencySurcharge,
    quantity,
  }) : "";

  // Variações agrupadas (sem dimensionais)
  const grouped = groupVariations(variations);

  // Atributos extras (sem dimensionais, sem os já em variações)
  const extraAttrs = Object.entries(attrObj)
    .filter(([k]) => !isDimensional(k))
    .map(([k, v]) => ({ label: normalizeLabel(k), value: displayValue(v) }));

  // Merge: variações + atributos extras, deduplicando por label
  const allSpecs: { label: string; value: string }[] = [];
  const seen = new Set<string>();
  for (const s of [...grouped, ...extraAttrs]) {
    if (!seen.has(s.label)) {
      seen.add(s.label);
      allSpecs.push(s);
    }
  }

  const resolvedArtFileUrl = displayValue(artFileUrl);
  const artworkMode = normalizeArtworkUploadMode(artworkUploadMode, showArtworkUpload);
  const artworkLabel = artworkMode === "hidden" ? artworkModeLabel(artworkMode) : (resolvedArtFileUrl ? artworkModeLabel(artworkMode) : "");
  const resolvedNotes = displayValue(notes);
  const resolvedPrazoName = postPurchaseDisplay
    ? formatProductionForecast(displayValue(prazoName), prazoHours, purchaseDate)
    : formatDeadlineForDisplay
      ? formatProductionDeadlineDisplay(displayValue(prazoName), prazoHours)
      : displayValue(prazoName);
  const resolvedForecastLabel = displayValue(forecastLabel);
  const resolvedShippingLabel = displayValue(shippingLabel);
  const resolvedDeliveryAddress = formatDeliveryAddress(deliveryAddress);
  const shippingValue = resolvedShippingLabel ? `${formatShipping(resolvedShippingLabel, shippingPrice)}${resolvedDeliveryAddress ? ` · ${resolvedDeliveryAddress}` : ""}` : "";
  const hasContent = largura || altura || allSpecs.length > 0 || resolvedArtFileUrl || artworkLabel || resolvedNotes || resolvedPrazoName || resolvedForecastLabel || shippingValue || urgencyBreakdown;
  if (!hasContent) return null;

  // ── Bloco de especificação em layout vertical (rótulo acima do valor) ──────
  const SpecBlock = ({ label, value }: { label: string; value: string }) => (
    <div className="flex flex-col gap-0.5">
      <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">{label}</span>
      <span className="text-sm font-medium text-gray-900 leading-snug">{value}</span>
    </div>
  );

  // ── Linha de especificação padrão (para modo compacto) ──────────────────────
  const SpecLine = ({ label, value }: { label: string; value: string }) => (
    <p className="text-xs text-gray-700 leading-relaxed">
      <span className="text-gray-400">{label}:</span>{" "}
      <span className="font-medium text-gray-900">{value}</span>
    </p>
  );

  if (compact) {
    // Modo compacto: apenas linhas simples, sem bloco cinza
    return (
      <div className="mt-1 space-y-0.5" role="list" aria-label="Especificações do item">
        {(largura || altura) && (
          <SpecLine label="Medidas" value={`${largura}×${altura}`} />
        )}
        {allSpecs.map((s, i) => (
          <SpecLine key={s.label} label={s.label} value={s.value} />
        ))}
        {artworkLabel ? (
          <SpecLine label="Arte" value={artworkLabel} />
        ) : resolvedArtFileUrl && (
          resolvedArtFileUrl.startsWith('http') && !resolvedArtFileUrl.includes('manus-storage') ? (
            <p className="text-xs text-gray-700" role="listitem">
              <span className="text-gray-400">Arte:</span>{" "}
              <a href={resolvedArtFileUrl} target="_blank" rel="noopener noreferrer" aria-label={`Abrir arte em nova aba: ${formatArtFileName(resolvedArtFileUrl)}`} className="underline truncate text-pink-600 hover:text-pink-700">{formatArtFileName(resolvedArtFileUrl)}</a>
            </p>
          ) : (
            <SpecLine label="Arte" value={formatArtFileName(resolvedArtFileUrl)} />
          )
        )}
        {resolvedNotes && <SpecLine label="Obs" value={resolvedNotes} />}
        {resolvedPrazoName && <SpecLine label={postPurchaseDisplay ? "Previsão" : "Prazo"} value={resolvedPrazoName} />}
        {urgencyBreakdown && <SpecLine label="Urgência" value={urgencyBreakdown} />}
        {resolvedForecastLabel && (
          <p className="text-xs text-gray-700 leading-relaxed">{resolvedForecastLabel}</p>
        )}
        {shippingValue && (
          <SpecLine label="Entrega" value={shippingValue} />
        )}
      </div>
    );
  }

  // Modo padrão: grid de blocos em layout vertical (rótulo acima do valor)
  return (
    <div className="space-y-3">
      {/* Dimensões */}
      {(largura || altura) && (
        <SpecBlock label="Medidas" value={`${largura} × ${altura} m${largura && altura ? ` (${(parseFloat(largura) * parseFloat(altura)).toFixed(2)} m²)` : ''}`} />
      )}

      {/* Especificações agrupadas */}
      {allSpecs.map((s) => (
        <SpecBlock key={s.label} label={s.label} value={s.value} />
      ))}

      {/* Arte */}
      {artworkLabel ? (
        <SpecBlock label="Arte" value={artworkLabel} />
      ) : resolvedArtFileUrl && (
        resolvedArtFileUrl.startsWith('http') && !resolvedArtFileUrl.includes('manus-storage') ? (
          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Arte</span>
            <a href={resolvedArtFileUrl} target="_blank" rel="noopener noreferrer" aria-label={`Abrir arte em nova aba: ${formatArtFileName(resolvedArtFileUrl)}`} className="text-sm font-medium text-pink-600 underline break-all hover:text-pink-700">{formatArtFileName(resolvedArtFileUrl)}</a>
          </div>
        ) : (
          <SpecBlock label="Arte" value={formatArtFileName(resolvedArtFileUrl)} />
        )
      )}

      {/* Observação */}
      {resolvedNotes && (
        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1">
            <FileText className="w-3 h-3" /> Observações
          </span>
          <span className="text-sm font-medium text-gray-900 italic leading-snug">{resolvedNotes}</span>
        </div>
      )}

      {/* Prazo */}
      {resolvedPrazoName && <SpecBlock label={postPurchaseDisplay ? "Previsão" : "Prazo"} value={resolvedPrazoName} />}

      {urgencyBreakdown && <SpecBlock label="Urgência" value={urgencyBreakdown} />}

      {/* Previsão */}
      {resolvedForecastLabel && (
        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Previsão</span>
          <span className="text-sm font-medium text-gray-900 leading-snug">{resolvedForecastLabel}</span>
        </div>
      )}

      {/* Entrega */}
      {shippingValue && (
        <SpecBlock label="Entrega" value={shippingValue} />
      )}
    </div>
  );
}

export default OrderItemSpecs;
