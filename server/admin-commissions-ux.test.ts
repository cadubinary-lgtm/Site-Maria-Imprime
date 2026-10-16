import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminCommissions.tsx"), "utf8");

describe("cards de indicadores de Comissões", () => {
  it("usa os três status dos cards como filtros da tabela", () => {
    expect(source).toContain('label: "Todas as situações", status: "all", value: summary?.total');
    expect(source).toContain('status: "prevista"');
    expect(source).toContain('status: "a_pagar"');
    expect(source).toContain('status: "paga"');
    expect(source).toContain("const filter = useMemo(() => ({ sellerId");
    expect(source).toContain("status: status === \"all\" ? undefined : status");
  });

  it("calcula o volume total no resumo administrativo", () => {
    const routerSource = readFileSync(resolve(process.cwd(), "server/sellersRouter.ts"), "utf8");
    expect(routerSource).toContain("summary.total = (summary.total ?? 0) + amount;");
    expect(routerSource).toContain("cancelada: 0, total: 0");
  });

  it("permite selecionar, limpar por novo clique e sinaliza interação", () => {
    expect(source).toContain("aria-label={`Filtrar comissões por ${card.label}`}");
    expect(source).toContain("aria-pressed={status === card.status}");
    expect(source).toContain('status === card.status ? "all" : card.status');
    expect(source).toContain("cursor-pointer");
    expect(source).toContain("hover:shadow-md");
  });

  it("mantém os quatro indicadores lado a lado em telas médias e grandes", () => {
    expect(source).toContain('className="grid gap-4 md:grid-cols-4"');
  });
});
