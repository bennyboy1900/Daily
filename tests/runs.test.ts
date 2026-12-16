import { beforeEach, describe, expect, it } from "vitest";
import { CORES } from "@/games/cores";
import { MemoryStore } from "@/server/store";
import { RunError, startRun, submitAnswer, leaderboardScore, totalFromLeaderboardScore } from "@/server/runs";
import { getMe } from "@/server/profile";
import { dailyLeaderboard } from "@/server/leaderboard";
import { applyCompletion, effectiveStreak } from "@/server/streak";
import { msUntilNextDaily, utcDate } from "@/lib/daily";
import { checkName } from "@/server/names";
import type { RatioChallenge } from "@/games/ratio/core";
import { dailyRounds } from "@/games/cores";

let store: MemoryStore;
beforeEach(() => {
  store = new MemoryStore();
});

const T = Date.parse("2026-12-16T10:00:00Z");

async function playDaily(pid: string, guess = 40, now = T) {
  const view = await startRun(store, { pid, run: "ratio", mode: "daily", now });
  let last;
  for (let r = view.current; r < 5; r++) last = await submitAnswer(store, pid, view.id, r, { pct: guess }, now + r * 1000);
  return { view, last };
}

describe("daily date", () => {
  it("uses UTC and counts down to midnight", () => {
    expect(utcDate(Date.parse("2026-12-16T23:59:59Z"))).toBe("2026-12-16");
    expect(utcDate(Date.parse("2026-12-17T00:00:00Z"))).toBe("2026-12-17");
    expect(msUntilNextDaily(Date.parse("2026-12-16T23:59:00Z"))).toBe(60_000);
  });
});

describe("streak", () => {
  it("counts consecutive days once and resets after a gap", () => {
    let s = { current: 0, longest: 0, lastDate: null as string | null };
    s = applyCompletion(s, "2026-12-14").state;
    s = applyCompletion(s, "2026-12-15").state;
    const same = applyCompletion(s, "2026-12-15");
    expect(same.extended).toBe(false);
    expect(s.current).toBe(2);
    s = applyCompletion(s, "2026-12-17").state;
    expect(s.current).toBe(1);
    expect(s.longest).toBe(2);
    expect(effectiveStreak(s, "2026-12-18")).toBe(1);
    expect(effectiveStreak(s, "2026-12-19")).toBe(0);
  });
});

describe("runs", () => {
  it("server recomputes the score; answer order is enforced", async () => {
    const view = await startRun(store, { pid: "p1", run: "ratio", mode: "daily", now: T });
    expect(view.challenge).not.toHaveProperty("pct");
    await expect(submitAnswer(store, "p1", view.id, 1, { pct: 5 }, T)).rejects.toBeInstanceOf(RunError);
    const res = await submitAnswer(store, "p1", view.id, 0, { pct: 50, score: 10 }, T);
    const actual = (dailyRounds("2026-12-16", "ratio")[0]!.challenge as RatioChallenge).pct;
    const expected = CORES.ratio.scorers[1]!(dailyRounds("2026-12-16", "ratio")[0]!.challenge, { pct: 50 }, { serverElapsedMs: 0 }).score;
    expect(res.outcome.score).toBe(expected);
    expect((res.outcome.challenge as RatioChallenge).pct).toBeCloseTo(actual);
  });

  it("is idempotent and refresh resumes the same official run", async () => {
    const v1 = await startRun(store, { pid: "p1", run: "ratio", mode: "daily", now: T });
    const a = await submitAnswer(store, "p1", v1.id, 0, { pct: 30 }, T);
    const again = await submitAnswer(store, "p1", v1.id, 0, { pct: 90 }, T);
    expect(again.outcome.score).toBe(a.outcome.score);
    const v2 = await startRun(store, { pid: "p1", run: "ratio", mode: "daily", now: T + 5000 });
    expect(v2.id).toBe(v1.id);
    expect(v2.current).toBe(1);
  });

  it("counts an official daily once, updates leaderboard, streak and stats", async () => {
    const { last } = await playDaily("p1", 40);
    expect(last?.final?.total).toBeGreaterThan(5);
    expect(last?.final?.streak?.current).toBe(1);
    expect(last?.final?.needsName).toBe(true);
    const again = await startRun(store, { pid: "p1", run: "ratio", mode: "daily", now: T + 60_000 });
    expect(again.current).toBe(5);
    expect(again.final?.total).toBe(last?.final?.total);
    const lb = await dailyLeaderboard(store, "ratio", "2026-12-16", "p1");
    expect(lb.players).toBe(1);
    expect(lb.entries[0]?.you).toBe(true);
    const me = await getMe(store, "p1", T);
    expect(me.results.ratio?.total).toBe(last?.final?.total);
    expect(me.streak.current).toBe(1);
  });

  it("random and archive runs never touch dailies, stats or streak", async () => {
    const r = await startRun(store, { pid: "p2", run: "ratio", mode: "random", now: T });
    for (let i = 0; i < 5; i++) await submitAnswer(store, "p2", r.id, i, { pct: 50 }, T);
    const a = await startRun(store, { pid: "p2", run: "ratio", mode: "archive", date: "2026-12-10", now: T });
    for (let i = 0; i < 5; i++) await submitAnswer(store, "p2", a.id, i, { pct: 50 }, T);
    const me = await getMe(store, "p2", T);
    expect(me.streak.current).toBe(0);
    expect(me.results.ratio).toBeUndefined();
    expect((await dailyLeaderboard(store, "ratio", "2026-12-16", null)).players).toBe(0);
    expect((await dailyLeaderboard(store, "ratio", "2026-12-10", null)).players).toBe(0);
    await expect(startRun(store, { pid: "p2", run: "ratio", mode: "archive", date: "2026-12-16", now: T })).rejects.toBeInstanceOf(RunError);
  });

  it("aggregates community stats and only shows them past the threshold", async () => {
    for (let i = 0; i < 12; i++) await playDaily(`p${i}`, 30 + i);
    const { last } = await playDaily("pz", 35);
    expect(last?.outcome.community?.players).toBe(13);
    expect(last?.outcome.community?.buckets).not.toBeNull();
    expect(last?.final?.players).toBe(13);
    expect(last?.final?.avgTotal).not.toBeNull();
    expect(last?.final?.betterThan).not.toBeNull();
  });

  it("other players cannot submit to your run", async () => {
    const v = await startRun(store, { pid: "p1", run: "ratio", mode: "daily", now: T });
    await expect(submitAnswer(store, "intruder", v.id, 0, { pct: 1 }, T)).rejects.toMatchObject({ code: "forbidden" });
  });

  it("mix runs use five different games", async () => {
    const v = await startRun(store, { pid: "p1", run: "mix", mode: "daily", now: T });
    expect(new Set(v.games).size).toBe(5);
  });

  it("breaks leaderboard ties by earlier completion", () => {
    const early = leaderboardScore(42.5, "2026-12-16", Date.parse("2026-12-16T01:00:00Z"));
    const late = leaderboardScore(42.5, "2026-12-16", Date.parse("2026-12-16T20:00:00Z"));
    expect(early).toBeGreaterThan(late);
    expect(totalFromLeaderboardScore(late)).toBe(42.5);
    expect(leaderboardScore(42.51, "2026-12-16", Date.parse("2026-12-16T23:00:00Z"))).toBeGreaterThan(early);
  });
});

describe("names", () => {
  it("validates", () => {
    expect(checkName("  Ana  Lee ")).toEqual({ ok: true, name: "Ana Lee" });
    expect(checkName("x").ok).toBe(false);
    expect(checkName("<script>").ok).toBe(false);
    expect(checkName("N4zi_guy").ok).toBe(false);
    expect(checkName("Jürgen").ok).toBe(true);
  });
});
