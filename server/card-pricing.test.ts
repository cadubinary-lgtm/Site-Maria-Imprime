import { describe, expect, it } from "vitest";
import { calculateCardPriceFromBase } from "./card-pricing";

describe("cálculo global do cartão", () => {
  it("aplica a porcentagem sobre a base Pix ou revendedor", () => {
    expect(calculateCardPriceFromBase(100, 10)).toBe(110);
    expect(calculateCardPriceFromBase(87.35, 6.5)).toBe(93.03);
  });

  it("arredonda para centavos e não permite taxa/base negativos", () => {
    expect(calculateCardPriceFromBase(10.005, 0)).toBe(10.01);
    expect(calculateCardPriceFromBase(-50, 20)).toBe(0);
    expect(calculateCardPriceFromBase(100, -10)).toBe(100);
  });
});
