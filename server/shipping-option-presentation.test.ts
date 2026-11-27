import { describe, expect, it } from "vitest";
import { getShippingPresentation } from "../client/src/lib/shipping-option-presentation";

describe("apresentação das opções de entrega", () => {
  it("usa MOTO/CARRO e ícones específicos para entrega local", () => {
    expect(getShippingPresentation({ name: "ENTREGA LOCAL - MOTO", fixedType: "local" }, 0)).toMatchObject({
      title: "MOTO",
      deadline: "Receba Hoje",
      icon: "moto",
    });
    expect(getShippingPresentation({ name: "ENTREGA LOCAL - CARRO", fixedType: "local" }, 1)).toMatchObject({
      title: "CARRO",
      deadline: "Receba Amanhã",
      icon: "car",
    });
    expect(getShippingPresentation({ name: "ENTREGA LOCAL - MOTO", fixedType: "local" }, 5).deadline).toMatch(/^Previsão: \d{2}\/\d{2}$/);
  });

  it("limpa o nome técnico e preserva a transportadora principal", () => {
    expect(getShippingPresentation({ name: "SEDEX", company: "Correios", deliveryDays: 2 })).toMatchObject({ title: "SEDEX", deadline: "Previsão: até 2 dias úteis", icon: "carrier" });
    expect(getShippingPresentation({ name: ".PACKAGE CENTRALIZADO", company: "Jadlog", deliveryDays: 6 }).title).toBe("JADLOG");
    expect(getShippingPresentation({ name: "RODOVIÁRIO", company: "Buslog", deliveryDays: 2 }).title).toBe("BUSLOG");
    expect(getShippingPresentation({ name: "EXPRESS", company: "Loggi", deliveryDays: 4 }).title).toBe("LOGGI");
  });

  it("soma apenas a produção quando a entrega local tem zero dias", () => {
    expect(getShippingPresentation({ name: "Entrega Local - Moto", fixedType: "local", deliveryDays: 0 }, 5)).toMatchObject({
      deadline: expect.stringMatching(/^Previsão: \d{2}\/\d{2}$/),
      transportNote: "5d produção + entrega no mesmo dia",
    });
  });

  it("preserva zero explícito em vez de aplicar fallback de um dia", () => {
    expect(getShippingPresentation({ name: "Entrega Local - Carro", fixedType: "local", deliveryDays: 0 }, 0)).toMatchObject({
      deadline: "Receba Hoje",
      transportNote: "Entrega no mesmo dia",
    });
  });
});
