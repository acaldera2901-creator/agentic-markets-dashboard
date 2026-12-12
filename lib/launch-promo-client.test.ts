// #PROMO-DEADLINE-0904 — il bug che questo test blocca: la claim "-50%" in due
// punti dell'interfaccia era gatata sul SOLO flag, senza la deadline. Con la
// promo scaduta il checkout server tornava a prezzo pieno mentre il sito
// continuava a prometterla. Qui il caso "flag acceso, deadline passata" è la
// riga che conta: senza il fix era `true`.
import { describe, it, expect, afterEach } from "vitest";
import {
  launchPromoCountdown,
  launchPromoDeadline,
  launchPromoLive,
  launchPromoOfferFor,
  launchPromoPrice,
} from "./launch-promo-client";
import { PAYGATE_PRICES, discountedAmountFor } from "./paygate";

const PAST = "2020-01-01T00:00:00Z";
const FUTURE = "2999-01-01T00:00:00Z";

afterEach(() => {
  delete process.env.NEXT_PUBLIC_LAUNCH_PROMO_ENABLED;
  delete process.env.NEXT_PUBLIC_LAUNCH_PROMO_DEADLINE;
  delete process.env.LAUNCH_PROMO_ENABLED;
  delete process.env.LAUNCH_PROMO_DEADLINE;
});

describe("launchPromoLive", () => {
  it("è attiva solo con flag acceso E deadline futura", () => {
    process.env.NEXT_PUBLIC_LAUNCH_PROMO_ENABLED = "true";
    process.env.NEXT_PUBLIC_LAUNCH_PROMO_DEADLINE = FUTURE;
    expect(launchPromoLive()).toBe(true);
  });

  it("si spegne da sola alla scadenza, anche col flag ancora acceso", () => {
    process.env.NEXT_PUBLIC_LAUNCH_PROMO_ENABLED = "true";
    process.env.NEXT_PUBLIC_LAUNCH_PROMO_DEADLINE = PAST;
    expect(launchPromoLive()).toBe(false);
  });

  it("l'istante esatto della deadline è già scaduto (now < deadline, come il server)", () => {
    const iso = "2026-09-04T23:59:00.000Z";
    process.env.NEXT_PUBLIC_LAUNCH_PROMO_ENABLED = "true";
    process.env.NEXT_PUBLIC_LAUNCH_PROMO_DEADLINE = iso;
    const t = Date.parse(iso);
    expect(launchPromoLive(t - 1)).toBe(true);
    expect(launchPromoLive(t)).toBe(false);
  });

  it("flag spento = niente claim, qualunque sia la deadline", () => {
    process.env.NEXT_PUBLIC_LAUNCH_PROMO_DEADLINE = FUTURE;
    expect(launchPromoLive()).toBe(false);
    process.env.NEXT_PUBLIC_LAUNCH_PROMO_ENABLED = "false";
    expect(launchPromoLive()).toBe(false);
  });

  it("deadline mancante o non parsabile = niente claim (fail-closed, A4 FTC)", () => {
    process.env.NEXT_PUBLIC_LAUNCH_PROMO_ENABLED = "true";
    expect(launchPromoLive()).toBe(false);
    process.env.NEXT_PUBLIC_LAUNCH_PROMO_DEADLINE = "not-a-date";
    expect(launchPromoLive()).toBe(false);
  });
});

// #PROMO50-PLANS-1207 — il prezzo che /plans mostra è quello che il server
// addebita: stesso calcolo di discountedAmountFor e stessi importi dei piani
// di lancio Shopify (Admin, letti il 07/12/2026: mensile 692506820945 $15,00,
// annuale 692506853713 $165,00).
describe("launchPromoPrice", () => {
  it("coincide con discountedAmountFor (server) su ogni piano e periodo", () => {
    process.env.LAUNCH_PROMO_ENABLED = "true";
    process.env.LAUNCH_PROMO_DEADLINE = FUTURE;
    for (const plan of ["base", "premium"] as const) {
      for (const period of ["monthly", "annual"] as const) {
        const server = discountedAmountFor(plan, period, { firstPaidOrder: true });
        expect(server.discounted).toBe(true);
        expect(launchPromoPrice(PAYGATE_PRICES[plan][period]), `${plan}/${period}`).toBe(server.amount);
      }
    }
  });

  it("Pro: $15.00 il primo mese, $165.00 il primo anno (i selling plan di lancio Shopify)", () => {
    expect(launchPromoPrice(PAYGATE_PRICES.premium.monthly)).toBe(15);
    expect(launchPromoPrice(PAYGATE_PRICES.premium.annual)).toBe(165);
  });
});

describe("launchPromoOfferFor / launchPromoDeadline / launchPromoCountdown", () => {
  it("l'offerta si mostra solo a promo viva e a chi non ha già pagato", () => {
    process.env.NEXT_PUBLIC_LAUNCH_PROMO_ENABLED = "true";
    process.env.NEXT_PUBLIC_LAUNCH_PROMO_DEADLINE = FUTURE;
    for (const p of [null, undefined, "free", "unpaid"]) expect(launchPromoOfferFor(p), String(p)).toBe(true);
    for (const p of ["base", "premium", "admin_full", "pending_payment"]) expect(launchPromoOfferFor(p), p).toBe(false);
    process.env.NEXT_PUBLIC_LAUNCH_PROMO_DEADLINE = PAST;
    expect(launchPromoOfferFor(null)).toBe(false);
  });

  it("la deadline esiste solo a promo viva", () => {
    expect(launchPromoDeadline()).toBeNull();
    process.env.NEXT_PUBLIC_LAUNCH_PROMO_ENABLED = "true";
    process.env.NEXT_PUBLIC_LAUNCH_PROMO_DEADLINE = "2026-12-31T23:59:00Z";
    const now = Date.parse("2026-12-07T12:00:00Z");
    expect(launchPromoDeadline(now)?.toISOString()).toBe("2026-12-31T23:59:00.000Z");
    expect(launchPromoDeadline(Date.parse("2027-01-01T00:00:00Z"))).toBeNull();
  });

  it("countdown nel formato del banner", () => {
    const d = new Date("2026-12-31T23:59:00Z");
    expect(launchPromoCountdown(d, Date.parse("2026-12-07T12:00:00Z"))).toBe("24d 11h");
    expect(launchPromoCountdown(d, Date.parse("2026-12-31T18:00:00Z"))).toBe("5h 59m");
    expect(launchPromoCountdown(d, Date.parse("2026-12-31T23:50:00Z"))).toBe("9m");
  });
});
