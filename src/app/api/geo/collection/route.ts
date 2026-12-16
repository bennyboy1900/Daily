import { countryOfDay } from "@/games/country/core";
import { CORE } from "@/games/geo/data";
import { getPlayer } from "@/server/identity";
import { json } from "@/server/http";
import { K } from "@/server/keys";
import { getStore } from "@/server/store";

export const dynamic = "force-dynamic";

export interface CollectionEntry {
  cc: string;
  /** ISO numeric code, as Natural Earth / world-atlas ids. */
  num: string;
  name: string;
  date: string;
  total: number;
}

/**
 * The player's Country Collection: every country of a country daily they finished,
 * as the daily or later from the archive. Derived from their own results only.
 */
export async function GET() {
  const player = await getPlayer(false);
  const of = CORE.length;
  if (!player) return json({ countries: [], of });
  const store = getStore();
  const [daily, replay] = await Promise.all([store.hgetall(K.playerDaily(player.pid, "country")), store.hgetall(K.playerReplay(player.pid, "country"))]);
  const byCc = new Map<string, CollectionEntry>();
  for (const [date, raw] of [...Object.entries(daily), ...Object.entries(replay)]) {
    let total = 0;
    try {
      const v = JSON.parse(raw) as { total?: number } | number;
      total = typeof v === "number" ? v : (v.total ?? 0);
    } catch {
      total = Number(raw) || 0;
    }
    const c = countryOfDay(date);
    const prev = byCc.get(c.id);
    if (!prev || total > prev.total) byCc.set(c.id, { cc: c.id, num: c.num, name: c.name, date, total });
  }
  return json({ countries: [...byCc.values()].sort((a, b) => a.date.localeCompare(b.date)), of });
}
