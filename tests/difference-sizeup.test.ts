import { describe, expect, it } from "vitest";
import { createRng } from "@/lib/rng";
import { differenceCore, isSizeup, SIZEUP_SPAN } from "@/games/difference/core";
import { SIZEUP_OBJECTS } from "@/games/difference/sizeup.objects";
import { sizeShape } from "@/games/difference/sizeup-geo";
import type { SizeupChallenge } from "@/games/difference/sizeup-types";
import { dailyRounds } from "@/games/cores";

const gen4 = (seed: string, level: "easy" | "normal" | "hard" = "normal", daily = true) =>
  differenceCore.generators[4]!(createRng(seed), { daily, level } as never) as SizeupChallenge[];
const score = (c: SizeupChallenge, cm: number) => differenceCore.scorers[3]!(c, { cm }, { serverElapsedMs: 0 });

describe("difference v4: size it up", () => {
  it("every object has a source, a real size and a drawable outline", () => {
    expect(SIZEUP_OBJECTS.length).toBeGreaterThanOrEqual(25);
    for (const o of SIZEUP_OBJECTS) {
      expect(o.src, o.id).toMatch(/^https:\/\/en\.wikipedia\.org\/wiki\//);
      expect(o.cm, o.id).toBeGreaterThan(0);
      const s = sizeShape(o);
      expect(s.w * s.h, o.id).toBeGreaterThan(0);
      if (o.ar) expect(s.w / s.h, o.id).toBeCloseTo(o.ar, 3);
    }
  });

  it("dailies are five distinct pairs, the truth inside the guess range and never equal", () => {
    for (let d = 0; d < 200; d++) {
      const set = gen4(`day${d}`);
      expect(set).toHaveLength(5);
      const ids = set.flatMap((c) => [c.ref.id, c.target.id]);
      expect(new Set(set.map((c) => c.target.id)).size).toBe(5);
      expect(ids.length).toBe(10);
      for (const c of set) {
        expect(c.ref.icon).not.toBe(c.target.icon);
        const k = c.target.cm! / c.ref.cm;
        expect(Math.max(k, 1 / k)).toBeGreaterThanOrEqual(1.2);
        expect(Math.max(k, 1 / k)).toBeLessThanOrEqual(5);
        expect(c.target.cm!).toBeGreaterThan(c.lo);
        expect(c.target.cm!).toBeLessThan(c.hi);
        expect(c.hi / c.lo).toBeCloseTo(SIZEUP_SPAN * SIZEUP_SPAN, 0);
      }
    }
  });

  it("hides the target's size, source and note until answered", () => {
    const c = gen4("pub")[0]!;
    const pub = differenceCore.publicChallenge!(c) as SizeupChallenge;
    expect(pub.target.cm).toBeUndefined();
    expect(pub.target.src).toBeUndefined();
    expect(pub.target.note).toBeUndefined();
    expect(pub.ref.cm).toBe(c.ref.cm);
  });

  it("scores half and double the same, and an exact guess with 10", () => {
    const c = gen4("score")[0]!;
    const t = c.target.cm!;
    expect(score(c, t).score).toBe(10);
    expect(score(c, t / 2).score).toBeCloseTo(score(c, t * 2).score, 5);
    expect(score(c, t * 1.1).score).toBeGreaterThan(7.5);
    expect(score(c, t * 1.5).score).toBeLessThan(3);
  });

  it("only accepts guesses inside the range", () => {
    const c = gen4("parse")[0]!;
    expect(differenceCore.parseAnswer({ cm: c.ref.cm }, c)).toEqual({ cm: c.ref.cm });
    expect(differenceCore.parseAnswer({ cm: c.hi * 2 }, c)).toBeNull();
    expect(differenceCore.parseAnswer({ pct: 20 }, c)).toBeNull();
  });

  it("is today's daily (changes count at once)", () => {
    expect(dailyRounds("2026-12-17", "difference").every((r) => isSizeup(r.challenge))).toBe(true);
    expect(dailyRounds("2026-12-16", "difference").some((r) => isSizeup(r.challenge))).toBe(false);
  });
});
