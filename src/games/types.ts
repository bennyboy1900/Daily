import type { ContentPool } from "@/content/pool";
import type { Rng } from "@/lib/rng";

export const BASIC_IDS = ["color", "time", "pattern", "dots", "flash", "spot", "speed", "ratio", "difference"] as const;
export const TRIVIA_IDS = ["price", "match", "when", "higher", "lean"] as const;
export const DATA_IDS = ["trend", "bars", "slice", "percent"] as const;
export const GEO_IDS = ["country", "flags", "scale", "versus", "mystery", "rankings", "where"] as const;
/** Games that were retired; content that still names them is remapped or ignored. */
export const RETIRED_GAMES: Readonly<Record<string, string | null>> = { auction: "price", range: null, order: null, pyramid: null };
export const GAME_IDS = [...BASIC_IDS, ...TRIVIA_IDS, ...DATA_IDS, ...GEO_IDS] as const;
export type GameId = (typeof GAME_IDS)[number];
/** Maps a stored games list onto live games: retired ids are remapped or dropped, unknown ids dropped. */
export function liveGames(games: readonly string[]): GameId[] {
  const out: GameId[] = [];
  for (const raw of games) {
    const g = raw in RETIRED_GAMES ? RETIRED_GAMES[raw] : raw;
    if (g && (GAME_IDS as readonly string[]).includes(g) && !out.includes(g as GameId)) out.push(g as GameId);
  }
  return out;
}
/** A "run" is something you can play five rounds of: a game, or the daily mix. */
export type RunId = GameId | "mix";
export const RUN_IDS: readonly RunId[] = [...GAME_IDS, "mix"];

export type Category = "basic" | "trivia" | "data" | "geography";
export type Level = "easy" | "normal" | "hard";
export type RunMode = "daily" | "random" | "archive";

export interface GenContext {
  level: Level;
  /** Official dailies use a fixed difficulty ramp; random mode uses `level`. */
  daily?: boolean;
  /** Content for knowledge games (null for the perception games). */
  pool?: ContentPool | null;
  /** Content ids to avoid. */
  exclude?: ReadonlySet<string>;
  /** Only content added up to this date (dailies). */
  asOf?: string;
  /** Geography random mode: only countries on these continents. */
  continents?: readonly string[];
  /** Lab/testing only: force one round variant for every round. */
  variant?: string;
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
  /** Server-side state of a run (e.g. match strikes); never taken from the client. */
  runState?: Record<string, unknown>;
  /** The run this round belongs to, and the rounds already scored in it (lean's bank). */
  run?: RunId;
  previous?: readonly { gameId: GameId; detail?: unknown }[];
}

/** One stored official answer, used for medians, curves and admin analysis. */
export interface RawAnswer<A = unknown> {
  a: A;
  s: number;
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
  /** Knowledge games draw their rounds from the content pool. */
  content?: boolean;
  /** One board covers all five rounds (match): answered and scored at once. */
  bundle?: boolean;
  /** Content refs ("id@v") a challenge was built from, for manifests and usage stats. */
  contentRefs?(challenge: C): string[];
  /** Richer community stats from raw answers (medians, curves, coverage). Only called with enough players. */
  community?(challenge: C, answers: RawAnswer<A>[]): Record<string, unknown>;
  /** Whether this game can appear in the daily mix (complex boards may opt out). */
  mixable?: boolean;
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
