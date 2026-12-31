// #DISDETTA-1230 — a paying subscriber must never drop to Free between two charges.
import { describe, expect, it } from "vitest";
import { computeShopifySubscriptionGrant } from "./plan-grant";
import { resolveFlow } from "./crm";
import { billingKindOf } from "./billing-kind";

const DAY = 86_400_000;
type State = { plan: string; source: string | null; expiry: string | null };
const pay = (s: State, nowISO: string, period: "monthly" | "annual" = "monthly"): State => {
  const g = computeShopifySubscriptionGrant({
    currentPlan: s.plan, currentSource: s.source, currentExpiryISO: s.expiry, purchasedPlan: "premium", period, nowISO,
  });
  return { plan: g.plan, source: "shopify", expiry: g.expiryISO };
};
const FREE: State = { plan: "free", source: null, expiry: null };

describe("Shopify subscription renewals", () => {
  it("covers every month of a year, billed on the 31st and 20 h late, without piling up grace", () => {
    const charges = ["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30", "2027-05-31", "2027-06-30",
      "2027-07-31", "2027-08-31", "2027-09-30", "2027-10-31", "2027-11-30", "2027-12-31"];
    let s = pay(FREE, `${charges[0]}T03:00:00.000Z`);
    for (const day of charges.slice(1)) {
      const order = `${day}T23:00:00.000Z`;
      expect(Date.parse(s.expiry!), `gap before ${day}`).toBeGreaterThan(Date.parse(order));
      s = pay(s, order);
      expect(Date.parse(s.expiry!) - Date.parse(order)).toBeLessThanOrEqual(35 * DAY);
    }
  });
  it("annual: extends by a calendar year, leap day included", () => {
    expect(pay(FREE, "2028-02-29T10:00:00.000Z", "annual").expiry).toBe("2029-03-04T10:00:00.000Z");
  });
  it("renewal after the plan lapsed (retried card) restarts from the payment", () => {
    const s = pay({ plan: "free", source: "shopify", expiry: "2027-01-05T00:00:00.000Z" }, "2027-01-15T00:00:00.000Z");
    expect(s.expiry).toBe("2027-02-19T00:00:00.000Z");
  });
  it("keeps a longer residual from another rail", () => {
    const s = pay({ plan: "premium", source: "referral", expiry: "2027-01-31T00:00:00.000Z" }, "2027-01-11T00:00:00.000Z");
    expect(s.expiry).toBe("2027-03-02T00:00:00.000Z");
  });
});

it("retention emails count days to the charge, not to the end of the grace", () => {
  const p = { identifier: "a@b.com", plan: "premium", language: "en", created_at: "2026-01-01T00:00:00Z",
    activated_at: "2026-01-01T00:00:00Z", plan_expires_at: "2027-01-12T00:00:00Z" };
  expect(resolveFlow({ ...p, plan_source: "shopify" }, "2027-01-01T00:00:00Z")).toEqual({ flow: "retention", dayInFlow: 7 });
  expect(resolveFlow({ ...p, plan_source: "paygate" }, "2027-01-01T00:00:00Z")).toEqual({ flow: "retention", dayInFlow: 11 });
});

it("billing kind", () => {
  expect(billingKindOf("premium", "shopify")).toBe("card_subscription");
  expect(billingKindOf("free", "shopify")).toBe("card_subscription");
  expect(billingKindOf("premium", "paygate")).toBe("one_time");
  expect(billingKindOf("premium", "shopify_oneoff")).toBe("one_time");
  expect(billingKindOf("free", "paygate")).toBeNull();
  expect(billingKindOf("premium", "referral")).toBeNull();
});
