import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

describe("visão operacional dos detalhes da Linha de Produção", () => {
  it("mantém um modo productionOnly separado da visão comercial completa", () => {
    const source = read("client/src/pages/admin/AdminOrderDetail.tsx");
    expect(source).toContain("productionOnly?: boolean");
    expect(source).toContain("ProductionOrderFocusedView");
    expect(source).toContain("if (productionOnly || isProductionRole)");
    expect(source).toContain("Itens para operação");
    expect(source).toContain("Resumo financeiro");
  });

  it("marca os acessos da linha de produção com view=production", () => {
    for (const path of [
      "client/src/pages/admin/AdminPreImpressao.tsx",
      "client/src/pages/admin/AdminStatusProducao.tsx",
      "client/src/pages/erp/ProductionDashboard.tsx",
      "client/src/pages/admin/AdminKanban.tsx",
    ]) {
      expect(read(path), path).toContain("view=production");
    }
  });
});
