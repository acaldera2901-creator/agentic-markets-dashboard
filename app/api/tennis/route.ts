import { NextResponse } from "next/server";
import { PARTNER_MARKET_MODEL } from "@/lib/partner-market";
import { dbQueryStrict } from "@/lib/db";
import { createLastGood } from "@/lib/last-good"; // #DB-OUTAGE-1217
import { resolveAccessState } from "@/lib/auth";
import { isUnlocked, showcaseDailyRanking, showcaseAllowance, currentShowcaseDay, type ShowcaseFill } from "@/lib/access-projection";
import type { AccessState } from "@/lib/auth";
import { withAffiliate } from "@/lib/affiliate";
import { tennisSurfaceDecision } from "@/lib/surfacing-gate";
import { resolveTennisProbability, validTennisPair, validTennisOdds, publishedTennisOdds, type TennisProbabilityInput } from "@/lib/tennis-probability";

export const dynamic = "force-dynamic";

// Per-state projection that PRESERVES the tennis card shape the frontend expects
// (player1/player2/surface/p1/p2/...). When locked, the sensitive numbers are
// nulled (frontend blurs on `locked`); the matchup + tournament stay visible so
// the public board is populated. Distinct from the football projection on purpose.
function projectTennisMatches<T extends TennisProbabilityInput & { id: string; p1: number; p2: number; scheduled: string; edge?: number | null; odds_p1?: number | null; odds_p2?: number | null }>(
  matches: T[],
  state: AccessState
): { matches: Array<T & { locked: boolean; pick_of_day: boolean }>; fill: ShowcaseFill | null } {
  // Vetrina GIORNALIERA (#FREE-BASE-DAILY-QUOTA-0831): free 3 per sport, base 7,
  // premium tutto — contate SOLO sulle partite di oggi (`scopeDay`), la stessa
  // regola della board calcio. L'ORDINE è showcaseRanking — pick sopra floor prima, poi
  // confidenza, poi edge (#SHOWCASE-EDGE-0801: l'ordine per edge desc sbloccava
  // righe senza pick e lasciava bloccati i pick; il tennis aveva la stessa riga
  // del football, quindi lo stesso difetto).
  //
  // Qui il floor è quello segment-aware del torneo, la stessa risoluzione usata
  // sotto per decidere se mostrare la direzione: si calcola una volta e la si
  // riusa, così ordine e contenuto della card non possono divergere.
  //
  // #QUOTA-NEXTDAY-0929: se oggi le partite sono meno della quota del piano, la
  // quota si completa con le giornate successive più vicine (showcaseDailyRanking).
  const { rank: rankById, fill } = showcaseDailyRanking(
    matches.map((m) => {
      const probability = resolveTennisProbability(m);
      const confidence = Math.round((probability.selectedRawProbability ?? 0) * 100);
      return {
        id: m.id,
        // #TENNIS-MARKET-GATE-0805: the showcase order must rank by the SAME
        // notion of "surfaced" the card uses, market gate included — otherwise a
        // no-market row would be unlocked ahead of a real pick.
        surfaced: tennisSurfaceDecision(
          confidence,
          (m as { tournament?: string }).tournament,
          probability.selectedOdds
        ).isPick,
        conf: Math.max(m.p1, m.p2),
        edge: typeof m.edge === "number" ? m.edge : null,
        startsAt: m.scheduled,
      };
    }),
    currentShowcaseDay(),
    showcaseAllowance(state)
  );
  const projected = matches.map((m) => {
    const probability = resolveTennisProbability(m);
    // This explicit boundary strips the private snapshot before ANY spread,
    // including locked clients. NormalizePrediction allowlists every other field.
    const { feature_snapshot: _privateSnapshot, ...safe } = m;
    void _privateSnapshot;
    const rank = rankById.get(m.id) ?? Infinity;
    // Una riga presa in prestito da un giorno futuro non è il "Pick of the Day".
    const isPotD = rank === 0 && !fill?.borrowed.has(m.id);
    const unlocked = isUnlocked(state, rank);
    if (unlocked) {
      // Confidence-surfacing gate (10y lab 2026-06-08; segment-aware floors
      // #TENNIS-SEG-FLOOR-1 2026-06-11): below the tournament's floor there is
      // no clear favourite — drop the directional pick (the card shows none).
      // Probability-neutral: p1/p2/confidence are unchanged.
      const confidence = probability.confidence;
      // #TENNIS-MARKET-GATE-0805: no price on the picked side → no directional
      // pick. `no_market` stays distinct from `below_floor`: below floor means
      // the model has no clear favourite, no-market means we have one but no
      // price to check it against — the copy must not conflate the two.
      const { isPick, belowFloor, noMarket } = tennisSurfaceDecision(
        Math.round((probability.selectedRawProbability ?? 0) * 100),
        (m as { tournament?: string }).tournament,
        probability.selectedOdds
      );
      const isPro = state === "premium" || state === "admin_full";
      const out: Record<string, unknown> = {
        ...safe,
        p1: probability.published?.p1 ?? null,
        p2: probability.published?.p2 ?? null,
        odds_p1: publishedTennisOdds(m.odds_p1),
        odds_p2: publishedTennisOdds(m.odds_p2),
        best_selection: isPick ? probability.selection : null,
        locked: false,
        pick_of_day: isPotD,
        confidence_score: confidence,
        below_floor: belowFloor,
        no_market: noMarket,
        pick: isPick && probability.selection
          ? (probability.selection === "P1" ? (m as { player1?: string }).player1 : (m as { player2?: string }).player2)
          : null,
      };
      // Deep Analysis tennis (elo, serve/return form, reliability) è PRO-only
      // (#PLANS-3TIER-1): base vede pick/probabilità/edge ma non i blocchi deep.
      if (!isPro) {
        Object.assign(out, {
          elo_p1: null, elo_p2: null, elo_p1_overall: null, elo_p2_overall: null,
          serve_form_p1: null, serve_form_p2: null, return_form_p1: null, return_form_p2: null,
          surface_reliability_p1: null, surface_reliability_p2: null, feature_quality: null,
          // #GOLIVE-AUDIT: anche questi feature deep non vanno al tier base (lo
          // spread ...m li passava: elo_raw/h2h/rest/recent-14d/surface_matches
          // codificano il segnale del modello Pro-only).
          surface_matches_p1: null, surface_matches_p2: null,
          p1_rest_days: null, p2_rest_days: null,
          p1_recent_matches_14d: null, p2_recent_matches_14d: null,
          h2h_p1_wins: null, h2h_p2_wins: null,
          elo_raw_p1: null, elo_raw_p2: null,
        });
      }
      return withAffiliate(out) as T & { locked: boolean; pick_of_day: boolean };
    }
    // locked: matchup + surface + i DUE numeri dell'esito di punta (probabilità
    // del modello e quota reale dello STESSO lato), senza dire quale sia. Il
    // resto — probabilità per lato, edge, direzione, feature deep — non esce.
    // #RESTYLING-0921: motivazione completa nella nota `lockedHeadline` in
    // app/api/predictions/route.ts. Prima qui usciva solo `p1: null`, e la card
    // scriveva «MODEL 0%»: in JS `null * 100` fa 0, non null.
    const headProb = probability.selectedProbability;
    const headOdds = probability.selectedOdds;
    return {
      ...safe,
      locked: true,
      pick_of_day: isPotD,
      model_prob: Number.isFinite(headProb) ? headProb : null,
      market_odds: headOdds,
      p1: null, p2: null, odds_p1: null, odds_p2: null, edge: null, best_selection: null,
      elo_p1: null, elo_p2: null, elo_p1_overall: null, elo_p2_overall: null,
      serve_form_p1: null, serve_form_p2: null, return_form_p1: null, return_form_p2: null,
      surface_reliability_p1: null, surface_reliability_p2: null, feature_quality: null,
      // #GOLIVE-AUDIT: lo spread ...m faceva trapelare questi campi anche sulle
      // righe locked (anonimo/free), permettendo di inferire la pick gated.
      surface_matches_p1: null, surface_matches_p2: null,
      p1_rest_days: null, p2_rest_days: null,
      p1_recent_matches_14d: null, p2_recent_matches_14d: null,
      h2h_p1_wins: null, h2h_p2_wins: null,
      elo_raw_p1: null, elo_raw_p2: null,
    } as unknown as T & { locked: boolean; pick_of_day: boolean };
  });
  // #QUOTA-TZ-FIX-0929 — vedi /api/predictions: la riga in prestito lo dichiara.
  return {
    matches: projected.map((m) => (fill?.borrowed.has(m.id) ? { ...m, quota_borrowed: true } : m)),
    fill,
  };
}

// #QUOTA-NEXTDAY-0929 — stessa forma della board calcio.
function fillPayload(fill: ShowcaseFill | null) {
  return fill ? { today: fill.today, borrowed: fill.borrowed.size, resumes_on: fill.resumesOn, resumes_at: fill.resumesAt } : null;
}

type TennisPredictionInput = {
  match_id?: string;
  id?: string;
  player1?: string;
  player2?: string;
  tournament?: string;
  surface?: string;
  round?: string;
  scheduled_at?: string;
  scheduled?: string;
  p1?: number;
  p2?: number;
  odds_p1?: number | null;
  odds_p2?: number | null;
  edge?: number | null;
  best_selection?: string | null;
  feature_snapshot?: unknown;
  model_version?: string;
  model?: string;
  // Elo analysis fields
  elo_p1?: number | null;
  elo_p2?: number | null;
  elo_p1_overall?: number | null;
  elo_p2_overall?: number | null;
  surface_matches_p1?: number | null;
  surface_matches_p2?: number | null;
  serve_form_p1?: number | null;
  serve_form_p2?: number | null;
  return_form_p1?: number | null;
  return_form_p2?: number | null;
  surface_reliability_p1?: number | null;
  surface_reliability_p2?: number | null;
  feature_quality?: number | null;
  p1_rest_days?: number | null;
  p2_rest_days?: number | null;
  p1_recent_matches_14d?: number | null;
  p2_recent_matches_14d?: number | null;
  h2h_p1_wins?: number | null;
  h2h_p2_wins?: number | null;
  elo_raw_p1?: number | null;
  elo_raw_p2?: number | null;
};

type TennisPrediction = NonNullable<ReturnType<typeof normalizePrediction>>;

type RedisTennisPayload = {
  predictions?: TennisPredictionInput[];
  computed_at?: string;
};

type DbTennisPrediction = {
  match_id: string;
  tournament: string | null;
  surface: string | null;
  player1: string;
  player2: string;
  scheduled_at: string | null;
  p1: number | null;
  p2: number | null;
  odds_p1: number | null;
  odds_p2: number | null;
  edge: number | null;
  best_selection: string | null;
  elo_p1: number | null;
  elo_p2: number | null;
  surface_matches_p1: number | null;
  surface_matches_p2: number | null;
  serve_form_p1: number | null;
  serve_form_p2: number | null;
  return_form_p1: number | null;
  return_form_p2: number | null;
  surface_reliability_p1: number | null;
  surface_reliability_p2: number | null;
  feature_quality: number | null;
  p1_rest_days: number | null;
  p2_rest_days: number | null;
  p1_recent_matches_14d: number | null;
  p2_recent_matches_14d: number | null;
  h2h_p1_wins: number | null;
  h2h_p2_wins: number | null;
  feature_snapshot?: unknown;
  model_version: string | null;
  computed_at: string | null;
};


async function getFromRedis(): Promise<RedisTennisPayload | null> {
  const kvUrl = process.env.KV_URL || process.env.UPSTASH_REDIS_REST_URL || "";
  const kvToken =
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    "";

  if (!kvUrl || !kvToken) return null;

  try {
    const res = await fetch(`${kvUrl}/get/model:tennis_probs`, {
      headers: { Authorization: `Bearer ${kvToken}` },
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data.result) return null;
    return JSON.parse(data.result) as RedisTennisPayload;
  } catch {
    return null;
  }
}


// #DB-OUTAGE-1217 — same contract as /api/predictions: the database reads fail
// loud (dbQuery turned an unreachable database into "no matches"), a failed load
// serves the last good board flagged `served_stale_since`, and with no copy the
// route answers 503 `db_unavailable` instead of an empty "not ready" board.
const TENNIS_READ_TIMEOUT_MS = 10_000;
const readTennisDb = createLastGood<Awaited<ReturnType<typeof getFromDb>>>(6 * 3_600_000);

async function getFromDb(): Promise<{ predictions: TennisPredictionInput[]; computed_at?: string; is_fallback?: boolean } | null> {
  // Colonne + chiave di dedup, condivise fra query primaria e fallback.
  const DEDUP = `COALESCE(NULLIF(split_part(tp.match_id, ':', 3), ''), tp.match_id)`;
  const COLS = `tp.match_id, tp.tournament, tp.surface, tp.player1, tp.player2, tp.scheduled_at,
             tp.p1, tp.p2, tp.odds_p1, tp.odds_p2, tp.edge, tp.best_selection,
             tp.elo_p1, tp.elo_p2, tp.surface_matches_p1, tp.surface_matches_p2,
             tp.serve_form_p1, tp.serve_form_p2, tp.return_form_p1, tp.return_form_p2,
             tp.surface_reliability_p1, tp.surface_reliability_p2, tp.feature_quality,
             tp.p1_rest_days, tp.p2_rest_days, tp.p1_recent_matches_14d, tp.p2_recent_matches_14d,
             tp.h2h_p1_wins, tp.h2h_p2_wins,
             tp.model_version, tp.computed_at, tp.feature_snapshot`;
  // Fail-closed (#020 audit): mai righe senza probabilità reali (niente 0.5
  // fabbricato); mai slot 'TBD' con tabellone non ancora fatto.
  const BASE_FILTERS = `AND tp.p1 IS NOT NULL
        AND tp.p2 IS NOT NULL
        AND upper(btrim(tp.player1)) NOT IN ('TBD', '')
        AND upper(btrim(tp.player2)) NOT IN ('TBD', '')`;

  // Primaria: live/upcoming, non ancora settlati. #LIVE-1: 5h coprono anche un
  // Bo5 lungo (il match resta visibile mentre si gioca; al settlement `winner`
  // si valorizza e la riga esce → finisce in history).
  let rows = await dbQueryStrict<DbTennisPrediction>(`
    SELECT * FROM (
      SELECT DISTINCT ON (${DEDUP}) ${COLS}
      FROM tennis_predictions tp
      WHERE tp.scheduled_at > NOW() - INTERVAL '5 hours'
        AND tp.winner IS NULL
        -- #PARTNER-NO-LIVE-0911 — le righe del feed partner escono dal board
        -- appena la partita comincia, invece di restare nella finestra dei
        -- match in corso.
        --
        -- Quella finestra di 5 ore esiste per tenere visibile un Bo5 mentre si
        -- gioca: e' corretta perche' al termine il settlement valorizza
        -- il vincitore e la riga esce da sola. Le righe partner pero' non
        -- passano da nessun settlement: il ciclo del tennis risolve partendo
        -- dai match_id di ESPN/Matchbook, e un id con prefisso tennis:partner
        -- non e' in quel giro. Quindi il vincitore resta NULL per sempre e la
        -- partita continua a comparire come da giocare anche a match finito.
        --
        -- (Quarta volta oggi che un backtick in un commento SQL chiude il
        -- template literal. In questi commenti non se ne scrivono, mai.)
        --
        -- Misurato l'11/09, poche ore dopo aver acceso l'ingest: 42 righe
        -- partner gia' iniziate ancora servite, la piu' vecchia da 208 minuti,
        -- e 77 righe partner su 77 senza vincitore.
        --
        -- Il rimedio giusto e' dare un settlement anche a queste righe; finche'
        -- non c'e', NON si mostrano come live. Una predizione su una partita
        -- gia' giocata non e' una predizione.
        AND (tp.match_id NOT LIKE 'tennis:partner:%' OR tp.scheduled_at > NOW())
        ${BASE_FILTERS}
      ORDER BY ${DEDUP}, tp.computed_at DESC
    ) d
    ORDER BY d.scheduled_at ASC
    LIMIT 80
  `, [], { timeoutMs: TENNIS_READ_TIMEOUT_MS });
  let is_fallback = false;

  // #TENNIS-NEVER-EMPTY: se non c'è nulla di live/upcoming (buco notturno o fine
  // slate), invece di lasciare il board VUOTO mostriamo gli ultimi match recenti
  // (con predizione, anche già conclusi). Il frontend, via `is_placeholder`, li
  // rende bypassando la finestra di trading. È l'unico stato in cui compaiono
  // match finiti sul board — meglio di una pagina bianca.
  if (!rows.length) {
    rows = await dbQueryStrict<DbTennisPrediction>(`
      SELECT * FROM (
        SELECT DISTINCT ON (${DEDUP}) ${COLS}
        FROM tennis_predictions tp
        WHERE tp.scheduled_at > NOW() - INTERVAL '24 hours'
          ${BASE_FILTERS}
        ORDER BY ${DEDUP}, tp.computed_at DESC
      ) d
      ORDER BY d.scheduled_at DESC
      LIMIT 12
    `, [], { timeoutMs: TENNIS_READ_TIMEOUT_MS });
    is_fallback = rows.length > 0;
  }

  if (!rows.length) return null;

  return {
    predictions: rows.map((row) => ({
      match_id: row.match_id,
      player1: row.player1,
      player2: row.player2,
      tournament: row.tournament || "",
      // Surface is always written by our pipeline (inferred from the real
      // tournament name); never invent "hard" when it is genuinely absent.
      surface: row.surface || "",
      scheduled_at: row.scheduled_at || "",
      // SQL filters p1/p2 IS NOT NULL — no fabricated 0.5 fallback.
      p1: Number(row.p1),
      p2: Number(row.p2),
      odds_p1: row.odds_p1 == null ? null : Number(row.odds_p1),
      odds_p2: row.odds_p2 == null ? null : Number(row.odds_p2),
      edge: row.edge == null ? null : Number(row.edge),
      best_selection: row.best_selection,
      feature_snapshot: row.feature_snapshot,
      elo_p1: row.elo_p1 == null ? null : Number(row.elo_p1),
      elo_p2: row.elo_p2 == null ? null : Number(row.elo_p2),
      surface_matches_p1: row.surface_matches_p1 == null ? null : Number(row.surface_matches_p1),
      surface_matches_p2: row.surface_matches_p2 == null ? null : Number(row.surface_matches_p2),
      serve_form_p1: row.serve_form_p1 == null ? null : Number(row.serve_form_p1),
      serve_form_p2: row.serve_form_p2 == null ? null : Number(row.serve_form_p2),
      return_form_p1: row.return_form_p1 == null ? null : Number(row.return_form_p1),
      return_form_p2: row.return_form_p2 == null ? null : Number(row.return_form_p2),
      surface_reliability_p1: row.surface_reliability_p1 == null ? null : Number(row.surface_reliability_p1),
      surface_reliability_p2: row.surface_reliability_p2 == null ? null : Number(row.surface_reliability_p2),
      feature_quality: row.feature_quality == null ? null : Number(row.feature_quality),
      p1_rest_days: row.p1_rest_days == null ? null : Number(row.p1_rest_days),
      p2_rest_days: row.p2_rest_days == null ? null : Number(row.p2_rest_days),
      p1_recent_matches_14d: row.p1_recent_matches_14d == null ? null : Number(row.p1_recent_matches_14d),
      p2_recent_matches_14d: row.p2_recent_matches_14d == null ? null : Number(row.p2_recent_matches_14d),
      h2h_p1_wins: row.h2h_p1_wins == null ? null : Number(row.h2h_p1_wins),
      h2h_p2_wins: row.h2h_p2_wins == null ? null : Number(row.h2h_p2_wins),
      model_version: row.model_version || "elo_surface_v2",
    })),
    computed_at: rows[0]?.computed_at || undefined,
    is_fallback,
  };
}

// #TENNIS-TZ-FIX: `tennis_predictions.scheduled_at` è `timestamp without time
// zone` (UTC ma naïve), quindi arriva senza designatore di fuso. Il frontend fa
// `new Date("2026-08-05T19:35:00")`, che senza offset viene interpretato come ORA
// LOCALE del browser → l'orario mostrato è sfasato dell'offset locale. Il calcio è
// corretto perché serve `kickoff` con `+00:00`. Marchiamo la stringa come UTC: da
// lì la stessa `fmtKickoff`/`useTz` la riproietta nel fuso geolocato dell'utente,
// identica al calcio. Se una stringa ha già offset/Z (es. path Redis) resta com'è.
function ensureUtc(s: string): string {
  if (!s) return s;
  if (/[zZ]$|[+-]\d\d:?\d\d$/.test(s)) return s;
  return s + "Z";
}

// Fail-closed (#020 audit): rows without real model probabilities return null
// and are dropped by the callers — the old `?? 0.5` default would have shown a
// fabricated-looking 50/50 to the customer.
function normalizePrediction(p: TennisPredictionInput) {
  if (p.p1 == null || p.p2 == null || !validTennisPair(p.p1, p.p2)) return null;
  return {
    id: p.match_id || p.id || "",
    player1: p.player1 || "",
    player2: p.player2 || "",
    tournament: p.tournament || "",
    // Never invent a surface: our pipeline always writes one (inferred from
    // the real tournament name); absent stays visibly absent.
    // #COERENZA-1001 — tranne il feed partner, che scrive 'hard' d'ufficio:
    // quella superficie non è un dato, quindi non si serve.
    surface: (p.model_version || p.model) === PARTNER_MARKET_MODEL ? "" : (p.surface || "").toUpperCase(),
    round: p.round || "",
    scheduled: ensureUtc(p.scheduled_at || p.scheduled || ""),
    p1: p.p1,
    p2: p.p2,
    odds_p1: validTennisOdds(p.odds_p1) ? p.odds_p1 : null,
    odds_p2: validTennisOdds(p.odds_p2) ? p.odds_p2 : null,
    feature_snapshot: p.feature_snapshot,
    edge: p.edge ?? null,
    best_selection: p.best_selection ?? null,
    model: p.model_version || p.model || "elo_surface_v2",
    // #COERENZA-1001 — «market» = la probabilità è la quota de-viggata del
    // partner (partner-market-v1), non il nostro modello. I numeri non cambiano.
    model_version: p.model_version || p.model,
    probability_source: resolveTennisProbability({ ...p, model_version: p.model_version || p.model }).source,
    elo_p1: p.elo_p1 ?? null,
    elo_p2: p.elo_p2 ?? null,
    elo_p1_overall: p.elo_p1_overall ?? null,
    elo_p2_overall: p.elo_p2_overall ?? null,
    surface_matches_p1: p.surface_matches_p1 ?? null,
    surface_matches_p2: p.surface_matches_p2 ?? null,
    serve_form_p1: p.serve_form_p1 ?? null,
    serve_form_p2: p.serve_form_p2 ?? null,
    return_form_p1: p.return_form_p1 ?? null,
    return_form_p2: p.return_form_p2 ?? null,
    surface_reliability_p1: p.surface_reliability_p1 ?? null,
    surface_reliability_p2: p.surface_reliability_p2 ?? null,
    feature_quality: p.feature_quality ?? null,
    p1_rest_days: p.p1_rest_days ?? null,
    p2_rest_days: p.p2_rest_days ?? null,
    p1_recent_matches_14d: p.p1_recent_matches_14d ?? null,
    p2_recent_matches_14d: p.p2_recent_matches_14d ?? null,
    h2h_p1_wins: p.h2h_p1_wins ?? null,
    h2h_p2_wins: p.h2h_p2_wins ?? null,
    elo_raw_p1: p.elo_raw_p1 ?? null,
    elo_raw_p2: p.elo_raw_p2 ?? null,
  };
}

export async function GET(req: Request) {
  const { state } = await resolveAccessState(req); // never denies (read)
  const now = new Date().toISOString();

  // #TENNIS-CACHE-VARY-0831 — questa route proietta PER SESSIONE (locked/unlocked
  // dipendono dal piano), ma non dichiarava nessun Cache-Control: cadeva sul
  // default `public, max-age=0, must-revalidate` e SENZA `Vary: Cookie`. È la
  // stessa forma dell'incidente che /api/v2/predictions documenta nel proprio
  // commento — lì una cache condivisa poteva servire la proiezione di un utente
  // a un altro. Qui si copia il meccanismo già corretto, non se ne inventa uno:
  // solo la proiezione anonima è identica per tutti, quindi condivisibile.
  const cacheHeaders = {
    "Cache-Control": state === "anonymous"
      ? "public, s-maxage=120, stale-while-revalidate=60"
      : "private, no-store",
    Vary: "Cookie",
  };

  const redisData = await getFromRedis();

  if (redisData && Array.isArray(redisData.predictions) && redisData.predictions.length > 0) {
    const matches: TennisPrediction[] = redisData.predictions
      .map(normalizePrediction)
      .filter((m): m is TennisPrediction => m !== null);
    const projected = projectTennisMatches(matches, state);
    const summary = {
      total_today: matches.length,
      value_bets: matches.filter((m) => m.edge != null && m.edge > 0.025).length,
      markets_active: matches.length,
      source: "live",
    };
    return NextResponse.json({
      matches: projected.matches,
      showcase_fill: fillPayload(projected.fill),
      summary,
      status: "paper",
      computed_at: redisData.computed_at || now,
      source: "redis",
    }, { headers: cacheHeaders });
  }

  let dbRead: Awaited<ReturnType<typeof readTennisDb>>;
  try {
    dbRead = await readTennisDb(getFromDb);
  } catch (error) {
    console.error("[tennis] board unavailable:", String(error));
    return NextResponse.json({
      matches: [],
      summary: { total_today: 0, value_bets: 0, markets_active: 0, source: "none" },
      status: "unavailable",
      computed_at: now,
      source: "unavailable",
      is_placeholder: false,
      db_unavailable: true,
    }, { status: 503, headers: { "Cache-Control": "no-store", Vary: "Cookie" } });
  }
  const dbData = dbRead.value;
  const staleSince = dbRead.staleSince;
  if (dbData && Array.isArray(dbData.predictions) && dbData.predictions.length > 0) {
    // A stale copy must not keep serving a match past the 5h live window (#LIVE-1).
    const predictions = staleSince && !dbData.is_fallback
      ? dbData.predictions.filter((p) => new Date(ensureUtc(String(p.scheduled_at ?? ""))).getTime() > Date.now() - 5 * 3_600_000)
      : dbData.predictions;
    const matches: TennisPrediction[] = predictions
      .map(normalizePrediction)
      .filter((m): m is TennisPrediction => m !== null);
    const projected = projectTennisMatches(matches, state);
    const summary = {
      total_today: matches.length,
      value_bets: matches.filter((m) => m.edge != null && m.edge > 0.025).length,
      markets_active: matches.length,
      source: "database",
    };
    return NextResponse.json({
      matches: projected.matches,
      showcase_fill: fillPayload(projected.fill),
      summary,
      status: "signal",
      computed_at: dbData.computed_at || now,
      source: "database",
      // #TENNIS-NEVER-EMPTY: quando questi sono i match "ultimi recenti" di
      // riserva (nessun live/upcoming), il flag dice al frontend di mostrarli
      // bypassando la finestra di trading, così il board non resta mai vuoto.
      is_placeholder: dbData.is_fallback ?? false,
      served_stale_since: staleSince,
    }, { headers: staleSince ? { "Cache-Control": "no-store", Vary: "Cookie" } : cacheHeaders });
  }

  return NextResponse.json({
    matches: [],
    summary: { total_today: 0, value_bets: 0, markets_active: 0, source: "none" },
    status: "not_ready",
    computed_at: now,
    source: "none",
    is_placeholder: false,
    readiness: {
      ready_for_live: false,
      required: [
        "real fixture feed",
        "real odds feed",
        "surface/player model writer",
        "Redis or Supabase persistence",
        "settlement/history writer",
      ],
    },
    // Anche la risposta vuota porta gli header: una route che proietta per
    // sessione non deve avere UNA sola uscita share-cacheable senza Vary.
  }, { headers: cacheHeaders });
}
