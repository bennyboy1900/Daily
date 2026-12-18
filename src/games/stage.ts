import { createContext } from "react";
import type { LeanDetail } from "./lean/core";
import type { GameId } from "./types";

/**
 * Games whose Result is a full stage: it repeats the play layout (question, main object at
 * the same size and place) and adds the truth to it. The round result then renders only a
 * compact score bar under it instead of its own big score header.
 */
export const STAGE_GAMES: ReadonlySet<GameId> = new Set<GameId>(["slice", "price", "match", "country", "difference", "lean", "where"]);

/**
 * Set by the final recap when it shows a past round's Result in a small box: stage
 * Results cap their main object to this size (px) instead of filling the panel.
 */
export const RecapSize = createContext<number | null>(null);

/**
 * Games whose rounds read better on their own scale: lean shows "+28 / 100" (its raw points)
 * where the hub keeps 2.8 / 10. Totals stay /50 everywhere.
 */
export const ROUND_SCALE: Partial<Record<GameId, { factor: number; max: number; decimals: number; plus?: boolean }>> = {
  lean: { factor: 10, max: 100, decimals: 0, plus: true },
};
/** A round's score as its game shows it, e.g. "28" for lean, "7.4" elsewhere. */
export function roundScoreText(game: GameId, score: number, decimals = 1): string {
  const s = ROUND_SCALE[game];
  return s ? (score * s.factor).toFixed(s.decimals) : score.toFixed(decimals);
}

/**
 * Rounds that tell a running story instead of a score: lean's bank. `text` is the change
 * ("+40", "−30"), `bank` what it is now, `cap` how much of it counts, `q` a 0..10 quality
 * for colours and feedback (share of the bank on the right answer).
 */
export interface BankView {
  text: string;
  delta: number;
  bank: number;
  before: number;
  cap: number;
  q: number;
  allIn: boolean;
}
export function bankView(game: GameId, detail: unknown): BankView | null {
  if (game !== "lean") return null;
  const d = detail as LeanDetail | null;
  if (!d || typeof d.after !== "number" || typeof d.bank !== "number") return null;
  const delta = d.after - d.bank;
  return { text: `${delta >= 0 ? "+" : "−"}${Math.abs(delta)}`, delta, bank: d.after, before: d.bank, cap: d.cap ?? 2500, q: d.points / 10, allIn: !!d.allIn && d.points === 100 };
}
