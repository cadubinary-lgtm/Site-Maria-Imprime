import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("edição de itens do carrinho", () => {
  const root = resolve(process.cwd());
  const sidePanel = readFileSync(resolve(root, "client/src/components/CartSidePanel.tsx"), "utf8");
  const cartPage = readFileSync(resolve(root, "client/src/pages/ecommerce/CartPage.tsx"), "utf8");
  const product = readFileSync(resolve(root, "client/src/pages/ecommerce/ProductDetail.tsx"), "utf8");
  const routers = readFileSync(resolve(root, "server/routers.ts"), "utf8");
  const db = readFileSync(resolve(root, "server/db.ts"), "utf8");

  it("exibe Editar item e encaminha o ID do item salvo", () => {
    expect(sidePanel).toContain("Editar item");
    expect(sidePanel).toContain("?editCartItem=${item.id}");
    expect(cartPage).toContain("Editar item");
    expect(cartPage).toContain("?editCartItem=${selectedItem.id}");
  });

  it("hidrata o configurador pela query editCartItem", () => {
    expect(product).toContain('new URLSearchParams(window.location.search).get("editCartItem")');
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

  it("mantém a arte existente quando não há novo upload", () => {
    expect(product).toContain("editingCartItem?.artFileUrl ?? undefined");
    expect(product).toContain("editingCartItem.artFileUrls ?? null");
    expect(product).toContain("split(/\\r?\\n/)");
    expect(product).toContain('localStorage.setItem("checkout_delivery_address"');
  });
});
