import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const featuredProducts = readFileSync(
  resolve(process.cwd(), "client/src/components/home/FeaturedProducts.tsx"),
  "utf8",
);
const catalog = readFileSync(
  resolve(process.cwd(), "client/src/pages/public/AllProducts.tsx"),
  "utf8",
);
const db = readFileSync(
  resolve(process.cwd(), "server/db.ts"),
  "utf8",
);
const segmentDb = readFileSync(
  resolve(process.cwd(), "server/db-product-segments.ts"),
  "utf8",
);

describe("visibilidade de produtos na vitrine pública", () => {
  it("filtra itens inativos da seção de produtos em destaque", () => {
    expect(featuredProducts).toContain("trpc.products.getAll.useQuery()");
    expect(db).toContain("where(eq(products.isActive, true)).limit(1000)");
  });

  it("filtra itens inativos do catálogo público", () => {
    expect(catalog).toContain("trpc.products.getAll.useQuery()");
    expect(segmentDb).toContain("eq(products.isActive, true)");
    expect(catalog).toContain("Boolean(product.isActive)");
  });
});
