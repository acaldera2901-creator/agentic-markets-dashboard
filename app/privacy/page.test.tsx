// #LEGAL-STEVE-1207 — la pagina è il doc di dicembre (decisione di Andrea del 07/12): il paragrafo §2.8
// sugli HMAC antifrode, br_analytics_session e la riga di conservazione degli hash sono sempre pubblicati,
// con o senza AFFILIATE_HASH_SECRET / NEXT_PUBLIC_ANALYTICS_LINKING_ENABLED.
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

vi.mock("@/components/classic/ClassicChrome", () => ({ default: () => null }));
vi.mock("@/components/CookiePreferences", () => ({ default: () => null }));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("Privacy — testo del doc di dicembre, indipendente dalle env", () => {
  it.each([
    ["senza env", "", ""],
    ["con env", "s".repeat(32), "1"],
  ])("%s: §2.8 HMAC, br_analytics_session, am_ref con consenso, referiti mascherati", async (_c, secret, linking) => {
    vi.stubEnv("AFFILIATE_HASH_SECRET", secret);
    vi.stubEnv("NEXT_PUBLIC_ANALYTICS_LINKING_ENABLED", linking);
    const { default: PrivacyPage } = await import("./page");
    render(<PrivacyPage />);
    const p = screen.getByTestId("privacy-affiliate-hmac").textContent ?? "";
    expect(p).toMatch(/link visits/);
    expect(p).toMatch(/user-agent/);
    expect(p).toMatch(/90 days/);
    expect(p).not.toMatch(/s{32}/);
    const body = document.body.textContent ?? "";
    expect(body).toMatch(/2\.8 Fraud-prevention hashes \(affiliate\)/);
    expect(body).toMatch(/br_analytics_session/);
        expect(body).toMatch(/Referral code from invite link \(expires after 60 days\)Yes \(not strictly necessary\)/);
    expect(body).toMatch(/Fraud-prevention hashes90 days/);
    expect(body).toMatch(/Affiliates see only masked information about referred users/);
    expect(body).not.toMatch(/Business event analytics/);
  });
  it("titolare: BetRedge con l'indirizzo di Londra, come nel doc", async () => {
    const { default: PrivacyPage } = await import("./page");
    render(<PrivacyPage />);
    const body = document.body.textContent ?? "";
    expect(body).toMatch(/Data controller: BetRedge, 66 Paul Street, London EC2A 4NA\./);
    expect(body).toMatch(/BetRedge is the data controller for personal data processed in connection with the BetRedge platform/);
  });
});

// #G2-TRACKING-1110 — profiles.signup_country/region/city vanno dichiarati in §2.
describe("Privacy §2 — località di registrazione", () => {
  it("dichiara paese, regione e città, base legittimo interesse, IP non salvato", async () => {
    const { default: PrivacyPage } = await import("./page");
    render(<PrivacyPage />);
    const p = screen.getByTestId("privacy-signup-location").textContent ?? "";
    expect(p).toMatch(/country, region and city/);
    expect(p).toMatch(/IP address itself is not stored/);
    expect(p).toMatch(/legitimate interest/);
  });
});
