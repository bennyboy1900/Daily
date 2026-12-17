import { describe, expect, it } from "vitest";
import { dailyRounds, randomRounds, publicChallenge } from "@/games/cores";
import { LEAN_QUESTIONS, leanCore, type LeanChallenge } from "@/games/lean/core";

const meta = { serverElapsedMs: 5000 };

describe("lean", () => {
  it("scores the points on the right answer, /10", () => {
    const [c] = dailyRounds("2026-12-17", "lean").map((r) => r.challenge as LeanChallenge);
    const right = c!.answer!.correct;
    const onRight = (p: number) => ({ a: right === 0 ? p : 100 - p });
    expect(leanCore.scorers[1]!(c!, onRight(72), meta).score).toBe(7.2);
    expect(leanCore.scorers[1]!(c!, onRight(0), meta).score).toBe(0);
    expect(leanCore.scorers[1]!(c!, onRight(100), meta).score).toBe(10);
    expect(leanCore.scorers[1]!(c!, { a: 50 }, meta).detail.points).toBe(50);
  });

  it("dailies walk the catalogue five a day, then lap in a new order", () => {
    const ids = (d: string) => dailyRounds(d, "lean").map((r) => (r.challenge as LeanChallenge).id);
    expect(ids("2026-12-17")).toEqual(LEAN_QUESTIONS.slice(0, 5).map((q) => q.id));
    expect(ids("2026-12-18")).toEqual(LEAN_QUESTIONS.slice(5, 10).map((q) => q.id));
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
