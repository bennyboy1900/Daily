import { CORES } from "@/games/cores";
import type { GameId, RunId } from "@/games/types";
import { MIN_PLAYERS_AVERAGE, MIN_PLAYERS_DISTRIBUTION, type CommunityRound } from "@/lib/api-types";
import { round2 } from "@/lib/scoring";
import { K } from "./keys";
import type { BatchOp, Store } from "./store";

/** Score histogram bucket (0.25 wide) used for round percentiles. */
export const scoreBucket = (score: number) => Math.min(39, Math.floor(score * 4));

/** Incremental aggregate ops for one official answer. Never reads raw answers back. */
export function roundStatOps(
  date: string, run: RunId, round: number, gameId: GameId, challenge: unknown, answer: unknown, detail: unknown, score: number,
): BatchOp[] {
  const key = K.roundStats(date, run, round);
  const c = CORES[gameId].contribute(challenge, answer, detail);
  const ops: BatchOp[] = [
    { op: "hincrby", key, field: "n", by: 1 },
    { op: "hincrbyfloat", key, field: "score", by: score },
    { op: "hincrby", key, field: `sh:${scoreBucket(score)}`, by: 1 },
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
  const avg: Record<string, number> = {};
  const buckets: Record<string, number> = {};
  let below = 0, same = 0;
  const mine = scoreBucket(myScore);
  for (const [k, v] of Object.entries(hash)) {
    if (k.startsWith("s:")) avg[k.slice(2)] = Number(v) / players;
    else if (k.startsWith("b:")) buckets[k.slice(2)] = Number(v);
    else if (k.startsWith("sh:")) {
      const b = Number(k.slice(3));
      if (b < mine) below += Number(v);
      else if (b === mine) same += Number(v);
    }
  }
  const others = players - 1;
  // Others in my bucket (excluding me) count half: a fair estimate inside a 0.25-wide bucket.
  const betterThan = enoughDist && others > 0 ? Math.round((100 * (below + Math.max(0, same - 1) / 2)) / others) : null;
  return {
    players,
    avgScore: enoughAvg ? round2(Number(hash.score ?? 0) / players) : null,
    betterThan,
    avg: enoughAvg ? avg : null,
    buckets: enoughDist ? buckets : null,
  };
}

export async function getRoundCommunity(store: Store, date: string, run: RunId, round: number, myScore: number) {
  return readCommunity(await store.hgetall(K.roundStats(date, run, round)), myScore);
}
