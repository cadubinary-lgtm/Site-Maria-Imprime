import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("edição de itens do carrinho", () => {
  const root = resolve(process.cwd());
  const sidePanel = readFileSync(resolve(root, "client/src/components/CartSidePanel.tsx"), "utf8");
  const cartPage = readFileSync(resolve(root, "client/src/pages/ecommerce/CartPage.tsx"), "utf8");
  const product = readFileSync(resolve(root, "client/src/pages/ecommerce/ProductDetail.tsx"), "utf8");
  const eligibility = readFileSync(resolve(root, "client/src/lib/local-delivery-eligibility.ts"), "utf8");
  const routers = readFileSync(resolve(root, "server/routers.ts"), "utf8");
  const db = readFileSync(resolve(root, "server/db.ts"), "utf8");

  it("exibe Editar item e encaminha o ID do item salvo", () => {
    expect(sidePanel).toContain("Editar item");
    expect(sidePanel).toContain("?editCartItemId=${item.id}&t=${Date.now()}");
    expect(cartPage).toContain("Editar item");
    expect(cartPage).toContain("?editCartItemId=${selectedItem.id}&t=${Date.now()}");
  });

  it("hidrata o configurador pela query editCartItem", () => {
    expect(product).toContain('routeQuery?.get("editCartItemId")');
    expect(product).toContain('routeQuery?.get("t")');
    expect(product).toContain("editHydratedRef");
    expect(product).toContain("setQuantity");
    expect(product).toContain("setSelectedVariations");
    expect(product).toContain("setSelectedAttributes");
    expect(product).toContain("setDimensionsConfirmed");
    expect(product).toContain("setDeliveryNumber");
    expect(product).toContain("setDeliveryNeighborhood");
    expect(product).toContain("setDeliveryReference");
    expect(product).toContain("setDestinationLocation");
    expect(product).toContain("setSelectedShipping");
  });

  it("atualiza o mesmo registro e não chama addItem no salvamento da edição", () => {
    expect(product).toContain("trpc.cart.updateItem.useMutation()");
    expect(product).toContain("updateCartItemMutation.mutateAsync");
    expect(product).toContain("id: Number(editingCartItem.id)");
    expect(product).toContain('toast.success("Item atualizado no carrinho."');
    expect(routers).toContain("updateItem: publicProcedure");
    expect(db).toContain("updateCartItemDetails");
  });

  it("persiste dimensões editadas com unidade para o recálculo do carrinho", () => {
    expect(product).toContain("? `${dimWidth}x${dimHeight}m`");
    expect(eligibility).toContain('Compatibilidade com itens antigos que salvaram "1x2" sem o sufixo m.');
  });

  it("mantém a arte existente quando não há novo upload", () => {
    expect(product).toContain("editingCartItem?.artFileUrl ?? undefined");
    expect(product).toContain("editingCartItem.artFileUrls ?? null");
    expect(product).toContain("split(/\\r?\\n/)");
    expect(product).toContain('localStorage.setItem("checkout_delivery_address"');
  });

  it("exibe a ação + Novo produto e seu tooltip discreto na linha de cada item", () => {
    expect(sidePanel).toContain('<span className="text-sm leading-none">+</span> Novo produto');
    expect(sidePanel).not.toContain("Recomprar produto");
    expect(sidePanel).toContain("Item {index + 1} de {cartItems.length}");
    expect(sidePanel).toContain("onClick={() => handleRebuy(item)}");
    expect(sidePanel).toContain("Clique aqui para adicionar outra unidade deste mesmo produto com novas configurações.");
    expect(sidePanel).toContain("newProductInfoItemId === item.id");
    expect(sidePanel).toContain("setNewProductInfoItemId((current) => current === item.id ? null : item.id)");
    expect(sidePanel).toContain("justify-between gap-2");
    expect(sidePanel).toContain("flex shrink-0 items-center gap-x-2.5");
    expect(sidePanel).toContain("text-xs font-medium text-pink-600");
    expect(sidePanel).toContain("<Info className=\"h-3.5 w-3.5\" />");
    expect(cartPage).toContain("itemPosition={index + 1}");
    expect(cartPage).toContain("onRebuy={handleRebuy}");
    expect(cartPage).toContain('<span className="text-sm leading-none">+</span> Novo produto');
    expect(cartPage).not.toContain("Recomprar produto");
    expect(cartPage).toContain("Clique aqui para adicionar outra unidade deste mesmo produto com novas configurações.");
    expect(cartPage).toContain("isNewProductInfoOpen");
    expect(cartPage).toContain("setIsNewProductInfoOpen((open) => !open)");
    expect(cartPage).toContain("justify-between gap-2");
    expect(cartPage).toContain("flex shrink-0 items-center gap-x-2.5");
    expect(cartPage).toContain("text-xs font-medium text-pink-600");
    expect(cartPage).toContain("<Info className=\"h-3.5 w-3.5\" />");
    expect(sidePanel).not.toContain("RefreshCw");
    expect(cartPage).not.toContain("RefreshCw");
  });

  it("recompra sempre como novo configurador, sem editCartItemId", () => {
    expect(sidePanel).toContain("setLocation(`/produto/${item.productId}?recomprar=1&t=${Date.now()}`)");
    expect(cartPage).toContain("setLocation(`/produto/${item.productId}?recomprar=1&t=${Date.now()}`)");
    expect(product).toContain('routeQuery?.get("recomprar") === "1"');
    expect(product).toContain("setSelectedVariations({})");
    expect(product).toContain("setArtFiles([])");
    expect(product).toContain("setDimensionsConfirmed(false)");
    expect(sidePanel).not.toContain("handleRebuy = ()");
  });

  it("usa a chave do timestamp para reidratar novamente o mesmo item após a recompra", () => {
    expect(product).toContain('const hydrationKey = `${editCartItemId}:${routeTimestamp}`');
    expect(product).toContain("editHydratedRef.current = null");
    expect(product).toContain("[isRebuy, productId, routeTimestamp]");
  });
});
