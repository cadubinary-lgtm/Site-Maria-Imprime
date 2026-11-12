import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import { formatProductionForecast } from "@/lib/productionDeadlineDisplay";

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
  paymentStatus?: string | null;
  shippingEstimatedDays?: number | null;
  forecastDate?: string | null;
  forecastLabel?: string | null;
  orderItemId: number;
  itemNumber?: number | null;
  itemTotal?: number | null;
  productName?: string | null;
  correctionAction?: string | null;
  quantity: number;
  customDimensions?: string | null;
  selectedAttributes?: string | null;
  variationSnapshot?: string | null;
  itemShippingLabel?: string | null;
  prazoName?: string | null;
  prazoHours?: number | null;
  purchaseDate?: string | number | Date | null;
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

export function getExpeditionSpecifications(item: Pick<ExpeditionItem, "customDimensions" | "selectedAttributes" | "variationSnapshot" | "prazoName" | "prazoHours" | "purchaseDate" | "notes">) {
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
    item.prazoName || item.prazoHours ? `Previsão: ${formatProductionForecast(item.prazoName, item.prazoHours, item.purchaseDate)}` : "",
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

function paymentLabel(item: ExpeditionItem) {
  if (item.paymentStatus === "pago") return "Pago";
  if (item.paymentStatus === "parcial") return "Parcialmente pago";
  if (item.paymentStatus === "falhou") return "Pagamento não aprovado";
  const methods: Record<string, string> = {
    pagar_na_retirada: "Pagar na Retirada",
    pix: "Pix",
    cartao: "Cartão",
    cartao_credito: "Cartão de crédito",
    cartao_debito: "Cartão de débito",
    boleto: "Boleto",
    dinheiro: "Dinheiro",
  };
  if (item.paymentMethod && methods[item.paymentMethod]) return methods[item.paymentMethod];
  if (item.paymentStatus === "pendente") return "Pendente";
  return safeText(item.paymentMethod, "Não informado");
}

function deliveryLabel(item: ExpeditionItem) {
  if (item.itemShippingLabel || item.shippingLabel) return safeText(item.itemShippingLabel || item.shippingLabel);
  const methods: Record<string, string> = {
    retirada: "Retirada na Loja",
    pickup: "Retirada na Loja",
    retirar: "Retirada na Loja",
    moto_express: "Moto/Entrega Local",
    entrega_local: "Moto/Entrega Local",
    transportadora: "Transportadora",
  };
  return safeText(item.shippingMethod ? methods[item.shippingMethod] || item.shippingMethod : null, "Não informado");
}

function getLabelLines(item: ExpeditionItem) {
  const specs = getExpeditionSpecifications(item);
  const variations = [
    ...parseRawSpecifications(item.selectedAttributes),
    ...parseRawSpecifications(item.variationSnapshot),
  ];
  const technical = [
    `Material: ${specs.material}`,
    `Medidas: ${specs.measure}`,
    `Acabamento: ${specs.finish}`,
    `Quantidade: ${item.quantity}`,
    ...variations
      .filter((entry) => !/material|acabamento|finaliza|medida|tamanho/i.test(entry.name))
      .map((entry) => `${entry.name}: ${entry.value}`),
    item.prazoName || item.prazoHours ? `Previsão: ${formatProductionForecast(item.prazoName, item.prazoHours, item.purchaseDate)}` : "",
    item.notes ? `Observação: ${item.notes}` : "",
  ].filter(Boolean);
  const delivery = [
    `Pagamento: ${paymentLabel(item)}`,
    `Entrega: ${deliveryLabel(item)}`,
    item.shippingEstimatedDays ? `Prazo de transporte: ${item.shippingEstimatedDays} dia(s)` : "",
    item.forecastLabel || item.forecastDate ? `Previsão: ${item.forecastLabel || item.forecastDate}` : "",
    item.deliveryFullName || item.guestName ? `Cliente: ${item.deliveryFullName || item.guestName}` : "",
    item.deliveryPhone ? `Telefone: ${item.deliveryPhone}` : "",
    item.deliveryStreet ? `Endereço: ${[item.deliveryStreet, item.deliveryNumber, item.deliveryComplement, item.deliveryNeighborhood, item.deliveryCity, item.deliveryState, item.deliveryZipCode].filter(Boolean).join(", ")}` : "",
  ].filter(Boolean);
  return { technical, delivery, detail: [specs.details].filter(Boolean) };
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
          // A área da etiqueta é horizontal. Usamos contain, nunca crop,
          // para manter toda a composição da prévia aprovada.
          const canvasWidth = 600;
          const canvasHeight = Math.round(canvasWidth * 21 / 53);
          const canvas = document.createElement("canvas");
          canvas.width = canvasWidth;
          canvas.height = canvasHeight;
          const context = canvas.getContext("2d");
          if (!context) return resolve(null);
          context.fillStyle = "#FFFFFF";
          context.fillRect(0, 0, canvasWidth, canvasHeight);
          const scale = Math.min(canvasWidth / image.naturalWidth, canvasHeight / image.naturalHeight);
          const drawWidth = image.naturalWidth * scale;
          const drawHeight = image.naturalHeight * scale;
          context.drawImage(image, (canvasWidth - drawWidth) / 2, (canvasHeight - drawHeight) / 2, drawWidth, drawHeight);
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

async function addThermalLabelPage(pdf: jsPDF, item: ExpeditionItem, trackingUrl: string, continuation = false, startLine = 0) {
  const lines = getLabelLines(item);
  const clientName = safeText(item.deliveryFullName || item.guestName, "Cliente não informado");
  const specs = getExpeditionSpecifications(item);
  const artworkThumbnail = item.approvedArtPreviewUrl ? await loadArtworkThumbnail(item.approvedArtPreviewUrl) : null;
  const qrCode = continuation ? null : await QRCode.toDataURL(trackingUrl, { errorCorrectionLevel: "M", margin: 1, width: 600, color: { dark: "#111827", light: "#FFFFFF" } });
  pdf.setDrawColor(31, 31, 31);
  pdf.setLineWidth(0.35);
  pdf.setTextColor(17, 24, 39);
  pdf.setFillColor(255, 255, 255);
  pdf.rect(1.5, 1.5, 97, 47, "F");
  pdf.rect(1.5, 1.5, 97, 47);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8.8);
  pdf.text(`MARIA IMPRIME · EXPEDIÇÃO${continuation ? " · CONTINUAÇÃO" : ""}`, 5, 6.7);
  pdf.text(safeText(item.orderNumber), 95, 6.7, { align: "right" });
  pdf.line(1.5, 9.5, 98.5, 9.5);

  if (continuation) {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(5.4);
    [...lines.technical, ...lines.delivery, ...lines.detail]
      .flatMap((line) => fitText(pdf, line, 88, 3))
      .slice(startLine, startLine + 28)
      .forEach((line, index) => pdf.text(line, 5, 14 + index * 2.7));
    return;
  }

  const tableLeft = 1.5;
  const tableRight = 52.5;
  const tableTop = 9.5;
  const rowHeight = 5.5;
  const labelRows = [
    `Cliente: ${clientName}`,
    `Material: ${safeText(item.productName || specs.material)}`,
    `Quantidade: ${item.quantity}`,
    `Itens: ${item.itemNumber && item.itemTotal ? `${item.itemNumber}/${item.itemTotal}` : "1/1"}`,
    lines.technical.find((line) => line.startsWith("Previsão:")) ?? `Previsão: ${formatProductionForecast(item.prazoName, item.prazoHours, item.purchaseDate) || "Não informado"}`,
    `Pagamento: ${paymentLabel(item)}`,
    `Entrega: ${deliveryLabel(item)}`,
  ];
  const rowCount = labelRows.length;
  const tableBottom = tableTop + rowCount * rowHeight;
  pdf.line(tableRight, tableTop, tableRight, 48.5);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(5.7);
  labelRows.forEach((line, index) => {
    const y = tableTop + index * rowHeight;
    pdf.line(tableLeft, y, tableRight, y);
    pdf.text(fitText(pdf, line, 47, 1), 5, y + 3.7);
  });
  pdf.line(tableLeft, tableBottom, tableRight, tableBottom);

  if (qrCode) pdf.addImage(qrCode, "PNG", 54.8, 10.8, 20.5, 20.5);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(5.2);
  const checklist = ["CONFERIDO", "PRONTO PARA RETIRADA", "DESPACHADO", "ENTREGUE"];
  checklist.forEach((label, index) => {
    const y = 13.2 + index * 5.2;
    pdf.rect(77, y - 2.2, 3.2, 3.2);
    pdf.text(label, 81.8, y);
  });

  const artworkX = tableRight;
  const artworkY = tableBottom;
  const artworkWidth = 46;
  const artworkHeight = 48.5 - artworkY;
  if (artworkHeight > 4) {
    if (artworkThumbnail) {
      pdf.addImage(artworkThumbnail, "PNG", artworkX + 0.5, artworkY + 0.5, artworkWidth - 1, artworkHeight - 1, undefined, "FAST");
    } else {
      pdf.setTextColor(107, 114, 128);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(5.5);
      pdf.text("Arte aprovada não disponível", artworkX + artworkWidth / 2, artworkY + artworkHeight / 2, { align: "center" });
    }
  }
  if (item.correctionAction === "reworked") {
    pdf.setTextColor(190, 24, 93);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(5.2);
    pdf.text("MATERIAL REFEITO", 95, artworkY + 3.2, { align: "right" });
  }
}

async function addCompleteThermalLabel(pdf: jsPDF, item: ExpeditionItem, trackingUrl: string) {
  await addThermalLabelPage(pdf, item, trackingUrl, false, 0);
}

function openPdfPreview(pdf: jsPDF, preview: Window | null) {
  const blob = pdf.output("blob");
  const pdfUrl = URL.createObjectURL(blob);
  if (preview) preview.location.href = pdfUrl;
  else {
    const anchor = document.createElement("a");
    anchor.href = pdfUrl;
    anchor.target = "_blank";
    anchor.rel = "noopener";
    anchor.click();
  }
  window.setTimeout(() => URL.revokeObjectURL(pdfUrl), 60_000);
}

export async function openThermalLabelPdf(item: ExpeditionItem, trackingUrl: string) {
  const preview = window.open("", "_blank");
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: [100, 50] });
  await addCompleteThermalLabel(pdf, item, trackingUrl);
  openPdfPreview(pdf, preview);
}

export async function openConsolidatedThermalLabelsPdf(items: ExpeditionItem[], getTrackingUrl: (item: ExpeditionItem) => string) {
  if (items.length === 0) throw new Error("Selecione ao menos um produto para imprimir as etiquetas.");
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
