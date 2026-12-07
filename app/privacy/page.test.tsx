// #AFFILIATE-TERMS-V3-1022 — il paragrafo privacy sugli HMAC antifrode si pubblica solo quando
// il trattamento esiste (AFFILIATE_HASH_SECRET impostato), mai prima.
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

vi.mock("@/components/classic/ClassicChrome", () => ({ default: () => null }));
vi.mock("@/components/CookiePreferences", () => ({ default: () => null }));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("Privacy §11 — HMAC antifrode", () => {
  it("senza segreto: niente paragrafo; la voce am_ref e i referiti ci sono", async () => {
    vi.stubEnv("AFFILIATE_HASH_SECRET", "");
    const { default: PrivacyPage } = await import("./page");
    render(<PrivacyPage />);
    expect(screen.queryByTestId("privacy-affiliate-hmac")).toBeNull();
    expect(document.body.textContent).toMatch(/am_ref/);
    expect(document.body.textContent).toMatch(/Affiliates see only masked information about referred users/);
  });
  it("con segreto: il paragrafo copre anche le visite a /r/CODE (IP+giorno e user-agent), 90 giorni", async () => {
    vi.stubEnv("AFFILIATE_HASH_SECRET", "s".repeat(32));
    const { default: PrivacyPage } = await import("./page");
    render(<PrivacyPage />);
    const p = screen.getByTestId("privacy-affiliate-hmac").textContent ?? "";
    expect(p).toMatch(/link visits/);
    expect(p).toMatch(/user-agent/);
    expect(p).toMatch(/90 days/);
    expect(p).not.toMatch(/s{32}/);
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
