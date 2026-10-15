import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const detailSource = readFileSync(
  resolve(import.meta.dirname, "../client/src/pages/admin/AdminOrderDetail.tsx"),
  "utf8",
);
const shippingSource = readFileSync(
  resolve(import.meta.dirname, "../client/src/components/orders/OrderShippingPanel.tsx"),
  "utf8",
);

describe("detalhe do pedido — padrão visual unificado", () => {
  it("usa cabeçalhos text-base semibold e ícones rosa nas quatro seções", () => {
    expect(detailSource).toContain('<Package className="w-5 h-5 text-pink-600" />');
    expect(detailSource).toContain('<User className="w-5 h-5 text-pink-600" /> Dados do Cliente');
    expect(detailSource).toContain('<DollarSign className="w-5 h-5 text-pink-600" aria-hidden="true" />');
    expect(detailSource).toContain('<CardTitle className="flex items-center gap-2 text-base font-semibold">');
    expect(shippingSource).toContain('<CardTitle className="flex items-center gap-2 text-base font-semibold">');
  });

  it("preserva a arte inteira nas imagens do arquivo e da prévia", () => {
    expect(detailSource).toContain('className="w-full h-full object-contain transition-transform group-hover:scale-105"');
  });
});
