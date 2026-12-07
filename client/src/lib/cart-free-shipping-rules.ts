import { mergeFreeShippingRuleFields } from "@shared/free-shipping-rules";

export function getCartItemFreeShippingRules(item: any) {
  return mergeFreeShippingRuleFields(item?.freeShippingRules, {
    localEnabled: item?.freeShippingLocalEnabled,
    localRules: item?.freeShippingLocalRules,
    carrierEnabled: item?.freeShippingCarrierEnabled,
    carrierRules: item?.freeShippingCarrierRules,
  });
}
