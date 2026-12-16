import { RUN_IDS, type RunId } from "@/games/types";
import type { DailyRecord, MeResponse, StreakStats } from "@/lib/api-types";
import { addDays, utcDate } from "@/lib/daily";
import { K } from "./keys";
import { fallbackName } from "./names";
import { effectiveStreak } from "./streak";
import type { Store } from "./store";

export async function getMe(store: Store, pid: string, now = Date.now()): Promise<MeResponse> {
  const today = utcDate(now);
  const [player, days, practice, ...results] = await Promise.all([
    store.hgetall(K.player(pid)),
    store.smembers(K.playerDays(pid)),
    store.hgetall(K.playerPractice(pid)),
    store.hmgetMany(RUN_IDS.map((run) => ({ key: K.playerDaily(pid, run), field: today }))),
  ]);
  const resultMap: Partial<Record<RunId, DailyRecord>> = {};
  (results[0] ?? []).forEach((raw, i) => {
    if (!raw) return;
    const rec = JSON.parse(raw) as DailyRecord;
    resultMap[RUN_IDS[i] as RunId] = { total: rec.total, scores: rec.scores };
  });
  const from = addDays(today, -13);
  const state = { current: Number(player.streak ?? 0), longest: Number(player.longest ?? 0), lastDate: player.lastDate || null };
  return {
    name: player.name || null,
    displayName: player.name || fallbackName(pid),
    today,
    streak: { ...state, current: effectiveStreak(state, today) },
    results: resultMap,
    activeDays: days.filter((d) => d >= from).sort(),
    played: RUN_IDS.filter((run) => player[`best:${run}`] !== undefined || practice[`plays:${run}`] !== undefined || resultMap[run]),
    persistent: store.persistent,
  };
}

export async function setName(store: Store, pid: string, name: string) {
  await store.batch([{ op: "hset", key: K.player(pid), values: { name } }]);
}


/** Everything the streak calendar needs, from the player's own records only. */
export async function getStreakStats(store: Store, pid: string, now = Date.now()): Promise<StreakStats> {
  const today = utcDate(now);
  const [player, days, ...records] = await Promise.all([store.hgetall(K.player(pid)), store.smembers(K.playerDays(pid)), ...RUN_IDS.map((run) => store.hgetall(K.playerDaily(pid, run)))]);
  const perDay: Record<string, number> = {};
  let sum = 0, n = 0;
  let best: StreakStats["best"] = null;
  let favorite: StreakStats["favorite"] = null;
  records.forEach((rec, i) => {
    const run = RUN_IDS[i] as RunId;
    const entries = Object.entries(rec);
    if (entries.length && (!favorite || entries.length > favorite.count)) favorite = { run, count: entries.length };
    for (const [date, raw] of entries) {
      const total = (JSON.parse(raw) as DailyRecord).total;
      perDay[date] = (perDay[date] ?? 0) + 1;
      sum += total;
      n++;
      if (!best || total > best.total) best = { date, run, total };
    }
  });
  const state = { current: Number(player.streak ?? 0), longest: Number(player.longest ?? 0), lastDate: player.lastDate || null };
  return {
    today,
    current: effectiveStreak(state, today),
    longest: state.longest,
    days: days.sort(),
    perDay,
    dailiesPlayed: n,
    avgTotal: n ? Math.round((sum / n) * 100) / 100 : null,
    best,
    favorite,
  };
}
