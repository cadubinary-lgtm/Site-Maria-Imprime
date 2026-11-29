import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const productDetail = readFileSync(new URL("../client/src/pages/ecommerce/ProductDetail.tsx", import.meta.url), "utf8");
const selector = readFileSync(new URL("../client/src/components/checkout/ShippingMethodSelector.tsx", import.meta.url), "utf8");
const checkout = readFileSync(new URL("../client/src/pages/ecommerce/CheckoutPage.tsx", import.meta.url), "utf8");
const cartPage = readFileSync(new URL("../client/src/pages/ecommerce/CartPage.tsx", import.meta.url), "utf8");
const cartPanel = readFileSync(new URL("../client/src/components/CartSidePanel.tsx", import.meta.url), "utf8");
const cartDb = readFileSync(new URL("./db.ts", import.meta.url), "utf8");
const routers = readFileSync(new URL("./routers.ts", import.meta.url), "utf8");
const logisticsRouter = readFileSync(new URL("./routers-logistics.ts", import.meta.url), "utf8");

describe("local delivery restriction flow", () => {
  it("filters Moto from the product quotes when the eligibility rule fails", () => {
    expect(productDetail).toContain("getLocalMotoRestrictionReason");
    expect(productDetail).toContain("eligibleLocalQuotes.filter((quote) =>");
    expect(productDetail).toContain("motoDimensionGuidance");
    expect(productDetail).toContain("Estas medidas excedem o limite da MOTO");
  });

  it("passes product logistics to checkout and removes Moto for multi-item carts", () => {
    expect(cartDb).toContain("p.allowMotoExpress");
    expect(checkout).toContain("productWeight: item.productWeight");
    expect(selector).toContain("const cartItemCount = (cartItems ?? []).length");
    expect(selector).toContain("itemCount: cartItemCount");
    expect(selector).toContain("A entrega por Moto é exclusiva para pedidos com apenas 1 item.");
    expect(selector).toContain("const visibleMethods = methods.filter");
    expect(selector).toContain("Seu frete foi atualizado automaticamente para Carro.");
    expect(cartPage).toContain("trpc.cart.updateShipping.useMutation");
    expect(cartPanel).toContain("getLocalMotoRestrictionReason");
    expect(cartPanel).toContain("limits: motoLimits");
    expect(cartDb).toContain("export async function updateCartShipping");
    expect(routers).toContain("updateShipping: publicProcedure");
    expect(cartPage).toContain("DeliveryLocationModal");
    expect(cartPage).toContain("routeDistanceKm");
    expect(cartPanel).toContain("CartShippingChangeModal");
    expect(checkout).toContain("O peso total do seu pedido ultrapassou o limite da MOTO");
    expect(checkout).toContain("setMotoToCarNotice");
    expect(cartPage).toContain("Peso total no carrinho");
    expect(cartPanel).toContain("Peso total no carrinho");
  });

  it("does not block Moto by global item count in mixed carts", () => {
    expect(logisticsRouter).toContain("input.weight > motoLimits.maxWeightKg + motoLimitTolerance");
    expect(logisticsRouter).not.toContain("input.itemCount > motoLimits.maxCartItems || input.weight > motoLimits.maxWeightKg");
  });
});
