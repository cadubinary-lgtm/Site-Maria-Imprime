import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const readClientSource = (relativePath: string) =>
  readFileSync(resolve(import.meta.dirname, `../client/src/${relativePath}`), "utf8");
const readServerSource = (relativePath: string) =>
  readFileSync(resolve(import.meta.dirname, relativePath), "utf8");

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

  it("mantém o card alinhado com título em uma linha e preço PIX reforçado", () => {
    const source = readClientSource("components/products/PublicProductCard.tsx");
    expect(source).toContain("product-card-title min-h-[2.5rem]");
    expect(source).toContain("text-3xl tracking-tight text-[#16a34a]");
    expect(source).toContain("w-full py-2.5 text-sm font-semibold");
  });

  it("normaliza tinyint/string do banco antes de devolver o modo público e administrativo", () => {
    const source = readServerSource("routers-payment.ts");
    expect(source).toContain("Number(rows[0]?.cardEnabled ?? 0) !== 0");
    expect(source).toContain("Number(s.mercadopagoCardEnabled) !== 0");
  });
});
