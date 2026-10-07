import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(resolve(process.cwd(), file), "utf8");

const crmPages = [
  "client/src/pages/admin/ClientsManager.tsx",
  "client/src/pages/admin/AdminCustomers.tsx",
  "client/src/pages/admin/ClientesBalcao.tsx",
];

describe("ações abertas das listagens CRM", () => {
  it("exibe as ações horizontalmente e deixa a seta apenas recolher ou reabrir", () => {
    for (const page of crmPages) {
      const source = read(page);
      expect(source).toContain("collapsedAction");
      expect(source).toContain('className="flex items-center gap-1 whitespace-nowrap"');
      expect(source).toContain("Recolher ações");
      expect(source).toContain("Expandir ações");
      expect(source).toContain('rotate-180');
    }
  });

  it("mantém a seta no fim do grupo de ações da central Todos os Clientes", () => {
    const source = read("client/src/pages/admin/ClientsManager.tsx");
    const editPosition = source.indexOf('<Edit2 className="w-4 h-4" /> Editar');
    const arrowPosition = source.indexOf('aria-label={isActionExpanded ? `Recolher ações de ${client.name}`');
    expect(editPosition).toBeGreaterThan(0);
    expect(arrowPosition).toBeGreaterThan(editPosition);
  });
});
