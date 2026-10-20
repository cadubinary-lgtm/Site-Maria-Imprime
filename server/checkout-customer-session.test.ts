import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const checkoutSource = readFileSync(resolve(root, "client/src/pages/ecommerce/CheckoutPage.tsx"), "utf8");
const routerSource = readFileSync(resolve(root, "server/routers.ts"), "utf8");

describe("sessão do cliente após finalizar checkout", () => {
  it("revalida a sessão e o perfil depois que o pedido é criado", () => {
    const createOrderIndex = checkoutSource.indexOf("const orderResult = await createOrderMutation.mutateAsync(payload);");
    const orderIdIndex = checkoutSource.indexOf("const orderId = orderResult.orderId;", createOrderIndex);
    const refreshBlock = checkoutSource.slice(createOrderIndex, orderIdIndex);

    expect(refreshBlock).toContain("await Promise.all([");
    expect(refreshBlock).toContain("trpcUtils.customerAuth.me.invalidate()");
    expect(refreshBlock).toContain("trpcUtils.customerAuth.getProfile.invalidate()");
  });

  it("não limpa customer_session ao limpar o carrinho do pedido", () => {
    const checkoutStart = routerSource.indexOf("createOrder: publicProcedure");
    const checkoutEnd = routerSource.indexOf("getOrderByNumber: publicProcedure", checkoutStart);
    const checkoutSection = routerSource.slice(checkoutStart, checkoutEnd);

    expect(checkoutSection).toContain('res.clearCookie("cart_session")');
    expect(checkoutSection).not.toContain('res.clearCookie("customer_session")');
    expect(checkoutSection).toContain('res.cookie("customer_session", sessionToken');
  });
});
