import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const dbSource = readFileSync(resolve(import.meta.dirname, "../server/db.ts"), "utf8");
const routerSource = readFileSync(resolve(import.meta.dirname, "../server/routers.ts"), "utf8");

describe("tipos de variação globais", () => {
  it("consulta somente tipos globais ao carregar a raiz de variações", () => {
    const start = dbSource.indexOf("export async function getGlobalVariationTypes()");
    const end = dbSource.indexOf("export async function linkGlobalVariationToProduct", start);
    const implementation = dbSource.slice(start, end);
    expect(implementation).toContain("isNull(variationTypes.productId)");
    expect(implementation).toContain("orderBy(variationTypes.order)");
  });

  it("expõe tipos globais e suas opções pela procedure pública", () => {
    const start = routerSource.indexOf("getGlobal: publicProcedure");
    const end = routerSource.indexOf("// Admin - Gerenciar variações", start);
    const implementation = routerSource.slice(start, end);
    expect(implementation).toContain("getGlobalVariationTypes()");
    expect(implementation).toContain("getVariationOptionsByType(type.id)");
  });

  it("cria novos tipos globais sem vinculá-los automaticamente a produtos", () => {
    const start = routerSource.indexOf("createType: adminProcedure");
    const end = routerSource.indexOf("createOption: adminProcedure", start);
    const implementation = routerSource.slice(start, end);
    expect(implementation).toContain("productId: z.number().nullable()");
    expect(implementation).toContain("productId: input.productId as any");
  });
});
