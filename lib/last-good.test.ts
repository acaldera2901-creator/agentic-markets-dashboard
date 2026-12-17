import { describe, expect, it, vi } from "vitest";
import { createLastGood } from "./last-good";

describe("createLastGood", () => {
  it("returns fresh data and marks it not stale", async () => {
    const read = createLastGood<number>(1000, () => 0);
    await expect(read(async () => 1)).resolves.toEqual({ value: 1, staleSince: null });
  });

  it("serves the last good copy with its timestamp when the load fails", async () => {
    let t = 1_000;
    const read = createLastGood<number>(10_000, () => t);
    vi.spyOn(console, "error").mockImplementation(() => {});
    await read(async () => 7);
    t = 5_000;
    await expect(read(async () => { throw new Error("db down"); })).resolves.toEqual({
      value: 7,
      staleSince: new Date(1_000).toISOString(),
    });
  });

  it("rethrows when there is no copy: an outage is never an empty board", async () => {
    const read = createLastGood<number>(10_000, () => 0);
    await expect(read(async () => { throw new Error("db down"); })).rejects.toThrow("db down");
  });

  it("rethrows when the copy is older than maxAge", async () => {
    let t = 0;
    const read = createLastGood<number>(1_000, () => t);
    await read(async () => 7);
    t = 2_000;
    await expect(read(async () => { throw new Error("db down"); })).rejects.toThrow("db down");
  });
});
