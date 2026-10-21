import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const component = readFileSync(resolve(import.meta.dirname, "../client/src/components/products/ProductVariationManager.tsx"), "utf8");
const db = readFileSync(resolve(import.meta.dirname, "./db.ts"), "utf8");
const router = readFileSync(resolve(import.meta.dirname, "./routers.ts"), "utf8");

describe("performance do editor de variações", () => {
  it("carrega os dados do produto por uma query consolidada e mantém cache curto", () => {
    expect(component).toContain("trpc.adminVariations.getProductEditorData.useQuery");
    expect(component).toContain("staleTime: 30_000");
    expect(component).toContain("staleTime: 60_000");
    expect(component).toContain("retry: false");
    expect(component).toContain("Não foi possível carregar as opções deste produto.");
    expect(component).toContain("Tentar novamente");
    expect(component).not.toContain("trpc.variations.getByProduct.useQuery");
  });

  it("evita N+1 ao carregar tipos globais e opções", () => {
    expect(db).toContain("export async function getGlobalVariationTypesWithOptions()");
    expect(db).toContain(".leftJoin(variationOptions, eq(variationOptions.variationTypeId, variationTypes.id))");
    expect(router).toContain("return await getGlobalVariationTypesWithOptions();");
    expect(router).toContain("getProductEditorData: adminAnyProcedure");
    expect(router).toContain("getProductOptionLinks: adminAnyProcedure");
    expect(router).toContain("setProductOptionLink: adminAnyProcedure");
    expect(router).not.toContain("getProductEditorData: adminProcedure");
  });
});
