import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildRipDownloadName, getProductRipFallback, originalFileNameFromUrl, parseItemAttributes } from "./rip-download";

const frontendSource = fs.readFileSync(path.resolve(process.cwd(), "client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");
const routerSource = fs.readFileSync(path.resolve(process.cwd(), "server/routers.ts"), "utf8");

describe("download de arte para RIP", () => {
  it("nomeia lonas com ID limpo, especificação útil e sem o arquivo original do cliente", () => {
    const fallback = getProductRipFallback("Lona Promocional fosca");
    expect(buildRipDownloadName({
      orderId: "PD-1790946420535-64",
      dimensions: "1 x 1",
      material: fallback.material,
      coverage: fallback.coverage,
      quantity: 1,
      originalFileName: "SUZANA_PAPAGIANI_1x1.jpg",
    })).toBe("1790946420535-1X1-LONA-FOSCA-SEMACABAMENTO-QTD1.jpg");
  });

  it("mapeia papel, gramatura, cores e acabamento de cartões de visita", () => {
    const attributes = parseItemAttributes(
      JSON.stringify({
        "Tipo de Papel": "Coucher",
        Gramatura: "300g",
        Cores: "4x4",
        Acabamento: "Verniz Localizado",
      }),
      null,
    );
    expect(attributes).toEqual({
      material: "Coucher 300g",
      orientation: undefined,
      colors: "4x4",
      coverage: undefined,
      finish: "Verniz Localizado",
    });
    expect(buildRipDownloadName({
      orderId: "PD-1790946420535-64",
      dimensions: "9 x 5 cm",
      ...attributes,
      quantity: 1000,
      originalFileName: "cartao-cliente.pdf",
    })).toBe("1790946420535-9X5CM-COUCHER300G-4X4-VERNIZLOCALIZADO-QTD1000.pdf");
  });

  it("usa o produto, a frente-verso e a quantidade unitária quando o cartão foi vendido por pacote", () => {
    const attributes = parseItemAttributes(
      null,
      JSON.stringify([
        { name: "Cartão de Visita Promocional", value: "Só frente" },
        { name: "Quantidade", value: "1.000" },
      ]),
    );
    const fallback = getProductRipFallback("Cartão de Visita");

    expect(attributes.colors).toBe("4x0");
    expect(attributes.quantity).toBe(1000);
    expect(fallback.material).toBe("Cartão de Visita");
    expect(buildRipDownloadName({
      orderId: "PD-1790954939073-845",
      material: attributes.material || fallback.material,
      colors: attributes.colors,
      finish: attributes.finish,
      quantity: attributes.quantity || 1,
      originalFileName: "SCOOBY_GUERRERO.png",
    })).toBe("1790954939073-CARTAODEVISITA-4X0-SEMACABAMENTO-QTD1000.png");
  });

  it("converte frente e verso em 4X4 mesmo quando a variação não se chama cores", () => {
    const attributes = parseItemAttributes(null, JSON.stringify([
      { name: "Impressão promocional", value: "Frente e Verso" },
    ]));

    expect(attributes.colors).toBe("4x4");
  });

  it("gera folhetos sem acabamento sem criar espaços nem hífens duplicados", () => {
    const attributes = parseItemAttributes(
      JSON.stringify({
        papel: "Coucher",
        gramatura: "115g",
        "Cores de impressão": "4x0",
      }),
      null,
    );
    expect(buildRipDownloadName({
      orderId: "1790946420535",
      dimensions: "10 x 14 cm",
      ...attributes,
      quantity: 5000,
      originalFileName: "FOLHETO-CLIENTE.PDF",
    })).toBe("1790946420535-10X14CM-COUCHER115G-4X0-SEMACABAMENTO-QTD5000.pdf");
  });

  it("aceita enquadramento e cobertura cadastrados dinamicamente", () => {
    const attributes = parseItemAttributes(
      null,
      JSON.stringify([
        { name: "Enquadramento", value: "Horizontal" },
        { name: "Cobertura", value: "Laminação Fosca" },
        { name: "Acabamento", value: "Corte Especial" },
      ]),
    );
    expect(buildRipDownloadName({
      orderId: "PD-10243-1",
      dimensions: "50 x 30 cm",
      ...attributes,
      material: "PVC",
      quantity: 2,
      originalFileName: "arte pessoal.png",
    })).toBe("10243-50X30CM-PVC-HORIZONTAL-LAMINACAOFOSCA-CORTEESPECIAL-QTD2.png");
  });

  it("obtém a extensão da arte apenas para preservá-la no arquivo RIP", () => {
    expect(originalFileNameFromUrl("/manus-storage/1784159743746-LONA_PREMIUM_21ba3d1b.cdr")).toBe("LONA_PREMIUM.cdr");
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
    expect(routerSource).toContain("getProductRipFallback(row.productName)");
    expect(routerSource).toContain("orientation: attributes.orientation");
    expect(routerSource).toContain("quantity: attributes.quantity || row.quantity");
    expect(routerSource).not.toContain("const variationValues");
    expect(routerSource).toContain("buildRipDownloadName");
  });
});
