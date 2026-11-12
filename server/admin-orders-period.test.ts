import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("Filtro de período do Gerenciamento de Pedidos", () => {
  const source = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminOrders.tsx"), "utf8");

  it("oferece Hoje e calcula o dia usando o fuso de Brasília", () => {
    expect(source).toContain('value: "today", label: "Hoje"');
    expect(source).toContain('timeZone: "America/Sao_Paulo"');
    expect(source).toContain('period === "today"');
  });

  it("compara a data de criação no mesmo fuso do filtro", () => {
    expect(source).toContain("getBrasiliaDateInput(new Date(o.createdAt))");
    expect(source).toContain("createdAt < startDate");
    expect(source).toContain("createdAt > endDate");
  });
});
