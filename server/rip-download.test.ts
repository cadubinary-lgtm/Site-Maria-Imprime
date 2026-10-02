import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildRipDownloadName, getDisplayedSpecifications, getSequentialRipDetails, originalFileNameFromUrl } from "./rip-download";

const frontendSource = fs.readFileSync(path.resolve(process.cwd(), "client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");
const routerSource = fs.readFileSync(path.resolve(process.cwd(), "server/routers.ts"), "utf8");

describe("download de arte para RIP", () => {
  it("segue a ordem mostrada em Especificações para o cartão de visita e usa a tiragem real", () => {
    const variationSnapshot = JSON.stringify([
      { name: "Cartão de Visita Promocional", value: "Só frente" },
      { name: "Quantidade", value: "1.000" },
    ]);
    const displayed = getDisplayedSpecifications(null, variationSnapshot);
    const details = getSequentialRipDetails({
      productName: "Cartão de Visita",
      variationSnapshot,
      itemQuantity: 1,
    });

    expect(displayed).toEqual([
      { label: "Cartão de Visita Promocional", value: "Só frente" },
      { label: "Quantidade", value: "1.000" },
    ]);
    expect(details).toEqual({
      productName: "Cartão de Visita Promocional",
      option: "Só frente",
      quantity: 1000,
    });
    expect(buildRipDownloadName({
      orderId: "PD-1790954939073-845",
      ...details,
      originalFileName: "SCOOBY_GUERREIRO.png",
    })).toBe("1790954939073-CARTAO-DE-VISITA-PROMOCIONAL-SO-FRENTE-QTD-1000.png");
  });

  it("mantém a primeira especificação técnica de uma lona e ignora medidas, acabamento e arquivo original", () => {
    const variationSnapshot = JSON.stringify([
      { name: "Tipo de Impressão", value: "Solvente" },
      { name: "Tipo de Material", value: "Lona Promocional" },
      { name: "Tipo de Acabamento", value: "Sem Acabamento" },
    ]);
    const details = getSequentialRipDetails({
      productName: "Lona Impressa",
      variationSnapshot,
      itemQuantity: 1,
    });

    expect(buildRipDownloadName({
      orderId: "PD-1790946420535-64",
      ...details,
      originalFileName: "SUZANA_PAPAGIANI_1x1.jpg",
    })).toBe("1790946420535-IMPRESSAO-SOLVENTE-QTD-1.jpg");
  });

  it("usa o nome do produto e a quantidade do título quando não houver especificações ou tiragem", () => {
    const details = getSequentialRipDetails({
      productName: "Adesivo Especial",
      selectedAttributes: null,
      variationSnapshot: null,
      itemQuantity: 3,
    });

    expect(details).toEqual({ productName: "Adesivo Especial", option: undefined, quantity: 3 });
    expect(buildRipDownloadName({
      orderId: "PD-10243-1",
      ...details,
      originalFileName: "arte com nome do cliente.PDF",
    })).toBe("10243-ADESIVO-ESPECIAL-QTD-3.pdf");
  });

  it("preserva somente a extensão do arquivo do cliente em minúsculas", () => {
    expect(originalFileNameFromUrl("/manus-storage/1784159743746-ARTE_DO_CLIENTE_21ba3d1b.CDR")).toBe("ARTE_DO_CLIENTE.CDR");
    expect(buildRipDownloadName({
      orderId: "PD-100-9",
      productName: "Panfleto",
      option: "Frente e Verso",
      quantity: 5000,
      originalFileName: "ARTE-CLIENTE.PDF",
    })).toBe("100-PANFLETO-FRENTE-E-VERSO-QTD-5000.pdf");
  });

  it("integra Salvar Como no frontend e metadata protegida no backend", () => {
    expect(frontendSource).toContain("showSaveFilePicker");
    expect(frontendSource).toContain("getOrderItemDownloadMetadata");
    expect(frontendSource).toContain("isDownloadMetadataLoading");
    expect(frontendSource).not.toContain("await downloadMetadataQuery.refetch()");
    expect(frontendSource.indexOf("const picker = (window as SaveFilePickerWindow).showSaveFilePicker")).toBeLessThan(
      frontendSource.indexOf("const resp = await fetch(url)"),
    );
    expect(routerSource).toContain("getOrderItemDownloadMetadata: adminAnyProcedure");
    expect(routerSource).toContain("orderNumber: orders.orderNumber");
    expect(routerSource).toContain("getSequentialRipDetails({");
    expect(routerSource).toContain("productName: sequentialDetails.productName");
    expect(routerSource).toContain("quantity: sequentialDetails.quantity");
    expect(routerSource).not.toContain("getProductRipFallback(row.productName)");
    expect(routerSource).toContain("buildRipDownloadName");
  });
});
