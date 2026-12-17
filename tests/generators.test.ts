import { describe, expect, it } from "vitest";
import { CORES, dailyRounds, mixGames, mixRounds, randomRounds } from "@/games/cores";
import { GAME_IDS } from "@/games/types";
import { addDays } from "@/lib/daily";
import { createRng } from "@/lib/rng";
import { applyMoves, minSwaps, type PatternChallenge } from "@/games/pattern/core";
import { area, type RatioChallenge } from "@/games/ratio/core";
import { actualCount, type DotsChallenge } from "@/games/dots/core";
import { ContentPool } from "@/content/pool";
import { STATIC_CONTENT } from "@/content/static";
import { legacyRounds } from "./legacy";

const ENV = { pool: new ContentPool(STATIC_CONTENT) };

const DATES = Array.from({ length: 30 }, (_, i) => addDays("2026-12-01", i));

describe("seeded rng", () => {
  it("is reproducible and seed-sensitive", () => {
    const a = createRng("x"), b = createRng("x"), c = createRng("y");
    const sa = [a.next(), a.next(), a.next()];
    expect([b.next(), b.next(), b.next()]).toEqual(sa);
    expect(c.next()).not.toBe(sa[0]);
  });
  it("int() stays inclusive in range", () => {
    const r = createRng("ints");
    for (let i = 0; i < 5000; i++) {
      const v = r.int(3, 7);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(7);
    }
  });
});

describe("daily generation", () => {
  it.each(GAME_IDS)("%s: identical on regeneration, five rounds", (id) => {
    const a = dailyRounds("2026-12-16", id, ENV);
    const b = dailyRounds("2026-12-16", id, ENV);
    expect(a).toHaveLength(5);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
  it.each(GAME_IDS)("%s: differs between days", (id) => {
    const a = JSON.stringify(dailyRounds("2026-12-16", id, ENV));
    const b = JSON.stringify(dailyRounds("2026-12-17", id, ENV));
    expect(a).not.toBe(b);
  });
  it("differs between games on the same day", () => {
    const color = dailyRounds("2026-12-16", "color")[0]?.challenge as { target: { h: number } };
    const color2 = dailyRounds("2026-12-16", "color")[1]?.challenge as { target: { h: number } };
    expect(color.target.h).not.toBe(color2.target.h);
  });
  it("pins a known daily so generator changes are caught", () => {
    const r = dailyRounds("2026-12-16", "dots").map((x) => (x.challenge as DotsChallenge).dots.length);
    expect(r).toMatchSnapshot();
  });
});

describe("pattern", () => {
  it.each(DATES)("%s: solvable, corners fixed, pairs swapped", (date) => {
    for (const { challenge } of dailyRounds(date, "pattern")) {
      const c = challenge as PatternChallenge;
      const n = c.cols * c.rows;
      expect(c.start.slice().sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i));
      for (const f of c.fixed) expect(c.start[f]).toBe(f);
      const misplaced = c.start.map((t, i) => [t, i] as const).filter(([t, i]) => t !== i);
      expect(misplaced.length).toBeGreaterThan(0);
      // Solving with pairwise swaps returns the identity.
      const moves: [number, number][] = [];
      const p = c.start.slice();
      for (let i = 0; i < n; i++) {
        while (p[i] !== i) {
          const j = p.indexOf(i);
          moves.push([i, j]);
          [p[i], p[j]] = [p[j] as number, p[i] as number];
        }
      }
      expect(applyMoves(c.start, moves)).toEqual(Array.from({ length: n }, (_, i) => i));
      expect(moves.length).toBe(minSwaps(c.start));
    }
  });
});

describe("dots", () => {
  it.each(DATES)("%s: counts in range, no overlap, inside field", (date) => {
    const v1 = [[8, 20], [15, 35], [25, 50], [35, 80], [60, 120]];
    // v2: color rounds add 25 % more dots, of which only one color counts
    const v2 = [[10, 22], [18, 48], [26, 65], [36, 90], [62, 125]];
    (date < "2026-12-17" ? dailyRounds(date, "dots") : legacyRounds("dots", 2, date)).forEach(({ challenge }, i) => {
      const c = challenge as DotsChallenge;
      const [lo, hi] = (date < "2026-12-17" ? v1 : v2)[i] as [number, number];
      expect(c.dots.length).toBeGreaterThanOrEqual(lo);
      expect(c.dots.length).toBeLessThanOrEqual(hi);
      expect(actualCount(c)).toBeGreaterThan(0);
      if (c.spin) for (const [x, y, r] of c.dots) expect(Math.hypot(x - 0.5, y - 0.5) + r).toBeLessThan(0.49);
      for (let a = 0; a < c.dots.length; a++) {
        const [x, y, r] = c.dots[a] as [number, number, number];
        expect(x - r).toBeGreaterThan(0);
        expect(y + r).toBeLessThan(1);
        for (let b = a + 1; b < c.dots.length; b++) {
          const [x2, y2, r2] = c.dots[b] as [number, number, number];
          expect(Math.hypot(x - x2, y - y2)).toBeGreaterThan(r + r2);
        }
      }
    });
  });
});

describe("ratio", () => {
  it.each(DATES)("%s: exact, sensible percentages", (date) => {
    dailyRounds(date, "ratio").forEach(({ challenge }) => {
      const c = challenge as RatioChallenge;
      const sum = c.accent.reduce((s, p) => s + area(p), 0);
      expect(sum / area(c.frame)).toBeCloseTo(c.pct / 100, 6);
      expect(c.pct).toBeGreaterThan(8);
      expect(c.pct).toBeLessThan(92);
    });
  });
  it("never sends the answer to the client", () => {
    const c = dailyRounds("2026-12-16", "ratio")[0]?.challenge;
    expect(CORES.ratio.publicChallenge?.(c)).not.toHaveProperty("pct");
  });
});

describe("mix", () => {
  it("picks five distinct games, changes daily", () => {
    const a = mixGames("2026-12-16");
    expect(new Set(a).size).toBe(5);
    const all = new Set(DATES.map((d) => mixGames(d).join()));
    expect(all.size).toBeGreaterThan(20);
  });
  it("uses its own seeds, not the regular daily tasks", () => {
    for (const r of mixRounds("2026-12-16", ENV)) {
      const regular = dailyRounds("2026-12-16", r.gameId, ENV)[r.slot]?.challenge;
      expect(JSON.stringify(r.challenge)).not.toBe(JSON.stringify(regular));
    }
  });
  it("random mode is seed-driven", () => {
    expect(JSON.stringify(randomRounds("color", "s1", "normal"))).not.toBe(JSON.stringify(randomRounds("color", "s2", "normal")));
  });
});
