import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildRipDownloadName, formatRipDimensions, getOriginalFileExtension, getRipDownloadDetails, originalFileNameFromUrl } from "./rip-download";

const frontendSource = fs.readFileSync(path.resolve(process.cwd(), "client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");
const routerSource = fs.readFileSync(path.resolve(process.cwd(), "server/routers.ts"), "utf8");

describe("download de arte para RIP", () => {
  it("monta literalmente todas as especificações visíveis da lona, na ordem da tela", () => {
    const variationSnapshot = JSON.stringify([
      { name: "Tipo de Impressão", value: "Solvente" },
      { name: "Tipo de Material", value: "Adesivo Brilho Promocional" },
      { name: "Tipo de Espessura", value: "280g - Lona Promocional" },
      { name: "Tipo de Acabamento", value: "Sem Acabamento + Verniz UV" },
      { name: "Tipo de Bastão", value: "Bastão Horizontal + Cordinha" },
    ]);
    const details = getRipDownloadDetails({
      productName: "Lona Impressa",
      customDimensions: "1x1",
      variationSnapshot,
      prazoName: "Prazo Normal",
      itemQuantity: 1,
    });

    expect(details).toEqual({
      productName: "Lona Impressa",
      dimensions: "1X1M",
      specificationParts: [
        "Solvente",
        "Adesivo Brilho Promocional",
        "280g - Lona Promocional",
        "Sem Acabamento + Verniz UV",
        "Bastão Horizontal + Cordinha",
        "Prazo Normal",
      ],
      quantity: 1,
    });
    expect(buildRipDownloadName({
      orderId: "PD-1790954939073-845",
      ...details,
      originalFileName: "LOGO_MARIA_IMPRIME.png",
      sourceUrl: "/manus-storage/client-art/1790954926129-LOGO_MARIA_IMPRIME_vhc71gke_fc9833e5.png",
    })).toBe("1790954939073-LONA-IMPRESSA-1X1M-SOLVENTE-ADESIVO-BRILHO-PROMOCIONAL-280G-LONA-PROMOCIONAL-SEM-ACABAMENTO-VERNIZ-UV-BASTAO-HORIZONTAL-CORDINHA-PRAZO-NORMAL-QTD-1.png");
  });

  it("mantém a opção visual do cartão e usa a tiragem da especificação antes da quantidade do pacote", () => {
    const details = getRipDownloadDetails({
      productName: "Cartão de Visita",
      variationSnapshot: JSON.stringify([
        { name: "Cartão de Visita Promocional", value: "Só frente" },
        { name: "Quantidade", value: "1.000" },
      ]),
      prazoName: "Prazo Normal",
      itemQuantity: 1,
    });

    expect(details.productName).toBe("Cartão de Visita");
    expect(details.specificationParts).toEqual(["Só frente", "Prazo Normal"]);
    expect(details.quantity).toBe(1000);
    expect(buildRipDownloadName({
      orderId: "PD-1790954939073-845",
      ...details,
      originalFileName: "SCOOBY_GUERREIRO.png",
    })).toBe("1790954939073-CARTAO-DE-VISITA-SO-FRENTE-PRAZO-NORMAL-QTD-1000.png");
  });

  it("preserva atributos extras que aparecem após as variações no bloco de Especificações", () => {
    const details = getRipDownloadDetails({
      productName: "Adesivo Premium",
      customDimensions: "0,9x2,5",
      variationSnapshot: JSON.stringify([
        { name: "Tipo de Material", value: "Vinil Premium" },
        { name: "Tipo de Espessura", value: "150 micras" },
      ]),
      selectedAttributes: JSON.stringify({ "Tipo de Acabamento": "Verniz Localizado", Corte: "Especial" }),
      prazoName: "48 horas",
      itemQuantity: 2,
    });

    expect(details.specificationParts).toEqual(["Vinil Premium", "150 micras", "Verniz Localizado", "Especial", "48 horas"]);
    expect(buildRipDownloadName({
      orderId: "PD-200-7",
      ...details,
      originalFileName: "ARTE.jpg",
    })).toBe("200-ADESIVO-PREMIUM-0-9X2-5M-VINIL-PREMIUM-150-MICRAS-VERNIZ-LOCALIZADO-ESPECIAL-48-HORAS-QTD-2.jpg");
  });

  it("extrai medidas limpas da apresentação visual do pedido", () => {
    expect(formatRipDimensions("1 × 1 m (1,00 m²)")).toBe("1X1M");
    expect(formatRipDimensions("0,9x2,5")).toBe("0,9X2,5M");
    expect(formatRipDimensions(null)).toBeUndefined();
  });

  it("mantém a extensão da arte tanto no backend quanto no fallback do navegador", () => {
    const sourceUrl = "/manus-storage/client-art/1790954926129-LOGO_MARIA_IMPRIME_fc9833e5.png";
    expect(getOriginalFileExtension(sourceUrl)).toBe(".png");
    expect(getOriginalFileExtension("ARTE-CLIENTE.PDF")).toBe(".pdf");
    expect(originalFileNameFromUrl(sourceUrl)).toContain(".png");
    expect(buildRipDownloadName({
      orderId: "PD-100-9",
      productName: "Adesivo Especial",
      quantity: 3,
      originalFileName: "Arquivo de arte",
      sourceUrl,
    })).toBe("100-ADESIVO-ESPECIAL-QTD-3.png");
  });

  it("integra metadata, extensão e tipo MIME específico no diálogo Salvar como", () => {
    expect(frontendSource).toContain("showSaveFilePicker");
    expect(frontendSource).toContain("ensureDownloadExtension");
    expect(frontendSource).toContain("getDownloadFileType");
    expect(frontendSource).toContain('png: { description: "Imagem PNG", mimeType: "image/png" }');
    expect(frontendSource).toContain("const fileName = ensureDownloadExtension(metadata.fileName, artFileUrl!)");
    expect(frontendSource).toContain("getOrderItemDownloadMetadata");
    expect(frontendSource.indexOf("const picker = (window as SaveFilePickerWindow).showSaveFilePicker")).toBeLessThan(
      frontendSource.indexOf("const resp = await fetch(url)"),
    );
    expect(routerSource).toContain("getOrderItemDownloadMetadata: adminAnyProcedure");
    expect(routerSource).toContain("orderNumber: orders.orderNumber");
    expect(routerSource).toContain("getRipDownloadDetails({");
    expect(routerSource).toContain("prazoName: orderItems.prazoName");
    expect(routerSource).toContain("prazoName: row.prazoName");
    expect(routerSource).toContain("sourceUrl: row.artFileUrl");
  });
});
