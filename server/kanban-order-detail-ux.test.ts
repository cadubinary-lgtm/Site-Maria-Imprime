import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(__dirname, "..");
const kanban = readFileSync(resolve(root, "client/src/pages/admin/AdminKanban.tsx"), "utf8");
const detail = readFileSync(resolve(root, "client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");
const specs = readFileSync(resolve(root, "client/src/components/OrderItemSpecs.tsx"), "utf8");

describe("Detalhe de pedido aberto pelo Kanban", () => {
  it("fecha a gaveta ao clicar novamente no mesmo pedido", () => {
    expect(kanban).toContain("current === orderId ? null : orderId");
  });

  it("mantém o retorno explícito para o Kanban", () => {
    expect(kanban).toContain("const kanbanBackRoute = location === \"/admin/pedidos/kanban\"");
    expect(kanban).toContain("kanbanRoute=${encodeURIComponent(kanbanBackRoute)}");
    expect(detail).toContain('new Set(["/admin/kanban", "/admin/pedidos/kanban", "/admin/producao/kanban"])');
    expect(detail).toContain("fromKanban ? kanbanBackRoute : menuBackRoute");
    expect(detail).toContain('fromKanban ? "Voltar para Kanban" : menuBackLabel');
  });

  it("converte objetos de especificação em texto legível", () => {
    expect(specs).toContain("function displayValue(value: unknown): string");
    expect(specs).toContain("const resolvedShippingLabel = displayValue(shippingLabel);");
    expect(specs).not.toContain("String(v)");
    expect(specs).not.toContain("[object Object]");
  });
});
