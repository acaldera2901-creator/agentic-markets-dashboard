// #DB-OUTAGE-1217 — with the database down the tennis board says so (503) or
// serves its last good copy, never an empty "not ready" board.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ db: vi.fn(), auth: vi.fn() }));
vi.mock("@/lib/db", () => ({ dbQueryStrict: mocks.db }));
vi.mock("@/lib/auth", () => ({ resolveAccessState: mocks.auth }));

const row = (match_id: string, scheduled_at: string) => ({
  match_id, player1: `${match_id} A`, player2: `${match_id} B`, tournament: "Test Open", surface: "hard",
  scheduled_at, p1: 0.6, p2: 0.4, odds_p1: 1.7, odds_p2: 2.2, edge: null, best_selection: "P1",
  model_version: "test", computed_at: "2026-12-17T07:00:00",
});

async function freshRoute() {
  vi.resetModules();
  return (await import("./route")).GET;
}

beforeEach(() => {
  vi.stubEnv("KV_URL", ""); vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("KV_REST_API_TOKEN", ""); vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  mocks.auth.mockResolvedValue({ state: "anonymous" });
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); vi.clearAllMocks(); });

describe("tennis board with the database down", () => {
  it("answers 503 db_unavailable when there is no good copy", async () => {
    const GET = await freshRoute();
    mocks.db.mockRejectedValue(new Error("[db] read error: TimeoutError"));
    const res = await GET(new Request("http://localhost/api/tennis"));
    expect(res.status).toBe(503);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toMatchObject({ matches: [], db_unavailable: true, source: "unavailable" });
  });

  it("serves the last good copy, flagged, without matches that left the live window", async () => {
    const GET = await freshRoute();
    const ended = new Date(Date.now() - 10 * 3_600_000).toISOString().slice(0, 19);
    const upcoming = new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 19);
    mocks.db.mockResolvedValue([row("ended", ended), row("upcoming", upcoming)]);
    expect((await GET(new Request("http://localhost/api/tennis"))).status).toBe(200);

    mocks.db.mockRejectedValue(new Error("[db] read error: TimeoutError"));
    const res = await GET(new Request("http://localhost/api/tennis"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const body = await res.json();
    expect(typeof body.served_stale_since).toBe("string");
    expect(body.matches.map((m: { player1: string }) => m.player1)).toEqual(["upcoming A"]);
  });
});
