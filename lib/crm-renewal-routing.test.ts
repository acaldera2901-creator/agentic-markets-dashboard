import { beforeAll, describe, expect, it } from "vitest";
import { renderCrm } from "./crm-content";
beforeAll(() => { process.env.CRM_UNSUB_SECRET = "renewal-routing-test"; });
describe("retention does not ask subscribers to buy twice", () => {
  for (const key of ["ret_7d_before", "ret_3d_before", "ret_1d_before"]) {
    it(`${key} sends recurring customers to their account`, () => {
      const mail = renderCrm(key, "en", "reader@example.com", { planSource: "shopify" })!;
      expect(mail.subject).not.toMatch(/expires|expiry|renew now/i);
      expect(mail.text).not.toMatch(/go back to Free|renew now/i);
      expect(mail.text).toContain("/app?crm=");
      expect(mail.text).toMatch(/cancel/i);
    });
    it(`${key} explains the action for one-off customers`, () => {
      const mail = renderCrm(key, "en", "reader@example.com", { planSource: "crypto" })!;
      expect(mail.text).toContain("doesn't auto-renew");
      expect(mail.text).toContain("/plans?crm=");
    });
  }
});
