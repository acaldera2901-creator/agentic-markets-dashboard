import { NextResponse } from "next/server";
import { resolveAccessState, type AccessState } from "@/lib/auth";
import { isUnlocked, showcaseDailyRanking, showcaseAllowance, currentShowcaseDay } from "@/lib/access-projection";
import { verifyBearer } from "@/lib/admin-auth";
// #PRELAUNCH-AUDIT: chiavi premium in lib/enrichment-gate (single source, condivise
// con /api/data che prima leakava l'enrichment grezzo al tier Base).
import { PREMIUM_ENRICHMENT_KEYS } from "@/lib/enrichment-gate";

export const dynamic = "force-dynamic";
import {
  buildModel,
  predict,
  computeExtraMarkets,
  computeGoalsSummary,
  blendWithMarket,
  devig1x2,
  MARKET_BLEND_ALPHA,
  MatchResult,
  modelPoolIsCoherent,
} from "@/lib/poisson-model";
import { applyTemperature } from "@/lib/calibration";
import { pronosticoDaCongelare } from "@/lib/kickoff-freeze";
import { logPredictionSnapshot } from "@/lib/prediction-log";
import { PREDICTION_WINDOW_DAYS } from "@/lib/prediction-window";
import { footballSurfaceDecision, surfaceFloorFor } from "@/lib/surfacing-gate";
import { favouritePick } from "@/lib/pick-selection";
import {
  SUMMER_LEAGUES,
  isSummerLeague,
  fetchSummerHistory,
  fetchSummerFixtures,
  matchModelTeam,
} from "@/lib/summer-leagues";
import { fetchHistory, fetchFixtures } from "@/lib/football-data";
import { fetchOdds, OddsResult } from "@/lib/odds-api";
import { abbinaQuote } from "@/lib/odds-join";
import { seedOddsRemaining, persistOddsRemaining } from "@/lib/odds-quota";
import { computeCrossCompetitionForms, computePiRatings, computeTeamForms } from "@/lib/pi-rating";
import { fetchLeagueXG, matchTeam, xgBlendBaseline } from "@/lib/understat";
import { fetchMatchWeather } from "@/lib/weather";
import {
  fetchApiFixtures,
  fetchPrediction,
  fetchInjuries,
  matchFixture,
} from "@/lib/api-football-enrichment";

export const maxDuration = 300;

import { dbQuery, dbQueryStrict } from "@/lib/db";
import { createLastGood } from "@/lib/last-good"; // #DB-OUTAGE-1217
import { syncMatchPredictionsToUnified } from "@/lib/unified-adapter";
import { fetchGoalscorerByMatch } from "@/lib/goalscorer-fetch";
import { type GoalscorerMarket } from "@/lib/goalscorer-model";
import { buildSoftLookup } from "@/lib/soft-lookup";
import { dedupeByFixture } from "@/lib/dedupe-fixtures"; // #DUP-FIXTURES-0821
import { splitUnifiedFallback } from "@/lib/board-merge"; // #NATIONS-BOARD-0929
import { MATCH_PREDICTIONS_UPSERT_SQL } from "@/lib/match-predictions-upsert"; // #RECORD-ATOMICO-0930

// #DUP-FIXTURES-0821 — si PRENDONO più righe di quante se ne servano.
// Il cap era applicato PRIMA della deduplica: i 22 doppioni fra fonti
// consumavano 22 posti dentro il limite, e altrettante partite vere non
// arrivavano mai in board. Ora: si prende con margine, si deduplica per
// identità della partita, POI si taglia. La dimensione servita non cambia.
const BOARD_ROWS = 120;   // partite reali che vanno in board
const FETCH_ROWS = 200;   // margine per i doppioni fra fonti

const LEAGUES: Record<string, string> = {
  SA: "Serie A",
  PL: "Premier League",
  PD: "La Liga",
  BL1: "Bundesliga",
  FL1: "Ligue 1",
  CL: "Champions League",
  EL: "Europa League",
  WC: "World Cup",
  // Summer-calendar leagues (#SUMMER-LEAGUES-1, APPROVE Andrea 2026-06-12).
  // Display names drive the per-league surfacing floor — keep aligned with
  // lib/surfacing-gate.ts CLUB_FLOOR_OVERRIDES and lib/summer-leagues.ts.
  ...SUMMER_LEAGUES,
};

type PredictionRow = {
  id: number;
  match_id: string;
  league: string;
  league_name: string;
  home_team: string;
  away_team: string;
  kickoff: string;
  p_home: number;
  p_draw: number;
  p_away: number;
  lambda_home: number | null;
  lambda_away: number | null;
  odds_home: number | null;
  odds_draw: number | null;
  odds_away: number | null;
  edge: number | null;
  best_selection: string | null;
  model_matches: number | null;
  computed_at: string;
  match_type?: string | null;
  is_estimate?: boolean;
  enrichment?: EnrichmentPayload | null;
};

// When real market odds are missing we must NOT fabricate odds or an edge:
// the customer could not tell a real value-bet from an invented one, which is a
// legal-claim risk ("value" over the market). Instead we expose the model's
// probabilities only, mark the row as an estimate (is_estimate=true) and leave
// edge/odds null so the frontend never flags it as a value-bet.
function markModelEstimate(row: PredictionRow): PredictionRow {
  const hasRealOdds =
    row.odds_home != null && row.odds_draw != null && row.odds_away != null;

  if (hasRealOdds) {
    return { ...row, is_estimate: false };
  }

  // No real market odds: model estimate only — no synthetic odds, no edge.
  return {
    ...row,
    odds_home: null,
    odds_draw: null,
    odds_away: null,
    edge: null,
    is_estimate: true,
  };
}

// ─── Per-tier read projection (P0: stop premium enrichment leaking to Base) ─────
//
// Anonymous / free (non-PotD): row is locked — the pick, the full 1X2 triple,
//   the edge and all enrichment are stripped; the matchup, the kickoff and the
//   two headline numbers stay visible (see `lockedHeadline`).
// base/premium/admin or the free Pick of the Day: unlocked.
// The public paid plan is `base`, so active paid users see the advanced enrichment.

// Advanced enrichment keys — stripped for anonymous/free/pending users.

type ProjectedPredictionRow = Partial<PredictionRow> & {
  match_id: string;
  league: string;
  league_name: string;
  home_team: string;
  away_team: string;
  kickoff: string;
  locked: boolean;
  pick_of_day: boolean;
  /** #RESTYLING-0921 — solo sulle righe chiuse: i due numeri dell'esito di
   *  punta, senza dire quale sia. */
  model_prob?: number | null;
  market_odds?: number | null;
};

// #RESTYLING-0921 — COSA VEDE UNA RIGA CHIUSA, e perché.
//
// Prima: niente. La proiezione teneva solo la partita e il calcio d'inizio,
// quindi da anonimo la Home scriveva «MODEL —» su tutto e le fasce che
// confrontano modello e mercato (Top opportunities, High edge) non
// renderizzavano affatto — un muro davanti alla vetrina, cioè il contrario di
// ciò che il prodotto deve dimostrare prima di chiedere un pagamento
// (decisione Andrea, ROUND 2 in docs/redesign-brief-digest.md).
//
// Ora: i DUE NUMERI dell'esito che la card mostrerebbe da sbloccata — la
// probabilità del modello e la quota reale di quello stesso esito — senza dire
// QUALE esito sia. Model, Market e quindi l'Edge diventano veri per tutti; la
// pick (il lato su cui scommettere), la motivazione, la confidenza e l'analisi
// profonda restano dietro il piano.
//
// L'esito è il favorito del modello, che con #PICK-SEMPRE-0911
// (PICK_SEMPRE_FAVORITO) è anche `best_selection`: il numero mostrato da chiusa
// è quindi lo STESSO che comparirà dopo lo sblocco. Se cambiasse, la vetrina
// mentirebbe due volte.
function lockedHeadline(p: PredictionRow): { prob: number | null; odds: number | null } {
  const legs: Array<[number | null | undefined, number | null | undefined]> = [
    [p.p_home, p.odds_home],
    [p.p_draw, p.odds_draw],
    [p.p_away, p.odds_away],
  ];
  let best: { prob: number; odds: number | null } | null = null;
  for (const [prob, odds] of legs) {
    if (prob == null || !Number.isFinite(prob)) continue;
    if (best == null || prob > best.prob) best = { prob, odds: odds ?? null };
  }
  return best ?? { prob: null, odds: null };
}

function projectPredictionRow(
  p: PredictionRow,
  state: AccessState,
  rankInSport: number
): ProjectedPredictionRow {
  const base = {
    match_id: p.match_id,
    league: p.league,
    league_name: p.league_name,
    home_team: p.home_team,
    away_team: p.away_team,
    kickoff: p.kickoff,
    computed_at: p.computed_at,
    match_type: p.match_type ?? null,
    pick_of_day: rankInSport === 0,
  };

  if (!isUnlocked(state, rankInSport)) {
    // Locked: matchup + i due numeri dell'esito di punta. Il resto — pick,
    // tripla, edge, enrichment — non esce.
    const head = lockedHeadline(p);
    return { ...base, locked: true, model_prob: head.prob, market_odds: head.odds };
  }

  const isPaid = state === "base" || state === "premium" || state === "admin_full";
  // Deep Analysis (form, xG, infortuni, venue, lambdas…) è PRO-only (#PLANS-3TIER-1):
  // base vede pick/probabilità/edge ma NON i blocchi deep dell'enrichment.
  const isPro = state === "premium" || state === "admin_full";

  let enrichment: EnrichmentPayload | null = p.enrichment ?? null;
  if (enrichment && !isPro) {
    const e: Record<string, unknown> = { ...(enrichment as Record<string, unknown>) };
    for (const k of PREMIUM_ENRICHMENT_KEYS) delete e[k];
    // extra_markets: l'edge per-mercato resta ai paganti (base+); free lo perde.
    const em = e.extra_markets as Array<Record<string, unknown>> | undefined;
    if (Array.isArray(em)) {
      e.extra_markets = em.map((market) => {
        const rest = { ...market };
        if (!isPaid) delete rest.edge;
        return rest;
      });
    }
    enrichment = e as EnrichmentPayload;
  }

  return {
    ...base,
    locked: false,
    p_home: p.p_home,
    p_draw: p.p_draw,
    p_away: p.p_away,
    lambda_home: p.lambda_home,
    lambda_away: p.lambda_away,
    odds_home: p.odds_home,
    odds_draw: p.odds_draw,
    odds_away: p.odds_away,
    edge: p.edge,
    best_selection: p.best_selection,
    model_matches: p.model_matches,
    is_estimate: p.is_estimate,
    enrichment,
  };
}

// #PLAYER-GOALSCORER (B-serve): batch-fetch player_profiles + player_odds per le
// partite della pagina e costruisce i mercati marcatore per match. Fail-soft:
// dbQuery ritorna [] su tabelle assenti/errore (la migration e` GATED), quindi
// finche` i dati non sono live il blocco semplicemente non compare e le card
// restano identiche a oggi. Join: player_odds.match_id == match_id servito.
async function fetchGoalscorerMarkets(
  rows: PredictionRow[]
): Promise<Map<string, GoalscorerMarket[]>> {
  return fetchGoalscorerByMatch(
    rows.map((p) => ({
      matchId: p.match_id,
      homeTeam: p.home_team,
      awayTeam: p.away_team,
      lambdaHome: p.lambda_home,
      lambdaAway: p.lambda_away,
    }))
  );
}

// Leagues supported by Understat (no CL/EL)
const UNDERSTAT_LEAGUES = new Set(["SA", "PL", "PD", "BL1", "FL1"]);


function wait(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

// ─── Understat cache helpers ─────────────────────────────────────────────────

type XGMap = Record<string, { xg_home: number; xga_home: number; xg_away: number; xga_away: number; npxg_home: number; npxg_away: number; ppda: number; form: string; xpts: number; name: string }>;

async function getCachedXG(league: string): Promise<XGMap> {
  const rows = await dbQuery<{ data: XGMap; cached_at: string }>(
    `SELECT data, cached_at FROM understat_cache WHERE league = $1`,
    [league]
  );
  if (rows.length) {
    const age = (Date.now() - new Date(rows[0].cached_at).getTime()) / 3_600_000;
    if (age < 6) return rows[0].data; // fresh enough
  }
  return {};
}

async function refreshXGCache(league: string): Promise<XGMap> {
  const data = await fetchLeagueXG(league);
  if (Object.keys(data).length) {
    await dbQuery(
      `INSERT INTO understat_cache (league, data, cached_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (league) DO UPDATE SET data = EXCLUDED.data, cached_at = NOW()`,
      [league, JSON.stringify(data)]
    );
  }
  return data;
}

async function getXGForLeague(league: string): Promise<XGMap> {
  if (!UNDERSTAT_LEAGUES.has(league)) return {};
  const cached = await getCachedXG(league);
  if (Object.keys(cached).length) return cached;
  return await refreshXGCache(league);
}

// ─── Main computation ────────────────────────────────────────────────────────

interface EnrichmentPayload {
  pi_home?: number;
  pi_away?: number;
  xg_home?: number;
  xga_home?: number;
  xg_away?: number;
  xga_away?: number;
  npxg_home?: number;
  npxg_away?: number;
  ppda_home?: number;
  ppda_away?: number;
  form_home?: string;
  form_away?: string;
  injuries_home?: string[];
  injuries_away?: string[];
  weather?: { temp: number; wind: number; condition: string; rain: number; icon: string } | null;
  api_pct_home?: number;
  api_pct_draw?: number;
  api_pct_away?: number;
  api_advice?: string;
  research?: string;
  extra_market_odds?: Partial<Record<string, number>>;
  reliability?: string;
  team_matches?: number;
  // Mercati soft (corner/cartellini/falli) — Pro-only (#SOFT-MARKETS).
  // Attaccato dalla query soft_predictions nel GET; strip per non-Pro in
  // PREMIUM_ENRICHMENT_KEYS. Non-Pro ma con dati: soft_locked=true (no values).
  soft?: {
    corners?: { expected: number; main_line: number; p_over: number; is_generic: boolean };
    cards?: { expected: number; main_line: number; p_over: number; is_generic: boolean };
    fouls?: { expected: number; main_line: number; p_over: number; is_generic: boolean };
  };
  soft_locked?: boolean;
  // True when the kickoff time comes from a real source (fd non-midnight, or
  // api-football provided a date). Lets the client distinguish a genuine
  // 00:00 UTC kickoff (NA evening slot at the 2026 World Cup) from the
  // football-data "time unconfirmed" midnight placeholder. Not premium:
  // survives the per-tier enrichment strip.
  time_confirmed?: boolean;
  // Confidence-surfacing gate flag (Wave 1). Same contract as the Python
  // national path's notes.surface. below_floor=true -> the frontend shows the
  // row without a pick direction/edge ("no clear favourite"). Probability-
  // neutral: p_home/p_draw/p_away and confidence_score are never altered.
  surface?: { below_floor: boolean; floor: number };
}

async function computeAndStore(): Promise<{ stored: number; leagues: string[] }> {
  // #WC-DEDUP-2: la WC NON si calcola qui — è di proprietà della pipeline Python
  // `football-worldcup-v2-elo` (unified_predictions, con odds Pinnacle reali). Il
  // modello TS non ha dati WC affidabili e scriveva righe placeholder in
  // match_predictions che oscuravano quelle vere (#WC-DEDUP-1).
  const codes = Object.keys(LEAGUES).filter((c) => c !== "WC");
  // Summer leagues are not on the football-data.org free tier: their history
  // comes from the shipped lab snapshot and their fixtures from ESPN/Odds API
  // events (lib/summer-leagues.ts). Everything downstream is shared.
  const fdCodes = codes.filter((code) => !isSummerLeague(code));
  const summerCodes = codes.filter(isSummerLeague);
  const stored: string[] = [];
  const season = new Date().getFullYear();

  // #ODDS-QUOTA-GUARD: semina il remaining condiviso PRIMA del batch /odds così
  // il gate in fetchOdds è attivo già dalla prima lega (protegge il budget
  // tennis/Python dal drain del path football).
  await seedOddsRemaining();

  // ── BATCH 1: historical results (fd.org calls — fd leagues only) ─────────
  const t0 = Date.now();
  const histories = await Promise.all(
    fdCodes.map(async (code) => ({ code, results: await fetchHistory(code) }))
  );
  // Summer-league history: shipped snapshot (no network, no rate limit).
  const summerHistories = summerCodes.map((code) => ({
    code,
    results: fetchSummerHistory(code).map((m) => ({
      id: "",
      utcDate: "",
      status: "FINISHED",
      minute: null,
      ...m,
    })) as Awaited<ReturnType<typeof fetchHistory>>,
  }));

  // Rate limiter: football-data.org free tier = 10 req/min. Used 7 — wait for window reset.
  const elapsed = Date.now() - t0;
  await wait(Math.max(62_000 - elapsed, 1_000));

  // ── BATCH 2: fixtures + odds + Understat xG + API-Football fixture lists ─
  const [fixtureResults, oddsResults, xgResults, apifixResults] =
    await Promise.all([
      Promise.all(
        codes.map(async (code) => ({
          code,
          fixtures: isSummerLeague(code)
            ? await fetchSummerFixtures(code)
            : await fetchFixtures(code),
        }))
      ),
      Promise.all(codes.map(async (code) => ({ code, odds: await fetchOdds(code) }))),
      Promise.all(
        codes.map(async (code) => ({
          code,
          // Understat has no coverage for the summer leagues — skip the call.
          xg: isSummerLeague(code) ? ({} as XGMap) : await getXGForLeague(code),
        }))
      ),
      Promise.all(
        codes.map(async (code) => ({
          code,
          apifix: isSummerLeague(code) ? [] : await fetchApiFixtures(code, season),
        }))
      ),
    ]);

  // Build lookup maps
  const oddsMap: Record<string, Record<string, OddsResult>> = {};
  for (const { code, odds } of oddsResults) {
    oddsMap[code] = {};
    for (const o of odds) oddsMap[code][`${o.homeNorm}|${o.awayNorm}`] = o;
  }

  const xgMap: Record<string, XGMap> = {};
  for (const { code, xg } of xgResults) xgMap[code] = xg;

  const apifixMap: Record<string, typeof apifixResults[0]["apifix"]> = {};
  for (const { code, apifix } of apifixResults) apifixMap[code] = apifix;

  // Load existing research summaries once
  const researchRows = await dbQuery<{ match_id: string; summary: string }>(
    `SELECT match_id, summary FROM match_research WHERE created_at > NOW() - INTERVAL '48 hours'`
  );
  const researchMap: Record<string, string> = {};
  for (const r of researchRows) researchMap[r.match_id] = r.summary;

  // #FORMA-TUTTE-1026: one form table over every football-data history already
  // fetched above (same team names across competitions). Zero extra API calls.
  const crossForms = computeCrossCompetitionForms(
    histories.map(({ results }) =>
      results.map((r) => ({
        utcDate: r.utcDate,
        homeTeam: r.homeTeam,
        awayTeam: r.awayTeam,
        homeGoals: r.homeGoals!,
        awayGoals: r.awayGoals!,
      })),
    ),
    t0,
  );

  // ── Per-league computation ───────────────────────────────────────────────
  for (const { code, results } of [...histories, ...summerHistories]) {
    const training: MatchResult[] = results.map((r) => ({
      homeTeam: r.homeTeam,
      awayTeam: r.awayTeam,
      homeGoals: r.homeGoals!,
      awayGoals: r.awayGoals!,
    }));

    const model = buildModel(training);
    if (!model) {
      console.log(`[${code}] insufficient data (${training.length} matches)`);
      continue;
    }

    // Compute Pi Ratings and form from the same training data (free)
    const piRatings = computePiRatings(training);
    const teamForms = computeTeamForms(training);
    const leagueXG = xgMap[code] ?? {};
    // Football V4: xG enters the model, not just the enrichment display. Teams
    // or leagues without Understat coverage fall back to pure-goals ratings.
    // #XG-1001: shadow until XG_BLEND_ENABLED=1 — see xgBlendBaseline.
    const xgBaseline = xgBlendBaseline(leagueXG);
    const apiFixtures = apifixMap[code] ?? [];

    const fixtures = fixtureResults.find((f) => f.code === code)?.fixtures ?? [];
    console.log(`[${code}] model on ${model.matchCount} matches → ${fixtures.length} fixtures${xgBaseline ? " (xG blend on)" : ""}`);

    for (const fix of fixtures) {
      // #FREEZE-KICKOFF-0911: a palla che rotola il pronostico resta fermo.
      // Il perche' e cosa NON viene toccato (punteggi live, settlement, storia)
      // stanno in lib/kickoff-freeze.ts, insieme alle misure che l'hanno
      // motivato. Il tennis e' congelato dalla stessa regola, in SQL, dentro
      // lib/tennis-adapter.ts.
      if (pronosticoDaCongelare(fix.utcDate)) continue;

      // Summer leagues: fixture names come from ESPN/Odds API and can drift
      // from the snapshot names ("HJK Helsinki" vs "HJK") → resolve against
      // the model roster; unmatched team = skip, never guess (fail-closed).
      let homeName = fix.homeTeam;
      let awayName = fix.awayTeam;
      if (isSummerLeague(code)) {
        const roster = Object.keys(model.strengths);
        const h = matchModelTeam(fix.homeTeam, roster);
        const a = matchModelTeam(fix.awayTeam, roster);
        if (!h || !a) {
          console.log(`[${code}] unmatched team, skipped: ${fix.homeTeam} vs ${fix.awayTeam}`);
          continue;
        }
        homeName = h;
        awayName = a;
      }
      const probs = predict(homeName, awayName, model, {
        home: matchTeam(homeName, leagueXG),
        away: matchTeam(awayName, leagueXG),
        league: xgBaseline,
      });
      if (!probs) continue;

      // #BOARD-PICKS-0910 — l'abbinamento sta in `lib/odds-join.ts`, con i suoi
      // test. Qui c'era l'uguaglianza esatta della chiave piu' un fallback a
      // token chiuso dentro `isSummerLeague(code)`: i campionati top ne
      // restavano fuori, e misurato il 10/09 perdevano il prezzo su 56 righe su
      // 95 PUR AVENDOLO sull'API (`ACF Fiorentina` non uguaglia `Fiorentina`,
      // `Genoa CFC` non uguaglia `Genoa`). Senza prezzo non si calcola
      // `best_selection` (riga ~519) e non si applica il blend di mercato, che
      // su 2.608 partite chiuse porta il 18% netto di righe sopra il floor:
      // doppia penalita' proprio sulle partite che la gente guarda.
      // Il fallback ora vale per tutte le leghe E richiede una candidata UNICA:
      // il ciclo di prima prendeva la PRIMA che combaciava, quindi con due
      // partite dai nomi simili attaccava un prezzo arbitrario in silenzio.
      const abbinamento = abbinaQuote(fix.homeTeam, fix.awayTeam, oddsMap[code]);
      const odds = abbinamento.quota ?? undefined;
      if (abbinamento.via === "token") {
        console.log(`[${code}] quote abbinate per token: ${fix.homeTeam} vs ${fix.awayTeam}`);
      } else if (abbinamento.via === "ambiguo") {
        // Non e' rumore: e' il caso in cui prima si sceglieva a caso.
        console.log(
          `[${code}] quote AMBIGUE (${abbinamento.candidate} candidate), nessuna quota: ${fix.homeTeam} vs ${fix.awayTeam}`,
        );
      }
      // Quality-first (#SUMMER-LEAGUES-1): the lab validated these leagues on
      // the BLEND (0.3 model + 0.7 market). A summer fixture without real
      // odds would be served on the snapshot Poisson alone — not what was
      // validated → not served at all.
      if (isSummerLeague(code) && !odds) continue;

      // ── Market blend (PROPOSAL B) ───────────────────────────────────────────
      // When real 1X2 odds exist, pull the served probabilities toward the
      // de-vigged closing line (p = α·model + (1−α)·market, α=MARKET_BLEND_ALPHA).
      // The blended triple is THE number served, stored and edged. No real odds →
      // market=null → blendWithMarket is the identity → today's behaviour exactly
      // (fail-safe, P0 #2 intact: no synthetic market is ever invented).
      // #CALIB-1: temperature scaling (tau=1.20) BEFORE the blend — fixes the
      // measured overconfidence of the model (draws under-predicted ~1.7pp).
      // Rows with odds blend the CALIBRATED model with the market; no-odds
      // estimate rows serve the calibrated model directly (where it matters
      // most). prediction_log's model_p_* records this calibrated triple — it
      // is what actually enters the blend.
      const modelProbs = applyTemperature({ pHome: probs.pHome, pDraw: probs.pDraw, pAway: probs.pAway });
      const marketDevig = odds
        ? devig1x2(odds.oddsHome, odds.oddsDraw, odds.oddsAway)
        : null;
      const served = blendWithMarket(modelProbs, marketDevig);
      const blendAlpha = marketDevig ? MARKET_BLEND_ALPHA : null;
      probs.pHome = served.pHome;
      probs.pDraw = served.pDraw;
      probs.pAway = served.pAway;

      // P0 #3: predictions built on too few matches per team (e.g. CL/EL early
      // rounds) are not reliable. Never compute an edge or a value-bet selection
      // for them — they are shown only as flagged model estimates.
      // NB: edge is computed on the POST-blend probability. Since the blend tilts
      // toward the line, the edge shrinks (correct: true edge over the close ≈ 0).
      // #COVERAGE-0812-L2bis: una competizione cross-lega non ha un pool su una
      // scala sola (vedi modelPoolIsCoherent), quindi non puo' produrre un edge
      // nemmeno quando le partite bastano. Il gate di numerosita' da solo non la
      // fermava: a 4 partite a squadra la riga diventava "reliable" e dalla terza
      // giornata di Champions usciva un pick su un pool di 4-8 partite.
      const poolCoherent = modelPoolIsCoherent(code);
      const canClaimEdge = probs.reliable && poolCoherent;

      // #PICK-FAVOURITE-0812: the selection is the blend FAVOURITE — the same
      // outcome the surfacing gate measures and settlement grades — not the
      // max-edge outcome (on blended probs the edge sign is model noise and
      // lands on longshots; see lib/pick-selection.ts for the live measurement).
      // edge is the favourite's own edge vs its de-vigged price (can be < 0).
      let edge: number | null = null;
      let bestSel: string | null = null;
      if (odds && canClaimEdge) {
        const fav = favouritePick(
          probs.pHome, probs.pDraw, probs.pAway,
          odds.oddsHome, odds.oddsDraw, odds.oddsAway
        );
        bestSel = fav.selection;
        edge = fav.edge;
      }

      // ── Build enrichment payload ─────────────────────────────────────────
      const enrichment: EnrichmentPayload = {};
      // Le due ragioni per cui non c'e' un pick sono DIVERSE e vanno distinte:
      // "non abbiamo abbastanza partite" e' temporaneo e si risolve giocando,
      // "il pool non e' su una scala sola" e' strutturale e si risolve solo con
      // un modello nuovo (#COVERAGE-0812-L2b). La card lo dice all'utente in
      // buildFootballWhy, quindi l'etichetta non e' solo diagnostica.
      if (!probs.reliable) {
        enrichment.reliability = "insufficient_data";
        enrichment.team_matches = probs.teamMatches;
        console.log(
          `[${code}] insufficient_data: ${fix.homeTeam} vs ${fix.awayTeam} (min ${probs.teamMatches} matches/team)`
        );
      } else if (!poolCoherent) {
        enrichment.reliability = "cross_competition";
        enrichment.team_matches = probs.teamMatches;
        console.log(
          `[${code}] cross_competition: ${fix.homeTeam} vs ${fix.awayTeam} — pool non coerente, nessun pick`
        );
      }

      // Confidence-surfacing gate (Wave 1). The floor is on the model's
      // FAVOURITE by probability (max-prob = the served confidence_score the
      // board renders). NB since #PICK-FAVOURITE-0812 best_selection IS that
      // same favourite, so the two agree by construction; the sentence that used
      // to live here ("best_selection is the max-EDGE pick") described the
      // pre-0812 behaviour and outlived it. When the favourite's probability is below the
      // club floor there is "no clear favourite", so the frontend drops the pick
      // direction/edge regardless of any edge selection. Probability-neutral:
      // p_home/p_draw/p_away, edge and best_selection are all left untouched; we
      // only attach a flag (same contract as the Python notes.surface).
      const confidenceScore = Math.round(
        Math.max(probs.pHome, probs.pDraw, probs.pAway) * 100
      );
      // Per-league floor (#SUMMER-LEAGUES-1): resolved from the served
      // competition name so Allsvenskan/League of Ireland get their stricter
      // lab floor; every current league resolves to the standard 56.
      const clubFloor = surfaceFloorFor("football", LEAGUES[code]);
      // #TRE-LIVELLI-0925 (Andrea, 25/09): il flag torna binario. Il floor
      // decide di nuovo per il calcio, indipendente da PICK_SEMPRE_FAVORITO —
      // vedi il commento su `footballSurfaceDecision` in surfacing-gate.ts.
      const surface = footballSurfaceDecision(confidenceScore, clubFloor);
      if (surface.belowFloor) {
        enrichment.surface = { below_floor: true, floor: clubFloor };
      }

      // Pi Rating
      const piH = piRatings[homeName];
      const piA = piRatings[awayName];
      if (piH) enrichment.pi_home = Math.round(piH.home);
      if (piA) enrichment.pi_away = Math.round(piA.away);

      // xG from Understat
      const xgH = matchTeam(homeName, leagueXG);
      const xgA = matchTeam(awayName, leagueXG);
      if (xgH) {
        enrichment.xg_home = xgH.xg_home;
        enrichment.xga_home = xgH.xga_home;
        enrichment.npxg_home = xgH.npxg_home;
        enrichment.ppda_home = xgH.ppda;
      }
      if (xgA) {
        enrichment.xg_away = xgA.xg_away;
        enrichment.xga_away = xgA.xga_away;
        enrichment.npxg_away = xgA.npxg_away;
        enrichment.ppda_away = xgA.ppda;
      }

      // Form from history. #FORMA-TUTTE-1026: football-data leagues read the
      // all-competition form (league + CL); the summer snapshot has its own
      // naming, so those leagues keep their league-only form.
      const summerForm = isSummerLeague(code);
      const formH = summerForm ? teamForms[homeName] : crossForms[homeName];
      const formA = summerForm ? teamForms[awayName] : crossForms[awayName];
      if (formH) enrichment.form_home = formH.form;
      if (formA) enrichment.form_away = formA.form;

      // Research from Ollama (Python agent)
      if (researchMap[fix.id]) enrichment.research = researchMap[fix.id];

      // Resolve api-football fixture early — used for time correction + enrichment
      const apifix = matchFixture(fix.homeTeam, fix.awayTeam, apiFixtures);

      // football-data.org free tier returns 00:00:00 UTC as placeholder when time unconfirmed.
      // Prefer api-football.com date when available and not also midnight.
      const fdMidnight = fix.utcDate.includes("T00:00:00");
      const apifixDate = apifix?.date ? new Date(apifix.date) : null;
      const apifixMidnight = apifixDate ? (apifixDate.getUTCHours() === 0 && apifixDate.getUTCMinutes() === 0) : true;
      const finalKickoff = fdMidnight && apifixDate && !apifixMidnight
        ? apifixDate.toISOString()
        : fix.utcDate;
      // Confirmed unless ONLY the midnight placeholder exists: a second source
      // (api-football) agreeing on 00:00 corroborates a real midnight slot.
      enrichment.time_confirmed = !fdMidnight || apifixDate !== null;

      // Weather (async, only for matches within 48h)
      const kickoffDate = new Date(finalKickoff);
      const hoursUntil = (kickoffDate.getTime() - Date.now()) / 3_600_000;
      if (hoursUntil >= 0 && hoursUntil <= 48) {
        try {
          enrichment.weather = await fetchMatchWeather(fix.homeTeam, kickoffDate);
        } catch {
          // non-blocking
        }
      }

      // Extra market odds from The Odds API (stored for edge computation in GET)
      if (odds?.extra) {
        const mo: Partial<Record<string, number>> = {};
        for (const [k, v] of Object.entries(odds.extra)) {
          if (v != null) mo[k] = v;
        }
        if (Object.keys(mo).length) enrichment.extra_market_odds = mo;
      }

      // API-Football: injuries + prediction (only for value bets or matches within 72h)
      const isValueBet = edge != null && edge > 0.03;
      if (hoursUntil >= 0 && hoursUntil <= 72 && (isValueBet || hoursUntil <= 24)) {
        if (apifix) {
          try {
            const [pred, injuries] = await Promise.all([
              fetchPrediction(apifix.fixtureId),
              fetchInjuries(apifix.fixtureId, { home: apifix.homeTeam, away: apifix.awayTeam }),
            ]);
            if (pred) {
              enrichment.api_pct_home = pred.pct_home;
              enrichment.api_pct_draw = pred.pct_draw;
              enrichment.api_pct_away = pred.pct_away;
              enrichment.api_advice = pred.advice;
            }
            if (injuries.home.length) enrichment.injuries_home = injuries.home;
            if (injuries.away.length) enrichment.injuries_away = injuries.away;
          } catch {
            // non-blocking
          }
        }
      }

      // Upsert e regole della riga (record atomico, giro senza quote, kickoff):
      // lib/match-predictions-upsert.ts, coperto da un test su Postgres vero.
      await dbQuery(
        MATCH_PREDICTIONS_UPSERT_SQL,
        [
          fix.id, code, LEAGUES[code], fix.homeTeam, fix.awayTeam, finalKickoff,
          probs.pHome, probs.pDraw, probs.pAway, probs.lambdaHome, probs.lambdaAway,
          odds?.oddsHome ?? null, odds?.oddsDraw ?? null, odds?.oddsAway ?? null,
          edge, bestSel, model.matchCount,
          JSON.stringify(enrichment),
          enrichment.time_confirmed === true,
        ]
      );
      stored.push(code);

      // PROPOSAL A: append an immutable snapshot of exactly what we served, with
      // both served (post-blend) and raw model probabilities + the de-vigged
      // market, so live calibration is measurable. Fail-soft: never breaks serve.
      await logPredictionSnapshot({
        matchId: fix.id,
        league: code,
        homeTeam: fix.homeTeam,
        awayTeam: fix.awayTeam,
        kickoff: finalKickoff,
        served,
        model: modelProbs,
        lambdaHome: probs.lambdaHome,
        lambdaAway: probs.lambdaAway,
        oddsHome: odds?.oddsHome ?? null,
        oddsDraw: odds?.oddsDraw ?? null,
        oddsAway: odds?.oddsAway ?? null,
        market: marketDevig,
        modelVersion: "football-v4-xg-model",
        blendAlpha,
      });
    }
  }

  await dbQuery(
    `DELETE FROM match_predictions WHERE kickoff < NOW() - INTERVAL '24 hours'`
  );

  // #ODDS-QUOTA-GUARD: persiste l'ultimo remaining osservato così il prossimo
  // cold start (cron +2h) semina il gate senza ripartire da zero.
  await persistOddsRemaining();

  return { stored: stored.length, leagues: [...new Set(stored)] };
}

// ─── Off-season fallback (PROPOSAL #016) ─────────────────────────────────────
//
// When match_predictions is empty (domestic leagues paused, no WC model in the
// TS Poisson path — it has no finished WC matches to train on), serve the
// Python national-model rows already published to unified_predictions (World
// Cup paper tier). Honesty rules preserved: odds/edge stay null, so
// markModelEstimate flags every fallback row as a model estimate and the
// frontend can never present it as a value bet. Rows without the full 1X2
// distribution in notes are skipped (fail-closed, no fabricated numbers).

type UnifiedFallbackRow = {
  external_event_id: string | null;
  source_id: string | null;
  league: string | null;
  competition: string;
  home_team: string | null;
  away_team: string | null;
  starts_at: string;
  pick: string | null;
  notes: string | null;
  signal_type: string | null;
  edge_percent: number | null;
  enrichment: Record<string, unknown> | null;
  updated_at: string;
};

const FALLBACK_SELECTIONS = new Set(["HOME", "DRAW", "AWAY"]);

function unifiedToPredictionRow(u: UnifiedFallbackRow): PredictionRow | null {
  if (!u.home_team || !u.away_team) return null;
  let notes: {
    p_home?: unknown; p_draw?: unknown; p_away?: unknown;
    odds_home?: unknown; odds_draw?: unknown; odds_away?: unknown;
  };
  try {
    notes = JSON.parse(u.notes ?? "");
  } catch {
    return null; // old rows without the distribution: skip, never invent
  }
  const pHome = Number(notes?.p_home);
  const pDraw = Number(notes?.p_draw);
  const pAway = Number(notes?.p_away);
  if (![pHome, pDraw, pAway].every((p) => Number.isFinite(p) && p >= 0 && p <= 1)) {
    return null;
  }
  const matchId = u.external_event_id ?? u.source_id;
  if (!matchId) return null;
  const pick = (u.pick ?? "").toUpperCase();

  // Real market odds are exposed ONLY on promoted signal rows (#018). Paper
  // rows may carry reference odds in notes, but the v1 board must never
  // compute a value-bet from a row the publication gate kept on paper.
  const isSignal = u.signal_type === "signal";
  const oddsHome = isSignal ? Number(notes?.odds_home) : NaN;
  const oddsDraw = isSignal ? Number(notes?.odds_draw) : NaN;
  const oddsAway = isSignal ? Number(notes?.odds_away) : NaN;
  const hasOdds = [oddsHome, oddsDraw, oddsAway].every(
    (o) => Number.isFinite(o) && o > 1
  );

  // World Cup goal markets: the Python national-Poisson model already writes the
  // expected goals to enrichment.lambdas — surface them so the shared hydrate step
  // computes Over/Under + goals_summary for WC rows too (real λ, not derived).
  const wcLambdas = (u.enrichment as (EnrichmentPayload & { lambdas?: { home?: number; away?: number } }) | null)?.lambdas;
  const lH = Number(wcLambdas?.home);
  const lA = Number(wcLambdas?.away);

  return {
    id: 0,
    match_id: matchId,
    league: u.league ?? "WC",
    league_name: u.competition,
    home_team: u.home_team,
    away_team: u.away_team,
    kickoff: u.starts_at,
    p_home: pHome,
    p_draw: pDraw,
    p_away: pAway,
    lambda_home: Number.isFinite(lH) && lH > 0 ? lH : null,
    lambda_away: Number.isFinite(lA) && lA > 0 ? lA : null,
    odds_home: hasOdds ? oddsHome : null,
    odds_draw: hasOdds ? oddsDraw : null,
    odds_away: hasOdds ? oddsAway : null,
    edge: hasOdds && u.edge_percent != null ? Number(u.edge_percent) / 100 : null,
    best_selection: FALLBACK_SELECTIONS.has(pick) ? pick : null,
    model_matches: null,
    computed_at: u.updated_at,
    match_type: null,
    // Real WC enrichment (form, venue, squad, lambdas, sample) written by the
    // Python model — flows to the board's Why/Deep Analysis. Premium keys are
    // stripped per tier by projectPredictionRow, like every football row.
    enrichment: (u.enrichment as EnrichmentPayload | null) ?? null,
  };
}

async function fetchUnifiedFallback(): Promise<PredictionRow[]> {
  const rows = await dbQueryStrict<UnifiedFallbackRow>(
    `SELECT external_event_id, source_id, league, competition, home_team,
            away_team, starts_at, pick, notes, signal_type, edge_percent,
            enrichment, updated_at
     FROM unified_predictions
     WHERE sport = 'football'
       -- #LIVE-1 (APPROVE Andrea 2026-06-07): la card resta visibile durante
       -- la partita (150 min ≈ 90' + recuperi + margine) e sparisce quando il
       -- settlement la sposta in History — handoff Bets → History senza buchi.
       -- Trasparenza: il pick pre-match non si nasconde mai a match in corso.
       AND starts_at > NOW() - interval '150 minutes'
       AND starts_at < NOW() + ($1 || ' days')::interval
       AND expires_at > NOW() - interval '150 minutes'
       AND published_at IS NOT NULL
       AND is_historical = FALSE
       AND is_demo = FALSE
       -- #WC-MAINBOARD-1 (APPROVE Andrea 2026-06-11): durante il Mondiale il
       -- board principale mostra ANCHE la WC. La primaria match_predictions è
       -- vuota in off-season club, quindi questo fallback serve la WC; la WC
       -- resta comunque su /world-cup e il Match Builder deduplica.
     ORDER BY starts_at ASC
     LIMIT $2`,
    [PREDICTION_WINDOW_DAYS, FETCH_ROWS],
    { timeoutMs: BOARD_READ_TIMEOUT_MS }
  );
  return rows
    .map(unifiedToPredictionRow)
    .filter((row): row is PredictionRow => row !== null);
}

// #DB-OUTAGE-1217 — the board's database reads fail LOUD and are bounded.
// Before: every read went through dbQuery, which turns an unreachable database
// into [] — and an empty board is what the page shows as "season pause,
// predictions return in July". On 17/12 that is what visitors saw for hours.
// Now a failed load serves the last good board (re-filtered to fixtures still
// in the window, and flagged `served_stale_since`) or answers 503
// `db_unavailable`. The 10 s cap: healthy p99 of exec_sql is 4-12 s (edge logs
// 16-17/12); a slower answer is a failing database, and the last good copy
// beats waiting for its 522 at ~19.5 s.
const BOARD_READ_TIMEOUT_MS = 10_000;
const BOARD_STALE_MAX_MS = 6 * 3_600_000;
const LIVE_WINDOW_MS = 150 * 60_000; // same 150' as the SQL below (#LIVE-1)

type BoardLoad = {
  clubRows: PredictionRow[];
  predictions_raw: PredictionRow[];
  usingFallback: boolean;
  metaTs: string | null;
  goalscorerByMatch: Awaited<ReturnType<typeof fetchGoalscorerMarkets>>;
  lookupSoft: Awaited<ReturnType<typeof buildSoftLookup>>;
};
const readBoard = createLastGood<BoardLoad>(BOARD_STALE_MAX_MS);

async function loadBoard(): Promise<BoardLoad> {
  const [primary_raw, meta] = await Promise.all([
    dbQueryStrict<PredictionRow>(
      `SELECT * FROM match_predictions
       WHERE kickoff > NOW() - interval '150 minutes'
         AND kickoff < NOW() + ($1 || ' days')::interval
         -- #BOARD-EXIT-0911: una partita FINITA lascia il board subito, non a
         -- kickoff+150'. Misurato l'11/09 alle 20:53 UTC: 13 partite gia'
         -- giocate ancora servite come da giocare (Venezia-Fiorentina 2-4
         -- chiusa in DB alle 20:52 e in board fino alle 21:15). Due segnali di
         -- fine, perche' arrivano da strade diverse: lo stato FINISHED del
         -- provider (cron settle / api live) e la riga unified gia' chiusa dal
         -- settlement Python per nome squadre, che lascia match_status a
         -- SCHEDULED. La finestra dei 150' resta per la partita IN CORSO.
         AND match_status IS DISTINCT FROM 'FINISHED'
         AND NOT EXISTS (
           SELECT 1 FROM unified_predictions u
            WHERE u.sport = 'football'
              AND u.external_event_id = match_predictions.match_id
              AND u.result IS NOT NULL
              AND match_predictions.kickoff <= NOW()
         )
       ORDER BY league = 'SA' DESC, kickoff ASC
       LIMIT $2`,
      [PREDICTION_WINDOW_DAYS, FETCH_ROWS],
      { timeoutMs: BOARD_READ_TIMEOUT_MS }
    ),
    dbQueryStrict<{ ts: string; cnt: string }>(
      `SELECT MAX(computed_at) as ts, COUNT(*) as cnt
       FROM match_predictions
       WHERE kickoff > NOW() - interval '150 minutes'
         AND kickoff < NOW() + ($1 || ' days')::interval
         AND match_status IS DISTINCT FROM 'FINISHED'
         AND NOT EXISTS (
           SELECT 1 FROM unified_predictions u
            WHERE u.sport = 'football'
              AND u.external_event_id = match_predictions.match_id
              AND u.result IS NOT NULL
              AND match_predictions.kickoff <= NOW()
         )`,
      [PREDICTION_WINDOW_DAYS],
      { timeoutMs: BOARD_READ_TIMEOUT_MS }
    ),
  ]);

  // #WC-DEDUP-1: match_predictions può contenere stime WC incomplete (niente
  // odds/pick) che oscuravano la pipeline WC completa in unified_predictions.
  // La WC si serve SEMPRE dal fallback unified (righe `football-worldcup-v2-elo`
  // di tipo signal: prob+odds+pick); le righe WC di match_predictions si
  // ignorano. I fixture senza riga unified completa spariscono (opzione A —
  // niente card vuote). Il fallback resta copertura off-season per il non-WC.
  const primaryNonWc = primary_raw.filter((p) => p.league !== "WC");
  const fallback_raw = await fetchUnifiedFallback();
  // #NATIONS-BOARD-0929 + #FRIENDLY-BOARD-0930: UNL/CNL/FRIENDLY servite sempre, fuori dal cap club (lib/board-merge.ts).
  const { fallbackWc, fallbackNations, fallbackNonWc, usingFallback } =
    splitUnifiedFallback(primaryNonWc, fallback_raw);
  // #DUP-FIXTURES-0821 — una partita, una scheda. La deduplica precedente
  // filtrava per `match_id`, cioè la chiave che fra due fonti non collide MAI:
  // l'ingestione scrive una riga per fonte (`espn:401873989`,
  // `oddsapi:31bd07…`) e il board serviva la stessa partita due volte, con due
  // EDGE diversi perché sono due calcoli su istantanee di quote diverse.
  // Misurato prima del fix: 120 righe servite, 120 distinte per match_id (la
  // guardia non toglieva nulla), 98 distinte per identità della partita.
  // Ora la chiave è `teamPairKey` e vince la riga più fresca. Fail-open: se
  // l'identità non si calcola, la riga resta. Vedi lib/dedupe-fixtures.ts.
  // #DUP-SAMESLOT-0916 — la regola dei nomi non copre i club che le due fonti
  // chiamano in modo non riconducibile ("Stade Laval" da ESPN, "Stade
  // Lavallois" da Odds API: stessa Ligue 2, stesso calcio d'inizio al secondo,
  // stesso avversario). `competizione` attiva la regola dello slot, che le
  // fonde senza una lista di alias — solo qui, dove le due fonti convivono.
  const clubRows = dedupeByFixture(
    [...primaryNonWc, ...fallbackNonWc, ...fallbackWc],
    { competizione: (r) => r.league },
  ).slice(0, BOARD_ROWS);
  const predictions_raw = [
    ...clubRows,
    ...dedupeByFixture(fallbackNations, { competizione: (r) => r.league }),
  ];

  // Mercati marcatore (B-serve): mappa match_id -> mercati. Fail-soft (vedi
  // fetchGoalscorerMarkets): vuota finche` i dati player non sono live.
  const goalscorerByMatch = await fetchGoalscorerMarkets(predictions_raw);

  // Mercati soft (#SOFT-MARKETS): corners/cards/fouls da soft_predictions.
  // Shared helper (lib/soft-lookup.ts): query batch + exact-key + fuzzy fallback.
  // Fail-soft: tabella assente o vuota → lookup restituisce sempre null.
  const lookupSoft = await buildSoftLookup();

  return { clubRows, predictions_raw, usingFallback, metaTs: meta[0]?.ts ?? null, goalscorerByMatch, lookupSoft };
}

export async function GET(req: Request) {
  // Read-side: never deny. The board returns per-card `locked` projections for
  // anonymous/free, and strips premium enrichment for base (P0 leak fix).
  const { state } = await resolveAccessState(req);
  let board: Awaited<ReturnType<typeof readBoard>>;
  try {
    board = await readBoard(loadBoard);
  } catch (error) {
    console.error("[predictions] board unavailable:", String(error));
    return NextResponse.json(
      {
        predictions: [], count: 0, computed_at: null, is_stale: false,
        is_off_season: false, db_unavailable: true, source: "unavailable",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
  const staleSince = board.staleSince;
  const { usingFallback, metaTs, goalscorerByMatch, lookupSoft } = board.value;
  // A stale copy must not serve as "to play" a fixture that has left the window.
  const inWindow = (row: PredictionRow) =>
    !staleSince || new Date(row.kickoff).getTime() > Date.now() - LIVE_WINDOW_MS;
  const clubRows = board.value.clubRows.filter(inWindow);
  const predictions_raw = board.value.predictions_raw.filter(inWindow);

  // Freshness from the same rows as before: the Python Nations rows are
  // rewritten every cycle and would mask a stale match_predictions.
  const computedAt = clubRows.length
    ? clubRows.reduce<string | null>(
        (max, row) => (max === null || row.computed_at > max ? row.computed_at : max),
        null
      )
    : metaTs;
  const ageMinutes = computedAt
    ? (Date.now() - new Date(computedAt).getTime()) / 60_000
    : Infinity;
  // Off-season banner only when there is truly nothing to show: the fallback
  // serves real upcoming fixtures (e.g. World Cup), so the banner would lie.
  const isOffSeason = !staleSince && predictions_raw.length === 0;
  const isStale = Boolean(staleSince) || (!isOffSeason && !usingFallback && ageMinutes > 60);
  // #FRESHNESS-ROWS-0930 (audit agentic_codex 29/09): `computed_at` e' il MAX,
  // quindi una sola lega appena ricalcolata copre tutte le altre (misurato 29/09:
  // 38 righe su 78 piu' vecchie di 2h con il board "fresco"). Il banner resta
  // com'e' — con il MIN diventerebbe rosso a ogni lega fuori giro — ma la
  // risposta dice ora anche la riga piu' vecchia e quante superano le 2h.
  const oldestComputedAt = clubRows.length
    ? clubRows.reduce<string | null>(
        (min, row) => (min === null || row.computed_at < min ? row.computed_at : min),
        null
      )
    : null;
  const staleRows = clubRows.filter(
    (row) => Date.now() - new Date(row.computed_at).getTime() > 2 * 3_600_000
  ).length;

  const isPro = state === "premium" || state === "admin_full";

  // Hydrate (estimate flag + extra markets) before projecting, then gate per tier.
  const hydratedRows = predictions_raw.map((p) => {
    const hydrated = markModelEstimate(p);
    const lH = hydrated.lambda_home;
    const lA = hydrated.lambda_away;
    if (lH != null && lA != null && lH > 0 && lA > 0) {
      const marketOdds = (hydrated.enrichment as EnrichmentPayload | null)?.extra_market_odds ?? {};
      const extra_markets = computeExtraMarkets(lH, lA, marketOdds);
      const goals_summary = computeGoalsSummary(lH, lA);
      const enrichment: Record<string, unknown> = {
        ...(hydrated.enrichment ?? {}),
        extra_markets,
        goals_summary,
      };
      const gs = goalscorerByMatch.get(p.match_id);
      if (gs && gs.length > 0) enrichment.goalscorer_markets = gs;

      // Soft markets: Pro → valori reali; non-Pro + dati presenti → locked flag.
      const softData = lookupSoft(p.home_team, p.away_team, p.kickoff);
      if (softData) {
        if (isPro) {
          enrichment.soft = softData;
        } else {
          enrichment.soft_locked = true;
        }
      }

      return { ...hydrated, enrichment: enrichment as EnrichmentPayload };
    }

    // No lambdas path: still attach soft if present.
    const softData = lookupSoft(p.home_team, p.away_team, p.kickoff);
    if (softData) {
      const enrichment: Record<string, unknown> = { ...(hydrated.enrichment ?? {}) };
      if (isPro) {
        enrichment.soft = softData;
      } else {
        enrichment.soft_locked = true;
      }
      return { ...hydrated, enrichment: enrichment as EnrichmentPayload };
    }

    return hydrated;
  });

  // Vetrina GIORNALIERA (#FREE-BASE-DAILY-QUOTA-0831): free sblocca 3 righe per
  // sport, base 7, premium tutto (vedi showcaseAllowance/isUnlocked) — e la
  // quota si conta SOLO sulle partite di oggi: la finestra servita è di 10
  // giorni, quindi senza `scopeDay` le stesse righe resterebbero sbloccate per
  // giorni ed «al giorno» sarebbe un claim falso. L'ORDINE è
  // showcaseRanking — pick sopra floor prima, poi confidenza, poi edge
  // (#SHOWCASE-EDGE-0801: il vecchio ordine per edge desc sbloccava righe senza
  // pick e lasciava bloccati i pick, motivazione completa in access-projection).
  //
  // `surfaced` si legge dal flag che il gate ha già scritto qui sopra:
  // enrichment.surface esiste SOLO quando la riga è sotto floor, quindi la sua
  // assenza significa "pick direzionale" — è la stessa lettura che fa il
  // frontend, e non ri-deriva la soglia in un secondo posto.
  //
  // #QUOTA-NEXTDAY-0929: se oggi si giocano meno partite della quota del piano
  // (sosta nazionali), la quota si completa con le giornate successive più
  // vicine — vedi showcaseDailyRanking. Le righe prese in prestito non sono il
  // "Pick of the Day": non si giocano oggi.
  const { rank: rankById, fill } = showcaseDailyRanking(
    hydratedRows.map((p) => ({
      id: p.match_id,
      surfaced:
        (p.enrichment as EnrichmentPayload | undefined)?.surface?.below_floor !== true,
      conf: Math.max(p.p_home, p.p_draw, p.p_away),
      edge: typeof p.edge === "number" ? p.edge : null,
      startsAt: p.kickoff,
    })),
    currentShowcaseDay(),
    showcaseAllowance(state)
  );

  const predictions = hydratedRows.map((p) => {
    const row = projectPredictionRow(p, state, rankById.get(p.match_id) ?? Infinity);
    // #QUOTA-TZ-FIX-0929 — `quota_borrowed` dice alla card che è aperta dalla
    // quota di oggi ma NON si gioca oggi: la linguetta non può dire «Included today».
    return fill?.borrowed.has(p.match_id) ? { ...row, pick_of_day: false, quota_borrowed: true } : row;
  });

  return NextResponse.json(
    {
      predictions,
      computed_at: computedAt,
      oldest_computed_at: oldestComputedAt,
      stale_rows: staleRows,
      count: predictions.length,
      is_stale: isStale,
      is_off_season: isOffSeason,
      source: usingFallback ? "unified_fallback" : "database",
      // #DB-OUTAGE-1217 — set when the database is unreachable and this is the
      // last good board from that time; null on a live read.
      served_stale_since: staleSince,
      // #QUOTA-NEXTDAY-0929 — il board lo dice quando la quota di oggi è stata
      // completata con giornate future (null nei giorni normali).
      showcase_fill: fill
        ? { today: fill.today, borrowed: fill.borrowed.size, resumes_on: fill.resumesOn, resumes_at: fill.resumesAt }
        : null,
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(req: Request) {
  // Default-deny + constant-time: a missing CRON_SECRET must never leave the
  // trigger open, and the compare must not leak timing.
  if (!verifyBearer(req, process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const result = await computeAndStore();
  const syncReport = await syncMatchPredictionsToUnified();
  return NextResponse.json({ ...result, synced_to_unified: syncReport, at: new Date().toISOString() });
}
