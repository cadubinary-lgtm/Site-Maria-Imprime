import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("posição do login inline no checkout", () => {
  it("renderiza o acesso de cliente abaixo de Observações", () => {
    const source = readFileSync(resolve(process.cwd(), "client/src/pages/ecommerce/CheckoutPage.tsx"), "utf8");
    const notesIndex = source.indexOf('<Label htmlFor="notes">Observações (opcional)</Label>');
    const loginIndex = source.indexOf("Já tenho cadastro — fazer login sem perder o pedido");

    expect(notesIndex).toBeGreaterThan(-1);
    expect(loginIndex).toBeGreaterThan(notesIndex);
    expect(source).toContain("showInlineLogin");
    expect(source).toContain("customerLoginMutation.mutate");
  });
});
