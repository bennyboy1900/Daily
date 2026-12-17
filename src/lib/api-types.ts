/** Shapes exchanged between the API routes and the client. */
import type { GameId, Level, RunId, RunMode } from "@/games/types";

/**
 * Community thresholds, tuned for a small group of testers:
 * the count is always shown; averages from 3 answers; distributions,
 * medians and curves from 5; percentile ranks ("better than x%") from 10.
 * Below 10 answers the UI labels results as a small sample.
 */
export const MIN_PLAYERS_AVERAGE = 3;
export const MIN_PLAYERS_DISTRIBUTION = 5;
export const MIN_PLAYERS_PERCENTILE = 10;

export interface CommunityRound {
  /** Players (including you) who answered this round. */
  players: number;
  avgScore: number | null;
  /** Share of other players you beat, 0..100. Null until enough players. */
  betterThan: number | null;
  /** Averages of game-specific values (e.g. guess, ms, L/a/b). */
  avg: Record<string, number> | null;
  /** Game-specific histogram / heatmap buckets. Null until enough players. */
  buckets: Record<string, number> | null;
  /** Game-specific statistics from raw answers (medians, curve bands…). Null until enough players. */
  extra: Record<string, unknown> | null;
  /** Fewer than MIN_PLAYERS_PERCENTILE answers: treat as indicative. */
  small: boolean;
  /** Players per score band (10 bands of 1 point, 0–1 … 9–10). Null until enough players. */
  scores?: number[] | null;
}

export interface RoundOutcome<C = unknown, A = unknown, D = unknown> {
  round: number;
  gameId: GameId;
  /** Full challenge, including any answer withheld before submission. */
  challenge: C;
  answer: A;
  score: number;
  detail: D;
  community: CommunityRound | null;
  /** Lost by reloading after the task was shown: no answer, no detail, 0 points. */
  forfeit?: true;
}

export interface FinalSummary {
  total: number;
  scores: number[];
  players: number | null;
  avgTotal: number | null;
  rank: number | null;
  betterThan: number | null;
  personalBest: number | null;
  isPersonalBest: boolean;
  streak: { current: number; longest: number; extendedToday: boolean } | null;
  needsName: boolean;
  /** Archive replays: the original official score, if any. */
  officialTotal: number | null;
  /** Players per total band (10 bands of 5 points). Missing until enough players. */
  totals?: number[] | null;
  /** Everyone's average score per round. Missing until enough players. */
  roundAvgs?: (number | null)[] | null;
}

export interface RunView {
  id: string;
  run: RunId;
  mode: RunMode;
  date: string;
  level: Level;
  games: GameId[];
  /** Index of the round to play now; 5 when finished. */
  current: number;
  /** Public challenge for the current round, or null when finished. */
  challenge: unknown;
  results: RoundOutcome[];
  final: FinalSummary | null;
  ranked: boolean;
  /** Set when resuming just forfeited this round (its task had been shown before a reload). */
  forfeited?: number;
}

export interface AnswerResponse {
  outcome: RoundOutcome;
  /** Board games (match) score all five rounds at once. */
  outcomes?: RoundOutcome[];
  next: { round: number; challenge: unknown } | null;
  final: FinalSummary | null;
}

export interface CheckResponse {
  /** null once live feedback is used up (blind mode). */
  correct: boolean | null;
  strikes: number;
  blind: boolean;
}

export interface DailyRecord {
  total: number;
  scores: number[];
}

export interface MeResponse {
  name: string | null;
  displayName: string;
  today: string;
  streak: { current: number; longest: number; lastDate: string | null };
  /** Today's official results per run. */
  results: Partial<Record<RunId, DailyRecord>>;
  /** Dates in the last 14 days with at least one official completion. */
  activeDays: string[];
  /** Runs this player has finished at least once (official or random). */
  played: RunId[];
  persistent: boolean;
}

export interface LeaderboardEntry {
  rank: number;
  name: string;
  total: number;
  you: boolean;
}

export interface LeaderboardResponse {
  run: RunId;
  view: "daily" | "alltime";
  date: string;
  players: number;
  avgTotal: number | null;
  entries: LeaderboardEntry[];
  you: LeaderboardEntry | null;
  minDailies?: number;
}

export interface ArchiveDay {
  date: string;
  total: number | null;
  replay: number | null;
}

export interface ArchiveOverview {
  month: string;
  /** date → run → scores; days and games without any play are left out. */
  days: Record<string, Partial<Record<RunId, { total: number | null; replay: number | null }>>>;
}

export interface ArchiveIssue {
  date: string;
  /** Runs that had a daily on this date (empty before launch). */
  runs: RunId[];
  /** The five games of that day's mix, in order. */
  mix: GameId[];
  /** Ranked finishers per run; runs without any are left out. */
  players: Partial<Record<RunId, number>>;
}

export interface ArchiveDayDetail {
  date: string;
  total: number | null;
  replay: number | null;
  avgTotal: number | null;
  players: number;
  rank: number | null;
}

export interface StreakStats {
  today: string;
  current: number;
  longest: number;
  /** Every day with at least one official daily, ascending. */
  days: string[];
  /** Official dailies per day (all games and the mix). */
  perDay: Record<string, number>;
  dailiesPlayed: number;
  avgTotal: number | null;
  best: { date: string; run: RunId; total: number } | null;
  favorite: { run: RunId; count: number } | null;
}
