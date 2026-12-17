/** Rounds of one pinned generator version for a date, as the daily of that version would have been. */
import { CORES, dailySeed } from "@/games/cores";
import type { GameId } from "@/games/types";
import { createRng } from "@/lib/rng";

export function legacyRounds(game: GameId, version: number, date: string): { challenge: unknown }[] {
  const g = CORES[game].generators[version]!;
  return g(createRng(dailySeed(date, game, version)), { level: "normal", daily: true, asOf: date }).map((challenge) => ({ challenge }));
}
