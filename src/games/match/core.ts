import subjectPhotos from "@/content/data/subject-photos.json";
import type { EventItem, FactItem } from "@/content/types";
import { formatNumber } from "@/lib/format";
import { clampScore } from "@/lib/scoring";
import { diverseFrom, reveal, type Reveal } from "../knowledge-pick";
import { isObj, type GameCore, type GenContext } from "../types";
import type { Rng } from "@/lib/rng";

export const MATCH_FACTS = 5;
export const MATCH_NUMBERS = 8;
export const MATCH_STRIKES = 2;

export interface MatchBoard {
  /** `photo`: picture of what the clue is about (opens big on tap). */
  facts: { clue: string; kind: string; photo?: string }[];
  numbers: { label: string; value: number }[];
  /** Removed before reaching the client. */
  solution?: number[];
  reveals?: Reveal[];
}
/** Every round of a match run carries the same board; `slot` is the fact scored in that round. */
export interface MatchChallenge {
  slot: number;
  board: MatchBoard;
}
export interface MatchAnswer {
  /** Number index per fact (−1 = left empty). */
  assign: number[];
}
export interface MatchDetail {
  correct: boolean;
  /** Wrong placements on this fact while live feedback was on. */
  misses: number;
  answer: number;
  picked: number;
}
export interface MatchState {
  /** Wrong live attempts per fact. */
  wrong: number[];
  strikes: number;
  /** Facts confirmed correct during live feedback: fact → number. */
  locked: Record<number, number>;
}

export const emptyMatchState = (): MatchState => ({ wrong: Array(MATCH_FACTS).fill(0), strikes: 0, locked: {} });

/** Correct without misses 10, after one miss 7.5, after two 5; wrong or empty 1. */
export function scoreMatch(correct: boolean, misses: number): number {
  return correct ? clampScore(10 - 2.5 * Math.min(2, misses)) : 1;
}

type Clueish = { id: string; v: number; clue: string; kind: string; value: number; item: FactItem | EventItem; difficulty: number };

function clues(ctx: GenContext): Clueish[] {
  const pool = ctx.pool!;
  const facts = pool.eligibleOf("fact", "match", { asOf: ctx.asOf, exclude: ctx.exclude, filter: (f) => !!(f as FactItem).clue });
  const events = pool.eligibleOf("event", "match", { asOf: ctx.asOf, exclude: ctx.exclude });
  return [
    ...facts.map((f) => ({ id: f.id, v: f.v, clue: f.clue as string, kind: f.numberKind ?? f.unit, value: f.value, item: f, difficulty: f.difficulty })),
    ...events.map((e) => ({ id: e.id, v: e.v, clue: e.label, kind: "year", value: e.year, item: e, difficulty: e.difficulty })),
  ];
}

/** The template a clue comes from ("Population of … in 2023", "Pixar's … hits cinemas"). */
function family(c: Clueish): string {
  const tag = (c.item as { tags?: string[] }).tags?.[0];
  return tag ?? c.clue.toLowerCase().replace(/[^a-z ]+/g, " ").split(" ").filter((w) => w.length > 2).slice(0, 2).join(" ");
}

export function buildBoard(rng: Rng, all: Clueish[], hard: boolean, diverse = false): MatchBoard {
  const pool = rng.shuffle(all);
  const chosen: Clueish[] = [];
  const kinds = new Map<string, number>();
  for (const c of pool) {
    if (chosen.some((x) => x.value === c.value || x.clue === c.clue)) continue;
    // five different kinds of fact: never two clues from the same template
    if (diverse && chosen.some((x) => family(x) === family(c))) continue;
    // easy boards mix kinds; hard boards allow many of one kind (all years …)
    if (!hard && (kinds.get(c.kind) ?? 0) >= 2) continue;
    chosen.push(c);
    kinds.set(c.kind, (kinds.get(c.kind) ?? 0) + 1);
    if (chosen.length === MATCH_FACTS) break;
  }
  if (chosen.length < MATCH_FACTS) {
    if (diverse) return buildBoard(rng, all, hard, false);
    throw new Error("content pool too small for match");
  }
  const values = new Set(chosen.map((c) => c.value));
  const decoys: number[] = [];
  for (let i = 0; decoys.length < MATCH_NUMBERS - MATCH_FACTS && i < 200; i++) {
    const like = rng.pick(chosen);
    const sameKind = all.filter((c) => c.kind === like.kind && !values.has(c.value) && !decoys.includes(c.value));
    let v: number | undefined;
    if (sameKind.length) {
      // plausible: a real value of the same kind, close to one on the board when hard
      const sorted = hard ? [...sameKind].sort((a, b) => Math.abs(a.value - like.value) - Math.abs(b.value - like.value)).slice(0, 6) : sameKind;
      v = rng.pick(sorted).value;
    }
    if (v !== undefined && !values.has(v) && !decoys.includes(v)) decoys.push(v);
  }
  const kindOf = new Map<number, string>();
  for (const c of all) if (!kindOf.has(c.value)) kindOf.set(c.value, c.kind);
  for (const c of chosen) kindOf.set(c.value, c.kind);
  const label = (v: number) => (kindOf.get(v) === "year" && Number.isInteger(v) ? String(v) : formatNumber(v, Number.isInteger(v) ? 1 : 0.1));
  const numbers = rng.shuffle([...chosen.map((c) => c.value), ...decoys]).map((value) => ({ value, label: label(value) }));
  return {
    facts: chosen.map((c) => {
      const photo = (subjectPhotos as Record<string, string>)[c.id];
      return photo ? { clue: c.clue, kind: c.kind, photo } : { clue: c.clue, kind: c.kind };
    }),
    numbers,
    solution: chosen.map((c) => numbers.findIndex((n) => n.value === c.value)),
    reveals: chosen.map((c) => reveal(c.item)),
  };
}

function gen(rng: Rng, ctx: GenContext): MatchChallenge[] {
  const hard = ctx.daily ? false : ctx.level === "hard";
  const board = buildBoard(rng, clues(ctx), hard, diverseFrom(ctx));
  return Array.from({ length: MATCH_FACTS }, (_, slot) => ({ slot, board }));
}

export const matchCore: GameCore<MatchChallenge, MatchAnswer, MatchDetail> = {
  id: "match",
  gameVersion: 1,
  content: true,
  bundle: true,
  mixable: false,
  generators: { 1: gen },
  generatorSchedule: [{ version: 1, since: "2026-01-01" }],
  scorers: {
    1: (c, a, meta) => {
      const state = (meta.runState?.match as MatchState | undefined) ?? emptyMatchState();
      const answer = c.board.solution![c.slot] as number;
      const picked = a.assign[c.slot] ?? -1;
      const correct = picked === answer;
      const misses = state.wrong[c.slot] ?? 0;
      return { score: scoreMatch(correct, misses), detail: { correct, misses, answer, picked } };
    },
  },
  scoringSchedule: [{ version: 1, since: "2026-01-01" }],
  parseAnswer(raw, c) {
    if (!isObj(raw) || !Array.isArray(raw.assign) || raw.assign.length !== c.board.facts.length) return null;
    const as = raw.assign as unknown[];
    if (!as.every((x) => Number.isInteger(x) && (x as number) >= -1 && (x as number) < c.board.numbers.length)) return null;
    const used = (as as number[]).filter((x) => x >= 0);
    if (new Set(used).size !== used.length) return null;
    return { assign: as as number[] };
  },
  publicChallenge: (c) => ({ slot: c.slot, board: { facts: c.board.facts, numbers: c.board.numbers.map((n) => ({ label: n.label, value: 0 })) } }),
  contentRefs: (c) => (c.slot === 0 ? (c.board.reveals ?? []).map((r) => r.ref) : []),
  contribute: (_c, _a, d) => ({ sums: { correct: d.correct ? 1 : 0, misses: d.misses }, buckets: [`n:${d.picked}`] }),
};
