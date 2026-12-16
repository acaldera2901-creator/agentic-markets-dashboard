import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";

const readHistorySnapshot = vi.fn();
vi.mock("@/lib/history-snapshot", () => ({ readHistorySnapshot }));

const { toRecordSummary, fetchRecordSummary } = await import("./history-record");
const { HistoryRecord } = await import("@/components/seo/HistoryRecord");

const row = (o: Record<string, unknown> = {}) => ({
  sport: "football", competition: "Serie A", home_team: "Venezia FC", away_team: "Udinese Calcio",
  player_one: null, player_two: null, starts_at: "2026-12-14T19:45:00Z", result: "won",
  notes: JSON.stringify({ final_score: "2-1" }), pick: "Venezia FC", confidence_score: 71, ...o,
});
const stats = (o: Record<string, unknown> = {}) => ({
  won: 700, lost: 300, n: 1000, win_rate: "70.0%", sample_sufficient: true,
  interval_95: { low: 0.671, high: 0.728 }, coverage: 0.934, surfaced_total: 1071, ...o,
});

describe("toRecordSummary", () => {
  it("keeps only settled rows with names and a date, reads the final score, caps the list", () => {
    const s = toRecordSummary({
      rows: [
        row(),
        row({ result: "void" }),                                   // not concluded
        row({ result: null }),                                     // pending
        row({ home_team: "", away_team: "X" }),                    // missing name
        row({ starts_at: "not a date" }),                          // bad date
        row({ sport: "tennis", competition: "ATP Finals", home_team: null, away_team: null, player_one: "J. Sinner", player_two: "C. Alcaraz", result: "lost", notes: "legacy text" }),
        row({ home_team: "Third" }),
      ],
      stats: stats(),
    }, 2);
    expect(s.rows).toEqual([
      { sport: "football", competition: "Serie A", home: "Venezia FC", away: "Udinese Calcio", startsAt: "2026-12-14T19:45:00.000Z", finalScore: "2-1", result: "won" },
      { sport: "tennis", competition: "ATP Finals", home: "J. Sinner", away: "C. Alcaraz", startsAt: "2026-12-14T19:45:00.000Z", finalScore: null, result: "lost" },
    ]);
    expect(s).toMatchObject({ settled: 1000, won: 700, lost: 300, hitRate: "70.0%", coverage: 0.934, shownTotal: 1071 });
  });

  it("does not pass on a rate the API itself withholds (insufficient sample)", () => {
    const s = toRecordSummary({ rows: [], stats: stats({ sample_sufficient: false, win_rate: null, interval_95: null, n: 12, won: 8, lost: 4 }) });
    expect(s.hitRate).toBeNull();
    expect(s.interval95).toBeNull();
  });
});

describe("HistoryRecord", () => {
  const now = new Date("2026-12-16T10:20:00Z");

  it("renders the record without exposing the gated prediction", () => {
    const html = renderToStaticMarkup(createElement(HistoryRecord, { summary: toRecordSummary({ rows: [row()], stats: stats() }), now }));
    expect(html).toContain("eligible pre-match predictions");
    expect(html).toContain("1,000 settled predictions with a verified result, 700 won and 300 lost");
    expect(html).toContain("Hit rate 70.0% (95% interval 67.1%–72.8%)");
    expect(html).toContain("93.4% of the 1,071 shown, finished predictions");
    expect(html).toContain('<time dateTime="2026-12-14T19:45:00.000Z">14 Dec 2026</time>');
    expect(html).toContain("<strong>Venezia FC vs Udinese Calcio</strong> · Score 2-1 · Won");
    expect(html).toContain("16 Dec 2026, 10:20 UTC");
    expect(html).not.toMatch(/<h1/);
    // The pick and its probability stay behind the plan gate.
    expect(html).not.toMatch(/71%|confidence|CLV|closing line/i);
  });

  it("renders nothing without data", () => {
    expect(renderToStaticMarkup(createElement(HistoryRecord, { summary: null, now }))).toBe("");
  });
});

describe("fetchRecordSummary", () => {
  it("is fail-soft", async () => {
    readHistorySnapshot.mockRejectedValueOnce(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await fetchRecordSummary()).toBeNull();
  });
});
