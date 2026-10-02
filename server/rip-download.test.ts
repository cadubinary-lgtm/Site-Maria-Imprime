import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildRipDownloadName, formatRipDimensions, getOriginalFileExtension, getRipDownloadDetails, originalFileNameFromUrl } from "./rip-download";

const frontendSource = fs.readFileSync(path.resolve(process.cwd(), "client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");
const routerSource = fs.readFileSync(path.resolve(process.cwd(), "server/routers.ts"), "utf8");

describe("download de arte para RIP", () => {
  it("monta a lona com título, medida, material, bastão, quantidade e extensão obrigatória", () => {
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
      itemQuantity: 1,
    });

    expect(details).toEqual({
      productName: "Lona Impressa",
      dimensions: "1X1M",
      specificationParts: ["Adesivo Brilho", "Bastão", "Horizontal"],
      quantity: 1,
    });
    expect(buildRipDownloadName({
      orderId: "PD-1790954939073-845",
      ...details,
      originalFileName: "LOGO_MARIA_IMPRIME.png",
      sourceUrl: "/manus-storage/client-art/1790954926129-LOGO_MARIA_IMPRIME_vhc71gke_fc9833e5.png",
    })).toBe("1790954939073-LONA-IMPRESSA-1X1M-ADESIVO-BRILHO-BASTAO-HORIZONTAL-QTD-1.png");
  });

  it("usa a tiragem da especificação antes da quantidade do pacote e mantém o título fixo do cartão", () => {
    const details = getRipDownloadDetails({
      productName: "Cartão de Visita",
      variationSnapshot: JSON.stringify([
        { name: "Cartão de Visita Promocional", value: "Só frente" },
        { name: "Quantidade", value: "1.000" },
      ]),
      itemQuantity: 1,
    });

    expect(details.productName).toBe("Cartão de Visita");
    expect(details.quantity).toBe(1000);
    expect(buildRipDownloadName({
      orderId: "PD-1790954939073-845",
      ...details,
      originalFileName: "SCOOBY_GUERREIRO.png",
    })).toBe("1790954939073-CARTAO-DE-VISITA-QTD-1000.png");
  });

  it("preserva espessura e acabamento quando são informações técnicas reais e não repetem o produto", () => {
    const details = getRipDownloadDetails({
      productName: "Adesivo Premium",
      customDimensions: "0,9x2,5",
      variationSnapshot: JSON.stringify([
        { name: "Tipo de Material", value: "Vinil Premium" },
        { name: "Tipo de Espessura", value: "150 micras" },
        { name: "Tipo de Acabamento", value: "Verniz Localizado" },
      ]),
      itemQuantity: 2,
    });

    expect(details.specificationParts).toEqual(["Vinil Premium", "150 micras", "Verniz Localizado"]);
    expect(buildRipDownloadName({
      orderId: "PD-200-7",
      ...details,
      originalFileName: "ARTE.jpg",
    })).toBe("200-ADESIVO-PREMIUM-0-9X2-5M-VINIL-PREMIUM-150-MICRAS-VERNIZ-LOCALIZADO-QTD-2.jpg");
  });

  it("extrai medidas limpas e omite linhas que não agregam ao RIP", () => {
    expect(formatRipDimensions("1 × 1 m (1,00 m²)")).toBe("1X1M");
    expect(formatRipDimensions("0,9x2,5")).toBe("0,9X2,5M");
    expect(formatRipDimensions(null)).toBeUndefined();
  });

  it("mantém a extensão da URL da arte mesmo se o nome recebido pelo download estiver sem extensão", () => {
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

  it("integra Salvar como, fallback de extensão e metadata protegida no backend", () => {
    expect(frontendSource).toContain("showSaveFilePicker");
    expect(frontendSource).toContain("ensureDownloadExtension");
    expect(frontendSource).toContain("const fileName = ensureDownloadExtension(metadata.fileName, artFileUrl!)");
    expect(frontendSource).toContain("getOrderItemDownloadMetadata");
    expect(frontendSource).not.toContain("await downloadMetadataQuery.refetch()");
    expect(frontendSource.indexOf("const picker = (window as SaveFilePickerWindow).showSaveFilePicker")).toBeLessThan(
      frontendSource.indexOf("const resp = await fetch(url)"),
    );
    expect(routerSource).toContain("getOrderItemDownloadMetadata: adminAnyProcedure");
    expect(routerSource).toContain("orderNumber: orders.orderNumber");
    expect(routerSource).toContain("getRipDownloadDetails({");
    expect(routerSource).toContain("customDimensions: row.customDimensions");
    expect(routerSource).toContain("specificationParts: ripDetails.specificationParts");
    expect(routerSource).toContain("sourceUrl: row.artFileUrl");
  });
});
