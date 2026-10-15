import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  resolve(import.meta.dirname, "../client/src/pages/admin/AdminOrderDetail.tsx"),
  "utf8",
);

describe("dados do cliente — vendedor responsável", () => {
  it("substitui endereço por vendedor com divisor e destaque rosa", () => {
    expect(source).toContain('className="md:col-span-2 mt-1 border-t border-pink-100 pt-4"');
    expect(source).toContain('text-pink-600">Vendedor Responsável</p>');
    expect(source).toContain('text-pink-700">{o.sellerName || o.salesOwnerName || "Venda Direta (Site)"}</p>');
    expect(source).not.toContain("Endereço de Entrega");
  });
});
