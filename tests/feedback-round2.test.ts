import { beforeEach, describe, expect, it } from "vitest";
import { ContentPool } from "@/content/pool";
import { STATIC_CONTENT } from "@/content/static";
import topicImages from "@/content/data/topic-images.json";
import { CORES, dailyRounds, randomRounds } from "@/games/cores";
import type { FlashChallenge } from "@/games/flash/core";
import { minSwaps, type PatternChallenge } from "@/games/pattern/core";
import { area, type RatioChallenge } from "@/games/ratio/core";
import { loopTable, pathPosition, type SpeedChallenge } from "@/games/speed/core";
import type { TimeChallenge } from "@/games/time/core";
import { addDays } from "@/lib/daily";
import { REWARDS } from "@/lib/rewards";
import { addFeedback, checkFeedback, listFeedback, setFeedbackStatus } from "@/server/feedback";
import { K } from "@/server/keys";
import { deletePlayerData } from "@/server/privacy";
import { getStreakStats } from "@/server/profile";
import { startRun, submitAnswer } from "@/server/runs";
import { MemoryStore } from "@/server/store";
import { legacyRounds } from "./legacy";

const ENV = { pool: new ContentPool(STATIC_CONTENT) };
const V2 = Array.from({ length: 20 }, (_, i) => addDays("2026-12-17", i));
const T = Date.parse("2026-12-17T10:00:00Z");

let store: MemoryStore;
beforeEach(() => {
  store = new MemoryStore();
});

describe("v2 generators (planned for 2026-12-17, kept for reference)", () => {
  it.each(V2)("%s flash: waves and trails cover exactly the tiles to tap; decoys never overlap", (date) => {
    const modes = new Set<string>();
    for (const { challenge } of legacyRounds("flash", 3, date)) {
      const c = challenge as FlashChallenge;
      modes.add(c.mode!);
      if (c.steps) expect(c.steps.flat().sort((a, b) => a - b)).toEqual(c.lit);
      if (c.decoys) for (const d of c.decoys) expect(c.lit).not.toContain(d);
      for (const i of [...c.lit, ...(c.decoys ?? [])]) expect(i).toBeLessThan(c.size * c.size);
    }
    expect(modes.has("all")).toBe(true);
    expect(modes.size).toBeGreaterThanOrEqual(3);
  });

  it.each(V2)("%s pattern: grids grow to 8×8 and stay solvable", (date) => {
    const rounds = legacyRounds("pattern", 2, date).map((r) => r.challenge as PatternChallenge);
    expect(rounds.map((c) => c.cols)).toEqual([4, 5, 6, 7, 8]);
    for (const c of rounds) {
      expect(c.cols).toBe(c.rows);
      expect(minSwaps(c.start)).toBeGreaterThan(0);
      for (const f of c.fixed) expect(c.start[f]).toBe(f);
    }
  });

  it("pattern: hard is bigger than easy in random mode", () => {
    const easy = randomRounds("pattern", "lv", "easy").map((r) => (r.challenge as PatternChallenge).cols);
    const hard = randomRounds("pattern", "lv", "hard").map((r) => (r.challenge as PatternChallenge).cols);
    expect(hard.every((n, i) => n > easy[i]!)).toBe(true);
  });

  it.each(V2)("%s speed: loop rounds and a two-ball round", (date) => {
    const rounds = legacyRounds("speed", 2, date).map((r) => r.challenge as SpeedChallenge);
    expect(rounds[1]!.path).toBe("circle");
    expect(["spiral", "eight"]).toContain(rounds[3]!.path);
    const duo = rounds[4]!;
    expect(duo.duo).toBeDefined();
    expect(Math.abs(Math.log(duo.duo!.speed / duo.speed))).toBeGreaterThan(0.4);
  });

  it("speed: loops move at constant speed along the curve", () => {
    for (const path of ["circle", "spiral", "eight"] as const) {
      const { total } = loopTable(path);
      let prev = pathPosition(path, 0, 0, 30);
      for (let d = 10; d < total; d += 10) {
        const p = pathPosition(path, 0, d, 30);
        expect(Math.hypot(p.x - prev.x, p.y - prev.y)).toBeLessThanOrEqual(10.01);
        expect(p.x).toBeGreaterThan(0);
        expect(p.x).toBeLessThan(1000);
        prev = p;
      }
    }
  });

  it("speed: a two-ball round averages both balls", () => {
    const c = legacyRounds("speed", 2, "2026-12-18")[4]!.challenge as SpeedChallenge;
    const score = CORES.speed.scorers[1]!(c, { speed: c.speed, speed2: c.duo!.speed * 2 }, { serverElapsedMs: 0 } as never) as { score: number };
    const perfect = CORES.speed.scorers[1]!(c, { speed: c.speed, speed2: c.duo!.speed }, { serverElapsedMs: 0 } as never) as { score: number };
    expect(perfect.score).toBe(10);
    expect(score.score).toBeLessThan(perfect.score);
    expect(score.score).toBeGreaterThan(4);
  });

  it.each(V2)("%s ratio: every multi-color round tiles the frame exactly", (date) => {
    const rounds = legacyRounds("ratio", 2, date).map((r) => r.challenge as RatioChallenge);
    expect(rounds[3]!.groups).toBeDefined();
    for (const c of rounds) {
      if (!c.groups) continue;
      const sum = c.pcts!.reduce((a, b) => a + b, 0);
      expect(sum).toBeCloseTo(100, 4);
      for (const [i, g] of c.groups.entries()) expect((100 * g.reduce((s, p) => s + area(p), 0)) / area(c.frame)).toBeCloseTo(c.pcts![i]!, 6);
      expect(CORES.ratio.publicChallenge!(c)).not.toHaveProperty("pcts");
    }
  });

  it("ratio: multi-color answers score by half the summed error", () => {
    const c = legacyRounds("ratio", 2, "2026-12-17")[3]!.challenge as RatioChallenge;
    const exact = c.pcts!.map((p) => Math.round(p * 2) / 2);
    const res = CORES.ratio.scorers[1]!(c, { pct: exact[0]!, parts: exact }, { serverElapsedMs: 0 } as never) as { score: number };
    expect(res.score).toBeGreaterThan(9.5);
    expect(CORES.ratio.parseAnswer({ parts: [50, 50] }, c)).toBeNull();
    expect(CORES.ratio.parseAnswer({ parts: [30, 30, 30] }, c)).toBeNull();
    expect(CORES.ratio.parseAnswer({ parts: [30, 30, 40] }, c)).toEqual({ pct: 30, parts: [30, 30, 40] });
  });

  it("time: harder levels stretch the durations in random mode", () => {
    const easy = randomRounds("time", "lv", "easy").map((r) => (r.challenge as TimeChallenge).durationMs);
    const hard = randomRounds("time", "lv", "hard").map((r) => (r.challenge as TimeChallenge).durationMs);
    expect(hard.every((d, i) => d > easy[i]!)).toBe(true);
  });

  it("dailies before 2026-12-17 keep their generators (flash went to v3 right away, on Ben's request)", () => {
    for (const g of ["dots", "pattern", "speed", "ratio", "time", "price"] as const) {
      const rounds = g === "price" ? dailyRounds("2026-12-16", g, ENV) : dailyRounds("2026-12-16", g);
      expect(rounds.every((r) => r.generatorVersion === 1)).toBe(true);
    }
  });
});

describe("topic backdrops", () => {
  it("are public domain Wikimedia images with credit, one per topic", () => {
    const imgs = Object.values(topicImages as Record<string, { src: string; license: string; credit: string; sourceUrl: string }>);
    expect(imgs.length).toBeGreaterThanOrEqual(12);
    for (const img of imgs) {
      expect(img.license).toBe("Public domain");
      expect(img.credit).toBeTruthy();
      expect(img.src).toMatch(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\//);
      expect(img.sourceUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    }
  });
});

describe("reward game lock", () => {
  it("difference needs a 7-day best streak, checked on the server", async () => {
    await expect(startRun(store, { pid: "p1", run: "difference", mode: "random", now: T })).rejects.toThrow(/streak/);
    await store.batch([{ op: "hset", key: K.player("p1"), values: { longest: 7 } }]);
    const r = await startRun(store, { pid: "p1", run: "difference", mode: "random", now: T });
    expect(r.challenge).toBeTruthy();
    expect(REWARDS.find((x) => x.id === "difference")?.streak).toBe(7);
  });
});

describe("streak stats", () => {
  it("summarise only the player's own official results", async () => {
    const r = await startRun(store, { pid: "s1", run: "ratio", mode: "daily", now: T });
    for (let i = 0; i < 5; i++) await submitAnswer(store, "s1", r.id, i, { pct: 50 }, T);
    const s = await getStreakStats(store, "s1", T);
    expect(s.days).toEqual(["2026-12-17"]);
    expect(s.dailiesPlayed).toBe(1);
    expect(s.current).toBe(1);
    expect(s.best?.run).toBe("ratio");
    expect(s.perDay["2026-12-17"]).toBe(1);
    const empty = await getStreakStats(store, "nobody", T);
    expect(empty.dailiesPlayed).toBe(0);
    expect(empty.avgTotal).toBeNull();
  });
});

describe("feedback", () => {
  it("validates, stores without the player id, and can be managed", async () => {
    expect(checkFeedback({ kind: "idea", text: "x" })).toEqual({ ok: false, reason: "length" });
    expect(checkFeedback({ kind: "spam", text: "hello there" })).toEqual({ ok: false, reason: "kind" });
    const ok = checkFeedback({ kind: "bug", text: "  Tiles look \u0007odd  ", contact: "" });
    expect(ok).toEqual({ ok: true, kind: "bug", text: "Tiles look odd" });
    const fb = await addFeedback(store, "player-123", { kind: "bug", text: "Tiles look odd" }, T);
    expect(JSON.stringify(fb)).not.toContain("player-123");
    expect(await setFeedbackStatus(store, fb!.id, "done")).toBe(true);
    expect((await listFeedback(store))[0]?.status).toBe("done");
  });

  it("is deleted together with the player's data", async () => {
    await addFeedback(store, "gone", { kind: "idea", text: "More maps please" }, T);
    await addFeedback(store, "stays", { kind: "idea", text: "Keep it up" }, T);
    await deletePlayerData(store, "gone");
    const left = await listFeedback(store);
    expect(left.map((f) => f.text)).toEqual(["Keep it up"]);
  });
});
