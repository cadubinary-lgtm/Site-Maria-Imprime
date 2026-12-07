import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ProductTagBadges } from "@/components/products/ProductTagBadges";

const root = resolve(import.meta.dirname, "..");
// O componente real usa o transform JSX clássico; disponibilize React no escopo global do SSR.
(globalThis as typeof globalThis & { React: typeof React }).React = React;
const publicProductCardSource = readFileSync(
  resolve(root, "client/src/components/products/PublicProductCard.tsx"),
  "utf8",
);
const productSegmentsSource = readFileSync(
  resolve(root, "server/db-product-segments.ts"),
  "utf8",
);
const productTagBadgesSource = readFileSync(
  resolve(root, "client/src/components/products/ProductTagBadges.tsx"),
  "utf8",
);

const badgeSrc = "/manus-storage/public/product-free-shipping-badge-original_46516044.png";
const badgeAlt = "Frete Grátis — confira as regras de entrega grátis para esse produto";
const localRules = JSON.stringify({ localEnabled: true });
const carrierRules = JSON.stringify({ carriersEnabled: true });

function markup(props: React.ComponentProps<typeof ProductTagBadges>) {
  return renderToStaticMarkup(React.createElement(ProductTagBadges, props));
}

function countOccurrences(source: string, needle: string) {
  return source.split(needle).length - 1;
}

describe("ProductTagBadges — selo de frete grátis", () => {
  it("retorna markup vazio por padrão e não exige checkbox para exibir tags", () => {
    expect(markup({})).toBe("");
    const tags = markup({ tags: JSON.stringify(["Novo"]) });
    expect(tags).toContain("Novo");
    expect(tags).not.toContain("input");
    expect(tags).not.toContain("checkbox");
    expect(productTagBadgesSource).not.toMatch(/input[^>]+type=["']checkbox["']/i);
  });

  it("mostra o selo quando o JSON habilita frete local ou transportadoras", () => {
    expect(markup({ freeShippingRules: localRules })).toContain(badgeSrc);
    expect(markup({ freeShippingRules: carrierRules })).toContain(badgeSrc);
  });

  it("não mostra o selo quando ambos os flags JSON são falsos", () => {
    const rules = JSON.stringify({ localEnabled: false, carriersEnabled: false });
    expect(markup({ freeShippingRules: rules })).toBe("");
  });

  it.each([true, 1, "1", "true"])("aceita flag explícita verdadeira: %p", (value) => {
    expect(markup({ freeShippingLocalEnabled: value })).toContain(badgeSrc);
    expect(markup({ freeShippingCarrierEnabled: value })).toContain(badgeSrc);
  });

  it.each([false, 0, "0", "false"])("não aceita flag explícita falsa: %p", (value) => {
    expect(markup({ freeShippingLocalEnabled: value })).toBe("");
    expect(markup({ freeShippingCarrierEnabled: value })).toBe("");
  });

  it("faz flags explícitas falsas sobrescrever JSON verdadeiro", () => {
    expect(markup({ freeShippingRules: localRules, freeShippingLocalEnabled: false })).toBe("");
    expect(markup({ freeShippingRules: carrierRules, freeShippingCarrierEnabled: 0 })).toBe("");
    expect(markup({ freeShippingRules: JSON.stringify({ localEnabled: true, carriersEnabled: true }), freeShippingLocalEnabled: "0", freeShippingCarrierEnabled: "false" })).toBe("");
  });

  it("preserva tags manuais sem frete e mantém tag e selo no mesmo container", () => {
    const html = markup({ tags: JSON.stringify(["Promoção"]), freeShippingRules: localRules });
    expect(html).toContain("Promoção");
    expect(html).toContain("product-tag-badge flex h-3 w-full");
    expect(html).toContain(`<img src="${badgeSrc}"`);
    expect(html.indexOf("<span")).toBeGreaterThanOrEqual(0);
    expect(html.indexOf("<img")).toBeGreaterThan(html.indexOf("<span"));
    expect((html.match(new RegExp(`<div[^>]*>[\\s\\S]*<span[\\s\\S]*<img[^>]*src=\\"${badgeSrc.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\$&")}\\"`)) ?? []).length).toBe(1);
  });

  it("não quebra com tags inválidas ou JSON de frete inválido", () => {
    expect(() => markup({ tags: "{invalid", freeShippingRules: localRules })).not.toThrow();
    expect(markup({ tags: "{invalid", freeShippingRules: localRules })).toContain(badgeSrc);
    expect(() => markup({ tags: JSON.stringify(["Novo"]), freeShippingRules: "{invalid" })).not.toThrow();
    expect(markup({ tags: JSON.stringify(["Novo"]), freeShippingRules: "{invalid" })).toContain("Novo");
  });

  it("cobre as seis posições e usa top-right como fallback", () => {
    const positions = [
      ["top-left", "top-2 left-2 items-start"],
      ["top-right", "top-2 right-2 items-end"],
      ["bottom-left", "bottom-2 left-2 items-start"],
      ["bottom-right", "bottom-2 right-2 items-end"],
      ["top-center", "top-2 left-1/2 -translate-x-1/2 items-center"],
      ["bottom-center", "bottom-2 left-1/2 -translate-x-1/2 items-center"],
    ] as const;
    for (const [position, classes] of positions) {
      expect(markup({ tagPosition: position, freeShippingRules: localRules })).toContain(classes);
    }
    expect(markup({ tagPosition: "not-a-position", freeShippingRules: localRules })).toContain("top-2 right-2 items-end");
    expect(markup({ tagPosition: null, freeShippingRules: localRules })).toContain("top-2 right-2 items-end");
  });

  it("preserva altura, classes, alt e src da arte original", () => {
    const html = markup({ freeShippingRules: localRules });
    expect(html).toContain(`src="${badgeSrc}"`);
    expect(html).toContain(`alt="${badgeAlt}"`);
    expect(html).toContain('class="h-6 sm:h-7 w-auto max-w-full object-contain drop-shadow-sm"');
    expect(html).toContain('class="absolute z-10 flex w-2/5 flex-col gap-1 top-2 right-2 items-end"');
  });

  it("remove o selo na transição true para false e mantém a tag manual", () => {
    const enabled = markup({ tags: JSON.stringify(["Destaque"]), freeShippingLocalEnabled: true });
    const disabled = markup({ tags: JSON.stringify(["Destaque"]), freeShippingLocalEnabled: false });
    expect(enabled).toContain(badgeSrc);
    expect(disabled).not.toContain(badgeSrc);
    expect(disabled).toContain("Destaque");
  });
});

describe("contratos de dados do selo", () => {
  it("encaminha as três props de frete grátis no PublicProductCard", () => {
    expect(publicProductCardSource).toContain("freeShippingRules={product.freeShippingRules}");
    expect(publicProductCardSource).toContain("freeShippingLocalEnabled={product.freeShippingLocalEnabled}");
    expect(publicProductCardSource).toContain("freeShippingCarrierEnabled={product.freeShippingCarrierEnabled}");
  });

  it("inclui freeShippingRules nos três SELECTs de segmentos", () => {
    expect(countOccurrences(productSegmentsSource, "freeShippingRules: products.freeShippingRules")).toBe(3);
  });
});
