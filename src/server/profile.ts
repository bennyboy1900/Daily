import { RUN_IDS, type RunId } from "@/games/types";
import type { DailyRecord, MeResponse } from "@/lib/api-types";
import { addDays, utcDate } from "@/lib/daily";
import { K } from "./keys";
import { fallbackName } from "./names";
import { effectiveStreak } from "./streak";
import type { Store } from "./store";

export async function getMe(store: Store, pid: string, now = Date.now()): Promise<MeResponse> {
  const today = utcDate(now);
  const [player, days, ...results] = await Promise.all([
    store.hgetall(K.player(pid)),
    store.smembers(K.playerDays(pid)),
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
    persistent: store.persistent,
  };
}

export async function setName(store: Store, pid: string, name: string) {
  await store.batch([{ op: "hset", key: K.player(pid), values: { name } }]);
}
