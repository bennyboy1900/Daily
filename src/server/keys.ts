/** Versioned Redis key layout. Bump the prefix only with a migration plan. */
import type { RunId } from "@/games/types";

const P = "k1";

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
  finalStats: (date: string, run: RunId) => `${P}:stats:${date}:${run}:final`,
  leaderboard: (date: string, run: RunId) => `${P}:lb:${date}:${run}`,
  longSum: (run: RunId) => `${P}:lt:${run}:sum`,
  longCount: (run: RunId) => `${P}:lt:${run}:n`,
  longAvg: (run: RunId) => `${P}:lt:${run}:avg`,
  rate: (bucket: string, id: string, window: number) => `${P}:rl:${bucket}:${id}:${window}`,
};

export const TTL = {
  run: 60 * 60 * 24 * 3,
  activeRun: 60 * 60 * 24 * 3,
  lock: 5000,
};
