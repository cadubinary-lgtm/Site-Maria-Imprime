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

/** Dimensões de uma unidade/item, respeitando medidas personalizadas em metros. */
export function getCartItemDimensionsCm(item: CartShippingItem): [number, number, number] {
  const custom = parseCustomDimensionsCm(item.customDimensions);
  return [
    custom?.[0] ?? Number(item.productWidth ?? 0),
    custom?.[1] ?? Number(item.productHeight ?? 0),
    Number(item.productLength ?? 0),
  ];
}

/** Dimensões administrativas usadas exclusivamente por transportadoras nacionais. */
function getCarrierItemDimensionsCm(item: CartShippingItem): [number, number, number] {
  return [
    Number(item.productWidth ?? 0),
    Number(item.productHeight ?? 0),
    Number(item.productLength ?? 0),
  ];
}

/** Monta o pacote usado pela rota OSRM/fallback quando o frete é recalculado no carrinho. */
export function buildCartShippingRequest(items: CartShippingItem[], destinationCep: string, destinationAddress?: string | null) {
  const weight = items.reduce((sum, item) => sum + getEffectiveCartWeight(item) * item.quantity, 0);
  // Medidas personalizadas em metros pertencem à elegibilidade local. Para
  // Correios/Jadlog/Buslog, usar somente as dimensões administrativas do produto.
  const dimensions = items.map(getCarrierItemDimensionsCm);
  // O carrinho é transportado como conjunto: soma-se o peso, mas não se empilham
  // largura/altura de lonas ou banners. Cada limite compara a maior peça individual.
  const width = Math.max(...dimensions.map(([itemWidth]) => itemWidth), 30);
  const height = Math.max(...dimensions.map(([, itemHeight]) => itemHeight), 5);
  const length = Math.max(...dimensions.map(([, , itemLength]) => itemLength), 40);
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
