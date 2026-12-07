from pathlib import Path
p=Path('client/src/components/CartSidePanel.tsx')
s=p.read_text().replace('    weightKg: totalShippingWeightKg,\n    distanceKm: routeDistanceKm,','    weightKg: buildCartShippingRequest(cartItems, String(firstItem?.cepDestino ?? ""), firstItem?.deliveryAddress).weight,\n    distanceKm: routeDistanceKm,',1)
p.write_text(s)

p=Path('client/src/pages/ecommerce/ProductDetail.tsx')
s=p.read_text()
old='''  const cardEffectivePrice = calculateCardPriceFromBase(effectivePrice, Number(cardPricing?.cardFeePercentage ?? 0));
  const cardSubtotal = cardEffectivePrice * quantity;
  const cardTotal = getOrderTotal(cardSubtotal, fretePrice);
  // A forma de pagamento é escolhida somente no Checkout. O item entra no
  // carrinho sempre com a base Pix/preço padrão, sem misturar condições entre
  // produtos adicionados em momentos diferentes.
  const selectedUnitPrice = effectivePrice;
  const subtotal = selectedUnitPrice * quantity;
  const total = getOrderTotal(subtotal, fretePrice);

'''
assert old in s
s=s.replace(old,'',1)
needle='''  const fretePrice = shippingSummary.amount;
'''
insert=needle+'''  const cardEffectivePrice = calculateCardPriceFromBase(effectivePrice, Number(cardPricing?.cardFeePercentage ?? 0));
  const cardSubtotal = cardEffectivePrice * quantity;
  const cardTotal = getOrderTotal(cardSubtotal, fretePrice);
  // A forma de pagamento é escolhida somente no Checkout. O item entra no
  // carrinho sempre com a base Pix/preço padrão, sem misturar condições entre
  // produtos adicionados em momentos diferentes.
  const selectedUnitPrice = effectivePrice;
  const subtotal = selectedUnitPrice * quantity;
  const total = getOrderTotal(subtotal, fretePrice);
'''
assert needle in s
s=s.replace(needle,insert,1)
p.write_text(s)
