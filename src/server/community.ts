import { CORES } from "@/games/cores";
import type { GameId, RawAnswer, RunId } from "@/games/types";
import { MIN_PLAYERS_AVERAGE, MIN_PLAYERS_DISTRIBUTION, MIN_PLAYERS_PERCENTILE, type CommunityRound } from "@/lib/api-types";
import { round2 } from "@/lib/scoring";
import { K, TTL } from "./keys";
import type { BatchOp, Store } from "./store";

/** Score histogram bucket (0.25 wide) used for round percentiles. */
export const scoreBucket = (score: number) => Math.max(0, Math.min(39, Math.floor(score * 4)));

/** Raw answers are read back for medians/curves only up to this many players; above it aggregates suffice. */
export const RAW_LIMIT = 3000;

/**
 * Incremental aggregate ops for one official answer, plus the raw answer itself
 * (keyed by player id, so a player can only ever appear once per round).
 */
export function roundStatOps(
  date: string, run: RunId, round: number, gameId: GameId, challenge: unknown, answer: unknown, detail: unknown, score: number, pid: string, now: number,
): BatchOp[] {
  const key = K.roundStats(date, run, round);
  const c = CORES[gameId].contribute(challenge, answer, detail);
  const ops: BatchOp[] = [
    { op: "hincrby", key, field: "n", by: 1 },
    { op: "hincrbyfloat", key, field: "score", by: score },
    { op: "hincrby", key, field: `sh:${scoreBucket(score)}`, by: 1 },
    { op: "hset", key: K.answers(date, run, round), values: { [pid]: JSON.stringify({ a: answer, s: score, t: now, g: gameId, cv: CORES[gameId].contentRefs?.(challenge) ?? [] }) } },
    { op: "expire", key: K.answers(date, run, round), seconds: TTL.analytics },
  ];
  for (const [f, v] of Object.entries(c.sums ?? {})) ops.push({ op: "hincrbyfloat", key, field: `s:${f}`, by: v });
  for (const b of c.buckets ?? []) ops.push({ op: "hincrby", key, field: `b:${b}`, by: 1 });
  return ops;
}

export function readCommunity(hash: Record<string, string>, myScore: number): CommunityRound | null {
  const players = Number(hash.n ?? 0);
  if (!players) return null;
  const enoughAvg = players >= MIN_PLAYERS_AVERAGE;
  const enoughDist = players >= MIN_PLAYERS_DISTRIBUTION;
  const enoughRank = players >= MIN_PLAYERS_PERCENTILE;
  const avg: Record<string, number> = {};
  const buckets: Record<string, number> = {};
  let below = 0, same = 0;
  const scores = Array<number>(10).fill(0);
  const mine = scoreBucket(myScore);
  for (const [k, v] of Object.entries(hash)) {
    if (k.startsWith("s:")) avg[k.slice(2)] = Number(v) / players;
    else if (k.startsWith("b:")) buckets[k.slice(2)] = Number(v);
    else if (k.startsWith("sh:")) {
      const b = Number(k.slice(3));
      scores[Math.min(9, Math.floor(b / 4))]! += Number(v);
      if (b < mine) below += Number(v);
      else if (b === mine) same += Number(v);
    }
  }
  const others = players - 1;
  // Others in my bucket (excluding me) count half: a fair estimate inside a 0.25-wide bucket.
  const betterThan = enoughRank && others > 0 ? Math.round((100 * (below + Math.max(0, same - 1) / 2)) / others) : null;
  return {
    players,
    avgScore: enoughAvg ? round2(Number(hash.score ?? 0) / players) : null,
    betterThan,
    avg: enoughAvg ? avg : null,
    buckets: enoughDist ? buckets : null,
    extra: null,
    small: !enoughRank,
    scores: enoughDist ? scores : null,
  };
}

export async function rawAnswers(store: Store, date: string, run: RunId, round: number): Promise<RawAnswer[]> {
  const h = await store.hgetall(K.answers(date, run, round));
  return Object.values(h).map((v) => JSON.parse(v) as RawAnswer);
}

export async function getRoundCommunity(store: Store, date: string, run: RunId, round: number, myScore: number, gameId?: GameId, challenge?: unknown) {
  const c = readCommunity(await store.hgetall(K.roundStats(date, run, round)), myScore);
  if (!c || !gameId || c.players < MIN_PLAYERS_DISTRIBUTION || c.players > RAW_LIMIT) return c;
  const core = CORES[gameId];
  if (!core.community) return c;
  c.extra = core.community(challenge, await rawAnswers(store, date, run, round));
  return c;
}
