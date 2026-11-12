import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");

describe("cabeçalho público", () => {
  it("aplica a identidade rosa aos controles públicos e remove o laranja legado", () => {
    const source = readFileSync(resolve(root, "client/src/components/layout/Header.tsx"), "utf8");

    expect(source).toContain("HOME_PRIMARY_ACTION_CLASS");
    expect(source).toContain("HOME_SECONDARY_ACTION_CLASS");
    expect(source).toContain("bg-pink-600");
    expect(source).not.toContain("bg-orange-500 hover:bg-orange-600");
  });

  it("mantém o menu móvel compacto e sem busca interna", () => {
    const source = readFileSync(resolve(root, "client/src/components/layout/Header.tsx"), "utf8");

    expect(source).toContain("Abrir carrinho com ${cartCount}");
    expect(source).not.toContain('name="site-search-mobile"');
    expect(source).not.toContain('id="mobile-search-results"');
    expect(source).toContain('aria-controls="mobile-navigation"');
    expect(source).toContain('aria-label={mobileMenuOpen ? "Fechar menu" : "Abrir menu"}');
    expect(source).toContain('className="w-full justify-start text-gray-700 hover:bg-gray-50 hover:text-pink-600"');
  });

  it("oferece Login e Cadastro diretamente ao lado do carrinho para visitantes no Mobile", () => {
    const source = readFileSync(resolve(root, "client/src/components/layout/Header.tsx"), "utf8");

    expect(source).toContain('href="/login-cliente"');
    expect(source).toContain('href="/cadastro"');
    expect(source).toContain('aria-label="Entrar na conta"');
    expect(source).toContain('aria-label="Criar cadastro"');
    expect(source).toContain("<LogIn");
    expect(source).toContain("<UserPlus");
    expect(source).toContain("!isSellerModeActive && !isAuthenticated && !isCustomerAuth");
  });

  it("exibe a identificação do cliente na barra e preserva os atalhos da conta", () => {
    const source = readFileSync(resolve(root, "client/src/components/layout/Header.tsx"), "utf8");

    expect(source).toContain("Olá, {customer.firstName}");
    expect(source).toContain("Olá, {customer.firstName}!");
    expect(source).toContain('title={`Olá, ${customer.firstName}`}');
    expect(source).toContain('href="/meus-pedidos"');
    expect(source).toContain('href="/minha-conta"');
  });
});
