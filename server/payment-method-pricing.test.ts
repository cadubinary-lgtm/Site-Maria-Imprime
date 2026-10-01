import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { calculateCardPriceFromBase } from "../client/src/lib/cardPricing";

const root = resolve(import.meta.dirname, "..");

describe("preços por forma de pagamento", () => {
  it("calcula cartão pela porcentagem global sobre a base Pix ou revendedor", () => {
    expect(calculateCardPriceFromBase(70, 10)).toBe(77);
    expect(calculateCardPriceFromBase(54, 10)).toBe(59.4);
  });

  it("remove os campos fixos de cartão do cadastro, edição e preço rápido", () => {
    const newProduct = readFileSync(resolve(root, "client/src/pages/admin/AdminNewProduct.tsx"), "utf8");
    const editProduct = readFileSync(resolve(root, "client/src/pages/admin/AdminProducts.tsx"), "utf8");
    const surchargeField = readFileSync(resolve(root, "client/src/components/products/GlobalCardSurchargeField.tsx"), "utf8");

    expect(newProduct).toContain("Preço via Pix (R$) *");
    expect(editProduct).toContain("Preço via Pix (R$)");
    expect(newProduct).toContain("Preço via Pix por m² (R$)");
    expect(newProduct).not.toContain("Preço via Cartão");
    expect(editProduct).not.toContain("Preço via Cartão");
    expect(editProduct).not.toContain("quickCardPrice");
    expect(newProduct).toContain("GlobalCardSurchargeField");
    expect(editProduct).toContain("GlobalCardSurchargeField");
    expect(surchargeField).toContain("Acréscimo Cartão (%)");
    expect(surchargeField).toContain("trpc.cardPricing.update.useMutation");
  });

  it("exibe as formas de pagamento e usa a porcentagem global no checkout", () => {
    const productDetail = readFileSync(resolve(root, "client/src/pages/ecommerce/ProductDetail.tsx"), "utf8");
    const checkout = readFileSync(resolve(root, "client/src/pages/ecommerce/CheckoutPage.tsx"), "utf8");
    const routers = readFileSync(resolve(root, "server/routers.ts"), "utf8");
    const db = readFileSync(resolve(root, "server/db.ts"), "utf8");
    const schema = readFileSync(resolve(root, "drizzle/schema.ts"), "utf8");

    expect(productDetail).toContain("no Pix");
    expect(productDetail).toContain("No cartão");
    expect(productDetail).toContain('const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<"pix" | "cartao">("pix");');
    expect(productDetail).toContain('priceAtCart: selectedUnitPrice');
    expect(productDetail).toContain('selectedPaymentMethod,');
    expect(productDetail).toContain("cardPriceAtCart: cardEffectivePrice");
    expect(productDetail).toContain('role="radiogroup" aria-label="Forma de pagamento"');
    expect(checkout).toContain('paymentMethod === "cartao"');
    expect(checkout).toContain("calculateCardPriceFromBase");
    expect(checkout).toContain('cartItems[0]?.selectedPaymentMethod === "cartao" ? "cartao" : "pix"');
    expect(routers).toContain('selectedPaymentMethod: z.enum(["pix", "cartao"]).optional().default("pix")');
    expect(db).toContain('selectedPaymentMethod?: "pix" | "cartao"');
    expect(schema).toContain('selectedPaymentMethod: varchar("selectedPaymentMethod", { length: 20 }).default("pix")');
    expect(routers).toContain('input.paymentMethod === "cartao_credito"');
    expect(routers).toContain("getGlobalCardFeePercentage");
    expect(routers).toContain("calculateCardPriceFromBase");
  });

  it("usa uma nomenclatura de cartão inclusiva em todos os fluxos visíveis", () => {
    const sources = [
      "client/src/components/products/PublicProductCard.tsx",
      "client/src/pages/ecommerce/ProductDetail.tsx",
      "client/src/pages/admin/AdminOSPrint.tsx",
      "client/src/pages/admin/AdminQuotationDetail.tsx",
      "client/src/pages/admin/AdminQuotationForm.tsx",
      "client/src/pages/admin/FinanceiroContasReceber.tsx",
      "client/src/pages/admin/FinanceiroContasRecebidas.tsx",
      "client/src/pages/admin/FinanceiroRelatorios.tsx",
      "client/src/pages/admin/MercadoPagoSettings.tsx",
      "client/src/pages/admin/NewOrders.tsx",
    ].map((path) => readFileSync(resolve(root, path), "utf8"));

    sources.forEach((source) => {
      expect(source).not.toContain("Cartão de Crédito");
      expect(source).not.toContain("Cartão Crédito");
    });
    expect(sources.join("\n")).toContain("Cartão de débito/crédito");
  });
});
