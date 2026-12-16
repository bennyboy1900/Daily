import { clampScore } from "@/lib/scoring";
import type { Rng } from "@/lib/rng";
import { BY_ID, FLAG_SIM, lookAlike, type Country } from "../geo/data";
import { card, roundPool, type CountryCard } from "../geo/common";
import { int, isObj, type GameCore, type GenContext } from "../types";

export interface FlagsChallenge {
  /** flag: name shown, pick the flag. name: flag shown, pick the name. */
  mode: "flag" | "name";
  target: CountryCard;
  /** Nine options in grid order; one is the target. */
  options: CountryCard[];
  answer?: { index: number };
}
export interface FlagsAnswer {
  index: number;
}
export interface FlagsDetail {
  correct: boolean;
  index: number;
  /** Answer time the server saw, in seconds. */
  seconds: number;
}

/** How many of the eight distractors come from the target's nearest look-alikes. */
const NEAR = { easy: 3, normal: 5, hard: 7 } as const;
const DAILY_NEAR = [3, 4, 5, 6, 7];

/**
 * Eight distractors: the nearest flags by measured visual similarity (colour by
 * position, see scripts/geo/flag_similarity.mjs), topped up with random ones.
 * Pairs too alike to tell apart in the grid never appear together.
 */
export function distractors(rng: Rng, target: Country, nearCount: number, pool: Country[]): Country[] {
  const out: Country[] = [];
  const fits = (c: Country | undefined): c is Country => !!c && c.core && c.id !== target.id && !lookAlike(c.id, target.id) && !out.some((o) => o.id === c.id || lookAlike(o.id, c.id));
  const near = (FLAG_SIM.near[target.id] ?? []).map(([cc]) => BY_ID[cc]).filter((c): c is Country => !!c?.core);
  for (const c of near.slice(0, nearCount + 6)) if (out.length < nearCount && fits(c) && rng.chance(0.85)) out.push(c);
  for (const c of near) if (out.length < nearCount && fits(c)) out.push(c);
  for (const c of rng.shuffle(pool)) if (out.length < 8 && fits(c)) out.push(c);
  return out;
}

function gen(rng: Rng, ctx: GenContext): FlagsChallenge[] {
  const used = new Set<string>();
  return [0, 1, 2, 3, 4].map((i) => {
    const pool = roundPool(ctx, i).filter((c) => !used.has(c.id));
    const target = rng.pick(pool);
    used.add(target.id);
    const nearCount = ctx.daily ? DAILY_NEAR[i]! : NEAR[ctx.level];
    const opts = rng.shuffle([target, ...distractors(rng, target, nearCount, roundPool(ctx, 4).concat(pool))]);
    return {
      // Round 4 turns it round: one flag, nine names.
      mode: i === 3 ? "name" : "flag",
      target: card(target),
      options: opts.map(card),
      answer: { index: opts.indexOf(target) },
    };
  });
}

/** Right: 6–10 by speed (full marks within 3 s, 6 after 15 s). Wrong: 1. */
export function scoreFlags(correct: boolean, ms: number): number {
  if (!correct) return 1;
  const s = ms / 1000;
  return clampScore(10 - 4 * Math.min(1, Math.max(0, (s - 3) / 12)));
}

export const flagsCore: GameCore<FlagsChallenge, FlagsAnswer, FlagsDetail> = {
  id: "flags",
  gameVersion: 1,
  mixable: true,
  generators: { 1: gen },
  generatorSchedule: [{ version: 1, since: "2026-01-01" }],
  scorers: {
    1: (c, a, meta) => {
      const correct = a.index === c.answer!.index;
      return { score: scoreFlags(correct, meta.serverElapsedMs), detail: { correct, index: c.answer!.index, seconds: Math.round(meta.serverElapsedMs / 100) / 10 } };
    },
  },
  scoringSchedule: [{ version: 1, since: "2026-01-01" }],
  parseAnswer(raw, c) {
    if (!isObj(raw)) return null;
    const index = int(raw.index, 0, c.options.length - 1);
    return index === null ? null : { index };
  },
  // Only what the mode shows: names hide in the flag grid, flags hide in the name grid.
  publicChallenge: (c) =>
    c.mode === "flag"
      ? { ...c, answer: undefined, target: { cc: "", name: c.target.name }, options: c.options.map((o) => ({ cc: o.cc, name: "" })) }
      : { ...c, answer: undefined, target: { cc: c.target.cc, name: "" }, options: c.options.map((o) => ({ cc: "", name: o.name })) },
  contentRefs: (c) => [`geo:${c.target.cc}@1`],
  contribute: (c, a, d) => ({ sums: { correct: d.correct ? 1 : 0, secs: d.seconds }, buckets: [`pick:${c.options[a.index]?.cc ?? "?"}`] }),
};
