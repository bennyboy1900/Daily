import type { CountryCard } from "../geo/common";

/**
 * v1 (until 2026-12-15): ten option cards, one guess, the client says how many clues it used.
 * v2: type any country; every wrong guess (checked live on the server) uncovers the next clue.
 */
export type MysteryChallenge = MysteryV1 | MysteryV2;
export interface MysteryV1 {
  v?: 1;
  /** Five clues, vaguest first. */
  clues: string[];
  /** 10 option cards, one is the answer. */
  options: CountryCard[];
  answer?: { index: number };
}
export interface MysteryV2 {
  v: 2;
  /** Vaguest first. The public challenge carries only the first one. */
  clues: string[];
  /** Number of clues (= guesses) in the round. */
  total: number;
  answer?: CountryCard;
}
export type MysteryAnswer = { index: number; clues: number } | { guesses: string[] };
export interface MysteryDetail {
  correct: boolean;
  /** v1: index of the answer among the options. */
  index: number;
  clues: number;
  /** v2: the answer, and every guess in order. */
  target?: CountryCard;
  guesses?: CountryCard[];
}

/** Live result of one v2 guess. */
export interface MysteryGuessResponse {
  correct: boolean;
  /** Guesses so far, oldest first. */
  guesses: CountryCard[];
  /** Clues uncovered so far (the next one arrives with each wrong guess). */
  clues: string[];
  /** No guesses left or solved: submit now. */
  done: boolean;
}

export const isV2 = (c: MysteryChallenge): c is MysteryV2 => c.v === 2;
