import { describe, expect, it } from "vitest";
import { CORES, dailyRounds } from "@/games/cores";
import type { ColorChallenge } from "@/games/color/core";
import type { FlashChallenge } from "@/games/flash/core";
import type { PatternChallenge } from "@/games/pattern/core";
import { curveScore } from "@/lib/scoring";

const meta = { serverElapsedMs: 600_000 };
const score = (id: keyof typeof CORES, c: unknown, a: unknown) => CORES[id].scorers[1]!(c, a, meta).score;

describe("score curve", () => {
  it("is 10 for perfect, monotonic, floors at 1", () => {
    expect(curveScore(0, 1, 1.3)).toBe(10);
    let prev = 10;
    for (let e = 0.05; e < 5; e += 0.05) {
      const s = curveScore(e, 1, 1.3);
      expect(s).toBeLessThanOrEqual(prev);
      prev = s;
    }
    expect(curveScore(1000, 1, 1.3)).toBe(1);
  });
});

describe("calibration", () => {
  it("time: relative error matters more for short durations", () => {
    const short = { durationMs: 2000, style: "rings", motionSeed: 1 };
    const long = { durationMs: 12000, style: "rings", motionSeed: 1 };
    expect(score("time", short, { ms: 2200 })).toBeLessThan(score("time", long, { ms: 12200 }));
    expect(score("time", short, { ms: 2000 })).toBe(10);
    const s10 = score("time", long, { ms: 13200 });
    expect(s10).toBeGreaterThan(7);
    expect(s10).toBeLessThan(8.5);
  });
  it("dots: 5 off of 100 beats 5 off of 10", () => {
    const mk = (n: number) => ({ dots: Array.from({ length: n }, () => [0.5, 0.5, 0.01]), showMs: 1000, layout: "scatter" });
    expect(score("dots", mk(100), { guess: 105 })).toBeGreaterThan(score("dots", mk(10), { guess: 15 }));
    expect(score("dots", mk(40), { guess: 40 })).toBe(10);
  });
  it("color: close colors score well, far colors poorly (OKLab, not RGB)", () => {
    const c = dailyRounds("2026-12-16", "color")[0]!.challenge as ColorChallenge;
    const t = c.target;
    expect(score("color", c, t)).toBe(10);
    const near = score("color", c, { ...t, h: (t.h + 4) % 360 });
    const far = score("color", c, { h: (t.h + 180) % 360, s: t.s, v: t.v });
    expect(near).toBeGreaterThan(8);
    expect(far).toBeLessThan(2);
  });
  it("flash: tapping everything is not rewarded", () => {
    const c = dailyRounds("2026-12-16", "flash")[4]!.challenge as FlashChallenge;
    const all = Array.from({ length: c.size * c.size }, (_, i) => i);
    expect(score("flash", c, { picked: c.lit })).toBe(10);
    expect(score("flash", c, { picked: all })).toBeLessThan(3);
    expect(score("flash", c, { picked: c.lit.slice(1) })).toBeGreaterThan(8.5);
  });
  it("spot: distance based, touch tolerant", () => {
    const c = { x: 0.5, y: 0.5, r: 0.02, showMs: 1, delayMs: 1, distractors: [] };
    expect(score("spot", c, { x: 0.505, y: 0.5 })).toBe(10);
    expect(score("spot", c, { x: 0.52, y: 0.5 })).toBeGreaterThan(8);
    expect(score("spot", c, { x: 0.65, y: 0.5 })).toBeLessThan(3);
  });
  it("ratio: percentage points", () => {
    const c = { pct: 37 } as never;
    expect(score("ratio", c, { pct: 37 })).toBe(10);
    expect(score("ratio", c, { pct: 40 })).toBeGreaterThan(7.5);
    expect(score("ratio", c, { pct: 52 })).toBeLessThan(3);
  });
  it("pattern: fast clean solve beats slow messy solve, unsolved is capped", () => {
    const c = dailyRounds("2026-12-16", "pattern")[1]!.challenge as PatternChallenge;
    const moves: [number, number][] = [];
    const p = c.start.slice();
    for (let i = 0; i < p.length; i++)
      while (p[i] !== i) {
        const j = p.indexOf(i);
        moves.push([i, j]);
        [p[i], p[j]] = [p[j]!, p[i]!];
      }
    const fast = CORES.pattern.scorers[1]!(c, { moves, elapsedMs: 5000 }, meta).score;
    const slow = CORES.pattern.scorers[1]!(c, { moves: [...moves, [1, 2], [1, 2]], elapsedMs: 60000 }, meta).score;
    const none = CORES.pattern.scorers[1]!(c, { moves: [], elapsedMs: 5000 }, meta).score;
    expect(fast).toBe(10);
    expect(slow).toBeLessThan(fast);
    expect(slow).toBeGreaterThan(none);
    expect(none).toBe(1);
  });
  it("pattern: client time cannot undercut server-observed time... but cannot exceed it either", () => {
    const c = dailyRounds("2026-12-16", "pattern")[0]!.challenge as PatternChallenge;
    const r = CORES.pattern.scorers[1]!(c, { moves: [], elapsedMs: 999_999 }, { serverElapsedMs: 4000 });
    expect((r.detail as { elapsedMs: number }).elapsedMs).toBe(5500);
  });
});

describe("answer validation", () => {
  it("rejects malformed input", () => {
    const c = dailyRounds("2026-12-16", "pattern")[0]!.challenge as PatternChallenge;
    expect(CORES.color.parseAnswer({ h: 400, s: 0, v: 0 }, null)).toBeNull();
    expect(CORES.time.parseAnswer({ ms: "1" }, null)).toBeNull();
    expect(CORES.dots.parseAnswer({ guess: 1.5 }, null)).toBeNull();
    expect(CORES.pattern.parseAnswer({ moves: [[0, 5]], elapsedMs: 1 }, c)).toBeNull(); // corner is fixed
    expect(CORES.flash.parseAnswer({ picked: [999] }, { size: 3, lit: [], showMs: 1 })).toBeNull();
    expect(CORES.spot.parseAnswer({ x: -1, y: 0 }, null)).toBeNull();
    expect(CORES.ratio.parseAnswer({ pct: 101 }, null)).toBeNull();
  });
});
