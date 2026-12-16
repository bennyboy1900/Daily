import { error, json } from "@/server/http";
import { archiveIssue } from "@/server/leaderboard";
import { getStore } from "@/server/store";
import { isValidDate, utcDate } from "@/lib/daily";

export const dynamic = "force-dynamic";

/** One day's edition for the archive: the mix lineup, which games ran and how many players finished each. */
export async function GET(req: Request) {
  const date = new URL(req.url).searchParams.get("date") ?? "";
  if (!isValidDate(date) || date > utcDate()) return error("bad_request", 400);
  return json(await archiveIssue(getStore(), date));
}
