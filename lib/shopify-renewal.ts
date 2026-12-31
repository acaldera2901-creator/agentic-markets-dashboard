// Days of access kept after the billed period of a Shopify subscription, so a late
// renewal order never drops a paying customer to Free (lib/plan-grant explains why 4).
export const SHOPIFY_RENEWAL_GRACE_DAYS = 4;
