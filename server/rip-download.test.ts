import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildRipDownloadName, originalFileNameFromUrl, parseItemAttributes } from "./rip-download";

const frontendSource = fs.readFileSync(path.resolve(process.cwd(), "client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");
const routerSource = fs.readFileSync(path.resolve(process.cwd(), "server/routers.ts"), "utf8");

describe("download de arte para RIP", () => {
  it("monta o nome com hífens, quantidade e extensão original", () => {
    expect(buildRipDownloadName({
      orderId: 10243,
      dimensions: "1 x 3m",
      material: "Lona 280g",
      finish: "Bastão Horizontal + Cordinha",
      quantity: 1,
      originalFileName: "LONA_PREMIUM_21ba3d1b.png",
    })).toBe("10243-1x3m-Lona-280g-Bastao-Horizontal-Cordinha-Qtd1-LONA-PREMIUM.png");
  });

  it("prioriza o número comercial exibido no pedido quando ele estiver disponível", () => {
    expect(buildRipDownloadName({
      orderId: "PD-1790946420535-64",
      dimensions: "1 x 1 m",
      material: "Lona Promocional",
      finish: "Sem acabamento",
      quantity: 1,
      originalFileName: "SUZANA_PAPAGIANI.jpg",
    })).toBe("PD-1790946420535-64-1x1m-Lona-Promocional-Sem-acabamento-Qtd1-SUZANA-PAPAGIANI.jpg");
  });

  it("remove timestamp e hash do nome original sem perder a extensão", () => {
    expect(originalFileNameFromUrl("/manus-storage/1784159743746-LONA_PREMIUM_21ba3d1b.cdr")).toBe("LONA_PREMIUM.cdr");
  });

  it("lê material e acabamento de atributos do item", () => {
    expect(parseItemAttributes(
      JSON.stringify({ material: "Lona 280g", acabamento: "Bastão Horizontal" }),
      null,
    )).toEqual({ material: "Lona 280g", finish: "Bastão Horizontal" });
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
    expect(routerSource).toContain("orderId: row.orderNumber || row.orderId");
    expect(routerSource).toContain("buildRipDownloadName");
  });
});
