import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { formatDeliveryAddressLabel } from "../client/src/lib/delivery-address";

const projectRoot = resolve(import.meta.dirname, "..");

function readSource(relativePath: string) {
  return readFileSync(resolve(projectRoot, relativePath), "utf8");
}

describe("modal de complemento do endereço", () => {
  it("exibe Bairro, número e referência na faixa verde", () => {
    expect(formatDeliveryAddressLabel("Rua Campos Sales, Arraial do Cabo, RJ", "Centro", "223", "praça guarany"))
      .toBe("Rua Campos Sales, 223 - Centro, Arraial do Cabo/RJ — Ref: praça guarany");
  });

  it("não duplica o Bairro quando ele já está no endereço base", () => {
    expect(formatDeliveryAddressLabel("Rua Campos Sales, Centro, Arraial do Cabo, RJ", "Centro", "223", ""))
      .toBe("Rua Campos Sales, 223 - Centro, Arraial do Cabo/RJ");
  });

  it("remove número e bairro repetidos vindos do texto de origem", () => {
    expect(formatDeliveryAddressLabel("Avenida Getúlio Vargas, 19, centro, 19, Arraial do Cabo, Rio de Janeiro", "Centro", "19", ""))
      .toBe("Avenida Getúlio Vargas, 19 - Centro, Arraial do Cabo/RJ");
    expect(formatDeliveryAddressLabel("Avenida Vereador Antônio Ferreira dos Santos, 651, Braga, Braga — Cabo Frio/RJ", "Braga", "651", ""))
      .toBe("Avenida Vereador Antônio Ferreira dos Santos, 651 - Braga, Cabo Frio/RJ");
  });

  it("submete o mesmo salvamento ao pressionar Enter", () => {
    const source = readSource("client/src/components/checkout/DeliveryAddressModal.tsx");
    expect(source).toContain("<form onSubmit={(event) => { event.preventDefault(); onSave(); }}>");
    expect(source).toContain('<Button type="submit"');
  });

  it("persiste o Bairro ao salvar no produto e no carrinho", () => {
    expect(readSource("client/src/pages/ecommerce/ProductDetail.tsx")).toContain("neighborhood: deliveryNeighborhood.trim()");
    expect(readSource("client/src/pages/ecommerce/CartPage.tsx")).toContain("deliveryNeighborhood.trim()");
  });

  it("propaga o Bairro digitado para o Checkout e para a O.S.", () => {
    const checkout = readSource("client/src/pages/ecommerce/CheckoutPage.tsx");
    const orderPrint = readSource("client/src/pages/admin/AdminOSPrint.tsx");
    expect(checkout).toContain("if (saved.neighborhood) setNeighborhood(saved.neighborhood);");
    expect(checkout).toContain("deliveryNeighborhood: neighborhood");
    expect(orderPrint).toContain("o.deliveryNeighborhood");
  });

  it("oferece edição rápida do endereço salvo no produto e no carrinho", () => {
    for (const relativePath of [
      "client/src/pages/ecommerce/ProductDetail.tsx",
      "client/src/pages/ecommerce/CartPage.tsx",
    ]) {
      const source = readSource(relativePath);
      expect(source).toContain('aria-label="Editar endereço de entrega"');
      expect(source).toContain("onClick={() => setShowAddressModal(true)}");
    }
  });
});
