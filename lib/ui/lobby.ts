// lib/ui/lobby.ts — #RESTYLING-0921
//
// La lobby della Home: quali sezioni esistono, in che ordine, e con quali
// righe. Logica pura, fuori dal JSX, perché la regola che conta è negativa e
// va testata: UNA SEZIONE SENZA RIGHE NON SI RENDE.
//
// Le sezioni le costruisce buildClassicLobbySections (lib/classic/lobby-sections.ts);
// qui stanno i tipi, la finestra di imminenza e i conteggi. Le righe sono sempre le STESSE predizioni già
// servite al board: la lobby le ordina e le raggruppa, non ne inventa.
//
// Cosa NON c'è, e perché: «For You» e
// «Recently Viewed» richiedono uno storico per utente che il prodotto non
// raccoglie. Preferisco una lobby corta e vera a una lunga con sezioni
// finte.

import type { PredictionCardData } from "@/lib/ui/prediction-card";
import { EDGE_HIGH_PP } from "@/lib/ui/prediction-card";

export type LobbySectionId =
  | "top"
  | "live"
  | "soon"
  | "football"
  | "tennis"
  | "watchlist";

export type LobbyItem = {
  data: PredictionCardData;
  /** Chiave stabile per React + per la watchlist (sport:id, gli id si
   *  sovrappongono fra calcio e tennis). */
  key: string;
};

export type LobbySection = {
  id: LobbySectionId;
  items: LobbyItem[];
};

/** Finestra di «Starting Soon»: tre ore. Più in là non è imminenza, è
 *  calendario — e il calendario è già la sezione dello sport. */
export const STARTING_SOON_MS = 3 * 60 * 60 * 1000;

/** Quante righe entrano in una fascia della lobby. Oltre, si scorre lo sport:
 *  una fascia è un assaggio, non un catalogo. */
export const LOBBY_ROW_CAP = 6;

export function lobbyKey(data: PredictionCardData): string {
  return `${data.sport}:${data.id}`;
}

/** «Starts in 40 min» / «Starts in 2h 10m» / null se fuori finestra o già
 *  iniziata. Il badge della card lo riceve già scritto: la card non formatta
 *  date (contratto di PredictionCard). */
export function startingSoonLabel(startsAt: string, now: number = Date.now()): string | null {
  const t = new Date(startsAt).getTime();
  if (!Number.isFinite(t)) return null;
  const delta = t - now;
  if (delta <= 0 || delta > STARTING_SOON_MS) return null;
  const minutes = Math.round(delta / 60000);
  if (minutes < 60) return `Starts in ${Math.max(1, minutes)} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `Starts in ${h}h` : `Starts in ${h}h ${m}m`;
}

/** I conteggi delle pill dell'hero (#RESTYLING-0921 round 2).
 *
 *  NON sono i conteggi delle fasce: quelle mostrano al massimo LOBBY_ROW_CAP
 *  righe, e «Live now 6» scritto in grande quando in gioco ce ne sono 11 è un
 *  numero sbagliato. Qui si contano le righe che ESISTONO.
 *
 *  Sta in questo modulo, e non nel componente, per la stessa ragione di
 *  buildClassicLobbySections: `Date.now()` in un `useMemo` è una chiamata impura in
 *  render (il compilatore React la rifiuta), e perché così le tre regole —
 *  live, imminenza, edge — si testano senza montare il desk. */
export function lobbyCounts(
  items: readonly LobbyItem[],
  now: number = Date.now(),
): { live: number; soon: number; highEdge: number } {
  let live = 0;
  let soon = 0;
  let highEdge = 0;
  for (const it of items) {
    if (it.data.isLive) live += 1;
    else if (startingSoonLabel(it.data.startsAt, now) != null) soon += 1;
    // Senza prezzo di mercato non c'è un
    // edge da contare, e la soglia è l'unica del prodotto (EDGE_HIGH_PP).
    if (it.data.marketPct != null && (it.data.edgePct ?? 0) >= EDGE_HIGH_PP) highEdge += 1;
  }
  return { live, soon, highEdge };
}

export type BuildLobbyInput = {
  football: LobbyItem[];
  tennis: LobbyItem[];
  /** Chiavi `lobbyKey` salvate in watchlist. */
  saved?: ReadonlySet<string>;
  now?: number;
  /** #RESTYLING-0921 round 10 — le fasce «Calcio» e «Tennis» sono un ASSAGGIO
   *  (LOBBY_ROW_CAP) quando stanno in Home insieme alle altre, ma l'ELENCO
   *  INTERO quando SONO la vista. Prima il resto si trovava in «Esplora
   *  tutto»: da quando quella pagina non esiste più, una riga tagliata qui
   *  sarebbe una riga irraggiungibile. Le fasce curate (top/soon)
   *  restano cappate: quelle sono una selezione, non un elenco. */
  fullSportLists?: boolean;
};
