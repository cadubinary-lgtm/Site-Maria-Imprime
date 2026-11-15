import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("modo de login inline do checkout", () => {
  const source = readFileSync(resolve(process.cwd(), "client/src/pages/ecommerce/CheckoutPage.tsx"), "utf8");

  it("mantém o link rosa sem retângulo e abre somente e-mail e senha", () => {
    expect(source).toContain("Já tenho cadastro — fazer login sem perder o pedido");
    expect(source).toContain("font-semibold leading-5 text-pink-600 hover:text-pink-700");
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

  it("posiciona o link no cabeçalho, alinhado à direita no desktop", () => {
    const headerIndex = source.indexOf('<CardTitle className="flex w-full flex-col');
    const linkIndex = source.indexOf("Já tenho cadastro — fazer login sem perder o pedido");
    expect(headerIndex).toBeGreaterThan(-1);
    expect(linkIndex).toBeGreaterThan(headerIndex);
    expect(source).toContain("sm:justify-between");
    expect(source).toContain("sm:text-right");
  });

  it("mantém os botões normais e oculta Continuar e Confirmar Pedido durante o login", () => {
    expect(source).toContain('step !== "revisao" ? (');
    expect(source).toContain('!(step === "dados" && showInlineLogin && !customerProfile && !isSellerCheckout) ? (');
    expect(source).toContain("Continuar");
    expect(source).toContain("Confirmar Pedido");
  });
});
