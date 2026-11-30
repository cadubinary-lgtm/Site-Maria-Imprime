import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");

describe("Experiência do carrinho lateral", () => {
  it("oferece feedback de remoção e atalhos de compra no painel exibido ao cliente", () => {
    const drawer = readFileSync(resolve(root, "client/src/components/CartSidePanel.tsx"), "utf8");

    expect(drawer).toContain('toast.success("Produto removido do carrinho."');
    expect(drawer).toContain('id: "cart-item-removed"');
    expect(drawer).toContain("Continuar comprando");
    expect(drawer).toContain('setLocation("/carrinho")');
    expect(drawer).toContain('setLocation("/catalogo")');
    expect(drawer).toContain('setLocation(`/produto/${item.productId}?recomprar=1&t=${Date.now()}`)');
    expect(drawer).toContain('<span className="text-sm leading-none">+</span> Novo produto');
    expect(drawer).toContain("Clique aqui para adicionar outra unidade deste mesmo produto com novas configurações.");
    expect(drawer).not.toContain("Recomprar produto");
    expect(drawer).toContain("grid grid-cols-2 gap-3");
  });

  it("mantém ações de quantidade e remoção acessíveis enquanto atualiza o carrinho", () => {
    const drawer = readFileSync(resolve(root, "client/src/components/CartSidePanel.tsx"), "utf8");

    expect(drawer).toContain("aria-label={`Remover ${item.productName} do carrinho`}");
    expect(drawer).toContain("aria-label={`Diminuir quantidade de ${item.productName}`}");
    expect(drawer).toContain("aria-label={`Aumentar quantidade de ${item.productName}`}");
    expect(drawer).toContain("disabled={isUpdating}");
    expect(drawer).toContain("setUpdatingId(id)");
  });

  it("exibe a posição de cada item em relação ao total do carrinho", () => {
    const drawer = readFileSync(resolve(root, "client/src/components/CartSidePanel.tsx"), "utf8");

    expect(drawer).toContain("Item {index + 1} de {cartItems.length}");
    expect(drawer).toContain("inline-flex rounded-full bg-pink-50");
  });

  it("mantém o painel fixo abaixo do Header no mobile e permite rolagem sem barra visível", () => {
    const app = readFileSync(resolve(root, "client/src/App.tsx"), "utf8");
    const drawer = readFileSync(resolve(root, "client/src/components/CartSidePanel.tsx"), "utf8");

    expect(app).toContain("flex flex-col lg:flex-row");
    expect(app).toContain('isOpen ? "lg:w-[70%]" : "lg:w-full"');
    expect(drawer).toContain("fixed inset-x-0 top-[52px]");
    expect(drawer).toContain("h-[calc(100dvh-52px)]");
    expect(drawer).toContain("overflow-hidden");
    expect(drawer).toContain("flex-1 overflow-y-auto");
    expect(drawer).toContain("flex-shrink-0 space-y-3");
    expect(drawer).toContain("[scrollbar-width:none]");
    expect(drawer).toContain("[&::-webkit-scrollbar]:hidden");
    expect(drawer).toContain("lg:static");
    expect(drawer).toContain('window.matchMedia("(max-width: 1023px)")');
    expect(drawer).toContain("CartShippingChangeModal");
    expect(drawer).toContain("setIsShippingModalOpen(true)");
    expect(drawer).not.toContain("maria:edit-cart-shipping");
    expect(drawer).toContain('document.body.style.overflow = "hidden"');
    expect(drawer).toContain('publicScrollContainer.style.overflow = "hidden"');
    expect(drawer).toContain("return () => {");
  });

  it("mantém o botão de troca de envio rosa e o resumo com modalidade no rótulo", () => {
    const drawer = readFileSync(resolve(root, "client/src/components/CartSidePanel.tsx"), "utf8");

    expect(drawer).toContain('className="w-full rounded-lg border border-[#e6007e]');
    expect(drawer).toContain('text-[#e6007e] transition hover:bg-[#e6007e]/5 active:scale-[0.99]');
    expect(drawer).toContain("<span>Frete: {getCartShippingDisplayLabel");
    expect(drawer).not.toContain('<span>Frete</span>');
  });

  it("oculta os campos de endereço no modal apenas quando Retirar na Loja estiver selecionado", () => {
    const modal = readFileSync(resolve(root, "client/src/components/CartShippingChangeModal.tsx"), "utf8");

    expect(modal).toContain("const isPickupShipping = /retirada|pickup/i.test");
    expect(modal).toContain("{showAddressFields && <DeliveryQuickFields");
    expect(modal).toContain("{!isPickupShipping && address && <div className=\"mt-3.5 rounded-lg");
    expect(modal).toContain("{showAddressFields && <div className=\"flex items-center justify-between");
    expect(modal).toContain("setSelectedId(quote.id)");
    expect(modal).toContain('name: "Retirar na Loja"');
    expect(modal).toContain("const currentVisible = visible.find((quote) => String(quote.id) === String(firstItem?.shippingMethod));");
    expect(modal).toContain("setSelectedId(currentVisible?.id ?? selectedVisible?.id ?? visible[0]?.id ?? null);");
  });

  it("mantém a ordem de inclusão dos itens no carrinho", () => {
    const db = readFileSync(resolve(root, "server/db.ts"), "utf8");
    const cartSource = db.slice(db.indexOf("export async function getCartByUser"), db.indexOf("export async function addToCart"));

    expect(cartSource).toContain("WHERE ci.userId = ${userId}");
    expect(cartSource).toContain("WHERE ci.sessionId = ${sessionId}");
    expect(cartSource).not.toContain("ORDER BY ci.updatedAt DESC, ci.id DESC");
    expect(cartSource).toContain("ORDER BY ci.createdAt ASC, ci.id ASC");
  });

  it("prioriza o limite atual do produto sobre o snapshot antigo do item", () => {
    const db = readFileSync(resolve(root, "server/db.ts"), "utf8");
    const cartSource = db.slice(db.indexOf("export async function getCartByUser"), db.indexOf("export async function addToCart"));

    expect(cartSource).toContain("COALESCE(p.maxInstallments, ci.maxInstallments, 12) as maxInstallments");
    expect(cartSource).not.toContain("COALESCE(ci.maxInstallments, 12) as maxInstallments");
  });
});
