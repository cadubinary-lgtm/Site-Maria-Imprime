import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getEffectiveCartWeight } from "../client/src/lib/print-run-weight";
import { buildCartShippingRequest } from "../client/src/lib/cart-shipping-request";
import { getLocalMotoRestrictionReason, DEFAULT_LOCAL_MOTO_LIMITS } from "../client/src/lib/local-delivery-eligibility";
import { resolveCartShippingOptions } from "../client/src/lib/cart-shipping-selection";
import { getNextQuantityShippingWarning, getShippingRuleTooltip } from "../client/src/lib/shipping-category";
import { getCartShippingDisplayLabel } from "../client/src/lib/cart-delivery-summary";

const root = resolve(process.cwd());
const sidePanel = readFileSync(resolve(root, "client/src/components/CartSidePanel.tsx"), "utf8");
const shippingModal = readFileSync(resolve(root, "client/src/components/CartShippingChangeModal.tsx"), "utf8");
const quickFields = readFileSync(resolve(root, "client/src/components/checkout/DeliveryQuickFields.tsx"), "utf8");
const cartPage = readFileSync(resolve(root, "client/src/pages/ecommerce/CartPage.tsx"), "utf8");
const shippingSelector = readFileSync(resolve(root, "client/src/components/checkout/ShippingMethodSelector.tsx"), "utf8");
const checkout = readFileSync(resolve(root, "client/src/pages/ecommerce/CheckoutPage.tsx"), "utf8");
const cartRequest = readFileSync(resolve(root, "client/src/lib/cart-shipping-request.ts"), "utf8");
const db = readFileSync(resolve(root, "server/db.ts"), "utf8");
const customerAuth = readFileSync(resolve(root, "server/routers/customerAuth.ts"), "utf8");
const customerAuthContext = readFileSync(resolve(root, "client/src/contexts/CustomerAuthContext.tsx"), "utf8");
const sessionCleanup = readFileSync(resolve(root, "client/src/lib/sessionCleanup.ts"), "utf8");

describe("regras do carrinho lateral e frete único", () => {
  it("mantém o resumo do painel sem distância ou link de mapa", () => {
    expect(sidePanel).not.toContain("Distância estimada:");
    expect(sidePanel).not.toContain("Abrir mapa para marcar localização");
    expect(sidePanel).toContain("<span>Frete: {getCartShippingDisplayLabel");
    expect(sidePanel).toContain("Total no PIX");
  });

  it("não repete previsão ou entrega dentro dos detalhes dos itens do painel", () => {
    expect(sidePanel).not.toContain("forecastLabel={item.forecastLabel}");
    expect(sidePanel).not.toContain("shippingLabel={item.shippingLabel}");
    expect(sidePanel).not.toContain("shippingPrice={item.shippingPrice}");
    expect(sidePanel).toContain("{/* Especificações detalhadas — recolhidas por padrão */}");
  });

  it("mantém entrega consolidada no resumo da CartPage e só mostra previsão individual na retirada", () => {
    expect(cartPage).toContain("const isPickupShipping = /retirar|retirada|pickup/i.test");
    expect(cartPage).toContain("forecastLabel={isPickupShipping ? item.forecastLabel : undefined}");
    expect(cartPage).not.toContain("shippingLabel={item.shippingLabel}");
    expect(cartPage).not.toContain("shippingPrice={item.shippingPrice}");
  });

  it("posiciona Continuar comprando no resumo e dá respiro ao cabeçalho do painel", () => {
    expect(cartPage).not.toContain('onClick={() => setLocation("/catalogo")}\n            className="text-gray-600 text-sm"');
    expect(cartPage).toContain("rounded-full border-pink-200 text-pink-700");
    expect(sidePanel).toContain("mb-1.5 pr-1 flex items-center justify-between");
    expect(sidePanel).toContain("text-xs font-medium text-pink-600");
  });

  it("padroniza endereço, edição e peso nos contextos de troca de frete", () => {
    expect(shippingModal).toContain("firstItem?.deliveryAddress || address");
    expect(shippingModal).toContain("formatDeliveryAddressLabel");
    expect(shippingModal).toContain("Peso total considerado no frete");
    expect(shippingModal).toContain("Editar endereço de entrega");
    expect(shippingModal).toContain("destinationState.length === 2 ? destinationState : undefined");
    expect(quickFields).toContain("grid-cols-[1.45fr_1fr]");
    expect(quickFields).toContain("whitespace-normal text-center text-xs");
    expect(quickFields).not.toContain("truncate text-xs");
    expect(cartPage).toContain("CartShippingChangeModal");
    expect(cartPage).not.toContain("Distância estimada:");
  });

  it("persiste no modal a mesma modalidade e previsão exibidas nos cards", () => {
    expect(shippingModal).toContain("const productionDays = Math.max(...items.map");
    expect(shippingModal).toContain("const presentation = getShippingPresentation(selectedQuote, productionDays);");
    expect(shippingModal).toContain('shippingLabel: `${presentation.title}${presentation.deadline ? ` — ${presentation.deadline}` : ""}`');
  });

  it("prioriza o snapshot do carrinho e mantém o Checkout sincronizado", () => {
    const product = readFileSync(resolve(root, "client/src/pages/ecommerce/ProductDetail.tsx"), "utf8");
    expect(product).toContain('localStorage.setItem("cart_delivery_address"');
    expect(product).toContain("const savedDelivery = JSON.parse(localStorage.getItem(\"checkout_delivery_address\")");
    expect(shippingModal).toContain('localStorage.getItem("cart_delivery_address")');
    expect(shippingModal).toContain("profile?.addressStreet");
    expect(shippingModal).toContain('localStorage.setItem("checkout_delivery_address"');
    expect(shippingModal).toContain("DeliveryAddressModal");
    expect(shippingModal).toContain("const clearedDetails = { number: location.number || \"\", neighborhood: \"\", complement: \"\", reference: \"\" }");
    expect(shippingModal).toContain("setDetailsOpen(true)");
  });

  it("calcula itemCount pela quantidade total do carrinho", () => {
    expect(cartRequest).toContain("items.reduce((sum, item) => sum + Math.max(0, Number(item.quantity) || 0), 0)");
  });

  it("preserva a modalidade já escolhida quando um novo item entra no carrinho", () => {
    expect(db).toContain("SELECT shippingMethod, shippingPrice, shippingLabel");
    expect(db).toContain("shippingMethod = existingShipping.shippingMethod");
    expect(db).toContain("${shippingMethod}, ${shippingPrice}, ${shippingLabel}");
  });

  it("recalcula o preço da modalidade única também para transportadoras", () => {
    expect(sidePanel).toContain("const matchingQuote = quotes.find");
    expect(cartPage).toContain("const matchingQuote = quotes.find");
    expect(cartPage).toContain("matchingLabel === first.shippingLabel");
  });

  it("não cancela a recotação local enquanto updateShipping está pending", () => {
    expect(sidePanel).not.toContain("if (!isOpen || !hasShipping || updateShipping.isPending) return;");
    expect(sidePanel).toContain("}, [cartItems, firstItem, firstItem?.deliveryAddress, isOpen, itemCount, motoLimits]);");
    expect(sidePanel).not.toContain("if (!first || updateShipping.isPending)");
    expect(cartPage).toContain("}, [cartItems, itemCount, firstItem?.deliveryAddress, motoLimits, mapNeedsConfirmation]);");
  });

  it("usa o limite individual do produto ao recotar o painel lateral", () => {
    expect(sidePanel).toContain("...getLocalMotoItemLimits(item, motoLimits),");
    expect(sidePanel).not.toContain("maxWeightKg: Number(item.motoMaxWeightKg ?? motoLimits.maxWeightKg)");
  });

  it("usa uma única janela rolável no mobile sem alterar o layout desktop", () => {
    expect(sidePanel).toContain("overflow-x-hidden overflow-y-auto");
    expect(sidePanel).toContain("lg:overflow-hidden");
    expect(sidePanel).toContain("flex-none overflow-visible");
    expect(sidePanel).toContain("lg:min-h-0 lg:flex-1 lg:overflow-y-auto");
  });

  it("envia coordenadas salvas no CartPage, painel e modal antes da cotação", () => {
    expect(cartPage).toContain("resolveCartDeliveryCoordinates");
    expect(cartPage).toContain("destinationLatitude: activeCoordinates?.latitude");
    expect(sidePanel).toContain("resolveCartDeliveryCoordinates");
    expect(sidePanel).toContain("destinationLongitude: activeCoordinates?.longitude");
    expect(shippingModal).toContain("nextCoordinates ?? await resolveCartDeliveryCoordinates()");
    expect(cartPage).toContain("const activeCoordinates = coordinates ?? await resolveCartDeliveryCoordinates();");
  });

  it("seleciona Moto, depois Carro e só então a transportadora mais barata", () => {
    const quotes = [
      { id: "moto", name: "Entrega Local - Moto", fixedType: "local", price: 15 },
      { id: "carro", name: "Entrega Local - Carro", fixedType: "local", price: 35 },
      { id: "pac", name: "PAC", company: "Correios", price: 20.36 },
      { id: "buslog", name: "Rodoviário", company: "Buslog", price: 26.14 },
    ];
    const base = { hasLocalDelivery: true, motoReason: null, carReason: null };
    const motoSelection = resolveCartShippingOptions(quotes, { ...base, motoEligible: true, carEligible: true }, 0).selected;
    const carSelection = resolveCartShippingOptions(quotes, { ...base, motoEligible: false, carEligible: true }, 0).selected;
    expect(motoSelection?.id).toBe("moto");
    expect(motoSelection?.price).toBe(15);
    expect(carSelection?.id).toBe("carro");
    expect(carSelection?.price).toBe(35);
    expect(resolveCartShippingOptions(quotes, { ...base, motoEligible: false, carEligible: false, hasLocalDelivery: false }, 0).selected?.id).toBe("pac");
  });

  it("mantém o rótulo da modalidade independente do valor da cotação", () => {
    expect(getCartShippingDisplayLabel("local_moto", "Entrega Local - Moto — 0d transporte")).toBe("Moto");
    expect(getCartShippingDisplayLabel("local_car", "Entrega Local - Carro — 0d transporte")).toBe("Carro");
    expect(sidePanel).toContain("const selectedPrice = Number(selected.price ?? 0);");
    expect(sidePanel).toContain("setDisplayShipping({ method: selectedMethod, price: selectedPrice, label });");
  });

  it("normaliza a quantidade numérica nos botões do painel e da CartPage", () => {
    expect(sidePanel).toContain("Math.max(1, Number(item.quantity) - 1)");
    expect(sidePanel).toContain("Number(item.quantity) + 1");
    expect(cartPage).toContain("Math.max(1, Number(item.quantity) - 1)");
    expect(cartPage).toContain("Number(item.quantity) + 1");
  });

  it("prioriza a transportadora mais econômica quando o conjunto excede o Carro", () => {
    const product = readFileSync(resolve(root, "client/src/pages/ecommerce/ProductDetail.tsx"), "utf8");
    expect(product).toContain("const carrierQuotes = visible");
    expect(product).toContain(".sort((left: any, right: any) => Number(left.price ?? Infinity) - Number(right.price ?? Infinity))");
    expect(product).toContain("?? carrierQuotes[0]");
  });

  it("recalcula as medidas configuradas no ProductDetail antes do frete", () => {
    const product = readFileSync(resolve(root, "client/src/pages/ecommerce/ProductDetail.tsx"), "utf8");
    expect(product).toContain("height: baseH,");
    expect(product).toContain("width: baseW,");
    expect(product).toContain("As medidas digitadas são usadas apenas na regra local da MOTO/CARRO.");
    expect(product).toContain("shippingSummary.isPending ? shippingSummary.label : `${shippingModeLabel} — ${shippingSummary.label}`");
  });

  it("não alerta uma transição invertida de Transportadora para Carro", () => {
    expect(getNextQuantityShippingWarning([
      { id: 1, quantity: 1, shippingMethod: "buslog", shippingLabel: "BUSLOG", shippingWeight: 1 },
    ], 1, DEFAULT_LOCAL_MOTO_LIMITS)).toBeNull();
  });

  it("sincroniza no Checkout o frete atualizado pelo carrinho", () => {
    expect(checkout).toContain("lastSyncedCartShippingRef");
    expect(checkout).toContain("shippingSignature");
    expect(checkout).toContain("setSelectedFrete({");
  });

  it("não usa CEP ou endereço do item como fallback fantasma no modal", () => {
    expect(shippingModal).toContain('const initialCep = String(source.zipCode || "").replace(/\\D/g, "");');
    expect(shippingModal).toContain('const sourceBase = [source.street, source.city, source.state].filter(Boolean).join(", ");');
    expect(shippingModal).not.toContain('String(source.zipCode || firstItem?.cepDestino || "").replace');
    expect(shippingModal).not.toContain('|| String(firstItem?.deliveryAddress ?? "")');
    expect(shippingModal).toContain('setSelectedId(hasRealAddress ? (firstItem?.shippingMethod ?? null) : "retirada")');
    expect(shippingModal).toContain('Digite seu CEP ou use sua localização para calcular o frete.');
  });

  it("eleva os submodais para evitar conflito de foco e clique", () => {
    const locationModal = readFileSync(resolve(root, "client/src/components/checkout/DeliveryLocationModal.tsx"), "utf8");
    const addressModal = readFileSync(resolve(root, "client/src/components/checkout/DeliveryAddressModal.tsx"), "utf8");
    expect(locationModal).toContain('className="z-[100]');
    expect(addressModal).toContain('className="z-[100]');
    expect(shippingModal).toContain("onSave={() => {");
    expect(shippingModal).toContain("void calculateQuotes(cep, address, coordinates ?? undefined);");
  });

  it("permite a restauração automática da Moto quando a restrição deixa de existir", () => {
    expect(sidePanel).toContain("autoMotoFallbackRef.current");
    expect(sidePanel).toContain("!restrictionReason && currentIsCar");
  });

  it("bloqueia Moto quando a Tiragem 10.000 eleva o conjunto acima do limite", () => {
    const cardWeight = getEffectiveCartWeight({
      shippingWeight: 1,
      productWeight: 1,
      variationSnapshot: JSON.stringify([{ name: "Tiragem", value: "10.000", baseValue: "1.000" }]),
    });
    expect(cardWeight).toBe(10);

    const reason = getLocalMotoRestrictionReason({
      totalWeightKg: cardWeight + 0.5,
      dimensionsCm: [100, 100, 40],
      itemCount: 2,
      limits: { maxWeightKg: 10, maxCartItems: 99 },
      items: [
        { totalWeightKg: 0.5, dimensionsCm: [100, 100, 40], limits: { maxWeightKg: 10, maxCartItems: 99 } },
        { totalWeightKg: cardWeight, dimensionsCm: [30, 5, 40], limits: { maxWeightKg: 10, maxCartItems: 99 } },
      ],
    });
    expect(reason).toContain("10 kg");
  });

  it("soma peso e quantidade, mas usa a maior dimensão individual", () => {
    const request = buildCartShippingRequest([
      { quantity: 3, shippingWeight: 0.5, productWidth: 100, productHeight: 100, productLength: 40 },
    ], "28930000");
    expect(request.weight).toBe(1.5);
    expect(request.itemCount).toBe(3);
    expect(request.width).toBe(100);
    expect(request.height).toBe(100);
  });

  it("mantém Moto para duas lonas enroláveis sem somar dimensões nem validar altura", () => {
    const items = [
      {
        quantity: 1,
        calculationType: "m2",
        customDimensions: "1x5m",
        shippingWeight: 2.5,
        dimensionsCm: [100, 500, 0],
        dimensionsM: [1, 5],
        dimensionMode: "width-height",
        totalWeightKg: 2.5,
        limitsM: { maxWidthM: 1.5, maxHeightM: 1.5 },
        limits: { maxWeightKg: 5, maxWidthCm: 150, maxHeightCm: 150, maxCartItems: 5 },
      },
      {
        quantity: 1,
        calculationType: "m2",
        customDimensions: "1x4m",
        shippingWeight: 2,
        dimensionsCm: [100, 400, 0],
        dimensionsM: [1, 4],
        dimensionMode: "width-height",
        totalWeightKg: 2,
        limitsM: { maxWidthM: 1.5, maxHeightM: 1.5 },
        limits: { maxWeightKg: 5, maxWidthCm: 150, maxHeightCm: 150, maxCartItems: 5 },
      },
    ];
    expect(getLocalMotoRestrictionReason({
      totalWeightKg: 4.5,
      dimensionsCm: [100, 500, 0],
      limits: { maxWeightKg: 5, maxWidthCm: 150, maxHeightCm: 150, maxCartItems: 5 },
      items,
    })).toBeNull();
    const tooltip = getShippingRuleTooltip(items, "local_moto", "MOTO");
    expect(tooltip).toContain("Modalidade Moto");
    expect(tooltip).toContain("4,50 kg");
    expect(tooltip).not.toContain("30 × 10 cm");
  });

  it("não exibe dimensão padrão quando o carrinho não tem medida variável", () => {
    const tooltip = getShippingRuleTooltip([
      { quantity: 1, calculationType: "unidade", shippingWeight: 1, productWidth: 30, productHeight: 10 },
    ], "local_moto", "MOTO");
    expect(tooltip).not.toContain("30 × 10 cm");
  });

  it("mantém dimensões administrativas no request das transportadoras", () => {
    const request = buildCartShippingRequest([
      { quantity: 3, customDimensions: "1x15m", shippingWeight: 7.5, productWidth: 30, productHeight: 5, productLength: 40 },
    ], "28930000");
    expect(request.weight).toBe(22.5);
    expect(request.width).toBe(30);
    expect(request.height).toBe(5);
    expect(request.length).toBe(40);
  });

  it("mantém transportadora visível quando Moto e Carro deixam de ser elegíveis", () => {
    const result = resolveCartShippingOptions([
      { id: "retirada", name: "Retirar na Loja", fixedType: "pickup", price: 0 },
      { id: "moto", name: "Entrega Local - Moto", fixedType: "local", price: 15 },
      { id: "carro", name: "Entrega Local - Carro", fixedType: "local", price: 35 },
      { id: "pac", name: "PAC", company: "Correios", price: 20 },
    ], {
      motoEligible: false,
      carEligible: false,
      hasLocalDelivery: false,
      motoReason: "peso",
      carReason: "peso",
    }, 1);
    expect(result.quotes.map((quote) => quote.id)).toContain("pac");
    expect(result.selected?.id).toBe("pac");
  });

  it("mantém a mesma regra de rolo no seletor de frete do Checkout", () => {
    expect(shippingSelector).toContain("parseCustomDimensionsM(item.customDimensions)");
    expect(shippingSelector).toContain("dimensionMode: getLocalMotoDimensionMode(item.calculationType)");
    expect(shippingSelector).toContain("...getLocalMotoItemLimits(item, motoLimits)");
  });

  it("mescla carrinho visitante no login e invalida contador e itens no cliente", () => {
    expect(customerAuth).toContain("mergeGuestCartIntoCustomer");
    expect(customerAuth).toContain('res.clearCookie("cart_session", { path: "/" })');
    expect(customerAuthContext).toContain("utils.cart.getItems.invalidate()");
    expect(customerAuthContext).toContain("utils.cart.getCount.invalidate()");
  });

  it("isola snapshots de endereço entre logout e visitante", () => {
    expect(sessionCleanup).toContain('"cart_delivery_address"');
    expect(sessionCleanup).toContain('"checkout_delivery_address"');
    expect(sessionCleanup).toContain('"checkout_cep"');
    expect(sessionCleanup).toContain("clearCustomerDeliverySnapshots");
    expect(sessionCleanup).toContain("const baseSnapshots = [");
    expect(sessionCleanup).toContain('if (belongsToCustomer) window.localStorage.removeItem("checkout_cep")');
    expect(customerAuthContext).toContain("clearCustomerDeliverySnapshots(previousCustomerId)");
    expect(cartPage).toContain("clearDeliverySnapshots();");
    expect(cartPage).toContain('localStorage.removeItem("cart_delivery_address")');
    expect(shippingModal).toContain("saved.customerId");
    expect(shippingModal).toContain("anonymousSnapshotWhileLogged");
  });
});
