import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("Dashboard Financeiro — atalhos", () => {
  const source = readFileSync(resolve(process.cwd(), "client/src/pages/admin/FinanceiroDashboard.tsx"), "utf8");

  it("aponta cada cartão para a rota nova correspondente", () => {
    expect(source).toContain('href: "/admin/financeiro/receber"');
    expect(source).toContain('href: "/admin/financeiro/recebidas"');
    expect(source).toContain('href: "/admin/financeiro/retirada"');
    expect(source).toContain('href: "/admin/financeiro/fluxo"');
    expect(source).toContain('href: "/admin/financeiro/relatorios"');
    expect(source).not.toContain('href: "/admin/gerenciador-financeiro/');
  });
});
