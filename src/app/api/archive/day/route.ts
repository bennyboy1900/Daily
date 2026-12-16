import { getPlayer } from "@/server/identity";
import { error, isRunId, json } from "@/server/http";
import { archiveDay } from "@/server/leaderboard";
import { getStore } from "@/server/store";
import { isValidDate } from "@/lib/daily";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const run = url.searchParams.get("run");
  const date = url.searchParams.get("date") ?? "";
  if (!isRunId(run) || !isValidDate(date)) return error("bad_request", 400);
  const player = await getPlayer(false);
  return json(await archiveDay(getStore(), run, player?.pid ?? "-", date));
}
