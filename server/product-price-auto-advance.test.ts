import { describe, expect, it, vi } from "vitest";
import { PRODUCT_PRICE_AUTO_ADVANCE_MS, scheduleProductPriceAutoAdvance } from "../client/src/lib/product-price-auto-advance";

describe("edição dos preços do Novo Produto", () => {
  it("não remove o foco após uma pausa na digitação", () => {
    vi.useFakeTimers();
    const field = { blur: vi.fn() };

    scheduleProductPriceAutoAdvance(field);
    vi.advanceTimersByTime(10_000);

    expect(PRODUCT_PRICE_AUTO_ADVANCE_MS).toBe(0);
    expect(field.blur).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("cancela qualquer temporizador legado sem alterar o foco", () => {
    vi.useFakeTimers();
    const legacyTimer = vi.fn();
    const field = { blur: vi.fn(), __productPriceAutoAdvanceTimer: legacyTimer as unknown as ReturnType<typeof setTimeout> };

    scheduleProductPriceAutoAdvance(field);

    expect(legacyTimer).not.toHaveBeenCalled();
    expect(field.blur).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});
