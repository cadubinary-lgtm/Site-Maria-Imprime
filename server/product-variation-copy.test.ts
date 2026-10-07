import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const db = readFileSync(resolve(import.meta.dirname, "../server/db.ts"), "utf8");
const router = readFileSync(resolve(import.meta.dirname, "../server/routers.ts"), "utf8");
const manager = readFileSync(resolve(import.meta.dirname, "../client/src/components/products/ProductVariationManager.tsx"), "utf8");

describe("cópia de configuração de variações", () => {
  it("substitui os vínculos de todos os destinos em uma única transação", () => {
    const start = db.indexOf("export async function copyProductVariationOptionLinks");
    const end = db.indexOf("// Variações globais filtradas", start);
    const implementation = db.slice(start, end);
    expect(implementation).toContain("await db.transaction");
    expect(implementation).toContain("const sourceLinks");
    expect(implementation).toContain("tx.delete(productVariationOptionLinks)");
    expect(implementation).toContain("const sourceTypeOrders");
    expect(implementation).toContain("tx.delete(productVariationTypeOrders)");
    expect(implementation).toContain("inArray(productVariationOptionLinks.productId, uniqueTargetIds)");
    expect(implementation).toContain("uniqueTargetIds.flatMap");
    expect(implementation).toContain("sourceLinks.map");
  });

  it("valida origem, destinos e impede cópia para o próprio produto", () => {
    const start = db.indexOf("export async function copyProductVariationOptionLinks");
    const end = db.indexOf("// Variações globais filtradas", start);
    const implementation = db.slice(start, end);
    expect(implementation).toContain("targetProductId !== sourceProductId");
    expect(implementation).toContain("Selecione ao menos um produto de destino diferente do produto de origem.");
    expect(implementation).toContain("Produto de origem não encontrado.");
    expect(implementation).toContain("Um ou mais produtos de destino não foram encontrados.");
  });

  it("expõe uma mutação administrativa limitada para cópias em lote", () => {
    expect(router).toContain("copyProductOptionLinks: adminProcedure");
    expect(router).toContain("sourceProductId: z.number().int().positive()");
    expect(router).toContain("targetProductIds: z.array(z.number().int().positive()).min(1).max(500)");
    expect(router).toContain("copyProductVariationOptionLinks(input.sourceProductId, input.targetProductIds)");
  });

  it("oferece modal pesquisável, múltiplos destinos e feedback após a cópia", () => {
		expect(manager).toContain("Copiar Variação do Produto");
		expect(manager).toContain("min-w-[210px] whitespace-nowrap");
		expect(manager).toContain('id="copy-configuration-search"');
		expect(manager).toContain("Selecionar todos");
		expect(manager).toContain("const selectAllCopyTargets = () =>");
    expect(manager).toContain('id={`copy-configuration-product-${product.id}`}');
    expect(manager).toContain("copyProductOptions.mutateAsync");
    expect(manager).toContain("utils.adminVariations.getProductOptionLinks.invalidate({ productId })");
    expect(manager).toContain("Configurações copiadas com sucesso para ${result.copiedTo}");
    expect(manager).toContain('position: "top-right"');
		expect(manager).toContain("Aguarde o salvamento automático terminar antes de copiar a configuração.");
  });
});
