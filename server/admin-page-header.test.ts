import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const project = (file: string) => readFileSync(resolve(import.meta.dirname, `../${file}`), "utf8");
const header = project("client/src/components/AdminPageHeader.tsx");

describe("cabeçalho administrativo compartilhado", () => {
  it("oferece breadcrumb acessível e retorno determinístico", () => {
    expect(header).toContain('aria-label="Navegação estrutural"');
    expect(header).toContain('aria-current={index === breadcrumbs.length - 1 ? "page" : undefined}');
    expect(header).toContain('aria-label={backLabel}');
    expect(header).toContain('href={backHref}');
  });

  it("é usado nas páginas internas críticas da Fase 1", () => {
    for (const file of [
      "client/src/pages/admin/AdminOrders.tsx",
      "client/src/pages/admin/AdminOrderDetail.tsx",
      "client/src/pages/admin/AdminQuotationDetail.tsx",
      "client/src/pages/admin/FinanceiroRelatorioEntregas.tsx",
    ]) {
      expect(project(file), file).toContain('import AdminPageHeader from "@/components/AdminPageHeader"');
    }
  });
});
