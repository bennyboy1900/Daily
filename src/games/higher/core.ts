import type { GroupItem, ImageRef } from "@/content/types";
import { clampScore, round2 } from "@/lib/scoring";
import { diverseFrom, reveal, targets, type Reveal } from "../knowledge-pick";
import { pickByCurve } from "@/content/pool";
import { MIN_GAP, sampleSpread } from "../groups";
import { int, isObj, num, type GameCore, type GenContext } from "../types";
import type { Rng } from "@/lib/rng";

export interface HigherChallenge {
  title: string;
  /** "Which one … ?" */
  property: string;
  unit: string;
  topic: string;
  cards: { name: string; image?: ImageRef; cc?: string }[];
  /** Upper end of the "how many times" slider. */
  maxFactor: number;
  answer?: { values: [number, number] } & Reveal;
}
export interface HigherAnswer {
  pick: 0 | 1;
  /** How many times higher the picked one is, ≥ 1. */
  factor: number;
}
export interface HigherDetail {
  correct: boolean;
  actualFactor: number;
}

/**
 * Right pick: 5.5 … 10 depending on how well the size of the gap was judged.
 * Wrong pick: 1 … 3, a little credit when the two are nearly equal.
 */
export function scoreHigher(values: [number, number], a: HigherAnswer): { score: number; correct: boolean; actual: number } {
  const hi = values[0] >= values[1] ? 0 : 1;
  const actual = Math.max(...values) / Math.max(1e-9, Math.min(...values));
  const correct = a.pick === hi;
  if (correct) {
    const e = Math.abs(Math.log(a.factor / actual));
    return { score: clampScore(5.5 + 4.5 * Math.exp(-((e / 0.45) ** 1.2))), correct, actual };
  }
  return { score: clampScore(1 + 2 * Math.exp(-Math.log(actual) / 0.12)), correct, actual };
}

function gen(rng: Rng, ctx: GenContext): HigherChallenge[] {
  const groups = ctx.pool!.eligibleOf("group", "higher", { asOf: ctx.asOf, exclude: ctx.exclude });
  const picked = pickByCurve(rng, groups, targets(ctx), (g: GroupItem) => g.tags?.[0] ?? g.topic, diverseFrom(ctx));
  if (picked.length < 5) throw new Error("content pool too small for higher");
  return picked.map((g, i) => {
    const d = targets(ctx)[i] as number;
    const pair = sampleSpread(rng, g.items, 2, MIN_GAP[d] as number) ?? rng.shuffle(g.items).slice(0, 2);
    const [a, b] = pair as [GroupItem["items"][number], GroupItem["items"][number]];
    const ratio = Math.max(a.value, b.value) / Math.max(1e-9, Math.min(a.value, b.value));
    return {
      title: g.title,
      property: `Which ${g.property}?`,
      unit: g.unit,
      topic: g.topic,
      cards: [{ name: a.name, image: a.image, cc: a.cc }, { name: b.name, image: b.image, cc: b.cc }],
      maxFactor: ratio > 8 ? 100 : 10,
      answer: { values: [a.value, b.value], ...reveal(g) },
    };
  });
}

export const higherCore: GameCore<HigherChallenge, HigherAnswer, HigherDetail> = {
  id: "higher",
  gameVersion: 1,
  content: true,
  mixable: true,
  generators: { 1: gen },
  generatorSchedule: [{ version: 1, since: "2026-01-01" }],
  scorers: {
    1: (c, a) => {
      const r = scoreHigher(c.answer!.values, a);
      return { score: r.score, detail: { correct: r.correct, actualFactor: round2(r.actual) } };
    },
  },
  scoringSchedule: [{ version: 1, since: "2026-01-01" }],
  parseAnswer(raw, c) {
    if (!isObj(raw)) return null;
    const pick = int(raw.pick, 0, 1);
    const factor = num(raw.factor, 1, c.maxFactor);
    return pick === null || factor === null ? null : { pick: pick as 0 | 1, factor };
  },
  publicChallenge: (c) => ({ ...c, answer: undefined }),
  contentRefs: (c) => (c.answer ? [c.answer.ref] : []),
  contribute: (_c, a, d) => ({ sums: { correct: d.correct ? 1 : 0, lf: Math.log(a.factor) }, buckets: [`pick:${a.pick}`] }),
};
