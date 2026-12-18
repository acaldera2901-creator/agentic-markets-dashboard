import { NextResponse } from "next/server";
import { dbQuery, dbQueryStrict } from "@/lib/db";
import { verifyBearer } from "@/lib/admin-auth";
// #HEALTH-ROSTER-0828: roster in lib/ so it can be asserted against the Python fleet.
import { CORE_AGENTS, SIGNAL_ONLY_AGENTS, KNOWN_AGENTS } from "@/lib/agent-roster";
// #FLEET-CODE-SHA-0908: which commit the Python fleet runs, read from its heartbeats.
import { summarizeFleetVersion } from "@/lib/fleet-version";
import { runtimeReadiness, snapshotReadiness } from "@/lib/data-readiness";
import historySnapshot from "@/data/summer_leagues/history.json";

interface HeartbeatRow {
  agent_name: string;
  last_seen: string;
  status_detail: string | null;
}

interface TennisActivityRow {
  latest_prediction: string | null;
  latest_signal: string | null;
  predictions: string;
  signals: string;
}

const TENNIS_SIGNAL_FRESH_SECONDS = 60 * 60;

function parseStatus(lastSeen: string | null): "alive" | "stale" | "offline" {
  if (!lastSeen) return "offline";
  const age = (Date.now() - new Date(lastSeen).getTime()) / 1000;
  return age < 90 ? "alive" : age < 300 ? "stale" : "offline";
}

// #DB-OUTAGE-1217 — "database unreachable" is not "fleet stopped". On 17/12,
// with Postgres down, every read below returned [] after ~20 s and this route
// reported every agent offline: the right colour for the wrong reason. A short
// probe runs first; if it fails the route answers 503 `db: "unreachable"` and
// says nothing about the fleet, which it cannot see without the database.
const DB_PROBE_TIMEOUT_MS = 3_000;

async function probeDb(): Promise<{ reachable: true; latency_ms: number } | { reachable: false; error: string }> {
  const started = Date.now();
  try {
    await dbQueryStrict(`SELECT 1 AS ok`, [], { timeoutMs: DB_PROBE_TIMEOUT_MS });
    return { reachable: true, latency_ms: Date.now() - started };
  } catch (error) {
    return { reachable: false, error: String(error).slice(0, 200) };
  }
}

export async function GET(req: Request) {
  // Same 7-char sha as below (#LIVE-VERSION-1), needed on the early exit too.
  const commitSha = (process.env.VERCEL_GIT_COMMIT_SHA || "").slice(0, 7) || null;
  const db = await probeDb();
  if (!db.reachable) {
    const authorized = verifyBearer(req, process.env.RESEARCH_SECRET);
    return NextResponse.json(
      {
        status: "degraded",
        db: "unreachable",
        liveness: "unknown",
        commit: commitSha,
        timestamp: new Date().toISOString(),
        ...(authorized ? { db_error: db.error, fleet: "unknown: database unreachable" } : {}),
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const [rows, tennisActivityRows, ahHistory] = await Promise.all([
    dbQuery<HeartbeatRow>(
      `SELECT agent_name, last_seen, status_detail FROM agent_heartbeats`
    ),
    dbQuery<TennisActivityRow>(`
      SELECT
        (SELECT MAX(computed_at) FROM tennis_predictions) AS latest_prediction,
        (SELECT MAX(placed_at) FROM tennis_bets) AS latest_signal,
        (SELECT COUNT(*) FROM tennis_predictions) AS predictions,
        (SELECT COUNT(*) FROM tennis_bets) AS signals
    `),
    dbQuery<{ captured_at: string }>(`SELECT captured_at FROM ah_odds_history ORDER BY captured_at DESC LIMIT 1`)
      .then(rows => ({ latest: rows[0]?.captured_at ?? null, failed: false }))
      .catch(() => ({ latest: null, failed: true })),
  ]);

  const tennisActivity = tennisActivityRows[0];
  const latestTennisAt = [tennisActivity?.latest_prediction, tennisActivity?.latest_signal]
    .filter(Boolean)
    .map((value) => new Date(value as string).getTime())
    .filter((value) => Number.isFinite(value))
    .sort((a, b) => b - a)[0];
  const tennisActive = latestTennisAt ? (Date.now() - latestTennisAt) / 1000 < TENNIS_SIGNAL_FRESH_SECONDS : false;

  const hbMap: Record<string, HeartbeatRow> = {};
  for (const r of rows) hbMap[r.agent_name] = r;

  const agents = KNOWN_AGENTS.map((name) => {
    const row = hbMap[name];
    const lastSeen = row?.last_seen ?? null;
    const ageSec = lastSeen ? Math.round((Date.now() - new Date(lastSeen).getTime()) / 1000) : null;
    const isTennis = SIGNAL_ONLY_AGENTS.includes(name);
    const inferredTennisStatus = isTennis && tennisActive ? "alive" : "offline";
    return {
      name,
      status: lastSeen ? parseStatus(lastSeen) : inferredTennisStatus,
      last_seen: lastSeen,
      age_seconds: ageSec,
      detail: row?.status_detail ?? (
        isTennis && tennisActive
          ? `Tennis signal pipeline active: ${tennisActivity?.predictions ?? 0} predictions, ${tennisActivity?.signals ?? 0} signals.`
          : null
      ),
    };
  });

  const coreAgents = agents.filter((a) => CORE_AGENTS.includes(a.name));
  const coreAlive = coreAgents.filter((a) => a.status === "alive").length;
  const coreOffline = coreAgents.filter((a) => a.status === "offline").length;
  const coreStale = coreAgents.filter((a) => a.status === "stale").length;
  const signalAgents = agents.filter((a) => SIGNAL_ONLY_AGENTS.includes(a.name));
  const signalAlive = signalAgents.filter((a) => a.status === "alive").length;
  const signalOffline = signalAgents.filter((a) => a.status === "offline").length;

  const liveness = coreOffline > 0 ? "degraded" : coreStale > 0 ? "warning" : "ok";

  // #LIVE-VERSION-1: short sha of the deployed commit (auto-injected by Vercel).
  // Lets internal tooling verify the served version without manual deploy
  // announcements. 7 chars only; null outside Vercel (local dev).
  const commit = commitSha;

  // #FLEET-CODE-SHA-0908: the web and the fleet deploy separately (Vercel vs a
  // manual restart on a Mac). On 07/09 the fleet ran pre-#361 code for hours
  // after main had the fix and nothing here could say so. `fleet.code_sha` is
  // what the Python processes stamp into their heartbeats; `matches_web` is the
  // one-glance answer "are the two halves on the same commit?".
  const fleet = summarizeFleetVersion(rows, commit);
  const runtime = runtimeReadiness({
    fleetSha: fleet.code_sha, consistent: fleet.consistent,
    expectedSha: process.env.FLEET_EXPECTED_CODE_SHA ?? null,
    latestAhAt: ahHistory.latest, queryFailed: ahHistory.failed,
  });
  const history = snapshotReadiness(historySnapshot);
  const statuses = [liveness, runtime.status, history.status];
  const status = statuses.includes("degraded") ? "degraded" : statuses.includes("warning") ? "warning" : "ok";

  // SEC #SEC-HEALTH-1: public callers get a bare liveness probe only — no agent
  // names, topology, or counts. Internal monitoring authenticates with RESEARCH_SECRET.
  // The fleet version stays behind auth too (review of #REQ-260908-betredge-01):
  // the only consumer is our own tooling, so a public field is surface with no benefit.
  if (!verifyBearer(req, process.env.RESEARCH_SECRET)) {
    return NextResponse.json({ status, db: "ok", liveness, commit, timestamp: new Date().toISOString() });
  }

  return NextResponse.json({
    status,
    db: "ok",
    db_latency_ms: db.latency_ms,
    liveness,
    readiness: { runtime, history },
    commit,
    fleet,
    timestamp: new Date().toISOString(),
    core: {
      total: CORE_AGENTS.length,
      alive: coreAlive,
      stale: coreStale,
      offline: coreOffline,
    },
    signal_only: {
      total: SIGNAL_ONLY_AGENTS.length,
      alive: signalAlive,
      offline: signalOffline,
      mode: tennisActive ? "active_signal" : "gated",
      latest_activity: latestTennisAt ? new Date(latestTennisAt).toISOString() : null,
      predictions: Number(tennisActivity?.predictions ?? 0),
      signals: Number(tennisActivity?.signals ?? 0),
    },
    agents,
  });
}

// Python agents POST heartbeats here via DASHBOARD_URL/api/health
export async function POST(req: Request) {
  // Default-deny: a missing RESEARCH_SECRET must close the endpoint, not open
  // it (same pattern as the cron routes). Unauthenticated writes are never ok.
  if (!verifyBearer(req, process.env.RESEARCH_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = await req.json() as { agent_name?: string; detail?: string };
  const name = body.agent_name;
  if (!name) return NextResponse.json({ error: "agent_name required" }, { status: 400 });

  await dbQuery(
    `INSERT INTO agent_heartbeats (agent_name, last_seen, status_detail)
     VALUES ($1, NOW(), $2)
     ON CONFLICT (agent_name) DO UPDATE SET last_seen = NOW(), status_detail = EXCLUDED.status_detail`,
    [name, body.detail ?? null]
  );

  return NextResponse.json({ ok: true });
}
