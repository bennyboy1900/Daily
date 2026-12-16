import type { DistributionItem } from "@/content/types";
import { pickByCurveSafe, reveal, targets, type Reveal } from "../knowledge-pick";
import { scoreShares } from "../bars/core";
import { isObj, type GameCore, type GenContext } from "../types";
import type { Rng } from "@/lib/rng";

export interface SliceChallenge {
  title: string;
  subtitle: string;
  topic: string;
  totalLabel: string;
  categories: { name: string; color: string }[];
  answer?: { shares: number[] } & Reveal;
}
export interface SliceAnswer {
  /** Percent per category, summing to 100. */
  shares: number[];
}
export interface SliceDetail {
  actual: number[];
  /** Total variation distance in percentage points. */
  error: number;
}

const FALLBACK = ["#60A5FA", "#F472B6", "#FBBF24", "#34D399", "#A78BFA", "#FB923C", "#22D3EE"];

export function sharesOf(d: DistributionItem): number[] {
  const total = d.categories.reduce((s, c) => s + c.value, 0);
  const r = d.categories.map((c) => Math.round((1000 * c.value) / total) / 10);
  const diff = Math.round((100 - r.reduce((s, x) => s + x, 0)) * 10) / 10;
  const big = r.indexOf(Math.max(...r));
  r[big] = Math.round(((r[big] as number) + diff) * 10) / 10;
  return r;
}

function gen(rng: Rng, ctx: GenContext): SliceChallenge[] {
  const items = ctx.pool!.eligibleOf("distribution", "slice", { asOf: ctx.asOf, exclude: ctx.exclude });
  return pickByCurveSafe(rng, items, targets(ctx), "slice", (d: DistributionItem) => d.tags?.[0] ?? d.topic, ctx).map((d) => ({
    title: d.title,
    subtitle: d.subtitle,
    topic: d.topic,
    totalLabel: `${Math.round(d.total).toLocaleString("en-US")} ${d.totalUnit}`,
    categories: d.categories.map((c, i) => ({ name: c.name, color: c.color ?? (FALLBACK[i % FALLBACK.length] as string) })),
    answer: { shares: sharesOf(d), ...reveal(d) },
  }));
}

export const sliceCore: GameCore<SliceChallenge, SliceAnswer, SliceDetail> = {
  id: "slice",
  gameVersion: 1,
  content: true,
  mixable: true,
  generators: { 1: gen },
  generatorSchedule: [{ version: 1, since: "2026-01-01" }],
  scorers: {
    1: (c, a) => {
      const r = scoreShares(c.answer!.shares, a.shares);
      return { score: r.score, detail: { actual: c.answer!.shares, error: r.error } };
    },
  },
  scoringSchedule: [{ version: 1, since: "2026-01-01" }],
  parseAnswer(raw, c) {
    if (!isObj(raw) || !Array.isArray(raw.shares) || raw.shares.length !== c.categories.length) return null;
    const s = raw.shares as unknown[];
    if (!s.every((x) => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= 100)) return null;
    const shares = (s as number[]).map((x) => Math.round(x * 10) / 10);
    if (Math.abs(shares.reduce((a, b) => a + b, 0) - 100) > 0.6) return null;
    return { shares };
  },
  publicChallenge: (c) => ({ ...c, answer: undefined }),
  contentRefs: (c) => (c.answer ? [c.answer.ref] : []),
  // Each answer sums to 100, so the averaged distribution does too.
  contribute: (_c, a) => ({ sums: Object.fromEntries(a.shares.map((v, i) => [`sh:${i}`, v])) }),
};
