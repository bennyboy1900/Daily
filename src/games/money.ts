/** Shared logic of the two money-guessing games (price, auction). */
import type { AuctionItem, ImageRef, PriceItem } from "@/content/types";
import { curveScore, logError, round2 } from "@/lib/scoring";
import { logBounds, median, mean, pickByCurveSafe, reveal, targets, type Reveal } from "./knowledge-pick";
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

export function moneyCore<I extends PriceItem | AuctionItem>(
  id: "price" | "auction",
  type: I["type"],
  toChallenge: (item: I, rng: Rng) => Omit<MoneyChallenge, "min" | "max" | "answer">,
): GameCore<MoneyChallenge, MoneyAnswer, MoneyDetail> {
  const gen = (rng: Rng, ctx: GenContext): MoneyChallenge[] => {
    const items = ctx.pool!.eligibleOf(type, id, { asOf: ctx.asOf, exclude: ctx.exclude }) as I[];
    return pickByCurveSafe(rng, items, targets(ctx), id).map((item) => {
      const { min, max } = logBounds(rng, item.value);
      return { ...toChallenge(item, rng), min, max, answer: { value: item.value, ...reveal(item) } };
    });
  };
  return {
    id,
    gameVersion: 1,
    content: true,
    mixable: true,
    generators: { 1: gen },
    generatorSchedule: [{ version: 1, since: "2026-01-01" }],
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
