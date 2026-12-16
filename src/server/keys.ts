/** Versioned Redis key layout. Bump the prefix only with a migration plan. */
import type { RunId } from "@/games/types";

/**
 * Namespace isolation: production keeps the original "k1" prefix (no migration),
 * Vercel preview deployments get their own "pv:" namespace so they can never
 * touch production scores or content, and KEY_NAMESPACE overrides both
 * (e.g. "test:" for a separate test environment on the same database).
 */
function prefix(): string {
  const ns = process.env.KEY_NAMESPACE ?? (process.env.VERCEL_ENV === "preview" ? "pv" : "");
  return ns ? `${ns.replace(/:$/, "")}:k1` : "k1";
}
const P = prefix();
export const KEY_PREFIX = P;

export const K = {
  player: (pid: string) => `${P}:player:${pid}`,
  playerDays: (pid: string) => `${P}:player:${pid}:days`,
  /** hash: date → JSON official result. HSETNX makes the official submission unique. */
  playerDaily: (pid: string, run: RunId) => `${P}:player:${pid}:daily:${run}`,
  /** hash: date → best unranked archive replay total. */
  playerReplay: (pid: string, run: RunId) => `${P}:player:${pid}:replay:${run}`,
  /** hash: plays:{run}, best:{run}, sum:{run} for random mode practice. */
  playerPractice: (pid: string) => `${P}:player:${pid}:practice`,
  run: (id: string) => `${P}:run:${id}`,
  runLock: (id: string) => `${P}:run:${id}:lock`,
  activeRun: (date: string, run: RunId, pid: string) => `${P}:active:${date}:${run}:${pid}`,
  roundStats: (date: string, run: RunId, round: number) => `${P}:stats:${date}:${run}:r${round}`,
  /** hash: pid → JSON {a: answer, s: score, t: ms, g: game, cv: content refs id@version}. Raw official answers for medians, curves and admin analysis. */
  answers: (date: string, run: RunId, round: number) => `${P}:ans:${date}:${run}:r${round}`,
  finalStats: (date: string, run: RunId) => `${P}:stats:${date}:${run}:final`,
  leaderboard: (date: string, run: RunId) => `${P}:lb:${date}:${run}`,
  longSum: (run: RunId) => `${P}:lt:${run}:sum`,
  longCount: (run: RunId) => `${P}:lt:${run}:n`,
  longAvg: (run: RunId) => `${P}:lt:${run}:avg`,
  rate: (bucket: string, id: string, window: number) => `${P}:rl:${bucket}:${id}:${window}`,

  /* ---- content & dailies ---- */
  /** JSON manifest: the frozen rounds of one daily. Never rewritten once published. */
  manifest: (date: string, run: RunId) => `${P}:manifest:${date}:${run}`,
  /** hash: content id → last date it was used in a daily of this game. */
  contentUsed: (game: string) => `${P}:content:used:${game}`,
  /** hash: content id → JSON of the latest version (admin edits and imports). */
  contentHead: () => `${P}:content:head`,
  /** hash: version → JSON. Every version ever saved, so old dailies stay explainable. */
  contentVersions: (id: string) => `${P}:content:v:${id}`,
  /** hash: import id → JSON log entry. */
  imports: () => `${P}:content:imports`,
  /** string: bumps whenever content changes, to invalidate per-instance caches. */
  contentRev: () => `${P}:content:rev`,

  /* ---- analytics (pseudonymous, aggregated) ---- */
  /** hash of counters for one UTC day. */
  anDay: (date: string) => `${P}:an:day:${date}`,
  /** set: player ids active on a day. */
  anActive: (date: string) => `${P}:an:active:${date}`,
  /** hash: pid → first day seen. */
  anFirstSeen: () => `${P}:an:first`,

  /* ---- admin ---- */
  adminSession: (id: string) => `${P}:admin:session:${id}`,
  adminSettings: () => `${P}:admin:settings`,
  /** Player suggestions and feedback: id → JSON. */
  feedback: () => `${P}:feedback`,
};

export const TTL = {
  run: 60 * 60 * 24 * 3,
  activeRun: 60 * 60 * 24 * 3,
  lock: 5000,
  /** Analytics and raw answers are kept ~13 months, then expire on their own. */
  analytics: 60 * 60 * 24 * 400,
  adminSession: 60 * 60 * 12,
};
