// lib/weekly-pick.ts — #WEEKLY-PICK-1 (item 2).
// La "Weekly Pick" è la MULTIPLA DELLA CASA: le migliori pick della settimana
// combinate (schedina più probabile del modello). Venduta one-off a €12.99 a chi
// non è Pro; inclusa nel Pro.
//
// Questo file è la FONDAZIONE PURA (prezzo, flag, settimana corrente, costruzione
// della multipla). Il wiring pagamenti (checkout/callback/grant), il gating e la
// UI sono separati e GATED: nulla qui tocca il DB o attiva la feature finché
// WEEKLY_PICK_ENABLED non è "true" (attivazione al gate, dopo allineamento Michele
// + APPROVE ch_deploy_gate).

import { launchPromoActive, LAUNCH_PROMO_DISCOUNT } from "./paygate";
import { shopifyCanCarryLaunchDiscount } from "./shopify";

export const WEEKLY_PICK_PRICE_USD = 12.99;
// Gambe massime nella multipla della casa (min 2 per essere una multipla).
//
// #WEEKLY-PICK-FOOTBALL-0910 — da 5 a 3 (Andrea, 10/09). Il prodotto si vende
// come «la schedina più probabile della settimana» e con 5 gambe NON POTEVA
// esserlo: misurate le 10 settimane da luglio, la probabilità combinata media
// dichiarata era 28,1% — cioè per costruzione perde 7 volte su 10, e 6 su 10 le
// ha perse davvero. Il modello non sbagliava: 28% dichiarato contro 3 vittorie
// su 10 osservate è calibrato bene. Era la PREMESSA del prodotto a essere falsa.
//
// Sulle stesse gambe già scelte, tagliate a N:
//   5 gambe -> 28,1%   4 -> 36,9%   3 -> 49,9%   2 -> 64,5%
// A 3 la schedina è una moneta e il claim diventa difendibile; a 2 è quasi un
// singolo e l'upsell perde senso.
export const WEEKLY_PICK_MAX_LEGS = 3;

// #WEEKLY-PICK-FOOTBALL-0910 — DA QUANDO IL TRACK RECORD CONTA.
//
// Il 10/09 il prodotto è cambiato in modo sostanziale: 3 gambe invece di 5, e il
// calcio che torna candidabile (prima la sua probabilità si leggeva da un campo
// JSON vuoto su ogni riga, quindi 8 schedine su 10 erano al 100% tennis non per
// scelta ma per esclusione). Le multiple pubblicate prima di questa data sono
// state prodotte da una regola che non esiste più: attribuirle al prodotto
// attuale lo rappresenta male, in entrambe le direzioni.
//
// Quindi lo storico VISIBILE parte da qui. Le settimane precedenti NON si
// cancellano dal database — sono la prova di cosa abbiamo pubblicato, e
// cancellarle non cambierebbe nulla di ciò che si vede. Semplicemente non si
// mostrano, e la pagina dice perché.
//
// ⚠️ Questa NON è una selezione: si taglia per DATA, non per esito. Mostrare
// alcune settimane scelte fra le passate produrrebbe una percentuale costruita —
// e le gambe di quelle settimane sono tutte in /api/v2/history, verificate una
// per una, quindi un track record che non torna con loro si smonta al primo
// controllo.
export const WEEKLY_PICK_TRACK_RECORD_FROM = "2026-09-07";

// Probabilità minima per gamba. Il prodotto promette «la più probabile»: meglio
// una multipla da 2 gambe solide che una da 3 con una gamba al 40%. La soglia
// viene dai dati: sullo storico verificato le pick sotto 40 di confidenza hanno
// una hit reale del 21,3% — quella fascia non è un favorito debole, è il campo
// dove il modello dice «non lo so».
export const WEEKLY_PICK_MIN_LEG_PROB = 0.55;

// Importo effettivo al checkout della weekly pick (USD, one-off flat: nessun
// piano/periodo). Riusa lo STESSO meccanismo di sconto dei piani — la stessa
// funzione gate launchPromoActive (flag LAUNCH_PROMO_ENABLED + deadline reale) e
// la stessa costante LAUNCH_PROMO_DISCOUNT — così NON esiste un secondo punto di
// verità sullo sconto. A lancio attivo: -50%. Il prezzo lo decide SEMPRE il
// server (mai dal client). PURA/testabile.
// NB: a differenza dei piani, la weekly pick NON gatta sull'"primo ordine
// pagato" (firstPaidOrder): lo sconto vale finché il lancio è attivo, per tutti,
// come da spec. Per limitarlo al primo acquisto basterebbe intersecare con
// promoEligibility() (lib/creator-promo) — one-liner nel checkout.
// #WEEKLY-FULLPRICE-1208 — lo sconto esiste solo se il rail carta lo sa
// incassare, cioè se su Shopify c'è la variante weekly a metà prezzo. Senza,
// la Weekly Pick si comporta come a promo spenta su TUTTI i rail (API, carta,
// PayGate, crypto): prima l'API annunciava 6,50, la carta rispondeva 503 e il
// cliente finiva su PayGate.
export function weeklyPickAmount(now?: Date): { amount: number; fullAmount: number; discounted: boolean } {
  const full = WEEKLY_PICK_PRICE_USD;
  if (!launchPromoActive(now) || !shopifyCanCarryLaunchDiscount("weekly")) {
    return { amount: full, fullAmount: full, discounted: false };
  }
  const amount = Math.round(full * (1 - LAUNCH_PROMO_DISCOUNT) * 100) / 100;
  return { amount, fullAmount: full, discounted: true };
}

// Feature spenta di default: col flag OFF il prodotto è inerte (nessun checkout,
// nessuna generazione, nessuna CTA).
export function weeklyPickEnabled(): boolean {
  return process.env.WEEKLY_PICK_ENABLED === "true";
}

// Inclusa nel Pro (premium/admin) → nessun paywall; gli altri la comprano one-off.
export function weeklyPickIncludedInPlan(plan: string): boolean {
  return plan === "premium" || plan === "admin_full";
}

export type WeeklyPickLeg = {
  id: string;
  label: string;
  market: string;
  sport: string;
  prob: number;
  // #WEEKLY-PICK-4: kickoff ISO della leg — serve alla distribuzione settimanale
  // (max 1 leg/giorno). Opzionale per retro-compatibilità: selections salvate e
  // candidate senza data seguono il comportamento legacy (pool top-prob).
  startsAt?: string | null;
  snapshot?: { sourceTable: string; sourceId: string; modelVersion: string; pick: string; capturedAt: string; probabilitySource: "model" };
};

// Lunedì 00:00 UTC della settimana che contiene `now`, come "YYYY-MM-DD". PURA.
// (la weekly pick è unica per settimana; questa è la chiave.)
export function currentWeekStart(now: Date): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const deltaToMonday = (d.getUTCDay() + 6) % 7; // Dom=0..Sab=6 → Lun=0
  d.setUTCDate(d.getUTCDate() - deltaToMonday);
  return d.toISOString().slice(0, 10);
}

// Costruisce la multipla della casa. #WEEKLY-PICK-4 ("la schedina dura tutta la
// settimana", Andrea 2026-07-13): il solo criterio top-prob concentrava le leg sui
// match IMMINENTI (le prob alte sono quasi sempre a 1-2 giorni) e la schedina
// moriva in 24h. Ora: MAX 1 LEG PER GIORNO (giorno UTC di startsAt) — per ogni
// giorno vince la prob più alta, poi si tengono i migliori `maxLegs` giorni; se i
// giorni distinti non bastano si riempie dal pool residuo (comportamento legacy,
// che copre anche le candidate senza startsAt). Selections in ordine cronologico.
// Deterministica (tie-break stabile per id). Null se <2 candidate valide. PURA.
export function buildHouseMultipla(
  items: WeeklyPickLeg[],
  maxLegs: number = WEEKLY_PICK_MAX_LEGS
): { selections: WeeklyPickLeg[]; combinedProb: number } | null {
  const valid = items.filter(
    (i) => i.id && i.label && i.market && Number.isFinite(i.prob) && i.prob > 0 && i.prob <= 1
  );
  if (valid.length < 2) return null;
  const byProb = (a: WeeklyPickLeg, b: WeeklyPickLeg) =>
    b.prob - a.prob || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

  // 1 vincitore per giorno; il resto (incluse le leg senza data) va in riserva.
  const dayBest = new Map<string, WeeklyPickLeg>();
  const reserve: WeeklyPickLeg[] = [];
  for (const i of [...valid].sort(byProb)) {
    const day = i.startsAt ? i.startsAt.slice(0, 10) : null;
    if (day && !dayBest.has(day)) dayBest.set(day, i);
    else reserve.push(i);
  }
  const legs = Math.max(2, Math.min(maxLegs, valid.length));
  const selections = [...dayBest.values()].sort(byProb).slice(0, legs);
  for (const r of reserve) {
    if (selections.length >= legs) break;
    selections.push(r); // fill: meglio una multipla piena che giorni-only sotto target
  }

  // Lettura cronologica della settimana (leg senza data in coda).
  selections.sort((a, b) => {
    const ka = a.startsAt ?? "9999";
    const kb = b.startsAt ?? "9999";
    return ka < kb ? -1 : ka > kb ? 1 : byProb(a, b);
  });
  const combinedProb = selections.reduce((acc, i) => acc * i.prob, 1);
  return { selections, combinedProb };
}

// #WEEKLY-PICK-4 — SCHEDINA PROGRESSIVA. La pipeline predizioni copre ~2 giorni,
// quindi il lunedì la multipla non può nascere già spalmata su tutta la settimana.
// Regola: le leg esistenti sono CONGELATE (mai toccate — qualcuno può averle
// comprate); a ogni giro si APPENDONO nuove leg (la migliore per ogni giorno non
// ancora coperto, candidate non già presenti) finché si arriva a maxLegs. Così la
// schedina vive e cresce lungo la settimana. Ritorna null se non c'è nulla da
// aggiungere. PURA (le leg esistenti vanno passate già arricchite di startsAt).
export function appendWeeklyLegs(
  existing: WeeklyPickLeg[],
  candidates: WeeklyPickLeg[],
  maxLegs: number = WEEKLY_PICK_MAX_LEGS
): { selections: WeeklyPickLeg[]; combinedProb: number } | null {
  if (existing.length >= maxLegs) return null;
  const byProb = (a: WeeklyPickLeg, b: WeeklyPickLeg) =>
    b.prob - a.prob || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const usedIds = new Set(existing.map((l) => l.id));
  const usedDays = new Set(
    existing.map((l) => (l.startsAt ? l.startsAt.slice(0, 10) : null)).filter(Boolean) as string[]
  );
  const added: WeeklyPickLeg[] = [];
  for (const c of [...candidates].sort(byProb)) {
    if (existing.length + added.length >= maxLegs) break;
    if (usedIds.has(c.id)) continue;
    const day = c.startsAt ? c.startsAt.slice(0, 10) : null;
    if (!day || usedDays.has(day)) continue; // solo giorni NUOVI: è ciò che allunga la settimana
    usedDays.add(day);
    usedIds.add(c.id);
    added.push(c);
  }
  if (added.length === 0) return null;
  const selections = [...existing, ...added].sort((a, b) => {
    const ka = a.startsAt ?? "9999";
    const kb = b.startsAt ?? "9999";
    return ka < kb ? -1 : ka > kb ? 1 : byProb(a, b);
  });
  const combinedProb = selections.reduce((acc, i) => acc * i.prob, 1);
  return { selections, combinedProb };
}

// Stato di una leg risolto contro il settlement della sua predizione.
export type LegStatus = "upcoming" | "won" | "lost" | "void" | "unresolved";
// Esito aggregato della multipla nella settimana.
export type MultiplaOutcome = "live" | "won" | "lost" | "void" | "unresolved";
// Riga minima di unified_predictions necessaria alla risoluzione.
export type PredOutcomeRow = {
  id: string;
  status: string | null;
  result: string | null; // "won" | "lost" | "void" | "pending" | null
  starts_at: string | null;
};
export type ResolvedLeg = WeeklyPickLeg & { status: LegStatus; kickoff: string | null };

// PURA. Mappa ogni leg (id = `wp_<predId>`) allo stato del suo pronostico e deriva
// l'esito aggregato. Regole: `lost` se ≥1 leg persa; altrimenti `live` se ≥1 leg
// ancora da giocare; altrimenti `won`. Una leg il cui predId non ha riga resta
// `upcoming` (mai `lost`): un dato mancante non fa fallire falsamente la multipla.
export function resolveWeeklyPickOutcomes(
  legs: WeeklyPickLeg[],
  predRows: PredOutcomeRow[]
): {
  legs: ResolvedLeg[];
  outcome: MultiplaOutcome;
  remaining: number;
  vinte: number;
  annullate: number;
} {
  const byId = new Map(predRows.map((r) => [r.id, r]));
  const resolved: ResolvedLeg[] = legs.map((leg) => {
    const predId = leg.id.startsWith("wp_") ? leg.id.slice(3) : leg.id;
    const row = byId.get(predId);
    let status: LegStatus = "upcoming";
    if (row && (row.result === "won" || row.result === "lost" || row.result === "void" || row.result === "unresolved")) {
      status = row.result;
    }
    return { ...leg, status, kickoff: leg.startsAt ?? row?.starts_at ?? null };
  });
  const anyLost = resolved.some((l) => l.status === "lost");
  const remaining = resolved.filter((l) => l.status === "upcoming").length;
  // #WEEKLY-PICK-FOOTBALL-0910 — UNA GAMBA ANNULLATA ESCE, NON VINCE.
  // Prima `void` contava solo come «non perdente», quindi 4 gambe vinte + 1
  // annullata dava «Passata» — e 2 gambe vinte + 3 annullate pure. Nello
  // storico c'e' un caso reale: la settimana del 27/07 risulta vinta con TRE
  // gambe su cinque annullate. Non e' una vittoria del modello, e' una vittoria
  // per abbandono, e finiva nel track record che regge l'upsell.
  // Regola: le gambe annullate escono dal conto (come fa qualunque bookmaker);
  // se ne resta almeno una vinta e nessuna persa, la multipla e' passata; se
  // sono TUTTE annullate non c'e' niente da vincere.
  const vinte = resolved.filter((l) => l.status === "won").length;
  const annullate = resolved.filter((l) => l.status === "void").length;
  const outcome: MultiplaOutcome = anyLost
    ? "lost"
    : remaining > 0
      ? "live"
      : resolved.some(l => l.status === "unresolved") || resolved.length === 0
        ? "unresolved"
        : vinte > 0 ? "won" : "void";
  return { legs: resolved, outcome, remaining, vinte, annullate };
}

// #WEEKLY-PICK-2. Dati del brief settimanale (aggregati). NON produce testo: la UI
// compone la frase multilingua dai campi (nessuna frase qui). Null-safe: col teaser
// lockato prob/market sono null → strongest null; la combinata la passa il chiamante
// (null quando nascosta). Tie-break stabile per label così, a pari prob, lo strongest
// è deterministico. PURA/testabile.
export type WeeklyBrief = {
  legs: number;
  competitions: number; // # sport distinti (proxy competizione in Fase 1)
  combinedProb: number | null;
  avgConfidence: number | null; // 0..100
  strongest: { label: string; market: string; prob: number } | null;
};

export function weeklyBrief(
  legs: Array<{ label: string; sport: string; market: string | null; prob: number | null }>,
  combinedProb: number | null,
  confidences: number[]
): WeeklyBrief {
  const competitions = new Set(legs.map((l) => l.sport)).size;
  const withProb = legs.filter(
    (l): l is { label: string; sport: string; market: string; prob: number } =>
      typeof l.prob === "number" && Number.isFinite(l.prob) && typeof l.market === "string"
  );
  const strongest = withProb.length
    ? withProb.reduce((best, l) =>
        l.prob > best.prob || (l.prob === best.prob && l.label < best.label) ? l : best
      )
    : null;
  const avgConfidence = confidences.length
    ? Math.round(confidences.reduce((a, b) => a + b, 0) / confidences.length)
    : null;
  return {
    legs: legs.length,
    competitions,
    combinedProb: combinedProb ?? null,
    avgConfidence,
    strongest: strongest ? { label: strongest.label, market: strongest.market, prob: strongest.prob } : null,
  };
}

/** Legacy rows stay visible, but are not silently certified retroactively. */
export function weeklyPickIntegrity(legs: WeeklyPickLeg[]): "sealed_model" | "legacy_unverified" {
  return legs.length > 0 && legs.every(l => l.snapshot?.probabilitySource === "model"
    && l.snapshot.sourceTable && l.snapshot.sourceId && l.snapshot.modelVersion && l.snapshot.pick
    && Number.isFinite(Date.parse(l.snapshot.capturedAt)) && l.startsAt
    && Date.parse(l.snapshot.capturedAt) < Date.parse(l.startsAt)) ? "sealed_model" : "legacy_unverified";
}

export function weeklyPickPurchasable(legs: WeeklyPickLeg[], rows: PredOutcomeRow[], now = new Date()): boolean {
  if (legs.length !== WEEKLY_PICK_MAX_LEGS || weeklyPickIntegrity(legs) !== "sealed_model") return false;
  const byId = new Map(rows.map(r => [r.id, r]));
  return legs.every(l => {
    const row = byId.get(l.id.startsWith("wp_") ? l.id.slice(3) : l.id);
    const kickoff = Date.parse(l.startsAt!);
    return row && !["settled", "finished", "cancelled", "canceled", "void", "unresolved"].includes(row.status ?? "")
      && (!row.result || row.result === "pending")
      && Number.isFinite(l.prob) && l.prob >= WEEKLY_PICK_MIN_LEG_PROB && l.prob <= 1
      && kickoff > now.getTime() && kickoff === Date.parse(row.starts_at ?? "");
  });
}
