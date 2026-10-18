import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CANONICAL_FINANCIAL_ROUTES, LEGACY_FINANCIAL_REDIRECTS } from "../client/src/lib/financialRoutes";

const appSource = readFileSync(resolve(import.meta.dirname, "../client/src/App.tsx"), "utf8");
const navigationSource = readFileSync(resolve(import.meta.dirname, "../client/src/lib/adminNavigation.ts"), "utf8");

describe("contrato do módulo financeiro canônico", () => {
  it("define uma única tabela de destinos oficiais", () => {
    expect(Object.values(CANONICAL_FINANCIAL_ROUTES)).toEqual([
      "/admin/financeiro-dashboard",
      "/admin/financeiro/receber",
      "/admin/financeiro/recebidas",
      "/admin/financeiro/retirada",
      "/admin/financeiro/fluxo",
      "/admin/financeiro/relatorios",
    ]);
    expect(Object.keys(LEGACY_FINANCIAL_REDIRECTS)).toHaveLength(6);
    expect(new Set(Object.values(LEGACY_FINANCIAL_REDIRECTS)).size).toBe(6);
  });

  it("registra os redirects no roteador sem renderizar os componentes legados", () => {
    expect(appSource).toContain("FinancialRouteRedirect");
    expect(appSource).toContain("LEGACY_FINANCIAL_REDIRECTS");
    expect(appSource).not.toContain('import GerenciadorFinanceiroDashboard from');
    expect(appSource).not.toContain('import ContasReceber from');
    expect(appSource).not.toContain('import ContasRecebidas from');
    expect(appSource).not.toContain('import PagamentosRetirada from');
    expect(appSource).not.toContain('import FluxoCaixa from');
    expect(appSource).not.toContain('import RelatoriosFinanceiros from');
  });

  it("faz o retorno contextual das rotas legadas apontar ao módulo novo", () => {
    expect(navigationSource).toContain('[/^\\/admin\\/gerenciador-financeiro\\/receber$/, "/admin/financeiro/receber"]');
    expect(navigationSource).toContain('[/^\\/admin\\/gerenciador-financeiro$/, "/admin/financeiro-dashboard"]');
  });
});
