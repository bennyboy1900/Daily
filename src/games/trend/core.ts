import type { SeriesItem } from "@/content/types";
import { curveScore, round2 } from "@/lib/scoring";
import { median, niceCeil, niceFloor, pickByCurveSafe, quantile, reveal, targets, type Reveal } from "../knowledge-pick";
import { isObj, type GameCore, type GenContext, type RawAnswer } from "../types";
import type { Rng } from "@/lib/rng";

export interface TrendChallenge {
  title: string;
  unit: string;
  region: string;
  topic: string;
  /** Measured points the player sees. */
  known: [number, number][];
  /** Years the player draws values for. */
  xs: number[];
  yMin: number;
  yMax: number;
  answer?: { ys: number[] } & Reveal;
}
export interface TrendAnswer {
  ys: number[];
}
export interface TrendDetail {
  actual: number[];
  /** Mean absolute error as a share of the series' own range. */
  error: number;
}

/**
 * Normalised MAE over every hidden year: the error is divided by the range of the
 * whole series (or 10% of its largest value for flat ones), so TWh, % and tonnes
 * score alike. 5% ≈ 8.2, 10% ≈ 6.3, 20% ≈ 3.1.
 */
export function scoreTrend(all: number[], actual: number[], guess: number[]): { score: number; error: number } {
  const ref = Math.max(Math.max(...all) - Math.min(...all), 0.1 * Math.max(...all.map(Math.abs)), 1e-9);
  const e = actual.reduce((s, a, i) => s + Math.abs((guess[i] ?? 0) - a), 0) / actual.length / ref;
  return { score: curveScore(e, 0.15, 1.2), error: round2(e) };
}

/** Axis that fits everything with random headroom, so the frame never hints at the answer. */
function axis(rng: Rng, s: SeriesItem): { yMin: number; yMax: number } {
  const all = s.points.map((p) => p[1]);
  const vis = s.points.slice(0, s.cut + 1).map((p) => p[1]);
  const max = Math.max(...all), visMax = Math.max(...vis);
  const top = Math.max(max * rng.range(1.08, 1.45), visMax * rng.range(1.5, 2.4));
  if (s.zero && Math.min(...all) >= 0) return { yMin: 0, yMax: niceCeil(top) };
  const min = Math.min(...all), visMin = Math.min(...vis);
  const range = max - min || Math.abs(max) || 1;
  const lo = Math.min(min - range * rng.range(0.1, 0.4), visMin - range * rng.range(0.3, 0.8));
  const hi = Math.max(max + range * rng.range(0.1, 0.4), visMax + range * rng.range(0.3, 0.8));
  const step = niceFloor((hi - lo) / 5) || 1;
  return { yMin: Math.floor(lo / step) * step, yMax: Math.ceil(hi / step) * step };
}

function gen(rng: Rng, ctx: GenContext): TrendChallenge[] {
  const items = ctx.pool!.eligibleOf("series", "trend", { asOf: ctx.asOf, exclude: ctx.exclude });
  return pickByCurveSafe(rng, items, targets(ctx), "trend", (s: SeriesItem) => s.tags?.[0] ?? s.topic, ctx).map((s) => {
    const { yMin, yMax } = axis(rng, s);
    const hidden = s.points.slice(s.cut + 1);
    return {
      title: s.title,
      unit: s.unit,
      region: s.region,
      topic: s.topic,
      known: s.points.slice(0, s.cut + 1),
      xs: hidden.map((p) => p[0]),
      yMin,
      yMax,
      answer: { ys: hidden.map((p) => p[1]), ...reveal(s) },
    };
  });
}

export const trendCore: GameCore<TrendChallenge, TrendAnswer, TrendDetail> = {
  id: "trend",
  gameVersion: 1,
  content: true,
  mixable: true,
  generators: { 1: gen },
  generatorSchedule: [{ version: 1, since: "2026-01-01" }],
  scorers: {
    1: (c, a) => {
      const all = [...c.known.map((p) => p[1]), ...c.answer!.ys];
      const r = scoreTrend(all, c.answer!.ys, a.ys);
      return { score: r.score, detail: { actual: c.answer!.ys, error: r.error } };
    },
  },
  scoringSchedule: [{ version: 1, since: "2026-01-01" }],
  parseAnswer(raw, c) {
    if (!isObj(raw) || !Array.isArray(raw.ys) || raw.ys.length !== c.xs.length) return null;
    const span = c.yMax - c.yMin;
    const ys = raw.ys as unknown[];
    if (!ys.every((y) => typeof y === "number" && Number.isFinite(y) && y >= c.yMin - span * 0.01 && y <= c.yMax + span * 0.01)) return null;
    return { ys: (ys as number[]).map((y) => Number(y.toPrecision(5))) };
  },
  publicChallenge: (c) => ({ ...c, answer: undefined }),
  contentRefs: (c) => (c.answer ? [c.answer.ref] : []),
  contribute: (_c, a, d) => ({ sums: { ...Object.fromEntries(a.ys.map((y, i) => [`y:${i}`, y])), err: d.error } }),
  community(c, answers: RawAnswer<TrendAnswer>[]) {
    const col = (i: number) => answers.map((x) => x.a.ys[i] ?? 0);
    return {
      median: c.xs.map((_, i) => median(col(i))),
      p25: c.xs.map((_, i) => quantile(col(i), 0.25)),
      p75: c.xs.map((_, i) => quantile(col(i), 0.75)),
    };
  },
};
