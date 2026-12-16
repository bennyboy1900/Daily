import type { FactItem } from "@/content/types";
import { curveScore, round2 } from "@/lib/scoring";
import { median, mean, pickByCurveSafe, reveal, targets, type Reveal } from "../knowledge-pick";
import { isObj, num, type GameCore, type GenContext, type RawAnswer } from "../types";
import type { Rng } from "@/lib/rng";

export interface PercentChallenge {
  question: string;
  topic: string;
  year?: number;
  region?: string;
  answer?: { value: number } & Reveal;
}
export interface PercentAnswer {
  value: number;
}
export interface PercentDetail {
  actual: number;
  diff: number;
}

/** 2 pp off ≈ 8.8, 5 pp ≈ 6.6, 10 pp ≈ 3.8. */
export const scorePercent = (actual: number, guess: number) => curveScore(Math.abs(actual - guess), 9, 1.3);
export const PERCENT_BUCKETS = 20;
export const percentBucket = (v: number) => Math.min(PERCENT_BUCKETS - 1, Math.floor(v / (100 / PERCENT_BUCKETS)));

function gen(rng: Rng, ctx: GenContext): PercentChallenge[] {
  const items = ctx.pool!.eligibleOf("fact", "percent", { asOf: ctx.asOf, exclude: ctx.exclude });
  // Vary themes: prefer different regions and topics within a run.
  return pickByCurveSafe(rng, items, targets(ctx), "percent", (i: FactItem) => `${i.topic}:${i.region ?? ""}`, ctx).map((it) => ({
    question: it.question,
    topic: it.topic,
    year: it.year,
    region: it.region,
    answer: { value: it.value, ...reveal(it) },
  }));
}

export const percentCore: GameCore<PercentChallenge, PercentAnswer, PercentDetail> = {
  id: "percent",
  gameVersion: 1,
  content: true,
  mixable: true,
  generators: { 1: gen },
  generatorSchedule: [{ version: 1, since: "2026-01-01" }],
  scorers: {
    1: (c, a) => {
      const actual = c.answer!.value;
      return { score: scorePercent(actual, a.value), detail: { actual, diff: round2(a.value - actual) } };
    },
  },
  scoringSchedule: [{ version: 1, since: "2026-01-01" }],
  parseAnswer(raw) {
    if (!isObj(raw)) return null;
    const v = num(raw.value, 0, 100);
    return v === null ? null : { value: Math.round(v * 10) / 10 };
  },
  publicChallenge: (c) => ({ ...c, answer: undefined }),
  contentRefs: (c) => (c.answer ? [c.answer.ref] : []),
  contribute: (_c, a) => ({ sums: { g: a.value }, buckets: [`p:${percentBucket(a.value)}`] }),
  community(_c, answers: RawAnswer<PercentAnswer>[]) {
    const vs = answers.map((x) => x.a.value);
    return { median: median(vs), mean: mean(vs) };
  },
};
