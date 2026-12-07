import { normalizeFreeShippingRules } from "@shared/free-shipping-rules";

type FreeShippingDisplayData = {
  freeShippingRules?: unknown;
  freeShippingLocalEnabled?: boolean | number | string | null;
  freeShippingCarrierEnabled?: boolean | number | string | null;
};

const isEnabled = (value: unknown) => value === true || value === 1 || value === "1" || value === "true";

export function ProductCardFooter({ product, acceptsCard }: { product: FreeShippingDisplayData; acceptsCard: boolean }) {
  const rules = normalizeFreeShippingRules(product.freeShippingRules);
  const showFreeShipping = isEnabled(product.freeShippingLocalEnabled ?? rules.localEnabled) || isEnabled(product.freeShippingCarrierEnabled ?? rules.carriersEnabled);

  return (
    <div data-free-shipping={showFreeShipping} className={`product-card-footer mt-auto flex min-h-[5.25rem] w-full flex-col items-center justify-end gap-2 pt-2 sm:min-h-12 sm:flex-row sm:items-center ${showFreeShipping ? "sm:justify-between" : "sm:justify-center"}`}>
      {showFreeShipping && (
        <img
          src="/manus-storage/public/product-free-shipping-badge-original_46516044.png"
          alt="Frete Grátis — confira as regras de entrega grátis para esse produto"
          className="product-card-free-shipping-badge h-7 w-auto max-w-full object-contain drop-shadow-sm sm:max-w-[calc(50%-0.25rem)]"
        />
      )}
      <span
        style={{ margin: 0, flexShrink: 0 }}
        className={`product-card-action mt-2 flex items-center justify-center rounded-full bg-pink-600 text-white shadow-sm transition-all hover:bg-pink-700 hover:shadow-md ${acceptsCard ? "mx-auto h-4 w-1/2 px-1 text-[9px]" : `w-full py-2.5 text-sm font-semibold ${showFreeShipping ? "sm:w-1/2" : ""}`}`}
      >
        Ver opções
      </span>
    </div>
  );
}
