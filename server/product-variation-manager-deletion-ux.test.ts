import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const dbSource = readFileSync(resolve(import.meta.dirname, "../server/db.ts"), "utf8");
const cvSource = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/AdminVariationsCv.tsx"), "utf8");
const offsetSource = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/AdminVariationsOffset.tsx"), "utf8");

describe("exclusões de variações globais", () => {
  it("mantém diálogos acessíveis nas raízes de Comunicação Visual e Offset", () => {
    expect(cvSource).toContain("<AlertDialog");
    expect(offsetSource).toContain("<AlertDialog");
    expect(cvSource).not.toContain("confirm(");
    expect(offsetSource).not.toContain("confirm(");
  });

  it("remove o vínculo de todos os produtos antes da exclusão da opção", () => {
    const start = dbSource.indexOf("export async function deleteVariationOption");
    const end = dbSource.indexOf("export async function deleteVariationType", start);
    const deleteOption = dbSource.slice(start, end);
    expect(deleteOption).toContain("db.delete(productVariationOptionLinks)");
    expect(deleteOption).toContain("db.delete(variationOptions)");
  });

  it("preserva a exclusão segura de tipos e suas opções", () => {
    expect(dbSource).toContain("export async function deleteVariationType");
    expect(dbSource).toContain("db.delete(variationOptions)");
    expect(dbSource).toContain("db.delete(variationTypes)");
  });
});
