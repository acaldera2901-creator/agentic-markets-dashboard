// lib/seo/history-record.ts — #SEO-AEO-1216: the public track record, readable WITHOUT JavaScript.
// /history renders the record client-side: a crawler (or an AI assistant) used to get "Loading verified results…".
// This reads the SAME snapshot as /api/v2/history (readHistorySnapshot, same population and stats) and keeps ONLY
// the fields an anonymous visitor already sees there: date, competition, teams/players, final score, won/lost.
// The prediction itself (pick, probabilities) stays gated, exactly as projectPrediction does for locked rows.
import { readHistorySnapshot } from "@/lib/history-snapshot";
import { filterConcluded } from "@/lib/track-record-history";
import { sealedPopulationNote } from "@/lib/track-record-copy";

export type RecordRow = {
  sport: "football" | "tennis" | string;
  competition: string;
  home: string;
  away: string;
  startsAt: string;
  finalScore: string | null;
  result: "won" | "lost";
};

export type RecordSummary = {
  settled: number;
  won: number;
  lost: number;
  hitRate: string | null;
  interval95: { low: number; high: number } | null;
  coverage: number | null;
  shownTotal: number;
  sealedNote: string | null;
  rows: RecordRow[];
};

type SnapshotRow = {
  sport: string; competition: string | null; home_team: string | null; away_team: string | null;
  player_one?: string | null; player_two?: string | null;
  starts_at: string | Date | null; result: string | null; notes?: string | null;
};
type Snapshot = { rows: readonly SnapshotRow[]; stats: Record<string, unknown> & {
  won: number; lost: number; n?: number; win_rate?: string | null; sample_sufficient?: boolean;
  interval_95?: { low: number; high: number } | null; coverage?: number | null; surfaced_total?: number;
} };

const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

function finalScore(notes: string | null | undefined): string | null {
  try {
    const parsed = JSON.parse(notes ?? "");
    return typeof parsed?.final_score === "string" ? parsed.final_score : null;
  } catch {
    return null;
  }
}

/** Snapshot → public summary. Pure. The rate is only passed on when the API itself publishes it (sample_sufficient). */
export function toRecordSummary(snapshot: Snapshot, limit = 20): RecordSummary {
  const s = snapshot.stats;
  const rows: RecordRow[] = [];
  for (const r of filterConcluded([...snapshot.rows])) {
    const home = clean(r.home_team) || clean(r.player_one);
    const away = clean(r.away_team) || clean(r.player_two);
    const t = r.starts_at ? new Date(r.starts_at) : null;
    if (!home || !away || !t || Number.isNaN(t.getTime())) continue;
    rows.push({
      sport: r.sport,
      competition: clean(r.competition) || (r.sport === "tennis" ? "Tennis" : "Football"),
      home, away, startsAt: t.toISOString(),
      finalScore: finalScore(r.notes),
      result: r.result as "won" | "lost",
    });
    if (rows.length >= limit) break;
  }
  const published = Boolean(s.sample_sufficient && s.win_rate);
  return {
    settled: s.n ?? s.won + s.lost,
    won: s.won,
    lost: s.lost,
    hitRate: published ? (s.win_rate as string) : null,
    interval95: published ? s.interval_95 ?? null : null,
    coverage: typeof s.coverage === "number" ? s.coverage : null,
    shownTotal: s.surfaced_total ?? 0,
    sealedNote: sealedPopulationNote("en", s as never),
    rows,
  };
}

/** Fail-soft: null on any error, so the page renders without the block instead of failing. */
export async function fetchRecordSummary(limit = 20): Promise<RecordSummary | null> {
  try {
    const snapshot = await readHistorySnapshot({ sport: null, competition: null, year: null });
    return toRecordSummary(snapshot as unknown as Snapshot, limit);
  } catch (e) {
    console.error("[seo/history-record]", String(e));
    return null;
  }
}
