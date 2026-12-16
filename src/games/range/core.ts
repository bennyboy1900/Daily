import type { FactItem } from "@/content/types";
import { clampScore, round2 } from "@/lib/scoring";
import { linBounds, logBounds, mean, pickByCurveSafe, reveal, targets, type Reveal } from "../knowledge-pick";
import { isObj, num, type GameCore, type GenContext, type RawAnswer } from "../types";
import type { Rng } from "@/lib/rng";

export interface RangeChallenge {
  question: string;
  unit: string;
  precision: number;
  scale: "linear" | "log";
  topic: string;
  min: number;
  max: number;
  answer?: { value: number } & Reveal;
}
export interface RangeAnswer {
  lo: number;
  hi: number;
}
export interface RangeDetail {
  actual: number;
  hit: boolean;
  /** Width as a share of the whole scale (0..1). */
  width: number;
}

export const COVER_BINS = 24;

/** Position of a value on the scale, 0..1. */
export function rangePos(c: Pick<RangeChallenge, "min" | "max" | "scale">, v: number): number {
  if (c.scale === "log") return Math.log(v / c.min) / Math.log(c.max / c.min);
  return (v - c.min) / (c.max - c.min);
}

/**
 * Narrow and right scores high; wide and right scores less; wrong scores low.
 * The full scale is never a good strategy: it scores ≈ 1.
 *   hit:  1 + 9·exp(−max(0, w − 0.01) / 0.1)    (w = width as share of the scale)
 *   miss: 1 + 2·exp(−d / 0.03)·exp(−w / 0.2)    (d = distance to the nearer edge)
 */
export function scoreRange(c: Pick<RangeChallenge, "min" | "max" | "scale">, actual: number, a: RangeAnswer): { score: number; hit: boolean; width: number } {
  const lo = rangePos(c, a.lo), hi = rangePos(c, a.hi), x = rangePos(c, actual);
  const w = Math.max(0, hi - lo);
  const hit = actual >= a.lo && actual <= a.hi;
  if (hit) return { score: clampScore(1 + 9 * Math.exp(-Math.max(0, w - 0.01) / 0.1)), hit, width: w };
  const d = x < lo ? lo - x : x - hi;
  return { score: clampScore(1 + 2 * Math.exp(-d / 0.03) * Math.exp(-w / 0.2)), hit, width: w };
}

/** Potential score if the answer lies inside (shown live while dragging). */
export const potentialRange = (w: number) => clampScore(1 + 9 * Math.exp(-Math.max(0, w - 0.01) / 0.1));

function gen(rng: Rng, ctx: GenContext): RangeChallenge[] {
  const items = ctx.pool!.eligibleOf("fact", "range", { asOf: ctx.asOf, exclude: ctx.exclude });
  return pickByCurveSafe(rng, items, targets(ctx), "range", (i: FactItem) => `${i.unit}`).map((it) => {
    const b = it.scale === "log" ? logBounds(rng, it.value, [2, 3]) : linBounds(rng, it.value, Math.abs(it.value) * rng.range(0.8, 1.6) || 10, it.value >= 0 ? 0 : -Infinity);
    return { question: it.question, unit: it.unit, precision: it.precision, scale: it.scale, topic: it.topic, min: b.min, max: b.max, answer: { value: it.value, ...reveal(it) } };
  });
}

export const rangeCore: GameCore<RangeChallenge, RangeAnswer, RangeDetail> = {
  id: "range",
  gameVersion: 1,
  content: true,
  mixable: true,
  generators: { 1: gen },
  generatorSchedule: [{ version: 1, since: "2026-01-01" }],
  scorers: {
    1: (c, a) => {
      const r = scoreRange(c, c.answer!.value, a);
      return { score: r.score, detail: { actual: c.answer!.value, hit: r.hit, width: round2(r.width) } };
    },
  },
  scoringSchedule: [{ version: 1, since: "2026-01-01" }],
  parseAnswer(raw, c) {
    if (!isObj(raw)) return null;
    const lo = num(raw.lo, c.min * (c.min > 0 ? 0.999 : 1), c.max * 1.001);
    const hi = num(raw.hi, c.min * (c.min > 0 ? 0.999 : 1), c.max * 1.001);
    if (lo === null || hi === null || hi < lo) return null;
    return { lo, hi };
  },
  publicChallenge: (c) => ({ ...c, answer: undefined }),
  contentRefs: (c) => (c.answer ? [c.answer.ref] : []),
  contribute(c, a, d) {
    const lo = rangePos(c, a.lo), hi = rangePos(c, a.hi);
    const buckets: string[] = [];
    for (let i = 0; i < COVER_BINS; i++) {
      const center = (i + 0.5) / COVER_BINS;
      if (center >= lo && center <= hi) buckets.push(`c:${i}`);
    }
    return { sums: { hit: d.hit ? 1 : 0, w: d.width }, buckets };
  },
  community(_c, answers: RawAnswer<RangeAnswer>[]) {
    return { meanLo: mean(answers.map((x) => x.a.lo)), meanHi: mean(answers.map((x) => x.a.hi)) };
  },
};
