import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  resolve(import.meta.dirname, "../client/src/pages/admin/AdminOrderDetail.tsx"),
  "utf8",
);

describe("itens do pedido — contêiner visual", () => {
  it("renderiza título, contador e cards dentro de um campo padrão", () => {
    expect(source).toContain('id="order-items-section"');
    expect(source).toContain('<CardHeader className="pb-3">');
    expect(source).toContain("<span>Itens do Pedido</span>");
    expect(source).toContain('<CardContent className="pt-0">');
    expect(source).toContain("o.items.map((item: any, i: number)");
  });

  it("mantém preços ocultos para a Linha de Produção", () => {
    expect(source).toContain("{/* Preços: ocultos para Linha de Produção */}");
    expect(source).toContain("{!isProductionRole && (");
    expect(source).toContain("Unit. {fmt(parseFloat(item.priceAtOrder))}");
    expect(source).toContain("Total: {fmt(parseFloat(item.priceAtOrder) * item.quantity)}");
  });
});
