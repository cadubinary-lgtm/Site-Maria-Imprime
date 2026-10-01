import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const fieldSource = readFileSync(resolve(root, "client/src/components/products/GlobalCardSurchargeField.tsx"), "utf8");
const newProductSource = readFileSync(resolve(root, "client/src/pages/admin/AdminNewProduct.tsx"), "utf8");
const productsSource = readFileSync(resolve(root, "client/src/pages/admin/AdminProducts.tsx"), "utf8");

describe("Acréscimo Cartão global", () => {
  it("permite editar e salvar uma única taxa global", () => {
    expect(fieldSource).toContain("Acréscimo Cartão (%)");
    expect(fieldSource).toContain('inputMode="decimal"');
    expect(fieldSource).toContain("trpc.cardPricing.update.useMutation");
    expect(fieldSource).toContain("utils.cardPricing.getAdmin.invalidate()");
    expect(fieldSource).toContain("utils.cardPricing.getPublic.invalidate()");
    expect(fieldSource).toContain("Acréscimo do cartão atualizado");
  });

  it("usa o mesmo campo editável em novo produto, edição e preço rápido", () => {
    expect(newProductSource).toContain('id="create-card-surcharge"');
    expect(newProductSource).toContain('id="create-card-surcharge-measure"');
    expect(productsSource).toContain('id="edit-card-surcharge"');
    expect(productsSource).toContain('id="edit-card-surcharge-measure"');
    expect(productsSource).toContain('id={`quick-card-surcharge-${product.id}`}');
  });
});
