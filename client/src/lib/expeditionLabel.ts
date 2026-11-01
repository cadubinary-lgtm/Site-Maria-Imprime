import { jsPDF } from "jspdf";
import QRCode from "qrcode";

export type ExpeditionItem = {
  orderId: number;
  orderNumber: string;
  orderStatus: string;
  productionStatus?: string | null;
  shippingMethod?: string | null;
  shippingLabel?: string | null;
  deliveryFullName?: string | null;
  guestName?: string | null;
  deliveryPhone?: string | null;
  deliveryStreet?: string | null;
  deliveryNumber?: string | null;
  deliveryComplement?: string | null;
  deliveryNeighborhood?: string | null;
  deliveryCity?: string | null;
  deliveryState?: string | null;
  deliveryZipCode?: string | null;
  paymentMethod?: string | null;
  shippingEstimatedDays?: number | null;
  forecastDate?: string | null;
  forecastLabel?: string | null;
  orderItemId: number;
  productName?: string | null;
  correctionAction?: string | null;
  quantity: number;
  customDimensions?: string | null;
  selectedAttributes?: string | null;
  variationSnapshot?: string | null;
  itemShippingLabel?: string | null;
  prazoName?: string | null;
  prazoHours?: number | null;
  urgencySurcharge?: string | number | null;
  notes?: string | null;
  expeditionStatus?: string | null;
  etiquetaImpressa?: boolean | null;
  labelPrintCount?: number | null;
  approvedArtPreviewUrl?: string | null;
};

type Specification = { name: string; value: string };

function humanize(value: unknown): string {
  if (value === null || value === undefined || value === "") return "";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(humanize).filter(Boolean).join(", ");
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    return String(record.value ?? record.label ?? record.name ?? "");
  }
  return "";
}

function parseRawSpecifications(raw?: string | null): Specification[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.map((entry) => {
        if (typeof entry === "string") return { name: "Especificação", value: entry };
        const item = entry as Record<string, unknown>;
        return {
          name: humanize(item.name ?? item.label ?? item.type ?? "Especificação"),
          value: humanize(item.value ?? item.option ?? item.selected ?? item),
        };
      }).filter((entry) => entry.value);
    }
    if (parsed && typeof parsed === "object") {
      return Object.entries(parsed as Record<string, unknown>)
        .map(([name, value]) => ({ name, value: humanize(value) }))
        .filter((entry) => entry.value);
    }
  } catch {
    return [{ name: "Especificação", value: raw }];
  }
  return [];
}

export function getExpeditionSpecifications(item: Pick<ExpeditionItem, "customDimensions" | "selectedAttributes" | "variationSnapshot" | "prazoName" | "prazoHours" | "urgencySurcharge" | "notes">) {
  const specifications = [
    ...parseRawSpecifications(item.selectedAttributes),
    ...parseRawSpecifications(item.variationSnapshot),
  ];
  const find = (term: string) => specifications.find((entry) => entry.name.toLowerCase().includes(term))?.value;
  const material = find("material") || "Não informado";
  const finish = find("acabamento") || find("finaliza") || "Não informado";
  const measure = item.customDimensions || find("medida") || find("tamanho") || "Não informada";
  const details = specifications
    .filter((entry) => !/material|acabamento|finaliza|medida|tamanho/i.test(entry.name))
    .map((entry) => `${entry.name}: ${entry.value}`)
    .filter(Boolean)
    .join(" · ");
  const extra = [
    item.prazoName ? `Prazo: ${item.prazoName}${item.prazoHours ? ` (${item.prazoHours}h)` : ""}` : "",
    item.urgencySurcharge ? `Acréscimo de prazo: R$ ${item.urgencySurcharge}` : "",
    item.notes ? `Observação: ${item.notes}` : "",
  ].filter(Boolean).join(" · ");
  return { material, finish, measure, details: [details, extra].filter(Boolean).join(" · ") };
}

function safeText(value: unknown, fallback = "Não informado") {
  const normalized = String(value ?? "").trim();
  return normalized || fallback;
}

function fitText(doc: jsPDF, text: string, maxWidth: number, maxLines: number) {
  return doc.splitTextToSize(text, maxWidth).slice(0, maxLines);
}

/** Converte a última arte aprovada em PNG para manter compatibilidade com a impressão térmica. */
async function loadArtworkThumbnail(url: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    try {
      return await new Promise<string | null>((resolve) => {
        const image = new Image();
        image.onload = () => {
          const side = 240;
          const canvas = document.createElement("canvas");
          canvas.width = side;
          canvas.height = side;
          const context = canvas.getContext("2d");
          if (!context) {
            resolve(null);
            return;
          }
          const sourceSide = Math.min(image.naturalWidth, image.naturalHeight);
          const sourceX = (image.naturalWidth - sourceSide) / 2;
          const sourceY = (image.naturalHeight - sourceSide) / 2;
          context.fillStyle = "#FFFFFF";
          context.fillRect(0, 0, side, side);
          context.drawImage(image, sourceX, sourceY, sourceSide, sourceSide, 0, 0, side, side);
          resolve(canvas.toDataURL("image/png"));
        };
        image.onerror = () => resolve(null);
        image.src = objectUrl;
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return null;
  }
}

function getThermalLabelLines(item: ExpeditionItem) {
  const specs = getExpeditionSpecifications(item);
  const rawVariations = [
    ...parseRawSpecifications(item.selectedAttributes),
    ...parseRawSpecifications(item.variationSnapshot),
  ];
  const technical = [
    `Medidas: ${specs.measure}`,
    `Material: ${specs.material}`,
    `Acabamento: ${specs.finish}`,
    `Quantidade: ${item.quantity}`,
    ...rawVariations
      .filter((entry) => !/material|acabamento|finaliza|medida|tamanho/i.test(entry.name))
      .map((entry) => `${entry.name}: ${entry.value}`),
    item.prazoName ? `Prazo de produção: ${item.prazoName}${item.prazoHours ? ` (${item.prazoHours}h)` : ""}` : "",
    item.urgencySurcharge ? `Acréscimo de prazo: R$ ${item.urgencySurcharge}` : "",
    item.notes ? `Observação: ${item.notes}` : "",
  ].filter(Boolean);
  const delivery = [
    `Modo: ${item.itemShippingLabel || item.shippingLabel || item.shippingMethod || "Não informado"}`,
    item.shippingMethod ? `Código do modo: ${item.shippingMethod}` : "",
    item.shippingEstimatedDays ? `Prazo de transporte: ${item.shippingEstimatedDays} dia(s)` : "",
    item.forecastLabel || item.forecastDate ? `Previsão: ${item.forecastLabel || item.forecastDate}` : "",
    item.deliveryFullName ? `Recebedor: ${item.deliveryFullName}` : "",
    item.deliveryPhone ? `Telefone: ${item.deliveryPhone}` : "",
    item.deliveryStreet ? `Endereço: ${[item.deliveryStreet, item.deliveryNumber, item.deliveryComplement, item.deliveryNeighborhood, item.deliveryCity, item.deliveryState, item.deliveryZipCode].filter(Boolean).join(", ")}` : "",
    item.paymentMethod ? `Pagamento: ${item.paymentMethod}` : "",
  ].filter(Boolean);
  return { technical, delivery };
}

async function addThermalLabelPage(pdf: jsPDF, item: ExpeditionItem, trackingUrl: string, continuation = false, startLine = 0) {
  const specs = getExpeditionSpecifications(item);
  const clientName = safeText(item.deliveryFullName || item.guestName, "Cliente não informado");
  const artworkThumbnail = item.approvedArtPreviewUrl ? await loadArtworkThumbnail(item.approvedArtPreviewUrl) : null;
  const qrCode = continuation ? null : await QRCode.toDataURL(trackingUrl, {
    errorCorrectionLevel: "M", margin: 1, width: 600, color: { dark: "#111827", light: "#FFFFFF" },
  });
  const { technical, delivery } = getThermalLabelLines(item);

  pdf.setFillColor(17, 24, 39);
  pdf.rect(0, 0, 100, 8, "F");
  pdf.setTextColor(255, 255, 255);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(10);
  pdf.text(`MARIA IMPRIME · EXPEDIÇÃO${continuation ? " · CONTINUAÇÃO" : ""}`, 4, 5.35);
  pdf.setTextColor(17, 24, 39);
  pdf.setFontSize(9);
  if (!continuation && item.correctionAction === "reworked") {
    pdf.setTextColor(185, 28, 28);
    pdf.text("MATERIAL REFEITO", 4, 11);
    pdf.setTextColor(17, 24, 39);
  }
  pdf.text(`#${safeText(item.orderNumber)}`, 4, continuation ? 13 : 14);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(6.5);
  pdf.text(fitText(pdf, `${clientName} · ${safeText(item.productName, "Produto personalizado")}`, 66, 2), 4, continuation ? 17 : 19);

  const contentLines = [...technical, ...delivery].flatMap((line) => fitText(pdf, line, 66, 20));
  pdf.setFontSize(5.5);
  const maxLines = continuation ? 15 : 7;
  contentLines.slice(startLine, startLine + maxLines).forEach((line, index) => pdf.text(line, 4, (continuation ? 22 : 29) + index * 3.1));
  if (!continuation && qrCode) {
    if (artworkThumbnail) {
      pdf.setDrawColor(209, 213, 219);
      pdf.rect(56, 11, 15, 15);
      pdf.addImage(artworkThumbnail, "PNG", 56.5, 11.5, 14, 14, undefined, "FAST");
      pdf.setFontSize(5.2);
      pdf.setTextColor(75, 85, 99);
      pdf.text("ARTE", 63.5, 28.5, { align: "center" });
    }
    pdf.addImage(qrCode, "PNG", 74, 11, 22, 22, undefined, "FAST");
    pdf.setFontSize(5.8);
    pdf.text("Escaneie para atualizar", 74, 36);
    pdf.text("a expedição", 74, 39);
  }
}

async function addCompleteThermalLabel(pdf: jsPDF, item: ExpeditionItem, trackingUrl: string) {
  const lines = getThermalLabelLines(item);
  const allLines = [...lines.technical, ...lines.delivery].flatMap((line) => fitText(pdf, line, 66, 20));
  await addThermalLabelPage(pdf, item, trackingUrl, false, 0);
  for (let startLine = 7; startLine < allLines.length; startLine += 15) {
    pdf.addPage([100, 50], "landscape");
    await addThermalLabelPage(pdf, item, trackingUrl, true, startLine);
  }
}

function openPdfPreview(pdf: jsPDF, preview: Window | null) {
  const blob = pdf.output("blob");
  const pdfUrl = URL.createObjectURL(blob);
  if (preview) {
    preview.location.href = pdfUrl;
  } else {
    const anchor = document.createElement("a");
    anchor.href = pdfUrl;
    anchor.target = "_blank";
    anchor.rel = "noopener";
    anchor.click();
  }
  window.setTimeout(() => URL.revokeObjectURL(pdfUrl), 60_000);
}

/** Gera uma visualização PDF no tamanho térmico 100 x 50 mm. */
export async function openThermalLabelPdf(item: ExpeditionItem, trackingUrl: string) {
  const preview = window.open("", "_blank");
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: [100, 50] });
  await addCompleteThermalLabel(pdf, item, trackingUrl);
  openPdfPreview(pdf, preview);
}

/**
 * Compila etiquetas sequenciais no mesmo PDF. Cada página mantém o padrão
 * térmico de 100 x 50 mm e o QR Code próprio do item físico.
 */
export async function openConsolidatedThermalLabelsPdf(
  items: ExpeditionItem[],
  getTrackingUrl: (item: ExpeditionItem) => string,
) {
  if (items.length === 0) {
    throw new Error("Selecione ao menos um produto para imprimir as etiquetas.");
  }

  const preview = window.open("", "_blank");
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: [100, 50] });
  pdf.setProperties({ title: `Etiquetas de expedição — ${items.length} item(ns)` });

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    if (!item) continue;
    if (index > 0) pdf.addPage([100, 50], "landscape");
    await addCompleteThermalLabel(pdf, item, getTrackingUrl(item));
  }

  openPdfPreview(pdf, preview);
}
