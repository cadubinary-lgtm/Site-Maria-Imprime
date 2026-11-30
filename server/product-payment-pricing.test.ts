import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { calculatePixDiscountedPrice } from "./product-payment-pricing";

const root = resolve(import.meta.dirname, "..");

describe("desconto Pix em lote", () => {
  it("calcula o preço Pix a partir do cartão sem alterar a precisão de moeda", () => {
    expect(calculatePixDiscountedPrice("100", 10)).toBe(90);
    expect(calculatePixDiscountedPrice("75", 6.5)).toBe(70.13);
    expect(calculatePixDiscountedPrice("0", 10)).toBeNull();
  });

  it("mantém o desconto limitado a uma faixa válida", () => {
    expect(calculatePixDiscountedPrice("100", -10)).toBe(100);
    expect(calculatePixDiscountedPrice("100", 150)).toBe(0.01);
  });

  it("oferece a taxa global do cartão e preserva os preços Pix nas vitrines", () => {
    const admin = readFileSync(resolve(root, "client/src/pages/admin/AdminProducts.tsx"), "utf8");
    const home = readFileSync(resolve(root, "client/src/components/home/FeaturedProducts.tsx"), "utf8");
    const catalog = readFileSync(resolve(root, "client/src/pages/public/Catalog.tsx"), "utf8");
    const publicCard = readFileSync(resolve(root, "client/src/components/products/PublicProductCard.tsx"), "utf8");
    const detail = readFileSync(resolve(root, "client/src/pages/ecommerce/ProductDetail.tsx"), "utf8");

    expect(admin).toContain("Taxa do cartão (%)");
    expect(admin).toContain("cardPricing.update");
    expect(admin).not.toContain("productPaymentPricing.applyPixDiscount");
    expect(home).toContain("<PublicProductCard");
    expect(catalog).toContain("<PublicProductCard");
    expect(publicCard).not.toContain("Desconto no Pix");
    expect(detail).toContain("Preço especial no Pix");
  });

  it("remove da interface a regra antiga que alterava o Pix a partir do cartão fixo", () => {
    const admin = readFileSync(resolve(root, "client/src/pages/admin/AdminProducts.tsx"), "utf8");
    expect(admin).not.toContain("Remover aplicação do Pix");
    expect(admin).not.toContain("productPaymentPricing.removePixDiscount");
    expect(admin).not.toContain("Aplicar desconto padrão no Pix?");
  });

  it("identifica o processamento seguro pelo Mercado Pago no configurador", () => {
    const detail = readFileSync(resolve(root, "client/src/pages/ecommerce/ProductDetail.tsx"), "utf8");

    expect(detail).toContain("Pagamento Seguro");
    expect(detail).toContain("Processado pelo Mercado Pago.");
    expect(detail).toContain('src="/manus-storage/mercado-pago-logo_3e251139.png"');
    expect(detail).toContain('alt="Mercado Pago"');
  });

  it("mantém pagamento uniforme por item e deixa a escolha para o Checkout", () => {
    const detail = readFileSync(resolve(root, "client/src/pages/ecommerce/ProductDetail.tsx"), "utf8");
    const checkout = readFileSync(resolve(root, "client/src/pages/ecommerce/CheckoutPage.tsx"), "utf8");

    expect(detail).toContain("const selectedUnitPrice = effectivePrice;");
    expect(detail).toContain("pixPriceAtCart: effectivePrice");
    expect(detail).not.toContain("selectedPaymentMethod,");
    expect(detail).toContain('aria-label="Preços informativos por forma de pagamento"');
    expect(checkout).toContain("paymentMethod === \"cartao\"");
    expect(checkout).toContain("Number(item.pixPriceAtCart ?? item.priceAtCart)");
  });

  it("mantém os quadros de preço do ProductDetail empilhados e em largura total", () => {
    const detail = readFileSync(resolve(root, "client/src/pages/ecommerce/ProductDetail.tsx"), "utf8");
    expect(detail).toContain('className="grid w-full grid-cols-1 gap-2 space-y-2 border-t border-gray-200 pt-3"');
    expect(detail).toContain('className="w-full rounded-xl border border-emerald-300');
    expect(detail).not.toContain('acceptsCard ? "grid grid-cols-2 gap-2"');
  });
});
