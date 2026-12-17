// #DB-DOWN-NOT-EMPTY-1217 — lettura dei board che distingue «nessuna riga» da
// «il database non risponde».
//
// `dbQuery` (lib/db.ts) trasforma ogni errore in `[]`. Per i board pubblici
// questo e' un difetto: il 17/12/2026, con Postgres fermo (522 su ogni lettura
// REST), /api/predictions ha risposto dopo 59 s `count: 0, is_off_season: true`
// e /api/tennis dopo 39 s `status: "not_ready"`. Un guasto presentato come
// calendario vuoto. Tre letture in fila, ognuna in attesa del timeout del
// gateway (~20 s), spiegano anche la durata.
//
// Qui: un errore o un timeout LANCIANO `BoardReadError`; «zero righe» resta
// `[]`. Senza client configurato (test, sviluppo locale senza env) si torna
// `[]` come fa `dbQuery`, per non cambiare quel comportamento.
import { getSupabaseAdminClient, interpolate } from "@/lib/db";

export class BoardReadError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "BoardReadError";
  }
}

// 15 s: sopra la coda lenta misurata a database vivo (5-11 s sotto raffica,
// 04/11/2026), sotto il timeout del gateway (~20 s). Regolabile da env.
const DEFAULT_TIMEOUT_MS = 15_000;

export function boardReadTimeoutMs(): number {
  const raw = Number(process.env.BOARD_DB_TIMEOUT_MS);
  return Number.isFinite(raw) && raw >= 1_000 ? raw : DEFAULT_TIMEOUT_MS;
}

export async function boardRead<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
  timeoutMs: number = boardReadTimeoutMs()
): Promise<T[]> {
  const db = getSupabaseAdminClient();
  if (!db) return [];
  let data: unknown;
  let error: { message?: string } | null;
  try {
    ({ data, error } = await db
      .rpc("exec_sql", { query: interpolate(sql, params) })
      .abortSignal(AbortSignal.timeout(timeoutMs)));
  } catch (e) {
    throw new BoardReadError(`[board-read] ${String(e)}`, { cause: e });
  }
  if (error) {
    throw new BoardReadError(`[board-read] ${error.message ?? String(error)}`, { cause: error });
  }
  return (data as T[]) ?? [];
}

/** Corpo comune della risposta 503: mai cacheabile, mai «off season». */
export const BOARD_UNAVAILABLE_HEADERS = {
  "Cache-Control": "private, no-store",
  "Retry-After": "60",
} as const;
