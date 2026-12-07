// #EMAIL-CRM-PRO-1207 — Base is no longer sold (only Free and Pro, #652): no
// marketing email and no welcome email may still propose it. Base stays only
// where it describes a plan someone already has (receipts, plan logic).
import { describe, expect, it } from "vitest";
import { CRM_LANGS, CRM_TOUCHPOINTS } from "./crm-content";
import { welcomeEmail, type MailLang } from "./email";

const BASE = /\bBase\b|14[.,]99/;

describe("free-user emails sell Pro only", () => {
  it("no CRM touchpoint mentions Base, in any language", () => {
    for (const t of CRM_TOUCHPOINTS) for (const l of CRM_LANGS) {
      expect(BASE.test(`${t.subject[l]} ${t.body[l]}`), `${t.key}/${l}`).toBe(false);
    }
  });

  it("the welcome email names Pro and not Base, in all 5 languages", () => {
    for (const l of ["it", "en", "es", "fr", "ru"] as MailLang[]) {
      const m = welcomeEmail(l);
      expect(BASE.test(m.text), l).toBe(false);
      expect(m.text, l).toMatch(/BetRedge Pro/);
    }
  });
});
