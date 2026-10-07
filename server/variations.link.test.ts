import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const dbSource = readFileSync(resolve(import.meta.dirname, "../server/db.ts"), "utf8");

describe("vínculo de variação global ao produto", () => {
  it("mantém compatibilidade sem duplicar tipos ou opções", () => {
    const start = dbSource.indexOf("export async function linkGlobalVariationToProduct");
    const end = dbSource.indexOf("export async function createVariationType", start);
    const implementation = dbSource.slice(start, end);
    expect(implementation).toContain("replaceProductVariationOptionLinks(productId, nextOptionIds)");
    expect(implementation).toContain("linkedOptionIds");
    expect(implementation).not.toContain("db.insert(variationTypes).values");
    expect(implementation).not.toContain("db.insert(variationOptions).values");
  });

  it("recusa tipos globais inexistentes", () => {
    const start = dbSource.indexOf("export async function linkGlobalVariationToProduct");
    const end = dbSource.indexOf("export async function createVariationType", start);
    expect(dbSource.slice(start, end)).toContain('throw new Error("Global variation not found")');
  });
});
