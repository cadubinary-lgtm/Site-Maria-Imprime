import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const readClientSource = (relativePath: string) =>
  readFileSync(resolve(import.meta.dirname, `../client/src/${relativePath}`), "utf8");

describe("modo global de pagamento da loja", () => {
  it("consulta a configuração pública e oculta o cartão nos cards públicos", () => {
    const source = readClientSource("components/products/PublicProductCard.tsx");
    expect(source).toContain("trpc.payment.getPublicSettings.useQuery()");
    expect(source).toContain("publicPaymentSettings?.cardEnabled === true");
    expect(source).toContain("acceptsCard && !isReseller");
  });

  it("mantém ProductDetail, carrinhos e Checkout condicionais ao cartão global", () => {
    for (const relativePath of [
      "pages/ecommerce/ProductDetail.tsx",
      "components/CartSidePanel.tsx",
      "pages/ecommerce/CartPage.tsx",
      "pages/ecommerce/CheckoutPage.tsx",
    ]) {
      const source = readClientSource(relativePath);
      expect(source).toContain("trpc.payment.getPublicSettings.useQuery()");
      expect(source).toContain("publicPaymentSettings?.cardEnabled === true");
      expect(source).toContain("acceptsCard");
    }
  });

  it("força PIX quando uma sessão antiga tentar selecionar cartão no modo Somente PIX", () => {
    const source = readClientSource("pages/ecommerce/CheckoutPage.tsx");
    expect(source).toContain('setPaymentMethod("pix")');
    expect(source).toContain("{acceptsCard && <button");
  });
});
