import type { Rng } from "@/lib/rng";

export const GAME_IDS = ["color", "time", "pattern", "dots", "flash", "spot", "speed", "ratio"] as const;
export type GameId = (typeof GAME_IDS)[number];
/** A "run" is something you can play five rounds of: a game, or the daily mix. */
export type RunId = GameId | "mix";
export const RUN_IDS: readonly RunId[] = [...GAME_IDS, "mix"];

export type Category = "basic" | "geography" | "trivia";
export type Level = "easy" | "normal" | "hard";
export type RunMode = "daily" | "random" | "archive";

export interface GenContext {
  level: Level;
}

/** What one answer adds to the community aggregates of a round. */
export interface StatContribution {
  /** Values summed per round (averages = sum / count). */
  sums?: Record<string, number>;
  /** Histogram / heatmap bucket keys incremented by one. */
  buckets?: string[];
}

export interface ScoreResult<D> {
  score: number;
  detail: D;
}

export interface ScoreMeta {
  /** Milliseconds the server observed between issuing and receiving this round. */
  serverElapsedMs: number;
}

/**
 * Pure, isomorphic game logic. Runs on the server for official scoring
 * and may be imported on the client for previews and demos.
 */
export interface GameCore<C = unknown, A = unknown, D = unknown> {
  id: GameId;
  /** Bumped when rules change in a way that makes old dailies incomparable. */
  gameVersion: number;
  /** Generator implementations by version. Never edit a published version — add a new one. */
  generators: Record<number, (rng: Rng, ctx: GenContext) => C[]>;
  /** Which generator version produces dailies from a given date on. Sorted ascending. */
  generatorSchedule: { version: number; since: string }[];
  scorers: Record<number, (challenge: C, answer: A, meta: ScoreMeta) => ScoreResult<D>>;
  scoringSchedule: { version: number; since: string }[];
  /** Validates untrusted client input. Returns null when invalid. */
  parseAnswer(raw: unknown, challenge: C): A | null;
  /** Strips data the client does not need to play (e.g. exact solutions). */
  publicChallenge?(challenge: C): unknown;
  contribute(challenge: C, answer: A, detail: D): StatContribution;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyGameCore = GameCore<any, any, any>;

export function versionFor(schedule: { version: number; since: string }[], date: string): number {
  let v = schedule[0]?.version ?? 1;
  for (const s of schedule) if (date >= s.since) v = s.version;
  return v;
}

/* ---------- small validation helpers ---------- */
export function isObj(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}
export function num(x: unknown, min: number, max: number): number | null {
  return typeof x === "number" && Number.isFinite(x) && x >= min && x <= max ? x : null;
}
export function int(x: unknown, min: number, max: number): number | null {
  const n = num(x, min, max);
  return n !== null && Number.isInteger(n) ? n : null;
}
