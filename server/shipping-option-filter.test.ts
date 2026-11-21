import { describe, expect, it } from "vitest";
import { filterShippingOptions } from "../client/src/lib/shipping-option-filter";

describe("filtro comercial de opções de frete", () => {
  it("mantém retirada, locais, PAC, SEDEX e apenas a transportadora privada mais rápida", () => {
    const options = [
      { id: "local-carro", name: "ENTREGA LOCAL - CARRO", company: "", price: 35, deliveryDays: 0, fixedType: "local" },
      { id: "jadlog-slow", name: "PACKAGE", company: "Jadlog", price: 12, deliveryDays: 6 },
      { id: "pac", name: "PAC", company: "Correios", price: 19, deliveryDays: 5 },
      { id: "buslog-fast", name: "Rodoviário", company: "Buslog", price: 25, deliveryDays: 2 },
      { id: "local-moto", name: "ENTREGA LOCAL - MOTO", company: "", price: 15, deliveryDays: 0, fixedType: "local" },
      { id: "sedex", name: "SEDEX", company: "Correios", price: 24, deliveryDays: 2 },
      { id: "retirada", name: "Retirar na Loja", company: "", price: 0, deliveryDays: 0, fixedType: "pickup" },
      { id: "private-tie-cheaper", name: "Express", company: "Loggi", price: 20, deliveryDays: 2 },
    ];

    expect(filterShippingOptions(options).map((option) => option.id)).toEqual([
      "local-carro",
      "pac",
      "local-moto",
      "sedex",
      "retirada",
      "private-tie-cheaper",
    ]);
  });

  it("usa o menor preço quando transportadoras privadas empatam no prazo", () => {
    const options = [
      { id: "expensive", name: "Express", company: "Loggi", price: 30, deliveryDays: 2 },
      { id: "cheaper", name: "Express", company: "Jadlog", price: 20, deliveryDays: 2 },
      { id: "slow", name: "Package", company: "Buslog", price: 10, deliveryDays: 5 },
    ];

    expect(filterShippingOptions(options).map((option) => option.id)).toEqual(["cheaper"]);
  });

  it("prioriza somente retirada e modalidades locais quando há entrega local elegível", () => {
    const options = [
      { id: "local-moto", name: "ENTREGA LOCAL - MOTO", company: "", fixedType: "local" },
      { id: "local-carro", name: "ENTREGA LOCAL - CARRO", company: "", fixedType: "local" },
      { id: "pac", name: "PAC", company: "Correios" },
      { id: "retirada", name: "Retirar na Loja", company: "", fixedType: "pickup" },
    ];
    expect(filterShippingOptions(options, true).map((option) => option.id)).toEqual([
      "local-moto",
      "local-carro",
      "retirada",
    ]);
  });
});
