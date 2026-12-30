// #DISDETTA-1230 — real webhook + real grant against a small in-memory DB: first
// order, then the renewal order created by the subscription app.
import { beforeEach, expect, it, vi } from "vitest";
import crypto from "node:crypto";

type Ev = { event_id: string; event_type: string; identifier: string | null; status: string | null; last_error: string | null };
type Profile = { identifier: string; name: null; plan: string; plan_source: string | null; plan_expires_at: string | null };
let events: Map<string, Ev>;
let profile: Profile;
let grants: number;

const read = async (sql: string, p: unknown[] = []) => {
  if (/FROM shopify_events/i.test(sql)) {
    const e = events.get(String(p[0]));
    if (!e) return [];
    if (/last_error = \$2/.test(sql) && e.last_error !== p[1]) return [];
    if (/customer-link/.test(sql) && e.event_type !== "customer-link") return [];
    return [e];
  }
  if (/FROM profiles/i.test(sql)) return p.includes(profile.identifier) ? [{ ...profile }] : [];
  return [];
};
const write = async (sql: string, p: unknown[] = []) => {
  if (/INSERT INTO shopify_events/i.test(sql)) {
    const id = String(p[0]);
    if (/customer-link/.test(sql)) {
      const old = events.get(id);
      if (!old) events.set(id, { event_id: id, event_type: "customer-link", identifier: String(p[1]), status: "linked", last_error: null });
      else if (old.identifier !== p[1]) old.status = "ambiguous";
    } else if (!events.has(id)) {
      const claim = p.find((x) => typeof x === "string" && x.startsWith("claim:")) as string | undefined;
      events.set(id, { event_id: id, event_type: "orders/paid", identifier: p[1] as string, status: null, last_error: claim ?? null });
    }
  } else if (/UPDATE profiles/i.test(sql)) {
    grants++;
    profile.plan = "premium";
    profile.plan_source = p.includes("shopify_oneoff") ? "shopify_oneoff" : "shopify";
    profile.plan_expires_at = p.find((x) => typeof x === "string" && /^\d{4}-\d\d-\d\dT/.test(x)) as string;
  }
};
vi.mock("@/lib/db", () => ({ dbQuery: vi.fn(read), dbQueryStrict: vi.fn(read), dbExecute: vi.fn(write) }));
vi.mock("@/lib/notify", () => ({ sendTransactional: vi.fn().mockResolvedValue({ sent: true }) }));
vi.mock("@/lib/referral-rewards", () => ({ checkReferralTiers: vi.fn() }));
vi.mock("@/lib/weekly-pick-server", () => ({ grantWeeklyPick: vi.fn() }));
vi.mock("@/lib/ops-alert", () => ({ opsAlert: vi.fn() }));
vi.mock("@/lib/affiliate/reversal", () => ({ scheduleAffiliateReversal: vi.fn() }));

const send = async (order: object) => {
  const body = JSON.stringify(order);
  const hmac = crypto.createHmac("sha256", "test").update(body, "utf8").digest("base64");
  const { POST } = await import("./route");
  return POST(new Request("https://x/api/shopify/webhook", {
    method: "POST", body, headers: { "x-shopify-hmac-sha256": hmac, "x-shopify-topic": "orders/paid" },
  }));
};
const line = { line_items: [{ variant_id: 222 }], customer: { id: 77 } };
const first = { id: 1, email: "other@mail.com", note_attributes: [{ name: "identifier", value: "u@t.com" }], ...line };
const renewal = { id: 2, email: "other@mail.com", ...line };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime("2027-01-31T10:00:00Z");
  process.env.SHOPIFY_WEBHOOK_SECRET = "test";
  process.env.SHOPIFY_VARIANT_BASE = "111";
  process.env.SHOPIFY_VARIANT_PREMIUM = "222";
  events = new Map();
  grants = 0;
  profile = { identifier: "u@t.com", name: null, plan: "free", plan_source: null, plan_expires_at: null };
});

it("a renewal without our attribute and with another email extends the right profile, once", async () => {
  expect((await send(first)).status).toBe(200);
  expect(profile.plan_expires_at).toBe("2027-03-04T10:00:00.000Z");
  vi.setSystemTime("2027-02-28T15:00:00Z");
  expect((await send(renewal)).status).toBe(200);
  expect(profile.plan_expires_at).toBe("2027-04-01T15:00:00.000Z");
  expect(profile.plan_source).toBe("shopify");
  await send(renewal); // redelivery
  expect(grants).toBe(2);
});

it("one Shopify customer paying for two accounts: the unlabelled renewal is not guessed", async () => {
  await send(first);
  await send({ ...first, id: 3, note_attributes: [{ name: "identifier", value: "friend@t.com" }] });
  const before = grants;
  expect(before).toBe(1);
  await send(renewal);
  expect(grants).toBe(before);
  expect(events.get("2")!.identifier).toBeNull();
  const { opsAlert } = await import("@/lib/ops-alert");
  expect(opsAlert).toHaveBeenCalledWith("shopify-ambiguous-customer", expect.anything());
});

it("link lookup down: 500 so Shopify redelivers, nothing claimed", async () => {
  const { dbQueryStrict } = await import("@/lib/db");
  vi.mocked(dbQueryStrict).mockRejectedValueOnce(new Error("db down"));
  expect((await send(renewal)).status).toBe(500);
  expect(events.size).toBe(0);
});
