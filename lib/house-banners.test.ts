// #XMAS-BANNER-1211 — il banner di Natale (Pro −50% sul primo pagamento) prende
// il posto del PRIMO creativo desk-feed (feed-best-bets) solo per anon/free, solo
// a promo viva e mai dopo la data cotta nei pixel (31/12/2026 23:59 UTC).
// Promo spenta o scaduta → la lista torna identica a prima. Creativo EN per tutti.
import { describe, it, expect, afterEach } from "vitest";
import { campaignsFor, HOUSE_CAMPAIGNS } from "./house-banners";

const XMAS = "feed-xmas-pro50";
const REPLACED = "feed-best-bets";
const BAKED_END = Date.parse("2026-12-31T23:59:00Z");
const DURING = Date.parse("2026-12-15T12:00:00Z");

const promoOn = (deadline = "2026-12-31T23:59:00Z") => {
  process.env.NEXT_PUBLIC_LAUNCH_PROMO_ENABLED = "true";
  process.env.NEXT_PUBLIC_LAUNCH_PROMO_DEADLINE = deadline;
};

afterEach(() => {
  delete process.env.NEXT_PUBLIC_LAUNCH_PROMO_ENABLED;
  delete process.env.NEXT_PUBLIC_LAUNCH_PROMO_DEADLINE;
});

const ids = (audience: Parameters<typeof campaignsFor>[1], opts?: Parameters<typeof campaignsFor>[2]) =>
  campaignsFor("desk-feed", audience, opts).map((c) => c.id);

describe("Xmas banner on desk-feed", () => {
  it("promo live: anon and free see it FIRST, in place of best-bets (no second banner)", () => {
    promoOn();
    for (const audience of ["anon", "free"] as const) {
      const list = ids(audience, { now: DURING });
      expect(list[0]).toBe(XMAS);
      expect(list).not.toContain(REPLACED);
      expect(list.filter((id) => id === XMAS)).toHaveLength(1);
    }
  });

  it("the rest of the order is unchanged: only best-bets is swapped", () => {
    const before = ids("free", { now: DURING });
    promoOn();
    const after = ids("free", { now: DURING });
    expect(after).toEqual(before.map((id) => (id === REPLACED ? XMAS : id)));
  });

  it("never for Pro, base, admin or a pending payment", () => {
    promoOn();
    expect(ids("premium", { now: DURING })).not.toContain(XMAS);
    expect(ids("premium", { now: DURING })).toContain(REPLACED);
    expect(ids("base", { now: DURING })).not.toContain(XMAS);
    for (const plan of ["premium", "admin_full", "base", "pending_payment"]) {
      expect(ids("free", { now: DURING, plan })).not.toContain(XMAS);
      expect(ids("free", { now: DURING, plan })[0]).toBe(REPLACED);
    }
  });

  it("promo off → best-bets is back, no Xmas", () => {
    const list = ids("free", { now: DURING });
    expect(list[0]).toBe(REPLACED);
    expect(list).not.toContain(XMAS);
    process.env.NEXT_PUBLIC_LAUNCH_PROMO_ENABLED = "false";
    process.env.NEXT_PUBLIC_LAUNCH_PROMO_DEADLINE = "2026-12-31T23:59:00Z";
    expect(ids("free", { now: DURING })).not.toContain(XMAS);
  });

  it("gone at 31/12/2026 23:59 UTC, even if the env deadline is later", () => {
    promoOn("2027-01-15T00:00:00Z");
    expect(ids("free", { now: BAKED_END - 1 })[0]).toBe(XMAS);
    expect(ids("free", { now: BAKED_END })).not.toContain(XMAS);
    expect(ids("free", { now: BAKED_END })[0]).toBe(REPLACED);
  });

  it("gone at the env deadline when it is earlier than the baked date", () => {
    promoOn("2026-12-20T00:00:00Z");
    expect(ids("free", { now: Date.parse("2026-12-20T00:00:00Z") })).not.toContain(XMAS);
  });

  it("one English creative for every language (Andrea, 11/12), linking to /plans", () => {
    const xmas = HOUSE_CAMPAIGNS.find((c) => c.id === XMAS)!;
    expect(xmas.creative).toEqual({ src: "/banners/andrea-picks/xmas-pro50-en.webp", sm: "/banners/andrea-picks/xmas-pro50-en-sm.webp", md: "/banners/andrea-picks/xmas-pro50-en-800.webp" });
    expect(xmas.cta.href).toBe("/plans");
  });
});
