// #BOARD-RETRY-1218: the football board polls /api/predictions once an hour.
// A read that fails while the database is down (503 or network error) left the
// board empty for up to an hour after the database came back, unless the user
// reloaded. A failed read is now retried on a backoff that stays gentle on a
// database that is still recovering: 60 s, 120 s, 240 s, then every 300 s.

export const BOARD_RETRY_BASE_MS = 60_000;
export const BOARD_RETRY_MAX_MS = 300_000;

/** Delay before retry number `attempt` (0 = first retry after a failure). */
export function boardRetryDelayMs(attempt: number): number {
  const n = Math.max(0, Math.floor(attempt));
  return Math.min(BOARD_RETRY_BASE_MS * 2 ** Math.min(n, 10), BOARD_RETRY_MAX_MS);
}

/** True for a read the board should retry: server errors, not auth or client errors. */
export function isRetryableBoardStatus(status: number): boolean {
  return status >= 500 || status === 429;
}
