import type { ImageRef, Source } from "@/content/types";
import { createRng, type Rng } from "@/lib/rng";
import { round2 } from "@/lib/scoring";
import { isObj, num, type GameCore, type GenContext, type RawAnswer } from "../types";
import QUESTIONS from "./questions.json";

/**
 * lean: two answers and a bank of points to split between them. You start a run with 50;
 * whatever sits on the right answer comes back doubled and is your bank for the next question,
 * so 50/50 keeps what you have, leaning grows it and a wrong bet can lose everything. Putting
 * the whole bank on one answer pays 25% extra when it is right. The final bank counts up to
 * 2500 (shown as /50, so a full score takes five right answers and some nerve, Ben 18.12.).
 * In the daily mix lean is a single question: 50 in, at most 100 counts (/10).
 */
export interface LeanCard {
  name: string;
  image?: ImageRef;
}
export interface LeanChallenge {
  id: string;
  q: string;
  topic: string;
  cards: [LeanCard, LeanCard];
  answer?: {
    correct: 0 | 1;
    /** The number, date or fact that settles it, per card. */
    facts: [string, string];
    /** The surprising bit, shown after the answer. */
    fact: string;
    ref: string;
    source: Source;
  };
}
export interface LeanAnswer {
  /** Share of the bank on the first card, in percent (0–100). The second card holds the rest. */
  a: number;
}
export interface LeanDetail {
  correct: 0 | 1;
  /** Share of the bank (percent, 0–100) that sat on the right answer. */
  points: number;
  /** Bank before and after this question (absent on results scored before the bank, 18.12.). */
  bank?: number;
  after?: number;
  /** The whole bank sat on one answer (pays LEAN_ALL_IN when it is the right one). */
  allIn?: boolean;
  /** How much of the bank counts at the end of the run (2500 in a lean run, 100 in the mix). */
  cap?: number;
}

/** The bank a run starts with. */
export const LEAN_START = 50;
/** The right answer pays back its stake times this. */
export const LEAN_PAYOUT = 2;
/** Extra factor when the whole bank sat on the right answer. */
export const LEAN_ALL_IN = 1.25;
/** How much of the final bank counts (lean: 2500 → 50, mix: 100 → 10). */
export const leanCap = (run: string | undefined) => (run === "mix" ? 100 : 2500);
/** Bank points per score point: the counted bank maps onto /50 (lean) or /10 (mix). */
export const leanUnit = (run: string | undefined) => leanCap(run) / (run === "mix" ? 10 : 50);

interface PastRound {
  gameId: string;
  detail?: unknown;
}
/** The bank before the next question: the last lean result's bank, or the start. */
export function leanBank(previous: readonly PastRound[] | undefined): number {
  for (let i = (previous?.length ?? 0) - 1; i >= 0; i--) {
    const p = previous![i]!;
    if (p.gameId !== "lean") continue;
    const after = (p.detail as LeanDetail | null)?.after;
    return typeof after === "number" ? after : LEAN_START;
  }
  return LEAN_START;
}
/** True before the first lean question of a run (its score also counts the starting bank). */
export const leanFirst = (previous: readonly PastRound[] | undefined) => !previous?.some((p) => p.gameId === "lean");

/** Points on each card for a split: share of the first card (percent) of the bank. */
export function leanStakes(bank: number, a: number): [number, number] {
  const left = Math.round((bank * a) / 100);
  return [left, bank - left];
}
/** What a card pays if it is the right one. */
export function leanPayout(bank: number, stake: number): number {
  const allIn = bank > 0 && stake === bank;
  return Math.round(stake * LEAN_PAYOUT * (allIn ? LEAN_ALL_IN : 1));
}

/** How everybody split a question (from the raw answers, once enough players answered). */
export interface LeanCrowd {
  n: number;
  /** Players per points on the right answer, rounded to tens: index 0 = 0 … 10 = 100. */
  bins: number[];
  /** Average points on the right answer. */
  avg: number;
  /** Shares of players, 0..100: leaned to the right answer, stayed at 50/50, went all-in on it. */
  right: number;
  even: number;
  allIn: number;
}

export function leanCrowd(c: LeanChallenge, answers: RawAnswer<LeanAnswer>[]): LeanCrowd | null {
  const pts = answers.filter((r) => typeof r?.a?.a === "number").map((r) => leanPoints(c, r.a));
  if (!pts.length) return null;
  const bins = Array<number>(11).fill(0);
  for (const p of pts) bins[Math.round(p / 10)]! += 1;
  const pct = (k: number) => Math.round((100 * k) / pts.length);
  return {
    n: pts.length,
    bins,
    avg: Math.round(pts.reduce((a, b) => a + b, 0) / pts.length),
    right: pct(pts.filter((p) => p > 50).length),
    even: pct(pts.filter((p) => p === 50).length),
    allIn: pct(pts.filter((p) => p === 100).length),
  };
}

interface Entry {
  id: string;
  q: string;
  topic: string;
  cards: { name: string; fact: string; image?: ImageRef }[];
  correct: 0 | 1;
  fact: string;
  source: Source;
}
export const LEAN_QUESTIONS = QUESTIONS as unknown as Entry[];

/**
 * The daily order. Day 0 (17.12.) played the first five entries. The 65 questions added on
 * 18.12. morning (from index LEAN_SECOND_BATCH) are woven in one by one with the rest of the first
 * batch. The third batch (18.12. afternoon, from LEAN_THIRD_BATCH) goes live the same day
 * (Ben: today's dailies are rebuilt with the new questions, today's old ones come back on
 * the next days): from day 1 on, new and earlier questions alternate, new first.
 * Entries appended later land at the end of the order.
 */
export const LEAN_SECOND_BATCH = 65;
export const LEAN_THIRD_BATCH = 130;
const weave = <T,>(a: T[], b: T[]): T[] => {
  const out: T[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i]) out.push(a[i]!);
    if (b[i]) out.push(b[i]!);
  }
  return out;
};
export const LEAN_ORDER: Entry[] = (() => {
  const all = LEAN_QUESTIONS;
  const earlier = weave(all.slice(5, LEAN_SECOND_BATCH), all.slice(LEAN_SECOND_BATCH, LEAN_THIRD_BATCH));
  return [...all.slice(0, 5), ...weave(all.slice(LEAN_THIRD_BATCH), earlier)];
})();

/** Day 0 of the catalogue: the dailies walk through it five questions a day from here. */
export const LEAN_EPOCH = "2026-12-17";
const DAY = 86_400_000;
export const leanDay = (date: string) => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${LEAN_EPOCH}T00:00:00Z`)) / DAY);

/** Points on the right answer. */
export function leanPoints(c: LeanChallenge, a: LeanAnswer): number {
  return c.answer!.correct === 0 ? a.a : 100 - a.a;
}

function build(e: Entry, flip: boolean): LeanChallenge {
  const order = flip ? [1, 0] : [0, 1];
  const card = (i: number): LeanCard => ({ name: e.cards[i]!.name, ...(e.cards[i]!.image ? { image: e.cards[i]!.image } : {}) });
  return {
    id: e.id,
    q: e.q,
    topic: e.topic,
    cards: [card(order[0]!), card(order[1]!)],
    answer: {
      correct: (flip ? 1 - e.correct : e.correct) as 0 | 1,
      facts: [e.cards[order[0]!]!.fact, e.cards[order[1]!]!.fact],
      fact: e.fact,
      ref: `lean:${e.id}@1`,
      source: e.source,
    },
  };
}

/**
 * Dailies: day n plays entries 5n … 5n+4 of LEAN_ORDER. After the last day the catalogue repeats in a shuffled order per lap.
 * Random games: five entries anywhere, avoiding two of one topic when possible.
 */
function gen(rng: Rng, ctx: GenContext): LeanChallenge[] {
  const all = LEAN_ORDER;
  let picked: Entry[];
  if (ctx.daily && ctx.asOf) {
    const n = Math.max(0, leanDay(ctx.asOf));
    const days = Math.floor(all.length / 5);
    const lap = Math.floor(n / days);
    const order = lap === 0 ? all : createRng(`lean:lap${lap}`).shuffle(all);
    picked = order.slice((n % days) * 5, (n % days) * 5 + 5);
  } else {
    const pool = rng.shuffle(all.filter((e) => !ctx.exclude?.has(e.id)));
    picked = [];
    for (const e of pool) if (picked.length < 5 && !picked.some((p) => p.topic === e.topic)) picked.push(e);
    for (const e of pool) if (picked.length < 5 && !picked.includes(e)) picked.push(e);
  }
  return picked.map((e) => build(e, rng.next() < 0.5));
}

export const leanCore: GameCore<LeanChallenge, LeanAnswer, LeanDetail> = {
  id: "lean",
  gameVersion: 1,
  mixable: true,
  generators: { 1: gen },
  generatorSchedule: [{ version: 1, since: "2026-01-01" }],
  scorers: {
    // Replaced in place on 18.12. (the bank): the site had no players yet and Ben wanted it live
    // at once, including dailies whose manifest already names scoring v1.
    1: (c, a, meta) => {
      const points = leanPoints(c, a);
      const correct = c.answer!.correct;
      const cap = leanCap(meta.run);
      const bank = leanBank(meta.previous);
      const stakes = leanStakes(bank, a.a);
      const after = leanPayout(bank, stakes[correct]);
      const allIn = bank > 0 && (a.a === 0 || a.a === 100);
      // Round scores add up to the counted final bank: the first one also holds the start.
      const before = leanFirst(meta.previous) ? 0 : Math.min(bank, cap);
      const score = round2((Math.min(after, cap) - before) / leanUnit(meta.run));
      return { score, detail: { correct, points, bank, after, allIn, cap } };
    },
  },
  scoringSchedule: [{ version: 1, since: "2026-01-01" }],
  parseAnswer(raw) {
    if (!isObj(raw)) return null;
    const a = num(raw.a, 0, 100);
    return a === null ? null : { a: Math.round(a) };
  },
  publicChallenge: (c) => ({ ...c, answer: undefined }),
  community: (c, answers) => ({ lean: leanCrowd(c, answers) }),
  contribute: (c, a, d) => ({ sums: { points: d.points, a: a.a }, buckets: [a.a === 50 ? "even" : `lean:${a.a > 50 ? 0 : 1}`, `right:${d.correct}`] }),
};
