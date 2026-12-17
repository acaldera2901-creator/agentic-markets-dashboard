import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ client: vi.fn() }));
vi.mock("@/lib/db", () => ({
  getSupabaseAdminClient: mocks.client,
  interpolate: (sql: string) => sql,
}));

import { boardRead, BoardReadError, boardReadTimeoutMs } from "@/lib/board-read";

function clientReturning(result: unknown | (() => Promise<unknown>)) {
  const abortSignal = vi.fn(() =>
    typeof result === "function" ? (result as () => Promise<unknown>)() : Promise.resolve(result)
  );
  return { rpc: vi.fn(() => ({ abortSignal })), abortSignal };
}

describe("boardRead (#DB-DOWN-NOT-EMPTY-1217)", () => {
  beforeEach(() => {
    mocks.client.mockReset();
    delete process.env.BOARD_DB_TIMEOUT_MS;
  });

  it("zero righe restano una lista vuota, non un errore", async () => {
    mocks.client.mockReturnValue(clientReturning({ data: [], error: null }));
    await expect(boardRead("select 1")).resolves.toEqual([]);
  });

  it("le righe passano intatte", async () => {
    mocks.client.mockReturnValue(clientReturning({ data: [{ a: 1 }], error: null }));
    await expect(boardRead("select 1")).resolves.toEqual([{ a: 1 }]);
  });

  it("un errore del database lancia, non diventa «nessuna riga»", async () => {
    mocks.client.mockReturnValue(clientReturning({ data: null, error: { message: "522" } }));
    await expect(boardRead("select 1")).rejects.toBeInstanceOf(BoardReadError);
  });

  it("un fetch che esplode (timeout, rete) lancia BoardReadError", async () => {
    mocks.client.mockReturnValue(clientReturning(() => Promise.reject(new Error("aborted"))));
    await expect(boardRead("select 1")).rejects.toBeInstanceOf(BoardReadError);
  });

  it("senza client configurato torna [] come dbQuery", async () => {
    mocks.client.mockReturnValue(null);
    await expect(boardRead("select 1")).resolves.toEqual([]);
  });

  it("passa un segnale di abort alla chiamata", async () => {
    const c = clientReturning({ data: [], error: null });
    mocks.client.mockReturnValue(c);
    await boardRead("select 1", [], 2_000);
    expect(c.abortSignal).toHaveBeenCalledTimes(1);
    expect((c.abortSignal.mock.calls[0] as unknown[])[0]).toBeInstanceOf(AbortSignal);
  });

  it("timeout da env, con default a 15 s e rifiuto dei valori assurdi", () => {
    expect(boardReadTimeoutMs()).toBe(15_000);
    process.env.BOARD_DB_TIMEOUT_MS = "8000";
    expect(boardReadTimeoutMs()).toBe(8_000);
    process.env.BOARD_DB_TIMEOUT_MS = "5";
    expect(boardReadTimeoutMs()).toBe(15_000);
  });
});
