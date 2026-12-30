// #DISDETTA-1230 — what the user can DO about the next charge, derived from
// profiles.plan_source. Kept out of the components so the API decides once.
//   card_subscription: a Shopify subscription contract exists → manage/cancel there.
//     Reported even when the plan has lapsed: Shopify keeps retrying a failed card,
//     so an ex-subscriber must still be able to reach the cancel page.
//   one_time: crypto/PayPal/30-day SKU → nothing will ever be charged again.
//   null: nothing to say (free, gift, manual).
export type BillingKind = "card_subscription" | "one_time" | null;

const ONE_TIME_SOURCES = new Set(["paygate", "paypal", "crypto", "shopify_oneoff"]);

export function billingKindOf(plan: string | null | undefined, planSource: string | null | undefined): BillingKind {
  const source = (planSource ?? "").trim().toLowerCase();
  if (source === "shopify") return "card_subscription";
  if ((plan === "base" || plan === "premium") && ONE_TIME_SOURCES.has(source)) return "one_time";
  return null;
}

// Customer accounts URL of the store (Shopify Admin → Customer accounts → URL,
// read on 2026-12-30). Public. The "Subscriptions" menu item there opens the
// Shopify Subscriptions management page.
export const SHOPIFY_ACCOUNT_URL = "https://shopify.com/106467524945/account";
