import type { GroupItem, ImageRef } from "@/content/types";
import { pickByCurve } from "@/content/pool";
import { clampScore } from "@/lib/scoring";
import { concordantPairs, reveal, targets, type Reveal } from "../knowledge-pick";
import { MIN_GAP, sampleSpread } from "../groups";
import { isObj, type GameCore, type GenContext } from "../types";
import type { Rng } from "@/lib/rng";

export const ORDER_N = 5;

export interface OrderChallenge {
  title: string;
  /** "Highest first: who … ?" */
  property: string;
  unit: string;
  topic: string;
  items: { name: string; image?: ImageRef; cc?: string }[];
  answer?: { values: number[] } & Reveal;
}
export interface OrderAnswer {
  /** Item indices from highest to lowest. */
  order: number[];
}
export interface OrderDetail {
  pairs: number;
  /** Correct order, highest first. */
  truth: number[];
}

/** 10 pairs for 5 items. 10 → 10.00, 9 → 8.68, 8 → 7.44, 5 → 4.18. */
export const scoreOrder = (pairs: number) => clampScore(1 + 9 * (pairs / 10) ** 1.5);

function gen(rng: Rng, ctx: GenContext): OrderChallenge[] {
  const groups = ctx.pool!.eligibleOf("group", "order", { asOf: ctx.asOf, exclude: ctx.exclude, filter: (g) => (g as GroupItem).items.length >= ORDER_N });
  const picked = pickByCurve(rng, groups, targets(ctx), (g: GroupItem) => g.tags?.[0] ?? g.topic);
  if (picked.length < 5) throw new Error("content pool too small for order");
  return picked.map((g, i) => {
    const d = targets(ctx)[i] as number;
    const members = sampleSpread(rng, g.items, ORDER_N, MIN_GAP[d] as number) ?? rng.shuffle(g.items).slice(0, ORDER_N);
    return {
      title: g.title,
      property: g.property,
      unit: g.unit,
      topic: g.topic,
      items: members.map((m) => ({ name: m.name, image: m.image, cc: m.cc })),
      answer: { values: members.map((m) => m.value), ...reveal(g) },
    };
  });
}

export const orderCore: GameCore<OrderChallenge, OrderAnswer, OrderDetail> = {
  id: "order",
  gameVersion: 1,
  content: true,
  mixable: true,
  generators: { 1: gen },
  generatorSchedule: [{ version: 1, since: "2026-01-01" }],
  scorers: {
    1: (c, a) => {
      const values = c.answer!.values;
      const pairs = concordantPairs(a.order, values);
      const truth = values.map((_, i) => i).sort((x, y) => (values[y] as number) - (values[x] as number));
      return { score: scoreOrder(pairs), detail: { pairs, truth } };
    },
  },
  scoringSchedule: [{ version: 1, since: "2026-01-01" }],
  parseAnswer(raw, c) {
    if (!isObj(raw) || !Array.isArray(raw.order)) return null;
    const o = raw.order;
    const n = c.items.length;
    if (o.length !== n || !o.every((x) => Number.isInteger(x) && x >= 0 && x < n) || new Set(o).size !== n) return null;
    return { order: o as number[] };
  },
  publicChallenge: (c) => ({ ...c, answer: undefined }),
  contentRefs: (c) => (c.answer ? [c.answer.ref] : []),
  contribute(_c, a, d) {
    const sums: Record<string, number> = { perfect: d.pairs === 10 ? 1 : 0, pairs: d.pairs };
    a.order.forEach((item, pos) => (sums[`pos:${item}`] = pos));
    return { sums };
  },
};
