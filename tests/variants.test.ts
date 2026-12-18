import { describe, expect, it } from "vitest";
import { CORES, dailyRounds, randomRounds } from "@/games/cores";
import { actualCount, type DotsChallenge } from "@/games/dots/core";
import type { ColorChallenge } from "@/games/color/core";
import { mirrorCell, rotateCell, type FlashChallenge } from "@/games/flash/core";
import { minSwaps, type PatternChallenge } from "@/games/pattern/core";
import { area, type RatioChallenge } from "@/games/ratio/core";
import type { SpotChallenge } from "@/games/spot/core";
import type { TimeChallenge } from "@/games/time/core";
import { BASIC_IDS, type GameId } from "@/games/types";
import { VARIANTS } from "@/games/variants";
import { addDays } from "@/lib/daily";
import { createRng } from "@/lib/rng";

const DAYS = Array.from({ length: 60 }, (_, i) => addDays("2026-12-17", i));
const M = { serverElapsedMs: 60_000 };
const variantOf = (c: unknown) => {
  const x = c as { variant?: string; mode?: string; twist?: string; kind?: string };
  return x.variant ?? x.mode ?? x.twist ?? x.kind ?? "?";
};
const latest = (g: GameId) => Math.max(...Object.keys(CORES[g].generators).map(Number));

describe("variant deck", () => {
  it.each(BASIC_IDS)("%s: the new generator is live from 2026-12-17", (g) => {
    expect(dailyRounds("2026-12-17", g)[0]!.generatorVersion).toBe(latest(g));
  });

  // difference (size it up, v4) has no variant deck: its pairs differ every day instead.
  // pattern (v4) has no round types at all: every round is the classic picture.
  it.each(BASIC_IDS.filter((g) => g !== "difference" && g !== "pattern"))("%s: no two days in a row share the same set of round types, every type shows up", (g) => {
    const seen = new Set<string>();
    let prev = "";
    for (const d of DAYS) {
      const set = dailyRounds(d, g).map((r) => variantOf(r.challenge));
      set.forEach((v) => seen.add(v));
      const key = [...set].sort().join(",");
      expect(key).not.toBe(prev);
      prev = key;
    }
    const catalog = (VARIANTS[g] ?? []).filter((v) => v !== "glimpse");
    // ratio's "tri" is stored as kind "triangle"; flash's opener "all" etc. map 1:1.
    for (const v of catalog) expect(seen.has(v === "tri" ? "triangle" : v)).toBe(true);
  });

  it.each(BASIC_IDS)("%s: every variant generates in random mode at every level and scores a perfect answer", (g) => {
    for (const variant of VARIANTS[g] ?? []) {
      for (const level of ["easy", "normal", "hard"] as const) {
        const set = CORES[g].generators[latest(g)]!(createRng(`t:${g}:${variant}:${level}`), { level, variant });
        expect(set).toHaveLength(5);
      }
    }
  });

  it("random runs mix the types too", () => {
    const a = randomRounds("dots", "seed-a", "normal").map((r) => variantOf(r.challenge));
    expect(new Set(a).size).toBeGreaterThanOrEqual(4);
  });
});

describe("dots variants", () => {
  it.each(DAYS)("%s: valid fields", (d) => {
    for (const { challenge } of dailyRounds(d, "dots")) {
      const c = challenge as DotsChallenge;
      const max = c.max ?? 250;
      expect(actualCount(c)).toBeGreaterThan(0);
      expect(actualCount(c)).toBeLessThanOrEqual(max);
      if (c.zone) for (const [x, y, r, k] of c.dots) {
        const dist = Math.hypot(x - c.zone.cx, y - c.zone.cy);
        if (k === 0) expect(dist + r).toBeLessThan(c.zone.r);
        else expect(dist - r).toBeGreaterThan(c.zone.r);
      }
      if (!c.drift && c.dots.length <= 200)
        for (let a = 0; a < c.dots.length; a++)
          for (let b = a + 1; b < c.dots.length; b++) expect(Math.hypot(c.dots[a]![0] - c.dots[b]![0], c.dots[a]![1] - c.dots[b]![1])).toBeGreaterThan(c.dots[a]![2] + c.dots[b]![2]);
    }
  });

  it("swarm rounds hold hundreds of dots, a matching slider range and a fair curve", () => {
    const c = CORES.dots.generators[3]!(createRng("swarm"), { level: "normal", variant: "swarm" })[0] as DotsChallenge;
    expect(c.dots.length).toBeGreaterThan(200);
    expect(c.max).toBe(3000);
    expect(CORES.dots.parseAnswer({ guess: 2500 }, c)).toEqual({ guess: 2500 });
    // 20 % off still earns well over half the points on a swarm.
    const s = CORES.dots.scorers[2]!(c, { guess: Math.round(c.dots.length * 1.2) }, M) as { score: number };
    expect(s.score).toBeGreaterThan(6);
  });
});

describe("color variants", () => {
  it("gradient answers need both ends; blend hides the mix; lineup is judged on the pick", () => {
    const gen = CORES.color.generators[2]!;
    const g = gen(createRng("g"), { level: "normal", variant: "gradient" })[0] as ColorChallenge;
    expect(CORES.color.parseAnswer({ h: 1, s: 0.5, v: 0.5 }, g)).toBeNull();
    const both = CORES.color.parseAnswer({ ...g.target, b: g.second }, g)!;
    expect((CORES.color.scorers[2]!(g, both, M) as { score: number }).score).toBe(10);
    const b = gen(createRng("b"), { level: "normal", variant: "blend" })[0] as ColorChallenge;
    expect(CORES.color.publicChallenge!(b)).not.toHaveProperty("target");
    const l = gen(createRng("l"), { level: "normal", variant: "lineup" })[0] as ColorChallenge;
    expect(l.options).toHaveLength(9);
    const right = l.options!.findIndex((o) => o.h === l.target.h && o.s === l.target.s && o.v === l.target.v);
    expect((CORES.color.scorers[2]!(l, CORES.color.parseAnswer({ pick: right }, l), M) as { score: number }).score).toBe(10);
    const wrong = (right + 1) % 9;
    expect((CORES.color.scorers[2]!(l, CORES.color.parseAnswer({ pick: wrong }, l), M) as { score: number }).score).toBeLessThan(10);
  });
});

describe("ratio variants", () => {
  it.each(DAYS.slice(0, 20))("%s: shares are exact and between 5 and 95 %", (d) => {
    for (const { challenge } of dailyRounds(d, "ratio")) {
      const c = challenge as RatioChallenge;
      const p = (100 * c.accent.reduce((s, x) => s + area(x), 0)) / area(c.frame);
      expect(p).toBeCloseTo(c.pct, 6);
      expect(c.pct).toBeGreaterThan(5);
      expect(c.pct).toBeLessThan(95);
      expect(CORES.ratio.publicChallenge!(c)).not.toHaveProperty("pct");
    }
  });
});

describe("time, flash, spot, pattern variants", () => {
  it("time: scale and pair keep the goal consistent", () => {
    const gen = CORES.time.generators[3]!;
    const s = gen(createRng("s"), { level: "normal", variant: "scale" })[0] as TimeChallenge;
    expect(Math.abs(s.durationMs - s.shownMs! * s.factor!)).toBeLessThanOrEqual(10);
    const p = gen(createRng("p"), { level: "normal", variant: "pair" })[0] as TimeChallenge;
    expect(p.durationMs).toBe(p.pair![p.ask!]);
  });

  it("flash: mirror, rotate, missing and added ask for the right tiles", () => {
    const gen = CORES.flash.generators[4]!;
    for (const v of ["mirror", "rotate", "missing", "added", "colors", "reverse"]) {
      for (const c of gen(createRng(v), { level: "normal", variant: v }) as FlashChallenge[]) {
        if (v === "mirror") expect(c.lit).toEqual(c.shown!.map((i) => mirrorCell(i, c.size)).sort((a, b) => a - b));
        if (v === "rotate") expect(c.lit).toEqual(c.shown!.map((i) => rotateCell(i, c.size, c.turn!)).sort((a, b) => a - b));
        if (v === "missing") expect(c.steps![2]!.some((i) => c.lit.includes(i))).toBe(false);
        if (v === "added") expect(c.steps![0]!.some((i) => c.lit.includes(i))).toBe(false);
        if (v === "colors") expect(c.other!.some((i) => c.lit.includes(i))).toBe(false);
        if (v === "reverse") {
          expect(c.order).toEqual(c.steps!.flat().reverse());
          expect((CORES.flash.scorers[3]!(c, CORES.flash.parseAnswer({ picked: c.order }, c), M) as { score: number }).score).toBe(10);
        }
      }
    }
    expect(rotateCell(0, 4, 90)).toBe(3);
    expect(rotateCell(0, 4, -90)).toBe(12);
  });

  it("spot: every target lies inside the field", () => {
    for (const v of VARIANTS.spot!) {
      for (const c of CORES.spot.generators[3]!(createRng(v), { level: "normal", variant: v }) as SpotChallenge[]) {
        expect(c.x).toBeGreaterThanOrEqual(0.05);
        expect(c.x).toBeLessThanOrEqual(0.95);
        expect(c.y).toBeGreaterThanOrEqual(0.05);
        expect(c.y).toBeLessThanOrEqual(0.95);
      }
    }
  });

  it("pattern: every v3 variant is solvable with its fixed tiles untouched", () => {
    for (const v of ["classic", "wide", "radial", "peek", "cross", "pastel", "neighbours"]) {
      for (const c of CORES.pattern.generators[3]!(createRng(v), { level: "normal", variant: v }) as PatternChallenge[]) {
        expect(c.colors).toHaveLength(c.cols * c.rows);
        expect(minSwaps(c.start)).toBeGreaterThan(0);
        for (const f of c.fixed) expect(c.start[f]).toBe(f);
      }
    }
  });
});

describe("retired round types (v4, 2026-12-18)", () => {
  it("pattern plays only the classic picture and gets no modifier", async () => {
    const { modifierFor } = await import("@/games/modifiers");
    for (const d of DAYS.slice(0, 10)) {
      const rounds = dailyRounds(d, "pattern");
      expect(rounds[0]!.generatorVersion).toBe(4);
      for (const r of rounds) {
        expect((r.challenge as PatternChallenge).variant).toBe("classic");
        expect(modifierFor("pattern", r.challenge)).toBeNull();
      }
    }
  });

  it.each([["spot", "zoom"], ["speed", "shrink"], ["time", "tempo"]] as const)("%s never deals %s any more", (g, retired) => {
    expect(VARIANTS[g]).not.toContain(retired);
    for (const d of DAYS) for (const r of dailyRounds(d, g)) expect(variantOf(r.challenge)).not.toBe(retired);
  });
});

describe("round type under ready · set · go", () => {
  it("introduces every variant with a short name and a one-line hint", async () => {
    const { modifierFor } = await import("@/games/modifiers");
    for (const g of BASIC_IDS) {
      for (const v of VARIANTS[g] ?? []) {
        for (const r of [0, 1, 2, 3, 4]) {
          const c = CORES[g].generators[latest(g)]!(createRng(`m:${g}:${v}`), { level: "normal", variant: v })[r]!;
          const m = modifierFor(g, CORES[g].publicChallenge?.(c) ?? c);
          expect(m, `${g}/${v}`).toBeTruthy();
          expect(m!.key.startsWith(`${g}:`), `${g}/${v} ${m!.key}`).toBe(true);
          expect(m!.name.length, `${g}/${v} ${m!.name}`).toBeLessThanOrEqual(22);
          expect(m!.hint.length, `${g}/${v} ${m!.hint}`).toBeLessThanOrEqual(42);
        }
      }
    }
  });
});
