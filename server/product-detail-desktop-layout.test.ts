import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const source = readFileSync("client/src/pages/ecommerce/ProductDetail.tsx", "utf8");

describe("detalhe do produto — galeria Desktop", () => {
  it("amplia a coluna esquerda somente no breakpoint Desktop", () => {
    expect(source).toContain('xl:grid-cols-[minmax(360px,1fr)_minmax(0,1.6fr)]');
    expect(source).toContain("xl:gap-6");
    expect(source).not.toContain("xl:grid-cols-[240px_minmax(0,1fr)]");
  });

  it("mantém a galeria mobile com scroll e compactação, mas remove o scroll no Desktop", () => {
    expect(source).toContain("overflow-x-auto xl:overflow-visible xl:flex-nowrap");
    expect(source).toContain("flex-shrink-0 w-14 h-14");
    expect(source).toContain("xl:flex-1 xl:shrink xl:min-w-0 xl:w-auto");
  });

  it("oculta setas e libera a descrição somente no Desktop", () => {
    expect(source).toContain("shadow-md xl:hidden");
    expect(source).toContain("lg:line-clamp-5 xl:line-clamp-none");
  });
});
