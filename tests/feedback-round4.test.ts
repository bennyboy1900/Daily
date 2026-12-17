/** Feedback round 4: harder flash with ordered sequences, spot twists. */
import { describe, expect, it } from "vitest";
import { dailyRounds } from "@/games/cores";
import { legacyRounds } from "./legacy";
import { flashCore, inOrder, type FlashChallenge } from "@/games/flash/core";
import { spotCore, turnPoint, type SpotChallenge } from "@/games/spot/core";

const M = { serverElapsedMs: 5000 };
const DATES = ["2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2027-01-05", "2027-03-14"];

describe("flash v3", () => {
  it("has two sequence rounds whose order counts, and more tiles than before", () => {
    for (const d of DATES) {
      const set = legacyRounds("flash", 3, d).map((r) => r.challenge as FlashChallenge);
      expect(set.filter((c) => c.mode === "order")).toHaveLength(2);
      expect(set[4]!.mode).toBe("order");
      for (const c of set.filter((x) => x.mode === "order")) {
        expect([...c.order!].sort((a, b) => a - b)).toEqual(c.lit);
        expect(c.steps!.flat()).toEqual(c.order);
      }
      expect(set.reduce((s, c) => s + c.lit.length, 0)).toBeGreaterThanOrEqual(35);
    }
  });

  it("scores the order: same tiles in the wrong order score less", () => {
    const c = legacyRounds("flash", 3, "2026-12-18")[4]!.challenge as FlashChallenge;
    const right = flashCore.scorers[2]!(c, { picked: c.order! }, M);
    const reversed = flashCore.scorers[2]!(c, { picked: [...c.order!].reverse() }, M);
    expect(right.score).toBe(10);
    expect(reversed.score).toBeLessThan(right.score);
    expect(reversed.detail.f1).toBe(1);
    // The server keeps the tap order for sequence rounds.
    expect(flashCore.parseAnswer({ picked: [...c.order!].reverse() }, c)?.picked).toEqual([...c.order!].reverse());
    expect(inOrder([1, 2, 3, 4], [1, 3, 2, 4])).toBe(3);
  });

  it("is live from today on", () => {
    expect(dailyRounds("2026-12-16", "flash")[0]!.generatorVersion).toBe(3);
    // From 2026-12-17 the v4 variant deck takes over.
    expect(dailyRounds("2026-12-17", "flash")[0]!.generatorVersion).toBe(4);
    expect(dailyRounds("2026-12-16", "spot")[0]!.generatorVersion).toBe(2);
  });
});

describe("spot v2", () => {
  it("brings classic, pair, move, turn and trio rounds", () => {
    for (const d of DATES) {
      const set = legacyRounds("spot", 2, d).map((r) => r.challenge as SpotChallenge);
      expect(set[0]!.twist).toBe("classic");
      expect(set[4]!.twist).toBe("trio");
      expect(new Set(set.slice(1, 4).map((c) => c.twist))).toEqual(new Set(["pair", "move", "turn"]));
      for (const c of set) {
        expect(c.x).toBeGreaterThanOrEqual(0.05);
        expect(c.x).toBeLessThanOrEqual(0.95);
        expect(c.y).toBeGreaterThanOrEqual(0.05);
        expect(c.y).toBeLessThanOrEqual(0.95);
        if (c.dots) expect(c.dots.some((p) => p.x === c.x && p.y === c.y && p.color === c.ask)).toBe(true);
        if (c.turn) expect(turnPoint(c.seen!, c.turn)).toEqual({ x: c.x, y: c.y });
      }
    }
  });

  it("turns clockwise in screen coordinates", () => {
    expect(turnPoint({ x: 0.5, y: 0.1 }, 90)).toEqual({ x: 0.9, y: 0.5 });
    expect(turnPoint({ x: 0.2, y: 0.3 }, 180)).toEqual({ x: 0.8, y: 0.7 });
  });

  it("is a bit more forgiving on move and turn rounds", () => {
    const c = { x: 0.5, y: 0.5, r: 0.02, showMs: 1, delayMs: 1, distractors: [] } as SpotChallenge;
    const a = { x: 0.55, y: 0.5 };
    expect(spotCore.scorers[2]!({ ...c, tol: 1.6 }, a, M).score).toBeGreaterThan(spotCore.scorers[2]!(c, a, M).score);
  });
});
