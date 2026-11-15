import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("modo de login inline do checkout", () => {
  const source = readFileSync(resolve(process.cwd(), "client/src/pages/ecommerce/CheckoutPage.tsx"), "utf8");

  it("mantém o link rosa sem retângulo e abre somente e-mail e senha", () => {
    expect(source).toContain("Já tenho cadastro — fazer login sem perder o pedido");
    expect(source).toContain('className="text-sm font-semibold text-pink-600 hover:text-pink-700"');
    expect(source).toContain('id="inlineLoginEmail"');
    expect(source).toContain('id="inlineLoginPassword"');
    expect(source).toContain('autoComplete="username"');
    expect(source).toContain('autoComplete="current-password"');
  });

  it("retorna à etapa normal depois do login e usa Dados do cliente", () => {
    expect(source).toContain('setShowInlineLogin(false);');
    expect(source).toContain('step === "dados"     && "Dados do cliente"');
    expect(source).not.toContain('step === "dados"     && (isSellerCheckout ? "Dados do Cliente" : "Dados para Entrega")');
  });
});
