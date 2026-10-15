import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/AdminKanban.tsx"), "utf8");

describe("filtros isolados dos Kanbans", () => {
  it("remove as colunas financeiras somente no Kanban de Produção", () => {
    expect(source).toContain('const PRODUCTION_KANBAN_COLUMNS = KANBAN_COLUMNS.filter');
    expect(source).toContain('column.id !== "pagamento_aprovado"');
    expect(source).toContain('column.id !== "pagamento_retirada"');
    expect(source).toContain('const kanbanColumns = isProductionKanban ? PRODUCTION_KANBAN_COLUMNS : KANBAN_COLUMNS;');
    expect(source).toContain('{kanbanColumns.map(col => (');
  });

  it("mantém chaves localStorage separadas por rota", () => {
    expect(source).toContain('production: "admin-kanban-production-hidden-columns"');
    expect(source).toContain('commercial: "admin-kanban-orders-hidden-columns"');
    expect(source).toContain("window.localStorage.setItem(filterStorageKey");
    expect(source).toContain("readHiddenColumns(filterStorageKey");
  });
});
