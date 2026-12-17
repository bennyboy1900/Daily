import { createContext } from "react";
import type { GameId } from "./types";

/**
 * Games whose Result is a full stage: it repeats the play layout (question, main object at
 * the same size and place) and adds the truth to it. The round result then renders only a
 * compact score bar under it instead of its own big score header.
 */
export const STAGE_GAMES: ReadonlySet<GameId> = new Set<GameId>(["slice", "price", "match", "country", "difference"]);

/**
 * Set by the final recap when it shows a past round's Result in a small box: stage
 * Results cap their main object to this size (px) instead of filling the panel.
 */
export const RecapSize = createContext<number | null>(null);
