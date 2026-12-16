/**
 * Privacy-friendly product analytics: per-day counters and a per-day set of
 * pseudonymous player ids. No IPs, user agents, locations or fingerprints are
 * stored. A "player" is a browser cookie, not a verified person.
 *
 * Counter fields in k1:an:day:{date}:
 *   start:{mode}:{run}        runs started
 *   reach:{mode}:{run}:{i}    runs that submitted round i (abandonment by round)
 *   done:{mode}:{run}         runs finished
 *   dur:{mode}:{run}          summed run duration in ms (start → last answer)
 *   tot:{mode}:{run}          summed final totals
 *   sb:{mode}:{run}:{b}       final totals in 5-point buckets (b = 0..9)
 *   new                       player ids seen for the first time
 */
import type { RunId, RunMode } from "@/games/types";
import { utcDate } from "@/lib/daily";
import { K, TTL } from "./keys";
import type { BatchOp, Store } from "./store";

const day = (now: number) => utcDate(now);

export async function trackStart(store: Store, pid: string, run: RunId, mode: RunMode, now = Date.now()): Promise<void> {
  const d = day(now);
  const ops: BatchOp[] = [
    { op: "hincrby", key: K.anDay(d), field: `start:${mode}:${run}`, by: 1 },
    { op: "sadd", key: K.anActive(d), member: pid },
    { op: "expire", key: K.anDay(d), seconds: TTL.analytics },
    { op: "expire", key: K.anActive(d), seconds: TTL.analytics },
  ];
  if (await store.hsetnx(K.anFirstSeen(), pid, d)) ops.push({ op: "hincrby", key: K.anDay(d), field: "new", by: 1 });
  await store.batch(ops);
}

export function roundOps(run: RunId, mode: RunMode, round: number, now = Date.now()): BatchOp[] {
  return [{ op: "hincrby", key: K.anDay(day(now)), field: `reach:${mode}:${run}:${round}`, by: 1 }];
}

export function finishOps(run: RunId, mode: RunMode, total: number, durationMs: number, now = Date.now()): BatchOp[] {
  const k = K.anDay(day(now));
  return [
    { op: "hincrby", key: k, field: `done:${mode}:${run}`, by: 1 },
    { op: "hincrby", key: k, field: `dur:${mode}:${run}`, by: Math.max(0, Math.min(Math.round(durationMs), 3_600_000)) },
    { op: "hincrbyfloat", key: k, field: `tot:${mode}:${run}`, by: total },
    { op: "hincrby", key: k, field: `sb:${mode}:${run}:${Math.min(9, Math.floor(total / 5))}`, by: 1 },
  ];
}
