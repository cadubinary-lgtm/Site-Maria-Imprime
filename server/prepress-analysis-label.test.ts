import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminPreImpressao.tsx"), "utf8");

describe("rótulo visual da análise na Pré-Impressão", () => {
  it("exibe Liberado para análise para pedidos Analisando e preserva o mapeamento de cor", () => {
    expect(source).toContain('order.status === "analisando" ? "Liberado para análise" : STATUS_LABELS[order.status] || order.status');
    expect(source).toContain('ORDER_STATUS_COLORS[order.status] ?? "bg-gray-100 text-gray-700"');
    expect(source).toContain('analisando: "Analisando"');
  });
});
