import { clampScore, round2 } from "@/lib/scoring";
import type { Rng } from "@/lib/rng";
import { indicatorValue, STATS, type SourceRef } from "../geo/data";
import { card, roundPool, type CountryCard } from "../geo/common";
import { isObj, num, type GameCore, type GenContext } from "../types";

export interface VersusChallenge {
  key: string;
  /** "Population", "CO₂ emissions per person" … */
  label: string;
  unit: string;
  year: number;
  a: CountryCard;
  b: CountryCard;
  /** The slider spans ln(1/maxRatio) … ln(maxRatio). */
  maxRatio: number;
  source: SourceRef;
  answer?: { va: number; vb: number };
}
export interface VersusAnswer {
  /** ln(value a / value b) as the player set it. */
  lr: number;
}
export interface VersusDetail {
  va: number;
  vb: number;
  lr: number;
  rightSide: boolean;
}

/** Comparable as ratios, always positive, one definition and year for all countries. */
export const VERSUS_KEYS = ["population", "area", "density", "gdpPc", "co2Pc", "co2", "energyPc", "elecPc", "lifeExp", "medianAge", "over65"] as const;
const BY_ROUND: (typeof VERSUS_KEYS)[number][][] = [
  ["population", "area"],
  ["population", "area", "density", "lifeExp", "medianAge"],
  ["gdpPc", "co2Pc", "density", "medianAge", "over65"],
  ["co2Pc", "energyPc", "elecPc", "gdpPc", "co2"],
  ["co2", "energyPc", "elecPc", "over65", "density"],
];

function gen(rng: Rng, ctx: GenContext): VersusChallenge[] {
  const usedKeys = new Set<string>(), usedCc = new Set<string>();
  return BY_ROUND.map((keys, i) => {
    const free = keys.filter((k) => !usedKeys.has(k));
    const key = rng.pick(free.length ? free : keys);
    usedKeys.add(key);
    const ind = STATS.indicators[key]!;
    const pool = roundPool(ctx, i, (c) => (indicatorValue(key, c.id) ?? 0) > 0 && !usedCc.has(c.id));
    for (let tries = 0; ; tries++) {
      const a = rng.pick(pool), b = rng.pick(pool);
      const va = indicatorValue(key, a.id)!, vb = indicatorValue(key, b.id)!;
      const r = Math.max(va, vb) / Math.min(va, vb);
      // Not a near tie, not absurdly far apart (a tie would make the side a coin toss).
      if (a.id === b.id || ((r < 1.25 || r > 40) && tries < 300)) continue;
      usedCc.add(a.id).add(b.id);
      return {
        key,
        label: ind.label,
        unit: ind.unit,
        // Area has no survey year.
        year: ind.year ?? 0,
        a: card(a),
        b: card(b),
        maxRatio: r > 8 ? 50 : 10,
        source: ind.source,
        answer: { va, vb },
      };
    }
  });
}

/** Right side: 3.5–10 by the log-ratio error. Wrong side: 1–3, more when the two are close. */
export function scoreVersus(lr: number, actual: number): { score: number; rightSide: boolean } {
  const rightSide = Math.sign(lr) === Math.sign(actual) && lr !== 0;
  const e = Math.abs(lr - actual);
  if (rightSide) return { score: clampScore(3.5 + 6.5 * Math.exp(-((e / 0.5) ** 1.3))), rightSide };
  return { score: clampScore(1 + 2 * Math.exp(-((e / 0.4) ** 1.3))), rightSide };
}

export const versusCore: GameCore<VersusChallenge, VersusAnswer, VersusDetail> = {
  id: "versus",
  gameVersion: 1,
  mixable: true,
  generators: { 1: gen },
  generatorSchedule: [{ version: 1, since: "2026-01-01" }],
  scorers: {
    1: (c, a) => {
      const { va, vb } = c.answer!;
      const actual = Math.log(va / vb);
      const r = scoreVersus(a.lr, actual);
      return { score: r.score, detail: { va, vb, lr: round2(actual), rightSide: r.rightSide } };
    },
  },
  scoringSchedule: [{ version: 1, since: "2026-01-01" }],
  parseAnswer(raw, c) {
    if (!isObj(raw)) return null;
    const m = Math.log(c.maxRatio) * 1.001;
    const lr = num(raw.lr, -m, m);
    return lr === null ? null : { lr };
  },
  publicChallenge: (c) => ({ ...c, answer: undefined }),
  contentRefs: (c) => [`geo:${c.a.cc}@1`, `geo:${c.b.cc}@1`],
  contribute: (_c, a, d) => ({ sums: { side: d.rightSide ? 1 : 0, e: Math.abs(a.lr - d.lr) }, buckets: [`lr:${Math.round(a.lr * 3)}`] }),
};
