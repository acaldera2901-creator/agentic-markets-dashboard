import { describe, expect, it } from "vitest";
import { canonicalLanding, normalizePromoter, proCheckoutHref } from "./promoter-landing";

describe("#PROMOTER-LANDING-1230", () => {
  it("accepts a slug, lowercases it, refuses anything else", () => {
    expect(normalizePromoter("MGID")).toBe("mgid");
    expect(normalizePromoter("promo-2")).toBe("promo-2");
    for (const bad of ["", "a", "-x", "a b", "a/b", "<x>", "é1", "x".repeat(41)]) expect(normalizePromoter(bad)).toBeNull();
  });

  it("names the promoter on a bare link and keeps what the network appended", () => {
    expect(canonicalLanding("mgid", "mgid", {})).toBe("/start/mgid?utm_source=mgid&utm_medium=promoter");
    const url = new URL(canonicalLanding("MGID", "mgid", { utm_source: "other", utm_medium: "cpm", click_id: "c 1", utm_content: ["w1", "w2"] })!, "https://x.test");
    expect(url.pathname).toBe("/start/mgid");
    expect(Object.fromEntries(url.searchParams)).toEqual({ utm_source: "mgid", utm_medium: "cpm", click_id: "c 1", utm_content: "w1" });
  });

  it("is stable: the rewritten URL is not rewritten again", () => {
    const url = new URL(canonicalLanding("mgid", "mgid", { utm_campaign: "jan" })!, "https://x.test");
    expect(canonicalLanding("mgid", "mgid", Object.fromEntries(url.searchParams))).toBeNull();
  });

  it("the button carries the source to registration and checkout, and only known keys", () => {
    const url = new URL(proCheckoutHref("mgid", { utm_medium: "promoter", utm_campaign: "jan", ref: "CODE1", goto: "free", evil: "1" }), "https://x.test");
    expect(url.pathname).toBe("/plans");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      ref: "CODE1", utm_source: "mgid", utm_medium: "promoter", utm_campaign: "jan", auth: "register", goto: "plans:premium",
    });
  });
});
