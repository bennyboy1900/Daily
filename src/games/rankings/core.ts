import { clampScore } from "@/lib/scoring";
import type { Rng } from "@/lib/rng";
import { indicatorValue, mixedContinents, STATS, type SourceRef } from "../geo/data";
import { card, roundPool, type CountryCard } from "../geo/common";
import { isObj, type GameCore, type GenContext } from "../types";

export interface RankingsChallenge {
  key: string;
  label: string;
  unit: string;
  year: number;
  /** Five countries in a shuffled start order. */
  items: CountryCard[];
  source: SourceRef;
  answer?: {
    values: number[];
    /** Global rank of each item among `of` countries with data (1 = highest). */
    ranks: number[];
    of: number;
  };
}
export interface RankingsAnswer {
  /** Item indices from highest to lowest. */
  order: number[];
}
export interface RankingsDetail {
  values: number[];
  ranks: number[];
  of: number;
  /** Pairs in the right order, of 10. */
  pairs: number;
  correctOrder: number[];
}

export const RANK_KEYS = ["population", "area", "density", "gdpPc", "co2Pc", "lifeExp", "medianAge", "under15", "over65", "energyPc", "renewShare", "elecPc"] as const;
const BY_ROUND: string[][] = [["population", "area"], ["population", "area", "lifeExp", "density"], ["gdpPc", "medianAge", "under15", "co2Pc"], ["co2Pc", "energyPc", "over65", "renewShare"], ["renewShare", "elecPc", "density", "medianAge"]];

/** Values must differ by at least this factor between neighbours, so the order is knowable. */
const MIN_STEP = 1.08;

function gen(rng: Rng, ctx: GenContext): RankingsChallenge[] {
  const usedKeys = new Set<string>();
  return BY_ROUND.map((keys, i) => {
    const free = keys.filter((k) => !usedKeys.has(k));
    const key = rng.pick(free.length ? free : keys);
    usedKeys.add(key);
    const ind = STATS.indicators[key]!;
    const withData = Object.entries(ind.values).filter(([, v]) => typeof v === "number" && v > 0).sort((x, y) => y[1] - x[1]);
    const rankOf = new Map(withData.map(([cc], k) => [cc, k + 1]));
    const pool = roundPool(ctx, i, (c) => rankOf.has(c.id));
    for (let tries = 0; ; tries++) {
      const five = mixedContinents(rng, pool, 5);
      const vals = five.map((c) => indicatorValue(key, c.id)!).sort((x, y) => y - x);
      const ok = vals.every((v, k) => k === 0 || vals[k - 1]! / v >= MIN_STEP);
      if (!ok && tries < 300) continue;
      return {
        key,
        label: ind.label,
        unit: ind.unit,
        year: ind.year ?? 0,
        items: five.map(card),
        source: ind.source,
        answer: { values: five.map((c) => indicatorValue(key, c.id)!), ranks: five.map((c) => rankOf.get(c.id)!), of: withData.length },
      };
    }
  });
}

/** Share of the 10 pairs placed in the right order: 10/10 → 10, 5/10 → 5.5, 0 → 1. */
export function scoreRankings(values: number[], order: number[]): { score: number; pairs: number } {
  let pairs = 0;
  for (let x = 0; x < order.length; x++) for (let y = x + 1; y < order.length; y++) if (values[order[x]!]! >= values[order[y]!]!) pairs++;
  return { score: clampScore(1 + 0.9 * pairs), pairs };
}

export const rankingsCore: GameCore<RankingsChallenge, RankingsAnswer, RankingsDetail> = {
  id: "rankings",
  gameVersion: 1,
  mixable: true,
  generators: { 1: gen },
  generatorSchedule: [{ version: 1, since: "2026-01-01" }],
  scorers: {
    1: (c, a) => {
      const { values, ranks, of } = c.answer!;
      const r = scoreRankings(values, a.order);
      const correctOrder = values.map((_, k) => k).sort((x, y) => values[y]! - values[x]!);
      return { score: r.score, detail: { values, ranks, of, pairs: r.pairs, correctOrder } };
    },
  },
  scoringSchedule: [{ version: 1, since: "2026-01-01" }],
  parseAnswer(raw, c) {
    if (!isObj(raw) || !Array.isArray(raw.order)) return null;
    const order = raw.order;
    const n = c.items.length;
    if (order.length !== n || !order.every((x) => Number.isInteger(x) && x >= 0 && x < n) || new Set(order).size !== n) return null;
    return { order: order as number[] };
  },
  publicChallenge: (c) => ({ ...c, answer: undefined }),
  contentRefs: (c) => c.items.map((x) => `geo:${x.cc}@1`),
  contribute: (_c, _a, d) => ({ sums: { pairs: d.pairs }, buckets: [`pairs:${d.pairs}`] }),
};
