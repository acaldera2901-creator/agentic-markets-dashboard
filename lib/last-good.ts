// #DB-OUTAGE-1217 — "last good copy" for public board reads.
//
// On 17/12 the database went unreachable and the board answered every visitor
// with zero rows, which the page read as "season pause, predictions return in
// July". This keeps the last successful load in memory (per function instance,
// the same per-instance pattern as lib/betconstruct-feed.ts) and serves it on
// a failed load, saying when it is from. With no usable copy the error is
// rethrown: the route must then answer "unavailable", never an empty board.
//
// Limit: the copy lives in one warm instance only. A cold instance during an
// outage has nothing to serve and answers "unavailable". Upgrade path: a shared
// store (Redis / Data Cache) if outages ever need to be survived cold.

export type LastGoodRead<T> = { value: T; staleSince: string | null };

export function createLastGood<T>(maxAgeMs: number, now: () => number = Date.now) {
  let hit: { at: number; value: T } | null = null;
  return async function read(load: () => Promise<T>): Promise<LastGoodRead<T>> {
    try {
      const value = await load();
      hit = { at: now(), value };
      return { value, staleSince: null };
    } catch (error) {
      if (hit && now() - hit.at <= maxAgeMs) {
        console.error("[last-good] load failed, serving copy from", new Date(hit.at).toISOString(), String(error));
        return { value: hit.value, staleSince: new Date(hit.at).toISOString() };
      }
      throw error;
    }
  };
}
