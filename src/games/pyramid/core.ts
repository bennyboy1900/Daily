import type { PyramidItem } from "@/content/types";
import { clampScore } from "@/lib/scoring";
import { pickByCurveSafe, reveal, targets, type Reveal } from "../knowledge-pick";
import { int, isObj, type GameCore, type GenContext } from "../types";
import type { Rng } from "@/lib/rng";

export interface PyramidChallenge {
  year: number;
  bins: string[];
  /** Percent of the total population per bin. Totals are hidden: they would give big countries away. */
  male: number[];
  female: number[];
  options: string[];
  answer?: { index: number; similarity: number[]; total: number } & Reveal;
}
export interface PyramidAnswer {
  pick: number;
}
export interface PyramidDetail {
  correct: boolean;
  answer: number;
}

export function shares(p: Pick<PyramidItem, "male" | "female">): { male: number[]; female: number[]; total: number } {
  const total = p.male.reduce((a, b) => a + b, 0) + p.female.reduce((a, b) => a + b, 0);
  const f = (xs: number[]) => xs.map((x) => Math.round((10000 * x) / total) / 100);
  return { male: f(p.male), female: f(p.female), total };
}

/** Shape distance between two pyramids: L1 distance of their age-sex shares (0..200). */
export function shapeDistance(a: PyramidItem, b: PyramidItem): number {
  const sa = shares(a), sb = shares(b);
  let d = 0;
  for (let i = 0; i < sa.male.length; i++) d += Math.abs((sa.male[i] ?? 0) - (sb.male[i] ?? 0)) + Math.abs((sa.female[i] ?? 0) - (sb.female[i] ?? 0));
  return d;
}

/** Distractors get more similar as difficulty rises. */
export function distractors(rng: Rng, target: PyramidItem, all: PyramidItem[], difficulty: number): PyramidItem[] {
  const others = all.filter((p) => p.year === target.year && p.iso !== target.iso);
  const ranked = others.map((p) => ({ p, d: shapeDistance(target, p) })).sort((a, b) => a.d - b.d);
  // easy: from the far half; hard: from the closest few
  const n = ranked.length;
  const window: [number, number] =
    difficulty <= 1 ? [Math.floor(n * 0.5), n] : difficulty === 2 ? [Math.floor(n * 0.3), Math.floor(n * 0.8)] : difficulty === 3 ? [Math.floor(n * 0.1), Math.floor(n * 0.45)] : difficulty === 4 ? [0, Math.floor(n * 0.2)] : [0, Math.max(6, Math.floor(n * 0.08))];
  const slice = ranked.slice(window[0], Math.max(window[0] + 3, window[1]));
  const chosen: PyramidItem[] = [];
  for (const { p } of rng.shuffle(slice)) {
    if (chosen.some((c) => c.region === p.region) && chosen.length < 2 && slice.length > 6) continue;
    chosen.push(p);
    if (chosen.length === 3) break;
  }
  for (const { p } of ranked) if (chosen.length < 3 && !chosen.includes(p)) chosen.push(p);
  return chosen;
}

function gen(rng: Rng, ctx: GenContext): PyramidChallenge[] {
  const pool = ctx.pool!;
  const items = pool.eligibleOf("pyramid", "pyramid", { asOf: ctx.asOf, exclude: ctx.exclude });
  const all = pool.eligibleOf("pyramid", "pyramid", { asOf: ctx.asOf });
  const t = targets(ctx);
  return pickByCurveSafe(rng, items, t, "pyramid", (p: PyramidItem) => p.region).map((p, i) => {
    const ds = distractors(rng, p, all, t[i] as number);
    const opts = rng.shuffle([p, ...ds]);
    const maxD = Math.max(...ds.map((d) => shapeDistance(p, d)), 1);
    const s = shares(p);
    return {
      year: p.year,
      bins: p.bins,
      male: s.male,
      female: s.female,
      options: opts.map((o) => o.country),
      answer: {
        index: opts.indexOf(p),
        similarity: opts.map((o) => (o === p ? 1 : Math.round(100 * (1 - shapeDistance(p, o) / (maxD * 1.6))) / 100)),
        total: Math.round(s.total),
        ...reveal(p),
      },
    };
  });
}

export const pyramidCore: GameCore<PyramidChallenge, PyramidAnswer, PyramidDetail> = {
  id: "pyramid",
  gameVersion: 1,
  content: true,
  mixable: true,
  generators: { 1: gen },
  generatorSchedule: [{ version: 1, since: "2026-01-01" }],
  scorers: {
    1: (c, a) => {
      const correct = a.pick === c.answer!.index;
      // Wrong picks keep a little credit when the chosen country's pyramid looks alike.
      const score = correct ? 10 : clampScore(1 + 2 * Math.max(0, c.answer!.similarity[a.pick] ?? 0));
      return { score, detail: { correct, answer: c.answer!.index } };
    },
  },
  scoringSchedule: [{ version: 1, since: "2026-01-01" }],
  parseAnswer(raw, c) {
    if (!isObj(raw)) return null;
    const pick = int(raw.pick, 0, c.options.length - 1);
    return pick === null ? null : { pick };
  },
  publicChallenge: (c) => ({ ...c, answer: undefined }),
  contentRefs: (c) => (c.answer ? [c.answer.ref] : []),
  contribute: (_c, a, d) => ({ sums: { correct: d.correct ? 1 : 0 }, buckets: [`pick:${a.pick}`] }),
};
