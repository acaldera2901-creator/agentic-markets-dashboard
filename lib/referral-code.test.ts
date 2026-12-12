import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

// Il modulo tiene in memoria il codice ricevuto senza consenso: ogni test ne
// carica una copia fresca.
let currentRefCode: typeof import("./referral-code").currentRefCode;
let writeRefCode: typeof import("./referral-code").writeRefCode;

/** Sostituisce localStorage con uno che LANCIA, come Safari in navigazione
 *  privata e come i browser interni delle app (WhatsApp/Instagram). */
function blockStorage() {
  const boom = () => {
    throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
  };
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    get: () => ({ getItem: boom, setItem: boom, removeItem: boom, clear: boom, key: boom, length: 0 }),
  });
}

let realStorage: PropertyDescriptor | undefined;

beforeEach(async () => {
  realStorage = Object.getOwnPropertyDescriptor(window, "localStorage");
  try { window.localStorage.clear(); } catch { /* già bloccato */ }
  window.localStorage.setItem("gdpr_consent", "accepted");
  vi.resetModules();
  ({ currentRefCode, writeRefCode } = await import("./referral-code"));
});

afterEach(() => {
  if (realStorage) Object.defineProperty(window, "localStorage", realStorage);
});

describe("currentRefCode", () => {
  it("prende il codice dallo storage quando c'è", () => {
    writeRefCode("AMICO");
    expect(currentRefCode("")).toBe("AMICO");
  });

  it("first-touch: lo storage vince sulla URL, un link nuovo non ruba l'attribuzione", () => {
    writeRefCode("AMICO");
    expect(currentRefCode("?ref=MAVEN30")).toBe("AMICO");
  });

  it("senza niente in storage legge il codice dalla URL", () => {
    expect(currentRefCode("?ref=MAVEN30")).toBe("MAVEN30");
  });

  it("normalizza il codice della URL come fa il rail", () => {
    expect(currentRefCode("?ref=maven30")).toBe("MAVEN30");
  });

  it("un codice non valido nella URL non passa", () => {
    expect(currentRefCode("?ref=MA%20VEN")).toBeNull();
    expect(currentRefCode("?ref=A")).toBeNull();
  });

  it("senza codice da nessuna parte è null", () => {
    expect(currentRefCode("")).toBeNull();
    expect(currentRefCode("?utm_source=x")).toBeNull();
  });

  // Il difetto misurato il 2026-08-13: con lo storage bloccato la pagina carica,
  // ma il codice non veniva MAI recuperato → iscrizione senza il mese gratis,
  // in silenzio. La URL è la fonte che sopravvive a uno storage rotto.
  it("con lo storage BLOCCATO recupera comunque il codice dalla URL", () => {
    blockStorage();
    expect(currentRefCode("?ref=MAVEN30")).toBe("MAVEN30");
  });

  it("con lo storage BLOCCATO e nessun codice nella URL resta null senza lanciare", () => {
    blockStorage();
    expect(() => currentRefCode("")).not.toThrow();
    expect(currentRefCode("")).toBeNull();
  });
});

// #AMREF-CONSENT-1207 — la privacy pubblicata: am_ref «Consent required: Yes».
describe("am_ref e consenso cookie", () => {
  const stored = () => window.localStorage.getItem("am_ref");

  it("senza risposta al banner non scrive nulla, ma il codice resta valido in pagina", () => {
    window.localStorage.removeItem("gdpr_consent");
    writeRefCode("MAVEN30");
    expect(stored()).toBeNull();
    // anche se la URL non porta più ?ref (navigazione interna)
    expect(currentRefCode("")).toBe("MAVEN30");
  });

  it("col rifiuto non scrive nulla e non rilegge un am_ref già presente", () => {
    window.localStorage.setItem("am_ref", JSON.stringify({ c: "VECCHIO", t: Date.now() }));
    window.localStorage.setItem("gdpr_consent", "declined");
    writeRefCode("MAVEN30");
    expect(stored()).toContain("VECCHIO"); // non toccato, ma ignorato
    expect(currentRefCode("")).toBe("MAVEN30");
  });

  it("all'Accept del banner scrive il codice tenuto in memoria", () => {
    window.localStorage.removeItem("gdpr_consent");
    writeRefCode("MAVEN30");
    window.localStorage.setItem("gdpr_consent", "accepted");
    window.dispatchEvent(new Event("betredge:gdpr-consent"));
    expect(JSON.parse(stored() ?? "{}").c).toBe("MAVEN30");
    expect(currentRefCode("")).toBe("MAVEN30");
  });

  it("first-touch anche in memoria: il secondo codice non sostituisce il primo", () => {
    window.localStorage.removeItem("gdpr_consent");
    writeRefCode("PRIMO");
    writeRefCode("SECONDO");
    expect(currentRefCode("?ref=TERZO")).toBe("PRIMO");
  });

  it("un evento di consenso con rifiuto non scrive nulla", () => {
    window.localStorage.removeItem("gdpr_consent");
    writeRefCode("MAVEN30");
    window.localStorage.setItem("gdpr_consent", "declined");
    window.dispatchEvent(new Event("betredge:gdpr-consent"));
    expect(stored()).toBeNull();
  });

  it("col consenso scrive subito", () => {
    writeRefCode("MAVEN30");
    expect(JSON.parse(stored() ?? "{}").c).toBe("MAVEN30");
  });
});
