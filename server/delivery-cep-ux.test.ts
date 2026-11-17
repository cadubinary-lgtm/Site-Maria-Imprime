import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const productPath = resolve(process.cwd(), "client/src/pages/ecommerce/ProductDetail.tsx");
const cartPath = resolve(process.cwd(), "client/src/pages/ecommerce/CartPage.tsx");
const quickFieldsPath = resolve(process.cwd(), "client/src/components/checkout/DeliveryQuickFields.tsx");
const locationModalPath = resolve(process.cwd(), "client/src/components/checkout/DeliveryLocationModal.tsx");

describe("fluxo de CEP genérico e localização", () => {
  it("limpa o snapshot anterior ao trocar CEP ou iniciar GPS no produto", () => {
    const source = readFileSync(productPath, "utf8");
    expect(source).toContain("const clearDeliverySnapshot = () => {");
    expect(source).toContain("localStorage.removeItem(\"checkout_delivery_address\")");
    expect(source).toContain("clearDeliverySnapshot();\n                    if (value.length === 8)");
    expect(source).toContain("onLocationStart={clearDeliverySnapshot}");
    expect(source).toContain("setDeliveryNumber(address.number || \"\")");
    expect(source).toContain("reference: \"\"");
  });

  it("abre somente o mapa para CEP sem logradouro e o complemento apenas após confirmar", () => {
    const source = readFileSync(productPath, "utf8");
    expect(source).toContain("if (!d.logradouro) {");
    expect(source).toContain('setDestinationAddressInput("");');
    expect(source).toContain("setShowDestinationMap(true);");
    expect(source).toContain("setShowAddressModal(true);");
    expect(source).toContain("onConfirm={() => {");
    expect(source).toContain("const [mapNeedsConfirmation, setMapNeedsConfirmation] = useState(false);");
    expect(source).toContain("if (nextCep.length === 8 && !mapNeedsConfirmation)");
    expect(source).toContain("setMapNeedsConfirmation(false);");
  });

  it("aplica a mesma limpeza e fluxo genérico no carrinho", () => {
    const source = readFileSync(cartPath, "utf8");
    expect(source).toContain("const handleCartCepSearch = async (value: string)");
    expect(source).toContain("if (!hasDetailedStreet) {");
    expect(source).toContain("setShowDestinationMap(true);");
    expect(source).toContain("if (!nextCep || mapNeedsConfirmation) return;");
    expect(source).toContain("onLocationStart={clearDeliverySnapshot}");
    expect(source).toContain("persistCartDelivery(clean, address, address.number || \"\", \"\", coordinates)");
  });

  it("mantém o mapa genérico com busca vazia e orientação correta", () => {
    const quickFields = readFileSync(quickFieldsPath, "utf8");
    const modal = readFileSync(locationModalPath, "utf8");
    expect(quickFields).toContain("onLocationStart?: () => void;");
    expect(quickFields).toContain("onLocationStart?.();");
    expect(modal).toContain("Busque sua rua ou arraste o pino no mapa");
  });
});
