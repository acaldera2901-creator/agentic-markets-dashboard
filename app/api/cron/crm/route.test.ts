// @vitest-environment node
// #PROMO50-BLAST-1207 — campagna una tantum ?campaign=promo50_202612.
// SQL vero su PGlite: il filtro destinatari è il predicato di eligibilitySql, non
// una sua imitazione nel mock.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const ctx = vi.hoisted(() => ({
  db: null as unknown as import("@electric-sql/pglite").PGlite,
  sendTransactional: null as unknown as import("vitest").Mock,
  promoEligibility: null as unknown as import("vitest").Mock,
}));
vi.mock("@/lib/db", () => {
  const q = async (sql: string, params: unknown[] = []) => (await ctx.db.query(sql, params)).rows;
  return { dbQuery: q, dbQueryStrict: q, dbExecute: q };
});
vi.mock("@/lib/notify", () => {
  ctx.sendTransactional = vi.fn();
  return { sendTransactional: ctx.sendTransactional };
});
vi.mock("@/lib/creator-promo", () => {
  ctx.promoEligibility = vi.fn();
  return { promoEligibility: ctx.promoEligibility };
});

import { GET } from "./route";

const ENV = { ...process.env };
const call = (qs: string) =>
  GET(new Request(`https://x/api/cron/crm?${qs}`, { headers: { authorization: "Bearer cron-test" } }));

beforeAll(async () => {
  ctx.db = new PGlite();
  await ctx.db.exec(`
    CREATE TABLE profiles (
      id serial, identifier text PRIMARY KEY, name text, plan text NOT NULL, language text,
      requested_plan text, plan_expires_at timestamptz, created_at timestamptz DEFAULT now(),
      activated_at timestamptz, marketing_opt_in boolean, plan_source text
    );`);
  await ctx.db.exec(readFileSync("supabase/migrations/20260628120000_crm_lifecycle.sql", "utf8"));
  await ctx.db.exec(`
    INSERT INTO profiles (identifier, plan, language, activated_at, marketing_opt_in, marketing_opt_out) VALUES
      ('ok@example.com',        'free',    'en', now(), true,  false),
      ('ok2@example.com',       'free',    'it', now(), true,  false),
      ('paid-before@example.com','free',   'it', now(), true,  false),
      ('done@example.com',      'free',    'it', now(), true,  false),
      ('no-optin@example.com',  'free',    'it', now(), false, false),
      ('optout@example.com',    'free',    'it', now(), true,  true),
      ('inactive@example.com',  'free',    'it', NULL,  true,  false),
      ('pro@example.com',       'premium', 'it', now(), true,  false),
      ('team@internal.test',    'free',    'it', now(), true,  false),
      ('qa@betredge-test.local','free',    'it', now(), true,  false);
    INSERT INTO crm_trigger_sends (trigger_key, identifier) VALUES ('promo50_202612', 'done@example.com');
  `);
}, 20000);
afterAll(async () => ctx.db?.close());

beforeEach(async () => {
  process.env = { ...ENV };
  process.env.CRON_SECRET = "cron-test";
  process.env.CRM_UNSUB_SECRET = "test-secret";
  process.env.CRM_INTERNAL_DOMAINS = "internal.test";
  process.env.LAUNCH_PROMO_ENABLED = "true";
  process.env.LAUNCH_PROMO_DEADLINE = "2099-12-31T23:59:00Z";
  ctx.sendTransactional.mockReset().mockResolvedValue({ sent: true });
  ctx.promoEligibility.mockReset().mockImplementation(async (id: string) => ({ firstPaidOrder: id !== "paid-before@example.com" }));
  await ctx.db.query("DELETE FROM crm_trigger_sends WHERE identifier <> 'done@example.com'");
});

describe("GET /api/cron/crm?campaign=promo50_202612", () => {
  it("dry-run: solo free attivati con opt-in, mai pagato, non già ricevuto; nessun invio", async () => {
    const body = await (await call("campaign=promo50_202612")).json();
    expect(body).toMatchObject({ live: false, promoActive: true, planned: 2, sent: 0, alreadySent: 1, notFirstOrder: 1 });
    expect([...body.preview].sort()).toEqual(["ok2@example.com", "ok@example.com"]);
    expect(ctx.sendTransactional).not.toHaveBeenCalled();
  });

  it("send=1 senza CRM_SEND_ENABLED resta dry-run", async () => {
    const body = await (await call("campaign=promo50_202612&send=1")).json();
    expect(body.live).toBe(false);
    expect(ctx.sendTransactional).not.toHaveBeenCalled();
  });

  it("promo spenta: non invia nulla e lo dice", async () => {
    process.env.CRM_SEND_ENABLED = "1";
    process.env.LAUNCH_PROMO_ENABLED = "false";
    const body = await (await call("campaign=promo50_202612&send=1")).json();
    expect(body).toMatchObject({ promoActive: false, planned: 0, sent: 0 });
    expect(body.reason).toMatch(/not active/);
    expect(ctx.sendTransactional).not.toHaveBeenCalled();
  });

  it("live: invia, scrive il dedup solo per gli invii confermati, e al secondo giro non reinvia", async () => {
    process.env.CRM_SEND_ENABLED = "1";
    ctx.sendTransactional.mockImplementation(async (o: { to: string }) =>
      o.to === "ok2@example.com" ? { sent: false, error: "boom" } : { sent: true });
    const first = await (await call("campaign=promo50_202612&send=1")).json();
    expect(first).toMatchObject({ live: true, planned: 2, sent: 1, failed: 1 });
    const mail = ctx.sendTransactional.mock.calls.find((c) => c[0].to === "ok@example.com")![0];
    expect(mail.type).toBe("acquisition");
    expect(mail.text).toContain("31 December");
    expect(mail.text).toContain("/plans?crm=acq_day14_welcome_offer");
    expect(mail.html).toContain("Go Pro");
    expect(mail.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    const rows = (await ctx.db.query<{ identifier: string }>(
      "SELECT identifier FROM crm_trigger_sends WHERE trigger_key = 'promo50_202612' ORDER BY identifier")).rows;
    expect(rows.map((r) => r.identifier)).toEqual(["done@example.com", "ok@example.com"]);

    ctx.sendTransactional.mockClear().mockResolvedValue({ sent: true });
    const second = await (await call("campaign=promo50_202612&send=1")).json();
    expect(second).toMatchObject({ sent: 1, alreadySent: 2 });
    expect(ctx.sendTransactional.mock.calls.map((c) => c[0].to)).toEqual(["ok2@example.com"]);
  });

  it("campagna sconosciuta → 400", async () => {
    expect((await call("campaign=altro")).status).toBe(400);
  });
});
