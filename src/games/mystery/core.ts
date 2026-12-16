import { clampScore } from "@/lib/scoring";
import type { Rng } from "@/lib/rng";
import { BY_ID, CORE, type Country } from "../geo/data";
import { card, roundPool, type CountryCard } from "../geo/common";
import { int, isObj, type GameCore, type GenContext } from "../types";

export type { MysteryAnswer, MysteryChallenge, MysteryDetail, MysteryGuessResponse, MysteryV1, MysteryV2 } from "./types";
import type { MysteryChallenge, MysteryDetail, MysteryV2, MysteryAnswer } from "./types";
import { isV2 } from "./types";
export { isV2 };


/** Best score by clues used. */
export const MYSTERY_MAX = [10, 8.5, 7, 5.5, 4] as const;

interface Clue {
  text: string;
  test: (c: Country) => boolean;
}

const band = (v: number | null, edges: number[]) => (v == null ? -1 : edges.filter((e) => v >= e).length);
const POP = [1e6, 5e6, 20e6, 60e6, 150e6];
const POP_TEXT = ["Fewer than 1 million people live there.", "Between 1 and 5 million people live there.", "Between 5 and 20 million people live there.", "Between 20 and 60 million people live there.", "Between 60 and 150 million people live there.", "More than 150 million people live there."];
const AREA = [10_000, 100_000, 400_000, 1_200_000];
const AREA_TEXT = ["It is smaller than 10,000 km².", "Its area is between 10,000 and 100,000 km².", "Its area is between 100,000 and 400,000 km².", "Its area is between 400,000 and 1.2 million km².", "It is larger than 1.2 million km²."];

/** Every clue that holds for the country, by slot (1 vague … 5 specific). */
export function cluesFor(t: Country): Clue[][] {
  const s1: Clue[] = [{ text: `It is in ${t.continent === "Oceania" ? "Oceania" : t.continent}.`, test: (c) => c.continent === t.continent }];
  const s2: Clue[] = ([
    { text: POP_TEXT[band(t.population, POP)]!, test: (c: Country) => band(c.population, POP) === band(t.population, POP) },
    t.landlocked ? { text: "It has no coastline.", test: (c: Country) => c.landlocked } : { text: "It has a coastline.", test: (c: Country) => !c.landlocked },
  ] as Clue[]).filter((x) => x.text);
  const s3: Clue[] = ([
    { text: AREA_TEXT[band(t.area, AREA)]!, test: (c: Country) => band(c.area, AREA) === band(t.area, AREA) },
    { text: t.borders.length === 0 ? "It shares no land border with any country." : `It shares a land border with ${t.borders.length} ${t.borders.length === 1 ? "country" : "countries"}.`, test: (c: Country) => c.borders.length === t.borders.length },
    { text: `It lies in ${t.region}.`, test: (c: Country) => c.region === t.region },
  ] as Clue[]).filter((x) => x.text);
  const s4: Clue[] = [
    ...t.languages.slice(0, 3).map((l) => ({ text: `${l} is an official language.`, test: (c: Country) => c.languages.includes(l) })),
    ...(t.capital[0] ? [{ text: `Its capital starts with “${t.capital[0][0]}”.`, test: (c: Country) => (c.capital[0]?.[0] ?? "") === t.capital[0]![0] }] : []),
  ];
  const s5: Clue[] = [
    ...t.borders.map((b) => BY_ID[b]).filter((b): b is Country => !!b).map((b) => ({ text: `It borders ${b.name}.`, test: (c: Country) => c.borders.includes(b.id) })),
    ...t.currencies.slice(0, 1).map((cur) => ({ text: `Its currency is the ${cur.name}.`, test: (c: Country) => c.currencies.some((x) => x.code === cur.code) })),
    ...(t.capital[0] ? [{ text: `Its capital is ${t.capital[0]}.`, test: (c: Country) => c.capital[0] === t.capital[0] }] : []),
  ];
  return [s1, s2, s3, s4, s5];
}

/** How many options each clue should leave standing (of 10). */
const LEFT = [8, 5, 3, 2, 1];

/**
 * Picks options and clues so that every clue is true for the answer, each one
 * narrows the field, and all five together leave exactly one option.
 */
export function buildMystery(rng: Rng, t: Country, pool: Country[]): { clues: string[]; options: Country[] } | null {
  const slots = cluesFor(t);
  const near = rng.shuffle(pool.filter((c) => c.id !== t.id && c.continent === t.continent));
  const far = rng.shuffle(CORE.filter((c) => c.id !== t.id && c.continent !== t.continent));
  // Mostly the same continent (so the first clue is a nudge, not a giveaway), one or two from elsewhere.
  let opts = [...near.slice(0, 8), ...far.slice(0, 1)];
  if (opts.length < 9) opts = [...opts, ...far.slice(1, 1 + 9 - opts.length)];
  for (let attempt = 0; attempt < 30; attempt++) {
    const chosen: Clue[] = [];
    let alive = [t, ...opts];
    for (let k = 0; k < 5; k++) {
      const scored = rng.shuffle(slots[k]!).map((cl) => ({ cl, left: alive.filter(cl.test).length }));
      scored.sort((a, b) => Math.abs(a.left - (LEFT[k]! * (opts.length + 1)) / 10) - Math.abs(b.left - (LEFT[k]! * (opts.length + 1)) / 10));
      const pick = scored[0]!;
      chosen.push(pick.cl);
      alive = alive.filter(pick.cl.test);
    }
    if (alive.length === 1) {
      return { clues: chosen.map((c) => c.text), options: rng.shuffle([t, ...opts]) };
    }
    // Some options survive every clue: swap them for others and try again.
    const survivors = new Set(alive.filter((c) => c.id !== t.id).map((c) => c.id));
    const spare = [...near, ...far].filter((c) => !opts.includes(c));
    opts = opts.map((o) => (survivors.has(o.id) ? spare.shift() ?? o : o));
  }
  return null;
}

function gen(rng: Rng, ctx: GenContext): MysteryChallenge[] {
  const used = new Set<string>();
  return [0, 1, 2, 3, 4].map((i) => {
    const pool = roundPool(ctx, i);
    for (;;) {
      const t = rng.pick(pool.filter((c) => !used.has(c.id)));
      const built = buildMystery(rng, t, roundPool(ctx, 4).concat(pool));
      if (!built) continue;
      used.add(t.id);
      return { clues: built.clues, options: built.options.map(card), answer: { index: built.options.indexOf(t) } };
    }
  });
}

/** How many of all countries each v2 clue should leave standing. */
const LEFT_ALL = [60, 22, 8, 3, 1];

/** v2: clues for a free guess among every country; each narrows the field, the last one nearly settles it. */
export function buildMysteryV2(rng: Rng, t: Country): string[] {
  const slots = cluesFor(t);
  let alive = CORE.filter((c) => c.id !== t.id);
  const out: string[] = [];
  for (let k = 0; k < 5; k++) {
    const scored = rng.shuffle(slots[k]!).map((cl) => ({ cl, left: alive.filter(cl.test).length }));
    // Prefer clues that really cut the field; never a clue that rules nothing out after the first.
    scored.sort((a, b) => Math.abs(a.left - LEFT_ALL[k]!) - Math.abs(b.left - LEFT_ALL[k]!) || a.left - b.left);
    const pick = scored.find((x) => k === 0 || x.left < alive.length) ?? scored[0]!;
    out.push(pick.cl.text);
    alive = alive.filter(pick.cl.test);
  }
  return out;
}

function genV2(rng: Rng, ctx: GenContext): MysteryChallenge[] {
  const used = new Set<string>();
  return [0, 1, 2, 3, 4].map((i) => {
    const pool = roundPool(ctx, i).filter((c) => !used.has(c.id));
    const t = rng.pick(pool.length ? pool : CORE);
    used.add(t.id);
    const clues = buildMysteryV2(rng, t);
    return { v: 2, clues, total: clues.length, answer: card(t) };
  });
}

/** v2 scoring from the server-recorded guesses (first correct guess counts). */
export function scoreGuesses(c: MysteryV2, guesses: string[]): { score: number; detail: MysteryDetail } {
  const hit = guesses.indexOf(c.answer!.cc);
  const correct = hit >= 0;
  const clues = correct ? hit + 1 : Math.min(guesses.length, c.total);
  const cards = guesses.map((g) => (BY_ID[g] ? card(BY_ID[g]!) : { cc: g, name: g }));
  return { score: scoreMystery(correct, Math.max(1, clues)), detail: { correct, index: -1, clues: Math.max(1, clues), target: c.answer, guesses: cards } };
}

export function scoreMystery(correct: boolean, clues: number): number {
  return correct ? clampScore(MYSTERY_MAX[clues - 1] ?? 4) : 1;
}

export const mysteryCore: GameCore<MysteryChallenge, MysteryAnswer, MysteryDetail> = {
  id: "mystery",
  gameVersion: 1,
  mixable: true,
  generators: { 1: gen, 2: genV2 },
  // Ben, 2026-12-16: game changes go live at once (today's daily included).
  generatorSchedule: [{ version: 1, since: "2026-01-01" }, { version: 2, since: "2026-12-16" }],
  scorers: {
    1: (c, a) => {
      if (isV2(c)) return scoreGuesses(c, "guesses" in a ? a.guesses : []);
      if (!("index" in a)) return { score: 1, detail: { correct: false, index: c.answer!.index, clues: 5 } };
      const correct = a.index === c.answer!.index;
      return { score: scoreMystery(correct, a.clues), detail: { correct, index: c.answer!.index, clues: a.clues } };
    },
  },
  scoringSchedule: [{ version: 1, since: "2026-01-01" }],
  parseAnswer(raw, c) {
    if (!isObj(raw)) return null;
    if (isV2(c)) {
      if (!Array.isArray(raw.guesses) || raw.guesses.length > c.total) return null;
      const g = raw.guesses.filter((x): x is string => typeof x === "string" && !!BY_ID[x]?.core);
      return g.length === raw.guesses.length && new Set(g).size === g.length ? { guesses: g } : null;
    }
    const index = int(raw.index, 0, c.options.length - 1);
    const clues = int(raw.clues, 1, 5);
    return index === null || clues === null ? null : { index, clues };
  },
  publicChallenge: (c) => (isV2(c) ? { ...c, clues: c.clues.slice(0, 1), answer: undefined } : { ...c, answer: undefined }),
  contentRefs: (c) => (c.answer ? [`geo:${isV2(c) ? c.answer.cc : c.options[c.answer.index]!.cc}@1`] : []),
  contribute: (_c, _a, d) => ({ sums: { correct: d.correct ? 1 : 0, clues: d.clues }, buckets: [`clues:${d.clues}`] }),
};
