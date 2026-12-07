/** O item em edição substitui apenas seu próprio ID; inclusões acrescentam uma nova configuração. */
export function buildProductShippingPreviewItems<T extends { id?: string | number }>(
  cartItems: T[],
  currentItem: T,
  editingItemId?: string | number | null,
): T[] {
  const remaining = editingItemId == null
    ? cartItems
    : cartItems.filter(item => String(item.id) !== String(editingItemId));
  return [...remaining, currentItem];
}
