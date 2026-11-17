import { getEffectiveCartWeight } from "@/lib/print-run-weight";
import { parseCustomDimensionsCm } from "@/lib/local-delivery-eligibility";

type CartShippingItem = {
  quantity: number;
  customDimensions?: string | null;
  productWeight?: number | string | null;
  shippingWeight?: number | string | null;
  productWidth?: number | string | null;
  productHeight?: number | string | null;
  productLength?: number | string | null;
};

/** Monta o pacote usado pela rota OSRM/fallback quando o frete é recalculado no carrinho. */
export function buildCartShippingRequest(items: CartShippingItem[], destinationCep: string, destinationAddress?: string | null) {
  const weight = items.reduce((sum, item) => sum + getEffectiveCartWeight(item) * item.quantity, 0);
  const width = Math.max(...items.map((item) => parseCustomDimensionsCm(item.customDimensions)?.[0] ?? Number(item.productWidth ?? 0)), 30);
  const height = Math.max(...items.map((item) => parseCustomDimensionsCm(item.customDimensions)?.[1] ?? Number(item.productHeight ?? 0)), 5);
  const length = Math.max(...items.map((item) => Number(item.productLength ?? 0)), 40);
  return {
    destinationCep: destinationCep.replace(/\D/g, ""),
    destinationAddress: destinationAddress?.trim() || undefined,
    weight,
    width,
    height,
    length,
    itemCount: items.reduce((sum, item) => sum + Math.max(0, Number(item.quantity) || 0), 0),
  };
}
