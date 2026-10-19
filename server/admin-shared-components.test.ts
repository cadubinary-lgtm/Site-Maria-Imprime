import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../client/src");
const header = readFileSync(resolve(root, "components/AdminPageHeader.tsx"), "utf8");
const kpi = readFileSync(resolve(root, "components/admin/DashboardKpiCard.tsx"), "utf8");
const tableState = readFileSync(resolve(root, "components/admin/AdminTableState.tsx"), "utf8");
const filterBar = readFileSync(resolve(root, "components/admin/FilterBar.tsx"), "utf8");
const dashboard = readFileSync(resolve(root, "pages/admin/AdminDashboard.tsx"), "utf8");
const versionedUrl = readFileSync(resolve(root, "lib/versioned-filter-url.ts"), "utf8");

describe("componentes administrativos compartilhados", () => {
  it("mantém breadcrumb acessível e retorno consistente no cabeçalho", () => {
    expect(header).toContain('aria-label="Navegação estrutural"');
    expect(header).toContain('aria-current={index === breadcrumbs.length - 1 ? "page" : undefined}');
    expect(header).toContain("Voltar ao Admin");
  });

  it("padroniza KPI com número acima da descrição e seleção acessível", () => {
    expect(kpi).toContain("text-2xl font-bold leading-tight");
    expect(kpi).toContain("text-xs font-medium text-neutral-600");
    expect(kpi).toContain("aria-pressed={active}");
    expect(dashboard).toContain("DashboardKpiCard");
  });

  it("centraliza loading, erro, vazio e contador de tabela", () => {
    expect(tableState).toContain('role="status"');
    expect(tableState).toContain('role="alert"');
    expect(tableState).toContain("Mostrando {count ?? 0}");
    expect(dashboard).toContain("<AdminTableState");
  });

  it("versiona a persistência dos filtros e aplica a barra no dashboard", () => {
    expect(versionedUrl).toContain('ADMIN_FILTER_URL_VERSION = "v1"');
    expect(versionedUrl).toContain("${key}_v");
    expect(filterBar).toContain("writeVersionedFilter");
    expect(dashboard).toContain('filterKey="admin_orders"');
    expect(dashboard).toContain("<FilterBar");
  });
});
