import type { DistributionItem, GroupItem } from "@/content/types";
import { pickByCurve } from "@/content/pool";
import { curveScore, round2 } from "@/lib/scoring";
import { diverseFrom, median, niceCeil, reveal, targets, type Reveal } from "../knowledge-pick";
import { sampleSpread, MIN_GAP } from "../groups";
import { isObj, type GameCore, type GenContext, type RawAnswer } from "../types";
import type { Rng } from "@/lib/rng";

export const BAR_COLORS = ["#60A5FA", "#F472B6", "#FBBF24", "#34D399", "#A78BFA", "#FB923C", "#22D3EE"];

export interface BarsChallenge {
  /** absolute: independent bars on a shared axis. shares: bars split a fixed 100%. */
  mode: "absolute" | "shares";
  title: string;
  subtitle: string;
  unit: string;
  topic: string;
  bars: { name: string; color: string }[];
  axisMax: number;
  /** One bar is given as a reference (absolute mode only). */
  anchor: { index: number; value: number } | null;
  answer?: { values: number[] } & Reveal;
}
export interface BarsAnswer {
  values: number[];
}
export interface BarsDetail {
  actual: number[];
  /** Mean error used for the score. */
  error: number;
}

/** Absolute bars: mean log-ratio error, so one huge bar cannot dominate the score. */
export function scoreAbsolute(c: Pick<BarsChallenge, "axisMax" | "anchor">, actual: number[], guess: number[]): { score: number; error: number } {
  const eps = 0.02 * c.axisMax;
  const errs = actual.map((a, i) => (c.anchor?.index === i ? null : Math.abs(Math.log(((guess[i] ?? 0) + eps) / (a + eps))))).filter((x): x is number => x !== null);
  const e = errs.reduce((s, x) => s + x, 0) / Math.max(1, errs.length);
  return { score: curveScore(e, 0.35, 1.3), error: round2(e) };
}

/** Shares: total variation distance in percentage points (same as slice). */
export function scoreShares(actualPct: number[], guessPct: number[]): { score: number; error: number } {
  const tv = 0.5 * actualPct.reduce((s, a, i) => s + Math.abs(a - (guessPct[i] ?? 0)), 0);
  return { score: curveScore(tv, 12, 1.3), error: round2(tv) };
}

function fromGroup(rng: Rng, g: GroupItem, d: number): BarsChallenge {
  const n = d <= 2 ? 4 : d <= 4 ? 5 : 6;
  const members = sampleSpread(rng, g.items, Math.min(n, g.items.length), MIN_GAP[Math.min(d, 3)] as number) ?? rng.shuffle(g.items).slice(0, n);
  const vals = members.map((m) => m.value);
  const max = Math.max(...vals);
  // Shares never need more than 100%; finer steps keep small values readable.
  const raw = niceCeil(max * rng.range(1.15, 1.6));
  const axisMax = g.unit === "%" ? Math.min(100, raw) : raw;
  const sorted = [...vals].sort((a, b) => a - b);
  const mid = sorted[Math.floor(sorted.length / 2)] as number;
  const anchorIndex = vals.indexOf(mid);
  return {
    mode: "absolute",
    title: g.title,
    subtitle: `How high is each bar? One is given as a reference.`,
    unit: g.unit,
    topic: g.topic,
    bars: members.map((m, i) => ({ name: m.name, color: BAR_COLORS[i % BAR_COLORS.length] as string })),
    axisMax,
    anchor: { index: anchorIndex, value: mid },
    answer: { values: vals, ...reveal(g) },
  };
}

function fromDistribution(d: DistributionItem): BarsChallenge {
  const total = d.categories.reduce((s, c) => s + c.value, 0);
  const pcts = d.categories.map((c) => (100 * c.value) / total);
  // Round to 0.1 and fix the rounding so the truth sums to exactly 100.
  const r = pcts.map((p) => Math.round(p * 10) / 10);
  const diff = Math.round((100 - r.reduce((s, x) => s + x, 0)) * 10) / 10;
  const big = r.indexOf(Math.max(...r));
  r[big] = Math.round(((r[big] as number) + diff) * 10) / 10;
  return {
    mode: "shares",
    title: d.subtitle,
    subtitle: "Split 100% across the bars.",
    unit: "%",
    topic: d.topic,
    bars: d.categories.map((c, i) => ({ name: c.name, color: c.color ?? (BAR_COLORS[i % BAR_COLORS.length] as string) })),
    axisMax: 100,
    anchor: null,
    answer: { values: r, ...reveal(d) },
  };
}

function gen(rng: Rng, ctx: GenContext): BarsChallenge[] {
  const pool = ctx.pool!;
  const groups = pool.eligibleOf("group", "bars", { asOf: ctx.asOf, exclude: ctx.exclude });
  const dists = pool.eligibleOf("distribution", "bars", { asOf: ctx.asOf, exclude: ctx.exclude, filter: (x) => (x as DistributionItem).categories.length <= 6 });
  const t = targets(ctx);
  const picked = pickByCurve(rng, groups, t, (g: GroupItem) => g.tags?.[0] ?? g.topic, diverseFrom(ctx));
  if (picked.length < 5) throw new Error("content pool too small for bars");
  const out = picked.map((g, i) => fromGroup(rng, g, t[i] as number));
  // Round 3 splits a fixed total, when distribution content is available.
  if (dists.length) out[2] = fromDistribution(rng.pick(dists));
  return out;
}

export const barsCore: GameCore<BarsChallenge, BarsAnswer, BarsDetail> = {
  id: "bars",
  gameVersion: 1,
  content: true,
  mixable: true,
  generators: { 1: gen },
  generatorSchedule: [{ version: 1, since: "2026-01-01" }],
  scorers: {
    1: (c, a) => {
      const actual = c.answer!.values;
      const r = c.mode === "shares" ? scoreShares(actual, a.values) : scoreAbsolute(c, actual, a.values);
      return { score: r.score, detail: { actual, error: r.error } };
    },
  },
  scoringSchedule: [{ version: 1, since: "2026-01-01" }],
  parseAnswer(raw, c) {
    if (!isObj(raw) || !Array.isArray(raw.values) || raw.values.length !== c.bars.length) return null;
    const v = raw.values as unknown[];
    if (!v.every((x) => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= c.axisMax * 1.001)) return null;
    const values = (v as number[]).map((x) => round2(x));
    if (c.mode === "shares" && Math.abs(values.reduce((s, x) => s + x, 0) - 100) > 0.6) return null;
    if (c.anchor) values[c.anchor.index] = c.anchor.value;
    return { values };
  },
  publicChallenge: (c) => ({ ...c, answer: undefined }),
  contentRefs: (c) => (c.answer ? [c.answer.ref] : []),
  contribute: (c, a) => ({ sums: Object.fromEntries(a.values.map((v, i) => [`v:${i}`, v / c.axisMax])) }),
  community(c, answers: RawAnswer<BarsAnswer>[]) {
    return { median: c.bars.map((_, i) => median(answers.map((x) => x.a.values[i] ?? 0))) };
  },
};
