import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const productPath = resolve(process.cwd(), "client/src/pages/ecommerce/ProductDetail.tsx");
const cartPath = resolve(process.cwd(), "client/src/pages/ecommerce/CartPage.tsx");
const quickFieldsPath = resolve(process.cwd(), "client/src/components/checkout/DeliveryQuickFields.tsx");
const locationModalPath = resolve(process.cwd(), "client/src/components/checkout/DeliveryLocationModal.tsx");
const addressModalPath = resolve(process.cwd(), "client/src/components/checkout/DeliveryAddressModal.tsx");
const cartShippingModalPath = resolve(process.cwd(), "client/src/components/CartShippingChangeModal.tsx");
const addressFormatterPath = resolve(process.cwd(), "client/src/lib/delivery-address.ts");

describe("fluxo de CEP genérico e localização", () => {
  it("limpa o snapshot anterior ao trocar CEP ou iniciar GPS no produto", () => {
    const source = readFileSync(productPath, "utf8");
    expect(source).toContain("const clearDeliverySnapshot = () => {");
    expect(source).toContain("localStorage.removeItem(\"checkout_delivery_address\")");
    expect(source).toContain("clearDeliverySnapshot();");
    expect(source).toContain("if (value.length === 8) setTimeout(() => { void handleCepSearch(value); }, 100);");
    expect(source).toContain("onLocationStart={clearDeliverySnapshot}");
    expect(source).toContain("setDeliveryNumber(address.number || \"\")");
    expect(source).toContain("reference: \"\"");
  });

  it("bloqueia a cotação e o erro enquanto o mapa aguarda confirmação", () => {
    const source = readFileSync(productPath, "utf8");
    expect(source).toContain("const [mapNeedsConfirmation, setMapNeedsConfirmation] = useState(false);");
    expect(source).toContain("if (mapNeedsConfirmation) return;");
    expect(source).toContain("{cepError && !mapNeedsConfirmation && (");
    expect(source).toContain("if (nextCep.length === 8 && !mapNeedsConfirmation)");
  });

  it("calcula CEP sem logradouro pela cidade e reabre a complementação", () => {
    const source = readFileSync(productPath, "utf8");
    expect(source).toContain("if (!d.logradouro) {");
    expect(source).toContain("setDestinationAddressInput([d.bairro, d.localidade, d.uf].filter(Boolean).join(\", \"));");
    expect(source).toContain("setShowDestinationMap(true);");
    expect(source).toContain("await doCalculateShipping(clean, quantity, undefined, cityLocation);");
    expect(source).toContain("setShowAddressModal(true);");
  });

  it("aplica a mesma trava e limpeza no carrinho", () => {
    const source = readFileSync(cartPath, "utf8");
    expect(source).toContain("const handleCartCepSearch = async (value: string)");
    expect(source).toContain("if (!hasDetailedStreet) {");
    expect(source).toContain("if (mapNeedsConfirmation) return;");
    expect(source).toContain("if (destinationCep.length !== 8)");
    expect(source).toContain("destinationLatitude: activeCoordinates?.latitude");
    expect(readFileSync(cartShippingModalPath, "utf8")).toContain("onUseLocation={handleUseLocation}");
    expect(source).toContain("setMapNeedsConfirmation(true);");
  });

  it("mantém o mapa genérico com busca vazia e orientação correta", () => {
    const quickFields = readFileSync(quickFieldsPath, "utf8");
    const modal = readFileSync(locationModalPath, "utf8");
    expect(quickFields).toContain("onLocationStart?: () => void;");
    expect(quickFields).toContain("onLocationStart?.();");
    expect(modal).toContain("Busque sua rua ou arraste o pino no mapa");
    expect(readFileSync(resolve(process.cwd(), "client/src/lib/reverse-geocoding.ts"), "utf8")).toContain('countrycodes: "br"');
    expect(readFileSync(resolve(process.cwd(), "client/src/components/checkout/DeliveryLocationMap.tsx"), "utf8")).toContain("lastReverseKeyRef.current = `${latitude.toFixed(6)}:${longitude.toFixed(6)}`;");
  });

  it("geocodifica o endereço cadastrado sem complemento ou número e usa cascata municipal", () => {
    const product = readFileSync(productPath, "utf8");
    const reverse = readFileSync(resolve(process.cwd(), "client/src/lib/reverse-geocoding.ts"), "utf8");
    expect(product).toContain("geocodeAddressCascade({");
    expect(product).toContain("street: customerProfile.addressStreet");
    expect(product).toContain("neighborhood: customerProfile.addressNeighborhood");
    expect(reverse).toContain("[street, neighborhood, city, state, \"Brasil\"]");
    expect(reverse).toContain("[neighborhood, city, state, \"Brasil\"]");
    expect(reverse).toContain("[city, state, \"Brasil\"]");
  });

  it("calcula frete ao abrir Opções de Entrega e mantém recálculo por configuração", () => {
    const product = readFileSync(productPath, "utf8");
    expect(product).toContain("if (!openSteps[deliveryStepIdx] || clean.length !== 8 || mapNeedsConfirmation || shippingCalculated) return;");
    expect(product).toContain("deliveryAutoCalculationRef.current = key;");
    expect(product).toContain("doCalculateShipping(clean, quantity, shippingQuotesRef.current)");
    expect(product).toContain("shippingConfigurationKey");
  });

  it("não rejeita a primeira cotação enquanto o UF do CEP ainda está sendo atualizado", () => {
    const product = readFileSync(productPath, "utf8");
    expect(product).toContain('destinationState: destinationState.trim().length === 2 ? destinationState : undefined');
    expect(product).toContain("setCepError(null);");
  });

  it("omite UF vazia nos recálculos do item editado e do Checkout", () => {
    const product = readFileSync(productPath, "utf8");
    const checkout = readFileSync(resolve(process.cwd(), "client/src/pages/ecommerce/CheckoutPage.tsx"), "utf8");
    expect(product).toContain("destinationState: combinedState.length === 2 ? combinedState : undefined");
    expect(product).toContain("destinationState: cartState.length === 2 ? cartState : undefined");
    expect(checkout).toContain("destinationState: normalizedState.length === 2 ? normalizedState : undefined");
  });

  it("não apaga Rua ou Bairro do endereço salvo quando o ViaCEP retorna campos vazios", () => {
    const checkout = readFileSync(resolve(process.cwd(), "client/src/pages/ecommerce/CheckoutPage.tsx"), "utf8");
    expect(checkout).toContain("if (data.logradouro?.trim()) setStreet(data.logradouro.trim());");
    expect(checkout).toContain("if (data.bairro?.trim()) setNeighborhood(data.bairro.trim());");
    expect(checkout).not.toContain('setStreet(data.logradouro || "");');
    expect(checkout).not.toContain('setNeighborhood(data.bairro || "");');
  });

  it("prioriza o snapshot completo do frete e usa o perfil como fallback no Checkout", () => {
    const checkout = readFileSync(resolve(process.cwd(), "client/src/pages/ecommerce/CheckoutPage.tsx"), "utf8");
    expect(checkout).toContain("saved.street || profile?.addressStreet");
    expect(checkout).toContain("saved.neighborhood || profile?.addressNeighborhood");
    expect(checkout).toContain("}, [customerProfile]);");
  });

  it("não bloqueia novas compras do cliente logado por snapshot antigo", () => {
    const product = readFileSync(productPath, "utf8");
    expect(product).toContain("const hydrate = async () => {");
    expect(product).toContain("geocodeAddressCascade({");
    expect(product).not.toContain("if (saved?.customerId === customerProfile.id) return;");
  });

  it("mantém a ordem responsiva dos campos e persiste o complemento", () => {
    const modal = readFileSync(addressModalPath, "utf8");
    const product = readFileSync(productPath, "utf8");
    const cartModal = readFileSync(cartShippingModalPath, "utf8");
    expect(modal).toContain("grid grid-cols-[minmax(0,2fr)_minmax(92px,1fr)]");
    expect(modal).toContain('id="delivery-address-complement" placeholder=""');
    expect(modal).toContain('id="delivery-address-reference" placeholder=""');
    expect(modal).toContain("sm:grid-cols-2");
    expect(product).toContain("const [deliveryComplement, setDeliveryComplement] = useState(\"\");");
    expect(product).toContain("complement: deliveryComplement");
    expect(product).toContain("addressComplement: deliveryComplement || undefined");
    expect(cartModal).toContain('complement: ""');
    expect(cartModal).toContain("complement={addressDetails.complement}");
  });

  it("exibe o complemento após o número e o repassa ao resumo", () => {
    const formatter = readFileSync(addressFormatterPath, "utf8");
    const product = readFileSync(productPath, "utf8");
    const cartModal = readFileSync(cartShippingModalPath, "utf8");
    const cartPage = readFileSync(cartPath, "utf8");
    const checkout = readFileSync(resolve(process.cwd(), "client/src/pages/ecommerce/CheckoutPage.tsx"), "utf8");
    expect(formatter).toContain("complement = \"\"");
    expect(formatter).toContain("${numero}${complemento ? `, ${complemento}` : \"\"}");
    expect(product).toContain("deliveryReference, deliveryComplement");
    expect(cartModal).toContain("addressDetails.reference, addressDetails.complement");
    expect(cartPage).toContain("const [deliveryComplement, setDeliveryComplement] = useState(\"\");");
    expect(cartPage).toContain("complement: previous.complement || \"\"");
    expect(checkout).toContain("saved.complement || profile?.addressComplement");
    expect(checkout).toContain("{street}, {number}{complement ? `, ${complement}` : \"\"}");
  });
});
