import type { EventItem } from "@/content/types";
import { curveScore } from "@/lib/scoring";
import { linBounds, median, mean, pickByCurveSafe, reveal, targets, type Reveal } from "../knowledge-pick";
import { int, isObj, type GameCore, type GenContext, type RawAnswer } from "../types";
import type { Rng } from "@/lib/rng";

export const NOW_YEAR = 2026;

export interface WhenChallenge {
  question: string;
  label: string;
  topic: string;
  /** Visible part of the timeline. The answer lies somewhere inside, never at a fixed spot. */
  min: number;
  max: number;
  answer?: { year: number } & Reveal;
}
export interface WhenAnswer {
  year: number;
}
export interface WhenDetail {
  actual: number;
  diff: number;
}

/** Tolerance grows for older events: 5 years off is great for 1450, not for 2015. */
export const yearTolerance = (actual: number) => 3 + 0.06 * Math.max(0, NOW_YEAR - actual);
export const scoreWhen = (actual: number, guess: number) => curveScore(Math.abs(guess - actual) / yearTolerance(actual), 1.6, 1.3);
export const WHEN_BUCKETS = 24;

function gen(rng: Rng, ctx: GenContext): WhenChallenge[] {
  const items = ctx.pool!.eligibleOf("event", "when", { asOf: ctx.asOf, exclude: ctx.exclude });
  return pickByCurveSafe(rng, items, targets(ctx), "when", (i: EventItem) => i.topic, ctx).map((it) => {
    const age = Math.max(15, NOW_YEAR - it.year);
    const width = Math.min(600, Math.max(40, age * rng.range(0.9, 1.6)));
    const { min, max } = linBounds(rng, it.year, width, -3000, NOW_YEAR);
    return { question: it.question, label: it.label, topic: it.topic, min: Math.round(min), max: Math.round(max), answer: { year: it.year, ...reveal(it) } };
  });
}

export const whenCore: GameCore<WhenChallenge, WhenAnswer, WhenDetail> = {
  id: "when",
  gameVersion: 1,
  content: true,
  mixable: true,
  generators: { 1: gen },
  generatorSchedule: [{ version: 1, since: "2026-01-01" }],
  scorers: {
    1: (c, a) => ({ score: scoreWhen(c.answer!.year, a.year), detail: { actual: c.answer!.year, diff: a.year - c.answer!.year } }),
  },
  scoringSchedule: [{ version: 1, since: "2026-01-01" }],
  parseAnswer(raw, c) {
    if (!isObj(raw)) return null;
    const y = int(raw.year, c.min, c.max);
    return y === null ? null : { year: y };
  },
  publicChallenge: (c) => ({ ...c, answer: undefined }),
  contentRefs: (c) => (c.answer ? [c.answer.ref] : []),
  contribute: (c, a) => ({
    sums: { g: a.year },
    buckets: [`y:${Math.min(WHEN_BUCKETS - 1, Math.floor(((a.year - c.min) / Math.max(1, c.max - c.min)) * WHEN_BUCKETS))}`],
  }),
  community(_c, answers: RawAnswer<WhenAnswer>[]) {
    const vs = answers.map((x) => x.a.year);
    return { median: median(vs), mean: mean(vs) };
  },
};
