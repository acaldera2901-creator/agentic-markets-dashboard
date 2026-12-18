import { describe, expect, it } from "vitest";
import { boardRetryDelayMs, isRetryableBoardStatus } from "./board-retry";

describe("boardRetryDelayMs", () => {
  it("backs off from 60 s and caps at 5 minutes", () => {
    expect([0, 1, 2, 3, 4, 50].map(boardRetryDelayMs)).toEqual([
      60_000, 120_000, 240_000, 300_000, 300_000, 300_000,
    ]);
  });

  it("treats a bad attempt number as the first retry", () => {
    expect(boardRetryDelayMs(-3)).toBe(60_000);
  });
});

describe("isRetryableBoardStatus", () => {
  it("retries server errors and rate limits only", () => {
    expect(isRetryableBoardStatus(503)).toBe(true);
    expect(isRetryableBoardStatus(500)).toBe(true);
    expect(isRetryableBoardStatus(429)).toBe(true);
    expect(isRetryableBoardStatus(401)).toBe(false);
    expect(isRetryableBoardStatus(403)).toBe(false);
    expect(isRetryableBoardStatus(404)).toBe(false);
  });
});
