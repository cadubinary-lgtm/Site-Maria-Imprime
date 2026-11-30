import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const readProjectFile = (relativePath: string) =>
  readFileSync(resolve(import.meta.dirname, "..", relativePath), "utf8");

describe("subtítulo controlável do card de produto", () => {
  it("mantém o campo no schema, migration e contratos administrativos", () => {
    expect(readProjectFile("drizzle/schema.ts")).toContain("cardSubtitle: varchar(\"cardSubtitle\", { length: 255 })");
    expect(readProjectFile("drizzle/0125_add_product_card_subtitle.sql")).toContain("ADD COLUMN IF NOT EXISTS `cardSubtitle`");
    const routers = readProjectFile("server/routers.ts");
    expect(routers).toContain("cardSubtitle: z.string().max(255).optional()");
    expect(routers).toContain("cardSubtitle: input.cardSubtitle?.trim() || null");
    expect(routers).toContain("input.cardSubtitle !== undefined ? (input.cardSubtitle.trim() || null) : undefined");
  });

  it("renderiza duas linhas controladas e compõe o nome nas superfícies internas", () => {
    const card = readProjectFile("client/src/components/products/PublicProductCard.tsx");
    expect(card).toContain("min-h-[2.5rem]");
    expect(card).toContain("product.cardSubtitle || \"\\u00a0\"");
    expect(readProjectFile("client/src/pages/ecommerce/ProductDetail.tsx")).toContain("formatProductDisplayName");
    expect(readProjectFile("client/src/components/products/UniversalProductRenderer.tsx")).toContain("formatProductDisplayName(product.name, product.cardSubtitle)");
    expect(readProjectFile("server/db.ts")).toContain("CONCAT_WS(' ', p.name, NULLIF(TRIM(p.cardSubtitle), '')) as productName");
  });
});
