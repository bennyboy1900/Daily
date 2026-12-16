/** Server-safe registry of pure game logic (generators, scoring, aggregation). */
import type { ContentPool } from "@/content/pool";
import { createRng } from "@/lib/rng";
import { auctionCore } from "./auction/core";
import { barsCore } from "./bars/core";
import { colorCore } from "./color/core";
import { dotsCore } from "./dots/core";
import { flashCore } from "./flash/core";
import { higherCore } from "./higher/core";
import { matchCore } from "./match/core";
import { orderCore } from "./order/core";
import { patternCore } from "./pattern/core";
import { percentCore } from "./percent/core";
import { priceCore } from "./price/core";
import { pyramidCore } from "./pyramid/core";
import { rangeCore } from "./range/core";
import { ratioCore } from "./ratio/core";
import { sliceCore } from "./slice/core";
import { speedCore } from "./speed/core";
import { spotCore } from "./spot/core";
import { timeCore } from "./time/core";
import { trendCore } from "./trend/core";
import { whenCore } from "./when/core";
import { BASIC_IDS, DATA_IDS, GAME_IDS, TRIVIA_IDS, versionFor, type AnyGameCore, type GameId, type GenContext, type Level } from "./types";

export const CORES: Record<GameId, AnyGameCore> = {
  color: colorCore,
  time: timeCore,
  pattern: patternCore,
  dots: dotsCore,
  flash: flashCore,
  spot: spotCore,
  speed: speedCore,
  ratio: ratioCore,
  price: priceCore,
  auction: auctionCore,
  match: matchCore,
  when: whenCore,
  higher: higherCore,
  order: orderCore,
  trend: trendCore,
  bars: barsCore,
  slice: sliceCore,
  percent: percentCore,
  range: rangeCore,
  pyramid: pyramidCore,
};

export const isContentGame = (g: GameId) => !!CORES[g].content;

/** Mix v1 drew from the eight perception games; v2 mixes categories. */
export const MIX_SCHEDULE = [
  { version: 1, since: "2026-01-01" },
  { version: 2, since: "2026-12-17" },
];

export interface RoundSpec {
  gameId: GameId;
  /** Index into that game's five-step difficulty curve. */
  slot: number;
  challenge: unknown;
  generatorVersion: number;
  scoringVersion: number;
}

/** What a content-driven generation needs from the server. */
export interface ContentEnv {
  pool: ContentPool;
  /** Ids to avoid (recently used in dailies, or used elsewhere today). */
  exclude?: ReadonlySet<string>;
  /** Bumped when an admin recomposes an unpublished daily. */
  salt?: number;
}

const salted = (seed: string, env?: ContentEnv) => (env?.salt ? `${seed}:s${env.salt}` : seed);

/** Deterministic seed for a daily: date + game + game version + generator version. */
export function dailySeed(date: string, gameId: GameId, genVersion: number): string {
  return `${date}:${gameId}:g${CORES[gameId].gameVersion}:gen${genVersion}`;
}

function generate(gameId: GameId, seed: string, ctx: GenContext, version: number): unknown[] {
  const core = CORES[gameId];
  const g = core.generators[version];
  if (!g) throw new Error(`missing generator ${gameId}@${version}`);
  if (core.content && !ctx.pool) throw new Error(`${gameId} needs content`);
  return g(createRng(seed), ctx);
}

/**
 * The five rounds of a daily. Perception games are a pure function of the date.
 * Content games also depend on the pool, so the server freezes their result in a
 * manifest the first time it is built (see server/manifest.ts).
 */
export function dailyRounds(date: string, gameId: GameId, env?: ContentEnv): RoundSpec[] {
  const core = CORES[gameId];
  const gen = versionFor(core.generatorSchedule, date);
  const sv = versionFor(core.scoringSchedule, date);
  const set = generate(gameId, salted(dailySeed(date, gameId, gen), env), { level: "normal", daily: true, pool: env?.pool ?? null, exclude: env?.exclude, asOf: date }, gen);
  return set.map((challenge, slot) => ({ gameId, slot, challenge, generatorVersion: gen, scoringVersion: sv }));
}

const MIXABLE = GAME_IDS.filter((g) => CORES[g].mixable !== false);

export function mixGames(date: string): GameId[] {
  const v = versionFor(MIX_SCHEDULE, date);
  const rng = createRng(`${date}:mix:m${v}:pick`);
  if (v === 1) return rng.shuffle(BASIC_IDS).slice(0, 5);
  return mixPick(rng);
}

/** Two perception games, one trivia, one data game and one wildcard, in random order. */
function mixPick(rng: ReturnType<typeof createRng>): GameId[] {
  const basic = rng.shuffle(BASIC_IDS).slice(0, 2) as GameId[];
  const trivia = rng.pick(TRIVIA_IDS.filter((g) => MIXABLE.includes(g)));
  const data = rng.pick(DATA_IDS.filter((g) => MIXABLE.includes(g)));
  const rest = MIXABLE.filter((g) => !basic.includes(g) && g !== trivia && g !== data);
  return rng.shuffle([...basic, trivia, data, rng.pick(rest)]);
}

/** The daily mix: five different games, each with its own seed, difficulty ramping 1 → 5. */
export function mixRounds(date: string, env?: ContentEnv): RoundSpec[] {
  const v = versionFor(MIX_SCHEDULE, date);
  return mixGames(date).map((gameId, slot) => {
    const core = CORES[gameId];
    const gen = versionFor(core.generatorSchedule, date);
    const sv = versionFor(core.scoringSchedule, date);
    const set = generate(gameId, salted(`${date}:mix:m${v}:${gameId}:gen${gen}`, env), { level: "normal", daily: true, pool: env?.pool ?? null, exclude: env?.exclude, asOf: date }, gen);
    return { gameId, slot, challenge: set[slot], generatorVersion: gen, scoringVersion: sv };
  });
}

export function randomRounds(gameId: GameId | "mix", seed: string, level: Level, env?: ContentEnv): RoundSpec[] {
  const pickRng = createRng(`${seed}:pick`);
  const games = gameId === "mix" ? mixPick(pickRng) : Array<GameId>(5).fill(gameId);
  return games.map((g, slot) => {
    const core = CORES[g];
    const gen = core.generatorSchedule[core.generatorSchedule.length - 1]?.version ?? 1;
    const sv = core.scoringSchedule[core.scoringSchedule.length - 1]?.version ?? 1;
    const set = generate(g, `${seed}:${g}`, { level, pool: env?.pool ?? null, exclude: env?.exclude }, gen);
    return { gameId: g, slot, challenge: set[slot], generatorVersion: gen, scoringVersion: sv };
  });
}

export function publicChallenge(gameId: GameId, challenge: unknown): unknown {
  const core = CORES[gameId];
  return core.publicChallenge ? core.publicChallenge(challenge) : challenge;
}

/** Content refs used by a set of rounds (for manifests and usage tracking). */
export function roundRefs(rounds: RoundSpec[]): string[] {
  const out = new Set<string>();
  for (const r of rounds) for (const ref of CORES[r.gameId].contentRefs?.(r.challenge) ?? []) out.add(ref);
  return [...out];
}
