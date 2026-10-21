import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const fieldSource = readFileSync(resolve(root, "client/src/components/products/GlobalCardSurchargeField.tsx"), "utf8");
const newProductSource = readFileSync(resolve(root, "client/src/pages/admin/AdminNewProduct.tsx"), "utf8");
const productsSource = readFileSync(resolve(root, "client/src/pages/admin/AdminProducts.tsx"), "utf8");

describe("Acréscimo Cartão global", () => {
  it("permite editar uma única taxa global e salvar somente por Enter", () => {
    expect(fieldSource).toContain("Acréscimo Cartão (%)");
    expect(fieldSource).toContain('inputMode="decimal"');
    expect(fieldSource).toContain("trpc.cardPricing.update.useMutation");
    expect(fieldSource).toContain("utils.cardPricing.getAdmin.invalidate()");
    expect(fieldSource).toContain("utils.cardPricing.getPublic.invalidate()");
    expect(fieldSource).toContain("setPercentage(String(cardPricing.cardFeePercentage ?? 0).replace(\".\", \",\"))");
    expect(fieldSource).toContain('event.key === "Enter"');
    expect(fieldSource).not.toContain("Salvar acréscimo");
    expect(fieldSource).not.toContain("Aplicado sobre o preço Pix ou de revenda.");
    expect(fieldSource).not.toContain("border-pink");
    expect(fieldSource).not.toContain("bg-pink");
    expect(fieldSource).toContain('className="bg-white"');
  });

  it("usa o mesmo campo editável em novo produto, edição e preço rápido", () => {
    expect(newProductSource).toContain('id="create-card-surcharge"');
    expect(newProductSource).toContain('id="create-card-surcharge-measure"');
    expect(newProductSource).toContain('initialPercentage={18}');
    expect(newProductSource).toContain('initialPercentage={18} />');
    expect(productsSource).toContain('id="edit-card-surcharge"');
    expect(productsSource).toContain('id="edit-card-surcharge-measure"');
    expect(productsSource).toContain('id={`quick-card-surcharge-${product.id}`}');
  });

  it("permite um valor inicial específico sem alterar a lógica editável", () => {
    expect(fieldSource).toContain("initialPercentage?: number");
    expect(fieldSource).toContain("if (initialPercentage !== undefined)");
    expect(fieldSource).toContain("onChange={(event) => setPercentage(event.target.value)}");
    expect(fieldSource).toContain("disabled={isLoading || updateCardPricingMutation.isPending}");
  });
});
