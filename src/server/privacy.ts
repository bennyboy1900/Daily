/**
 * "Delete my data": removes everything tied to a pseudonymous player id.
 *
 * Removed: profile and name, daily results, replays, practice stats, leaderboard
 * entries (daily and all-time), raw answers, activity markers and the first-seen
 * record. Kept: anonymous aggregate counters (sums and histograms without ids),
 * which cannot be traced back to anyone.
 */
import { RUN_IDS, type RunId } from "@/games/types";
import { feedbackFingerprint, listFeedback } from "./feedback";
import { K } from "./keys";
import type { BatchOp, Store } from "./store";

export async function deletePlayerData(store: Store, pid: string): Promise<{ days: number }> {
  const days = await store.smembers(K.playerDays(pid));
  const perRun = await store.hgetallMany(RUN_IDS.map((r) => K.playerDaily(pid, r)));
  const replays = await store.hgetallMany(RUN_IDS.map((r) => K.playerReplay(pid, r)));
  const ops: BatchOp[] = [];
  const dates = new Set<string>(days);
  RUN_IDS.forEach((run: RunId, i) => {
    const played = new Set([...Object.keys(perRun[i] ?? {}), ...Object.keys(replays[i] ?? {})]);
    for (const date of played) {
      dates.add(date);
      ops.push({ op: "zrem", key: K.leaderboard(date, run), member: pid });
      for (let r = 0; r < 5; r++) ops.push({ op: "hdel", key: K.answers(date, run, r), fields: [pid] });
    }
    ops.push({ op: "zrem", key: K.longAvg(run), member: pid });
    ops.push({ op: "hdel", key: K.longSum(run), fields: [pid] });
    ops.push({ op: "hdel", key: K.longCount(run), fields: [pid] });
    ops.push({ op: "del", key: K.playerDaily(pid, run) });
    ops.push({ op: "del", key: K.playerReplay(pid, run) });
  });
  for (const d of dates) ops.push({ op: "srem", key: K.anActive(d), member: pid });
  ops.push({ op: "hdel", key: K.anFirstSeen(), fields: [pid] });
  ops.push({ op: "del", key: K.player(pid) }, { op: "del", key: K.playerDays(pid) }, { op: "del", key: K.playerPractice(pid) });
  // Feedback this player sent is found through its one-way hash.
  const mine = (await listFeedback(store)).filter((f) => f.from === feedbackFingerprint(pid)).map((f) => f.id);
  if (mine.length) ops.push({ op: "hdel", key: K.feedback(), fields: mine });
  for (let i = 0; i < ops.length; i += 200) await store.batch(ops.slice(i, i + 200));
  return { days: dates.size };
}
