import { describe, expect, it } from "vitest";
import { WEEKLY_FREE_UNTIL, weeklyFreeActive } from "./weekly-free";

describe("#WEEKLY-FREE-1208 — finestra gratuita del Weekly Model Case", () => {
  it("scade il 31/12/2026 alle 23:59 UTC, la stessa ora della promo Pro", () => {
    expect(new Date(WEEKLY_FREE_UNTIL).toISOString()).toBe("2026-12-31T23:59:00.000Z");
  });

  it("aperta dentro la finestra, Date o millisecondi", () => {
    expect(weeklyFreeActive(new Date("2026-12-08T12:00:00Z"))).toBe(true);
    expect(weeklyFreeActive(Date.parse("2026-12-31T23:58:59Z"))).toBe(true);
  });

  it("l'istante esatto della scadenza e tutto ciò che segue sono fuori", () => {
    expect(weeklyFreeActive(new Date("2026-12-31T23:59:00Z"))).toBe(false);
    expect(weeklyFreeActive(new Date("2027-01-01T00:00:00Z"))).toBe(false);
  });

  it("non dipende da nessuna env: spegnere la promo Pro non la chiude", () => {
    const saved = process.env.LAUNCH_PROMO_ENABLED;
    process.env.LAUNCH_PROMO_ENABLED = "false";
    expect(weeklyFreeActive(new Date("2026-12-20T00:00:00Z"))).toBe(true);
    if (saved === undefined) delete process.env.LAUNCH_PROMO_ENABLED;
    else process.env.LAUNCH_PROMO_ENABLED = saved;
  });
});
