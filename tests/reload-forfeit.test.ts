import { beforeEach, describe, expect, it } from "vitest";
import { MemoryStore } from "@/server/store";
import { markSeen, startRun, submitAnswer } from "@/server/runs";

let store: MemoryStore;
beforeEach(() => {
  store = new MemoryStore();
});
const T = Date.parse("2026-12-16T10:00:00Z");

describe("reload after a task was shown", () => {
  it("a perception round that was shown counts as 0 on resume, never shown again", async () => {
    const v = await startRun(store, { pid: "p", run: "ratio", mode: "daily", now: T });
    await submitAnswer(store, "p", v.id, 0, { pct: 40 }, T + 1000);
    await markSeen(store, "p", v.id, 1);
    const again = await startRun(store, { pid: "p", run: "ratio", mode: "daily", now: T + 5000 });
    expect(again.id).toBe(v.id);
    expect(again.forfeited).toBe(1);
    expect(again.current).toBe(2);
    expect(again.results[1]!.score).toBe(0);
    expect(again.results[1]!.forfeit).toBe(true);
    // A second reload does not forfeit round 2, which was never shown.
    const third = await startRun(store, { pid: "p", run: "ratio", mode: "daily", now: T + 6000 });
    expect(third.current).toBe(2);
    expect(third.forfeited).toBeUndefined();
  });

  it("a round not yet shown resumes normally", async () => {
    const v = await startRun(store, { pid: "q", run: "ratio", mode: "daily", now: T });
    const again = await startRun(store, { pid: "q", run: "ratio", mode: "daily", now: T + 5000 });
    expect(again.current).toBe(0);
    expect(again.forfeited).toBeUndefined();
    expect(again.id).toBe(v.id);
  });

  it("forfeiting the last round finishes the run with an official result", async () => {
    const v = await startRun(store, { pid: "r", run: "ratio", mode: "daily", now: T });
    for (let i = 0; i < 4; i++) await submitAnswer(store, "r", v.id, i, { pct: 40 }, T + i * 1000);
    await markSeen(store, "r", v.id, 4);
    const again = await startRun(store, { pid: "r", run: "ratio", mode: "daily", now: T + 9000 });
    expect(again.current).toBe(5);
    expect(again.final?.scores[4]).toBe(0);
  });

  it("trivia rounds are not forfeited (nothing to gain from a reload)", async () => {
    const v = await startRun(store, { pid: "s", run: "higher", mode: "daily", now: T });
    await markSeen(store, "s", v.id, 0);
    const again = await startRun(store, { pid: "s", run: "higher", mode: "daily", now: T + 5000 });
    expect(again.current).toBe(0);
  });
});
