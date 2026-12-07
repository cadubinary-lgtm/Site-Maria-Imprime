import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ProductCardFooter } from "@/components/products/ProductCardFooter";
import { ProductTagBadges } from "@/components/products/ProductTagBadges";

const root = resolve(import.meta.dirname, "..");
// JSX clássico/SSR: disponibiliza React no escopo global sem alterar os componentes.
(globalThis as typeof globalThis & { React: typeof React }).React = React;

const publicCardSource = readFileSync(
  resolve(root, "client/src/components/products/PublicProductCard.tsx"),
  "utf8",
);
const productPriceSource = readFileSync(resolve(root, "client/src/lib/productPrice.ts"), "utf8");
const globalStyles = readFileSync(resolve(root, "client/src/index.css"), "utf8");
const tagBadgeSource = readFileSync(
  resolve(root, "client/src/components/products/ProductTagBadges.tsx"),
  "utf8",
);

const badgeSrc = "/manus-storage/public/product-free-shipping-badge-original_46516044.png";
const badgeAlt = "Frete Grátis — confira as regras de entrega grátis para esse produto";
const localRules = JSON.stringify({ localEnabled: true });
const carrierRules = JSON.stringify({ carriersEnabled: true });
const product = (overrides: Record<string, unknown> = {}) => ({
  freeShippingRules: undefined,
  freeShippingLocalEnabled: undefined,
  freeShippingCarrierEnabled: undefined,
  ...overrides,
});

function footerMarkup(overrides: Record<string, unknown> = {}, acceptsCard = false) {
  return renderToStaticMarkup(
    React.createElement(ProductCardFooter, { product: product(overrides), acceptsCard }),
  );
}

function tagsMarkup(tags?: string | null, tagPosition?: string | null) {
  return renderToStaticMarkup(React.createElement(ProductTagBadges, { tags, tagPosition }));
}

describe("ProductCardFooter — selo de frete grátis", () => {
  it("renderiza o botão sempre e o selo apenas para frete local/transportadoras", () => {
    expect(footerMarkup()).toContain("Ver opções");
    expect(footerMarkup()).not.toContain(badgeSrc);
    expect(footerMarkup({ freeShippingRules: localRules })).toContain(badgeSrc);
    expect(footerMarkup({ freeShippingRules: carrierRules })).toContain(badgeSrc);
  });

  it("aceita flags explícitas true/1/'1' e rejeita false/0/'0'", () => {
    for (const value of [true, 1, "1", "true"]) {
      expect(footerMarkup({ freeShippingLocalEnabled: value })).toContain(badgeSrc);
      expect(footerMarkup({ freeShippingCarrierEnabled: value })).toContain(badgeSrc);
    }
    for (const value of [false, 0, "0", "false"]) {
      expect(footerMarkup({ freeShippingLocalEnabled: value })).not.toContain(badgeSrc);
      expect(footerMarkup({ freeShippingCarrierEnabled: value })).not.toContain(badgeSrc);
    }
  });

  it("faz override explícito e transição true→false removerem o selo sem remover o botão", () => {
    expect(footerMarkup({ freeShippingRules: localRules, freeShippingLocalEnabled: false })).not.toContain(badgeSrc);
    expect(footerMarkup({ freeShippingRules: carrierRules, freeShippingCarrierEnabled: 0 })).not.toContain(badgeSrc);
    expect(footerMarkup({ freeShippingRules: localRules, freeShippingLocalEnabled: "0" })).not.toContain(badgeSrc);
    expect(footerMarkup({ freeShippingRules: localRules, freeShippingLocalEnabled: true })).toContain(badgeSrc);
    const disabled = footerMarkup({ freeShippingLocalEnabled: false });
    expect(disabled).toContain("Ver opções");
    expect(disabled).not.toContain(badgeSrc);
  });

  it("tolera JSON inválido e preserva o botão", () => {
    expect(() => footerMarkup({ freeShippingRules: "{invalid" })).not.toThrow();
    expect(footerMarkup({ freeShippingRules: "{invalid" })).toContain("Ver opções");
    expect(footerMarkup({ freeShippingRules: "{invalid" })).not.toContain(badgeSrc);
  });

  it("coloca o selo no rodapé antes do botão, com alt/src e classes responsivas", () => {
    const html = footerMarkup({ freeShippingRules: localRules });
    expect(html).toContain(`src="${badgeSrc}"`);
    expect(html).toContain(`alt="${badgeAlt}"`);
    expect(html.indexOf("<img")).toBeLessThan(html.indexOf("Ver opções"));
    expect(html).toContain("flex min-h-[5.25rem] w-full flex-col items-center justify-end gap-2 pt-2 sm:min-h-12 sm:flex-row sm:items-center");
    expect(html).toContain("sm:justify-between");
    expect(html).toContain('class="product-card-free-shipping-badge h-7 w-auto max-w-full object-contain drop-shadow-sm sm:max-w-[calc(50%-0.25rem)]"');
  });

  it("sem campanha não renderiza img, mas preserva espaço e centralização sm", () => {
    const html = footerMarkup();
    expect(html).not.toContain("<img");
    expect(html).toContain("min-h-[5.25rem]");
    expect(html).toContain("sm:min-h-12");
    expect(html).toContain("sm:justify-center");
  });

  it("renderiza botão com acceptsCard false/true e margem somente quando elegível", () => {
    const regular = footerMarkup({}, false);
    const card = footerMarkup({}, true);
    const eligible = footerMarkup({ freeShippingRules: localRules }, true);
    expect(regular).toContain("product-card-action mt-2");
    expect(card).toContain("product-card-action mt-2");
    expect(regular).toContain('style="margin:0;flex-shrink:0"');
    expect(card).toContain('style="margin:0;flex-shrink:0"');
    expect(card).toContain("mx-auto h-4 w-1/2 px-1 text-[9px]");
    expect(eligible).toContain('style="margin:0;flex-shrink:0"');
    expect(eligible).toContain("mx-auto h-4 w-1/2 px-1 text-[9px]");
  });
});

describe("ProductTagBadges — somente tags manuais", () => {
  it("renderiza tags manuais nas seis posições, sem selo PNG", () => {
    const positions = [
      ["top-left", "top-2 left-2 items-start"],
      ["top-right", "top-2 right-2 items-end"],
      ["bottom-left", "bottom-2 left-2 items-start"],
      ["bottom-right", "bottom-2 right-2 items-end"],
      ["top-center", "top-2 left-1/2 -translate-x-1/2 items-center"],
      ["bottom-center", "bottom-2 left-1/2 -translate-x-1/2 items-center"],
    ] as const;
    for (const [position, classes] of positions) {
      const html = tagsMarkup(JSON.stringify(["Promoção"]), position);
      expect(html).toContain("Promoção");
      expect(html).toContain(classes);
      expect(html).not.toContain("<img");
      expect(html).not.toContain(badgeSrc);
    }
    expect(tagsMarkup()).toBe("");
    expect(tagsMarkup("{invalid", "top-left")).toBe("");
  });
});

describe("contratos de composição e dados", () => {
  it("PublicProductCard chama Footer após preços e passa tags/position somente ao ProductTagBadges", () => {
    expect(publicCardSource).toContain("getProductPaymentPrices(product, priceAudience)");
    expect(publicCardSource).toContain("<ProductTagBadges tags={product.tags} tagPosition={product.tagPosition} />");
    expect(publicCardSource).toContain("<ProductCardFooter product={product} acceptsCard={acceptsCard} />");
    expect(publicCardSource.indexOf("getProductPaymentPrices(product, priceAudience)")).toBeLessThan(publicCardSource.indexOf("<ProductCardFooter"));
    expect(publicCardSource).not.toContain("freeShippingRules={product.freeShippingRules}");
    expect(publicCardSource).not.toContain("freeShippingLocalEnabled={product.freeShippingLocalEnabled}");
    expect(publicCardSource).not.toContain("freeShippingCarrierEnabled={product.freeShippingCarrierEnabled}");
  });

  it("mantém getProductPaymentPrices e CSS dos preços intactos", () => {
    expect(productPriceSource).toContain("export function getProductPaymentPrices(product: PriceAwareProduct, audience: ProductPriceAudience = \"final\")");
    expect(productPriceSource).toContain("pix: getProductPrice(product, audience, \"pix\")");
    expect(productPriceSource).toContain("card: getProductPrice(product, audience, \"card\")");
    expect(globalStyles).toContain(".featured-products-grid .product-card-pix-price");
    expect(globalStyles).toContain(".featured-products-grid .product-card-card-price");
    expect(globalStyles).toContain(".featured-products-grid .product-card-action {");
    expect(globalStyles).toContain("white-space: nowrap;");
  });

  it("mantém o contrato visual das tags manuais", () => {
    expect(tagBadgeSource).toContain("interface ProductTagBadgesProps");
    expect(tagBadgeSource).toContain("tags?: string | null");
    expect(tagBadgeSource).toContain("tagPosition?: string | null");
    expect(tagBadgeSource).toContain("product-tag-badge flex h-3 w-full");
    expect(tagBadgeSource).toContain("w-2/5");
    expect(tagBadgeSource).not.toContain("freeShipping");
    expect(tagBadgeSource).not.toContain("<img");
  });
});
