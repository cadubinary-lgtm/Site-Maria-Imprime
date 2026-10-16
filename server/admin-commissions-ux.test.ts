import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminCommissions.tsx"), "utf8");

describe("cards de indicadores de Comissões", () => {
  it("usa os três status dos cards como filtros da tabela", () => {
    expect(source).toContain('status: "prevista"');
    expect(source).toContain('status: "a_pagar"');
    expect(source).toContain('status: "paga"');
    expect(source).toContain("const filter = useMemo(() => ({ sellerId");
    expect(source).toContain("status: status === \"all\" ? undefined : status");
  });

  it("permite selecionar, limpar por novo clique e sinaliza interação", () => {
    expect(source).toContain("aria-label={`Filtrar comissões por ${card.label}`}");
    expect(source).toContain("aria-pressed={status === card.status}");
    expect(source).toContain('status === card.status ? "all" : card.status');
    expect(source).toContain("cursor-pointer");
    expect(source).toContain("hover:shadow-md");
  });
});
