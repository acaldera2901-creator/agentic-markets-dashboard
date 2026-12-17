import { describe, expect, it } from "vitest";
import { LIVE_FEED, boardAvailabilityNotice, readBoardFeed } from "./board-availability";

const fmt = (iso: string) => iso.slice(11, 16);

describe("readBoardFeed", () => {
  it("reads a 503 as down", () => {
    expect(readBoardFeed(503, { db_unavailable: true })).toEqual({ down: true, staleSince: null });
  });
  it("reads a stale copy", () => {
    expect(readBoardFeed(200, { served_stale_since: "2026-12-17T07:30:00.000Z" }))
      .toEqual({ down: false, staleSince: "2026-12-17T07:30:00.000Z" });
  });
  it("reads a live answer as live", () => {
    expect(readBoardFeed(200, { predictions: [], served_stale_since: null })).toEqual(LIVE_FEED);
  });
});

describe("boardAvailabilityNotice", () => {
  it("is silent when every feed is live", () => {
    expect(boardAvailabilityNotice([LIVE_FEED, LIVE_FEED], "en", fmt)).toBeNull();
  });
  it("says down when any feed is down, even if another serves a copy", () => {
    const n = boardAvailabilityNotice([{ down: true, staleSince: null }, { down: false, staleSince: "2026-12-17T07:30:00Z" }], "it", fmt);
    expect(n?.kind).toBe("down");
    expect(n?.text).toContain("database non risponde");
  });
  it("names the oldest copy time when serving stale data", () => {
    const n = boardAvailabilityNotice([
      { down: false, staleSince: "2026-12-17T08:10:00Z" },
      { down: false, staleSince: "2026-12-17T07:30:00Z" },
    ], "en", fmt);
    expect(n).toEqual({ kind: "stale", text: expect.stringContaining("from 07:30") });
  });
});
