/** Logic of the money-guessing game: everyday prices plus auction lots as a category. */
import type { AuctionItem, ImageRef, PriceItem } from "@/content/types";
import { curveScore, logError, round2 } from "@/lib/scoring";
import { diverseFrom, logBounds, median, mean, pickByCurveSafe, reveal, targets, type Reveal } from "./knowledge-pick";
import { isObj, num, type GameCore, type GenContext, type RawAnswer } from "./types";
import type { Rng } from "@/lib/rng";

export interface MoneyChallenge {
  ref: string;
  title: string;
  question: string;
  /** Small meta lines under the title (year, market, auction house …). */
  facts: { label: string; value: string }[];
  /** Exact definition of the number asked for. */
  definition: string;
  currency: string;
  image?: ImageRef;
  /** Category badge (v2): "price" rounds or "auction" lots, plus a short label. */
  category?: { kind: "price" | "auction"; label: string };
  min: number;
  max: number;
  /** Removed before the challenge reaches the client. */
  answer?: { value: number } & Reveal;
}
export interface MoneyAnswer {
  value: number;
}
export interface MoneyDetail {
  actual: number;
  ratio: number;
}

/** Log ratio buckets: ×1.25 per bucket, −12..12. */
export const MONEY_BUCKET = Math.log(1.25);
export const moneyBucket = (guess: number, actual: number) =>
  Math.max(-12, Math.min(12, Math.round(Math.log(guess / actual) / MONEY_BUCKET)));

export function scoreMoney(actual: number, guess: number): number {
  // 10% off ≈ 8.7, 25% ≈ 6.6, 50% ≈ 4.3, 2× ≈ 2.2
  return curveScore(logError(guess, actual), 0.4, 1.3);
}

type ToChallenge<I> = (item: I, rng: Rng) => Omit<MoneyChallenge, "min" | "max" | "answer">;

const build = <I extends PriceItem | AuctionItem>(rng: Rng, item: I, to: ToChallenge<I>): MoneyChallenge => {
  const { min, max } = logBounds(rng, item.value);
  return { ...to(item, rng), min, max, answer: { value: item.value, ...reveal(item) } };
};

/**
 * Price game. v1 drew only "price" items; v2 (from 2026-12-17) mixes in one to
 * three auction lots per run, each round still following the difficulty curve.
 */
export function moneyCore(
  id: "price",
  toPrice: ToChallenge<PriceItem>,
  toAuction: ToChallenge<AuctionItem>,
): GameCore<MoneyChallenge, MoneyAnswer, MoneyDetail> {
  const gen = (rng: Rng, ctx: GenContext): MoneyChallenge[] => {
    const items = ctx.pool!.eligibleOf("price", id, { asOf: ctx.asOf, exclude: ctx.exclude });
    // v1 had no category badge; keep its challenges byte-identical.
    const v1: ToChallenge<PriceItem> = (item, r) => ({ ...toPrice(item, r), category: undefined });
    return pickByCurveSafe(rng, items, targets(ctx), id).map((item) => build(rng, item, v1));
  };
  const gen2 = (rng: Rng, ctx: GenContext): MoneyChallenge[] => {
    const opts = { asOf: ctx.asOf, exclude: ctx.exclude };
    // Every price round shows a picture: items without a licensed image stay out.
    const prices = ctx.pool!.eligibleOf("price", id, opts).filter((i) => i.image);
    const lots = ctx.pool!.eligibleOf("auction", id, opts).filter((i) => i.image);
    const curve = targets(ctx);
    const lotKinds = new Set(lots.map((i) => i.id.split(":")[1])).size;
    const nLots = lots.length >= 3 ? Math.min(rng.int(1, 3), lotKinds) : 0;
    const slots = new Set(rng.shuffle(curve.map((_, i) => i)).slice(0, nLots));
    const lotTargets = curve.filter((_, i) => slots.has(i));
    const priceTargets = curve.filter((_, i) => !slots.has(i));
    const pickedLots = nLots ? pickByCurveSafe(rng, lots, lotTargets, id, (i) => i.id.split(":")[1] ?? i.topic, ctx) : [];
    const pickedPrices = pickByCurveSafe(rng, prices, priceTargets, id, diverseFrom(ctx) ? (i) => i.tags?.[0] ?? i.topic : undefined, ctx);
    let li = 0;
    let pi = 0;
    return curve.map((_, i) => (slots.has(i) ? build(rng, pickedLots[li++]!, toAuction) : build(rng, pickedPrices[pi++]!, toPrice)));
  };
  return {
    id,
    gameVersion: 1,
    content: true,
    mixable: true,
    generators: { 1: gen, 2: gen2 },
    generatorSchedule: [
      { version: 1, since: "2026-01-01" },
      { version: 2, since: "2026-12-17" },
    ],
    scorers: {
      1: (c, a) => {
        const actual = c.answer!.value;
        return { score: scoreMoney(actual, a.value), detail: { actual, ratio: round2(a.value / actual) } };
      },
    },
    scoringSchedule: [{ version: 1, since: "2026-01-01" }],
    parseAnswer(raw, c) {
      if (!isObj(raw)) return null;
      const v = num(raw.value, c.min * 0.999, c.max * 1.001);
      return v === null ? null : { value: v };
    },
    publicChallenge: (c) => ({ ...c, answer: undefined }),
    contentRefs: (c) => (c.answer ? [c.answer.ref] : []),
    contribute(c, a) {
      return { sums: { lg: Math.log(a.value) }, buckets: [`r:${moneyBucket(a.value, c.answer!.value)}`] };
    },
    community(_c, answers: RawAnswer<MoneyAnswer>[]) {
      const vs = answers.map((x) => x.a.value);
      return { median: median(vs), mean: mean(vs) };
    },
  };
}
