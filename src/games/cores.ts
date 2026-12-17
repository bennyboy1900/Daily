/** Server-safe registry of pure game logic (generators, scoring, aggregation). */
import subjectPhotos from "@/content/data/subject-photos.json";
import { themeOfRef } from "@/lib/theme";
import type { ContentPool } from "@/content/pool";
import { createRng } from "@/lib/rng";
import { barsCore } from "./bars/core";
import { colorCore } from "./color/core";
import { differenceCore } from "./difference/core";
import { dotsCore } from "./dots/core";
import { flashCore } from "./flash/core";
import { higherCore } from "./higher/core";
import { countryCore } from "./country/core";
import { flagsCore } from "./flags/core";
import { mysteryCore } from "./mystery/core";
import { rankingsCore } from "./rankings/core";
import { scaleCore } from "./scale/core";
import { versusCore } from "./versus/core";
import { matchCore } from "./match/core";
import { patternCore } from "./pattern/core";
import { percentCore } from "./percent/core";
import { priceCore } from "./price/core";
import { ratioCore } from "./ratio/core";
import { sliceCore } from "./slice/core";
import { speedCore } from "./speed/core";
import { spotCore } from "./spot/core";
import { timeCore } from "./time/core";
import { trendCore } from "./trend/core";
import { whenCore } from "./when/core";
import { whereCore } from "./where/core";
import { leanCore } from "./lean/core";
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
  difference: differenceCore,
  price: priceCore,
  match: matchCore,
  when: whenCore,
  higher: higherCore,
  lean: leanCore,
  country: countryCore,
  flags: flagsCore,
  scale: scaleCore,
  versus: versusCore,
  mystery: mysteryCore,
  rankings: rankingsCore,
  where: whereCore,
  trend: trendCore,
  bars: barsCore,
  slice: sliceCore,
  percent: percentCore,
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
  // v1 mixed the eight original perception games; "difference" (a streak reward) came later.
  if (v === 1) return rng.shuffle(BASIC_IDS.filter((g) => g !== "difference")).slice(0, 5);
  return mixPick(rng);
}

/** Five different mixable games, picked at random from every category. */
function mixPick(rng: ReturnType<typeof createRng>): GameId[] {
  return rng.shuffle(MIXABLE).slice(0, 5);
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

export function randomRounds(gameId: GameId | "mix", seed: string, level: Level, env?: ContentEnv, region?: string): RoundSpec[] {
  const pickRng = createRng(`${seed}:pick`);
  const games = gameId === "mix" ? mixPick(pickRng) : Array<GameId>(5).fill(gameId);
  return games.map((g, slot) => {
    const core = CORES[g];
    const gen = core.generatorSchedule[core.generatorSchedule.length - 1]?.version ?? 1;
    const sv = core.scoringSchedule[core.scoringSchedule.length - 1]?.version ?? 1;
    const set = generate(g, `${seed}:${g}`, { level, pool: env?.pool ?? null, exclude: env?.exclude, continents: region ? [region] : undefined }, gen);
    return { gameId: g, slot, challenge: set[slot], generatorVersion: gen, scoringVersion: sv };
  });
}

export function publicChallenge(gameId: GameId, challenge: unknown): unknown {
  const core = CORES[gameId];
  const pub = core.publicChallenge ? core.publicChallenge(challenge) : challenge;
  // The question's theme (never its answer) picks a fitting background photo.
  // Geography refs name the answer country: only content games get a theme or photo.
  const refs = core.content ? (core.contentRefs?.(challenge) ?? []) : [];
  const theme = refs.length === 1 ? themeOfRef(refs[0]!) : null;
  // …and its subject (film, song, person, mountain) a picture of that very thing.
  const photo = refs.length === 1 ? (subjectPhotos as Record<string, string>)[refs[0]!.split("@")[0]!] : undefined;
  if (!pub || typeof pub !== "object" || (!theme && !photo)) return pub;
  return { ...(pub as object), ...(theme ? { theme } : {}), ...(photo ? { photo } : {}) };
}


/** Content refs used by a set of rounds (for manifests and usage tracking). */
export function roundRefs(rounds: RoundSpec[]): string[] {
  const out = new Set<string>();
  for (const r of rounds) for (const ref of CORES[r.gameId].contentRefs?.(r.challenge) ?? []) out.add(ref);
  return [...out];
}
