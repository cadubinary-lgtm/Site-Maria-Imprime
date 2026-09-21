/**
 * Mantido como constante de compatibilidade para os componentes legados.
 * A edição não deve avançar apenas porque o usuário pausou a digitação.
 */
export const PRODUCT_PRICE_AUTO_ADVANCE_MS = 0;

export type ProductPriceAutoAdvanceTarget = {
  blur: () => void;
  __productPriceAutoAdvanceTimer?: ReturnType<typeof globalThis.setTimeout>;
};

/**
 * O foco permanece no campo até o usuário sair dele voluntariamente.
 * A formatação existente continua sendo executada pelos handlers onBlur;
 * Tab, Enter e clique seguem funcionando com o comportamento nativo do formulário.
 */
export function scheduleProductPriceAutoAdvance(target: ProductPriceAutoAdvanceTarget) {
  if (target.__productPriceAutoAdvanceTimer) {
    globalThis.clearTimeout(target.__productPriceAutoAdvanceTimer);
    target.__productPriceAutoAdvanceTimer = undefined;
  }
}
