import { getPlayer } from "@/server/identity";
import { error, isRunId, json } from "@/server/http";
import { archiveMonth, archiveMonthAll } from "@/server/leaderboard";
import { getStore } from "@/server/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const run = url.searchParams.get("run");
  const month = url.searchParams.get("month") ?? "";
  if ((run !== "all" && !isRunId(run)) || !/^\d{4}-\d{2}$/.test(month)) return error("bad_request", 400);
  const player = await getPlayer(false);
  if (run === "all") return json(player ? await archiveMonthAll(getStore(), player.pid, month) : { month, days: {} });
  if (!player) return json({ days: [] });
  return json({ days: await archiveMonth(getStore(), run, player.pid, month) });
}
