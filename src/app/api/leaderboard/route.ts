import { getPlayer } from "@/server/identity";
import { error, isRunId, json } from "@/server/http";
import { allTimeLeaderboard, dailyLeaderboard } from "@/server/leaderboard";
import { getStore } from "@/server/store";
import { isValidDate, utcDate } from "@/lib/daily";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const run = url.searchParams.get("run") ?? "mix";
  if (!isRunId(run)) return error("bad_request", 400);
  const today = utcDate();
  const date = url.searchParams.get("date") ?? today;
  if (!isValidDate(date) || date > today) return error("bad_request", 400);
  const player = await getPlayer(false);
  const store = getStore();
  if (url.searchParams.get("view") === "alltime") return json(await allTimeLeaderboard(store, run, player?.pid ?? null, today));
  return json(await dailyLeaderboard(store, run, date, player?.pid ?? null));
}
