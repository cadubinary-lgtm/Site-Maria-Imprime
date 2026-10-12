import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");

describe("dropdown de status do detalhe do pedido", () => {
  it("renderiza as opções sem os ícones do catálogo de status", () => {
    expect(source).toContain('label: cfg.label');
    expect(source).not.toContain('label: `${cfg.icon} ${cfg.label}`');
    expect(source).toContain("STATUS_OPTIONS.map");
    expect(source).toContain("SelectItem");
  });

  it("preserva os valores usados pela atualização do pedido", () => {
    expect(source).toContain("value,");
    expect(source).toContain("updateMutation.mutateAsync");
  });
});
