import { describe, expect, it } from "vitest";
import { resolveCartShippingOptions } from "../client/src/lib/cart-shipping-selection";

describe("seleção única do frete consolidado", () => {
  const quotes = [
    { id: "retirada", name: "Retirar na Loja", fixedType: "pickup", price: 0 },
    { id: "moto", name: "Entrega Local - Moto", fixedType: "local", price: 40 },
    { id: "carro", name: "Entrega Local - Carro", fixedType: "local", price: 70 },
    { id: "pac", name: "PAC", company: "Correios", price: 35 },
  ];

  it("seleciona Moto e oculta transportadoras quando o conjunto é elegível", () => {
    const result = resolveCartShippingOptions(quotes, {
      motoEligible: true,
      carEligible: true,
      hasLocalDelivery: true,
      motoReason: null,
      carReason: null,
    }, 2);
    expect(result.selected?.id).toBe("moto");
    expect(result.quotes.map((quote) => quote.id)).toEqual(["retirada", "moto", "carro"]);
  });

  it("seleciona Carro quando Moto deixa de caber", () => {
    const result = resolveCartShippingOptions(quotes, {
      motoEligible: false,
      carEligible: true,
      hasLocalDelivery: true,
      motoReason: "peso",
      carReason: null,
    }, 2);
    expect(result.selected?.id).toBe("carro");
    expect(result.quotes.map((quote) => quote.id)).toEqual(["retirada", "carro"]);
  });

  it("seleciona a transportadora mais econômica quando o Carro também não cabe", () => {
    const result = resolveCartShippingOptions(quotes, {
      motoEligible: false,
      carEligible: false,
      hasLocalDelivery: false,
      motoReason: "peso",
      carReason: "peso",
    }, 2);
    expect(result.selected?.id).toBe("pac");
    expect(result.quotes.map((quote) => quote.id)).toEqual(["retirada", "pac"]);
  });
});
