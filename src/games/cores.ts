/** Server-safe registry of pure game logic (generators, scoring, aggregation). */
import { createRng } from "@/lib/rng";
import { colorCore } from "./color/core";
import { dotsCore } from "./dots/core";
import { flashCore } from "./flash/core";
import { patternCore } from "./pattern/core";
import { ratioCore } from "./ratio/core";
import { speedCore } from "./speed/core";
import { spotCore } from "./spot/core";
import { timeCore } from "./time/core";
import { GAME_IDS, versionFor, type AnyGameCore, type GameId, type Level } from "./types";

export const CORES: Record<GameId, AnyGameCore> = {
  color: colorCore,
  time: timeCore,
  pattern: patternCore,
  dots: dotsCore,
  flash: flashCore,
  spot: spotCore,
  speed: speedCore,
  ratio: ratioCore,
};

export const MIX_VERSION = 1;

export interface RoundSpec {
  gameId: GameId;
  /** Index into that game's five-step difficulty curve. */
  slot: number;
  challenge: unknown;
  generatorVersion: number;
  scoringVersion: number;
}

/** Deterministic seed for a daily: date + game + game version + generator version. */
export function dailySeed(date: string, gameId: GameId, genVersion: number): string {
  return `${date}:${gameId}:g${CORES[gameId].gameVersion}:gen${genVersion}`;
}

export function dailyRounds(date: string, gameId: GameId): RoundSpec[] {
  const core = CORES[gameId];
  const gen = versionFor(core.generatorSchedule, date);
  const sv = versionFor(core.scoringSchedule, date);
  const generate = core.generators[gen];
  if (!generate) throw new Error(`missing generator ${gameId}@${gen}`);
  const set = generate(createRng(dailySeed(date, gameId, gen)), { level: "normal" });
  return set.map((challenge, slot) => ({ gameId, slot, challenge, generatorVersion: gen, scoringVersion: sv }));
}

export function mixGames(date: string): GameId[] {
  const rng = createRng(`${date}:mix:m${MIX_VERSION}:pick`);
  return rng.shuffle(GAME_IDS).slice(0, 5);
}

/** The daily mix: five different games, each with its own seed, difficulty ramping 1 → 5. */
export function mixRounds(date: string): RoundSpec[] {
  return mixGames(date).map((gameId, slot) => {
    const core = CORES[gameId];
    const gen = versionFor(core.generatorSchedule, date);
    const sv = versionFor(core.scoringSchedule, date);
    const set = (core.generators[gen] as NonNullable<(typeof core.generators)[number]>)(
      createRng(`${date}:mix:m${MIX_VERSION}:${gameId}:gen${gen}`),
      { level: "normal" },
    );
    return { gameId, slot, challenge: set[slot], generatorVersion: gen, scoringVersion: sv };
  });
}

export function randomRounds(gameId: GameId | "mix", seed: string, level: Level): RoundSpec[] {
  const pickRng = createRng(`${seed}:pick`);
  const games = gameId === "mix" ? pickRng.shuffle(GAME_IDS).slice(0, 5) : Array<GameId>(5).fill(gameId);
  return games.map((g, slot) => {
    const core = CORES[g];
    const gen = core.generatorSchedule[core.generatorSchedule.length - 1]?.version ?? 1;
    const sv = core.scoringSchedule[core.scoringSchedule.length - 1]?.version ?? 1;
    const set = (core.generators[gen] as NonNullable<(typeof core.generators)[number]>)(createRng(`${seed}:${g}`), { level });
    return { gameId: g, slot, challenge: set[slot], generatorVersion: gen, scoringVersion: sv };
  });
}

export function publicChallenge(gameId: GameId, challenge: unknown): unknown {
  const core = CORES[gameId];
  return core.publicChallenge ? core.publicChallenge(challenge) : challenge;
}
