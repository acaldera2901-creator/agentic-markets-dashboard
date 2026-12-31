// #CLASSIC-PLANS-1014 — la pagina piani: due piani, una CTA
// primaria, e gli stati per chi è già su Free / Base / Pro / in verifica.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup as cleanupAll, fireEvent, render, screen } from "@testing-library/react";
import { ClassicPlans, type ClassicPlansProfile } from "./ClassicPlans";

function mount(profile: ClassicPlansProfile, lang = "en") {
  const onPaymentSubmit = vi.fn();
  const onActivateFree = vi.fn();
  const onOpenDesk = vi.fn();
  render(
    <ClassicPlans profile={profile} lang={lang} onPaymentSubmit={onPaymentSubmit} onActivateFree={onActivateFree} onOpenDesk={onOpenDesk} footnote="18+ · Not advice" />,
  );
  return { onPaymentSubmit, onActivateFree, onOpenDesk };
}

describe("ClassicPlans", () => {
  it("anonymous: one message, Pro price with period, annual price, Pro CTA → premium, Free CTA → free", () => {
    const h = mount(null);
    expect(screen.getByRole("heading", { level: 2 }).textContent).toMatch(/Understand a match first\. Go deeper with Pro\./);
    expect(screen.getByText("$29.99")).toBeTruthy();
    expect(screen.getByText("/ month")).toBeTruthy();
    // 29.99×12 − 329.99 = 29.89: il risparmio vero, non «11 mesi pagati»
    expect(screen.getByText(/Or \$329\.99 a year: \$29\.89 less than 12 monthly payments/)).toBeTruthy();
    expect(screen.queryByText(/11 months/)).toBeNull();
    // promo spenta (nessuna env): niente prezzo barrato fantasma
    expect(document.querySelector("s")).toBeNull();
    expect(screen.queryByText(/Christmas|half price/i)).toBeNull();
    // nessuna terza colonna: Base non si vende più da qui
    expect(screen.queryByText(/BetRedge Base/)).toBeNull();
    expect(screen.queryByText(/\$14\.99/)).toBeNull();
    const pro = screen.getByRole("button", { name: /Start with Pro · \$29\.99 \/ month/ });
    fireEvent.click(pro);
    expect(h.onPaymentSubmit).toHaveBeenCalledWith("premium");
    fireEvent.click(screen.getByRole("button", { name: "Start free" }));
    expect(h.onActivateFree).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Account and payment at the next step.")).toBeTruthy();
    // rinnovo, disdetta e crypto 30 giorni vicino alla CTA
    expect(screen.getByText(/renews every month .* until you cancel it, any day, from your account/)).toBeTruthy();
    expect(screen.getByText(/Crypto: one payment, 30 days, no renewal/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Open today’s board first/ }));
    expect(h.onOpenDesk).toHaveBeenCalledTimes(1);
  });

  it("#DISDETTA-1230: card subscriber gets the cancel link, crypto buyer reads there is no renewal", () => {
    mount({ plan: "premium", planExpiresAt: "2027-02-04T00:00:00Z", billing: "card_subscription" });
    const a = screen.getByRole("link", { name: "Manage or cancel" });
    expect(a.getAttribute("href")).toBe("https://shopify.com/106467524945/account");
    cleanupAll();
    mount({ plan: "premium", planExpiresAt: "2027-02-04T00:00:00Z", billing: "one_time" });
    expect(screen.getByText("One-time payment: no automatic renewal.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Manage or cancel" })).toBeNull();
  });

  it("free user: Pro CTA says Activate, Free CTA is disabled and says it's active", () => {
    mount({ plan: "free" });
    expect(screen.getByRole("button", { name: /Activate Pro/ })).toBeTruthy();
    const free = screen.getByRole("button", { name: "Free is active" }) as HTMLButtonElement;
    expect(free.disabled).toBe(true);
    expect(screen.queryByText("Account and payment at the next step.")).toBeNull();
  });

  it("base user: named, with the 7 per sport they have, and an upgrade CTA; no Free CTA", () => {
    const h = mount({ plan: "base" });
    expect(screen.getByText(/You’re on Base: up to 7 per sport a day/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Upgrade to Pro/ }));
    expect(h.onPaymentSubmit).toHaveBeenCalledWith("premium");
    expect(screen.queryByRole("button", { name: /Start free|Free is active/ })).toBeNull();
    expect(screen.getByText("Already in your plan.")).toBeTruthy();
  });

  it("pro user: no purchase CTA, status with the access date, nothing to buy", () => {
    mount({ plan: "premium", planExpiresAt: "2026-11-13T10:00:00.000Z" }, "it");
    expect(screen.queryByRole("button", { name: /Pro/ })).toBeNull();
    const status = screen.getByRole("status");
    expect(status.textContent).toMatch(/Pro è attivo su questo account\./);
    expect(status.textContent).toMatch(/Accesso fino al 13 novembre 2026\./);
    expect(screen.getByText("Già nel tuo piano.")).toBeTruthy();
  });

  it("pending payment: the Pro CTA is disabled and says the payment is under review", () => {
    mount({ plan: "pending_payment" });
    const b = screen.getByRole("button", { name: /Payment under review/ }) as HTMLButtonElement;
    expect(b.disabled).toBe(true);
  });


  describe("#PROMO50-PLANS-1207 — promo Xmas −50% sul primo pagamento", () => {
    const DEADLINE = "2026-12-31T23:59:00Z";
    function promoOn(deadline: string | null = DEADLINE, now = "2026-12-07T12:00:00Z") {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(now));
      vi.stubEnv("NEXT_PUBLIC_LAUNCH_PROMO_ENABLED", "true");
      if (deadline) vi.stubEnv("NEXT_PUBLIC_LAUNCH_PROMO_DEADLINE", deadline);
    }
    afterEach(() => {
      vi.useRealTimers();
      vi.unstubAllEnvs();
    });

    it("anonymous: badge with the deadline, offer headline, list price struck through, first-payment price, annual, CTA, rule and countdown", () => {
      promoOn();
      const h = mount(null);
      expect(screen.getByText("−50%")).toBeTruthy();
      expect(screen.getByText("Christmas offer · until 31 December")).toBeTruthy();
      expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("Your first Pro payment is half price.");
      expect(document.querySelector(".clp-price s")?.textContent).toBe("$29.99");
      expect(screen.getByText("$15.00")).toBeTruthy();
      expect(screen.getByText("the first month, then $29.99 / month until you cancel")).toBeTruthy();
      expect(screen.getByText(/Or \$165\.00 for the first year instead of \$329\.99, then \$329\.99 a year/)).toBeTruthy();
      const cta = screen.getByRole("button", { name: /Start with Pro · \$15\.00 the first month/ });
      fireEvent.click(cta);
      expect(h.onPaymentSubmit).toHaveBeenCalledWith("premium");
      const rule = document.querySelector(".clp-rule")?.textContent ?? "";
      expect(rule).toMatch(/first BetRedge payment, monthly or annual, made by 31 December, 23:59 UTC/);
      expect(rule).toMatch(/renewals are at full price/);
      expect(rule).toMatch(/Ends in 24d 11h\./);
    });

    it("free user in Italian: same offer, Italian copy and date", () => {
      promoOn();
      mount({ plan: "free" }, "it");
      expect(screen.getByText("Offerta di Natale · fino al 31 dicembre")).toBeTruthy();
      expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("Il tuo primo pagamento Pro costa la metà.");
      expect(screen.getByRole("button", { name: /Attiva Pro · \$15\.00 il primo mese/ })).toBeTruthy();
    });

    it.each(["premium", "base", "pending_payment"])("%s has already paid: no offer, list price only", (plan) => {
      promoOn();
      mount({ plan });
      expect(document.querySelector("s")).toBeNull();
      expect(screen.queryByText("−50%")).toBeNull();
      expect(screen.getByText("$29.99")).toBeTruthy();
    });

    it("past the deadline, or without a deadline, the page falls back to the list price", () => {
      promoOn(DEADLINE, "2027-01-01T00:00:00Z");
      const { unmount } = render(<ClassicPlans profile={null} lang="en" onPaymentSubmit={() => {}} onActivateFree={() => {}} onOpenDesk={() => {}} footnote="x" />);
      expect(document.querySelector("s")).toBeNull();
      expect(screen.getByRole("button", { name: /Start with Pro · \$29\.99 \/ month/ })).toBeTruthy();
      unmount();
      vi.unstubAllEnvs();
      promoOn(null);
      mount(null);
      expect(document.querySelector("s")).toBeNull();
      expect(screen.queryByText(/Christmas/)).toBeNull();
    });
  });

  // #WEEKLY-FREE-1208 — the Weekly row says it is free until 31/12, then goes
  // back to the one-off purchase line. Independent of the Pro promo env.
  describe("#WEEKLY-FREE-1208 — Weekly Model Case free until 31 December", () => {
    afterEach(() => { vi.useRealTimers(); });
    const at = (now: string) => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date(now)); };

    it("inside the window the Free line of the Weekly row says unlocked until 31 December (en, it)", () => {
      at("2026-12-10T12:00:00Z");
      mount(null);
      expect(screen.getByText("Weekly Model Case included")).toBeTruthy();
      expect(screen.getByText("Free: unlocked until 31 December")).toBeTruthy();
      expect(screen.queryByText("Free: one-off purchase")).toBeNull();
      cleanupAll();
      mount({ plan: "free" }, "it");
      expect(screen.getByText("Free: sbloccata fino al 31 dicembre")).toBeTruthy();
    });

    it("from 31/12 23:59 UTC the row is back to the one-off purchase", () => {
      at("2026-12-31T23:59:00Z");
      mount(null);
      expect(screen.getByText("Free: one-off purchase")).toBeTruthy();
      expect(screen.queryByText(/unlocked until/)).toBeNull();
    });
  });
});
