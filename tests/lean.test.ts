import { describe, expect, it } from "vitest";
import { dailyRounds, randomRounds, publicChallenge } from "@/games/cores";
import { LEAN_ORDER, LEAN_QUESTIONS, LEAN_SECOND_BATCH, leanBank, leanCore, leanPayout, leanStakes, type LeanChallenge } from "@/games/lean/core";

const meta = { serverElapsedMs: 5000 };

describe("lean", () => {
  it("bank: the right side pays double, all in pays 25% more, the final bank counts up to 2500", () => {
    const cs = dailyRounds("2026-12-17", "lean").map((r) => r.challenge as LeanChallenge);
    const onRight = (c: LeanChallenge, p: number) => ({ a: c.answer!.correct === 0 ? p : 100 - p });
    const play = (shares: number[], run = "lean") => {
      const previous: { gameId: "lean"; detail: unknown }[] = [];
      const scores: number[] = [];
      shares.forEach((p, i) => {
        const r = leanCore.scorers[1]!(cs[i]!, onRight(cs[i]!, p), { ...meta, run: run as "lean", previous });
        previous.push({ gameId: "lean", detail: r.detail });
        scores.push(r.score);
      });
      return { scores, banks: previous.map((x) => (x.detail as { after: number }).after) };
    };
    // 50/50 keeps the bank: the start counts as 1 of 50.
    expect(play([50, 50, 50, 50, 50]).banks).toEqual([50, 50, 50, 50, 50]);
    expect(play([50, 50, 50, 50, 50]).scores.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    // Leaning grows it: 70% of 50 on the right = 35, pays 70.
    expect(play([70]).banks).toEqual([70]);
    // All in and right: 50 × 2 × 1.25.
    expect(play([100]).banks).toEqual([125]);
    // Wrong bets lose: all in on the wrong side empties the bank for good.
    const bust = play([0, 50, 100]);
    expect(bust.banks).toEqual([0, 0, 0]);
    expect(bust.scores.reduce((a, b) => a + b, 0)).toBe(0);
    // Three right all in is far from full marks (≈ 782 → 15.6), four still short of 50.
    expect(play([100, 100, 100]).scores.reduce((a, b) => a + b, 0)).toBeCloseTo(15.6, 0);
    expect(play([100, 100, 100, 100]).scores.reduce((a, b) => a + b, 0)).toBeLessThan(50);
    // Every round all in and right: the bank passes 2500, the total stops at 50.
    const max = play([100, 100, 100, 100, 100]);
    expect(max.banks[4]).toBeGreaterThan(2500);
    expect(max.scores.reduce((a, b) => a + b, 0)).toBeCloseTo(50);
    // Up and down: the round scores always add up to the counted bank.
    const mixed = play([80, 20, 90, 60, 100]);
    expect(mixed.scores.reduce((a, b) => a + b, 0)).toBeCloseTo(Math.min(2500, mixed.banks[4]!) / 50, 1);
    // The daily mix: one question, 50 in, at most 100 counts.
    expect(play([72], "mix").scores[0]).toBe(7.2);
    expect(play([100], "mix").scores[0]).toBe(10);
  });

  it("the bank carries over from the last lean round", () => {
    expect(leanBank([])).toBe(50);
    expect(leanBank([{ gameId: "lean", detail: { after: 80 } }, { gameId: "trend", detail: {} }])).toBe(80);
    expect(leanStakes(80, 25)).toEqual([20, 60]);
    expect(leanPayout(80, 80)).toBe(200);
    expect(leanPayout(80, 60)).toBe(120);
  });

  it("dailies walk the catalogue five a day, then lap in a new order", () => {
    const ids = (d: string) => dailyRounds(d, "lean").map((r) => (r.challenge as LeanChallenge).id);
    expect(ids("2026-12-17")).toEqual(LEAN_QUESTIONS.slice(0, 5).map((q) => q.id));
    expect(ids("2026-12-18")).toEqual(LEAN_ORDER.slice(5, 10).map((q) => q.id));
    // The 18.12. batch is woven in from that day on.
    expect(ids("2026-12-18").some((id) => LEAN_QUESTIONS.findIndex((q) => q.id === id) >= LEAN_SECOND_BATCH)).toBe(true);
    expect(new Set(LEAN_ORDER.map((q) => q.id)).size).toBe(LEAN_QUESTIONS.length);
    expect(new Set(ids("2027-03-01")).size).toBe(5);
    expect(ids("2026-12-19")).toEqual(ids("2026-12-19"));
  });

  it("every question has two pictured answers and a source", () => {
    expect(LEAN_QUESTIONS.length).toBeGreaterThanOrEqual(60);
    for (const q of LEAN_QUESTIONS) {
      expect(q.cards).toHaveLength(2);
      expect(q.source.url).toMatch(/^https:\/\/en\.wikipedia\.org\//);
      for (const c of q.cards) expect(c.image?.src).toMatch(/^https:/);
    }
  });

  it("random runs pick five different questions; the public challenge hides the answer", () => {
    const r = randomRounds("lean", "seed-x", "normal");
    expect(new Set(r.map((x) => (x.challenge as LeanChallenge).id)).size).toBe(5);
    expect((publicChallenge("lean", r[0]!.challenge) as LeanChallenge).answer).toBeUndefined();
    expect(leanCore.parseAnswer({ a: 101 }, r[0]!.challenge as LeanChallenge)).toBeNull();
    expect(leanCore.parseAnswer({ a: 33.4 }, r[0]!.challenge as LeanChallenge)).toEqual({ a: 33 });
  });
});
