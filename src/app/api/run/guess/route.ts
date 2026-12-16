import { getPlayer } from "@/server/identity";
import { error, handleError, json, readJson } from "@/server/http";
import { rateLimit } from "@/server/ratelimit";
import { guessMystery } from "@/server/runs";
import { getStore } from "@/server/store";

export const dynamic = "force-dynamic";

/** Mystery: check one guess live (a wrong one uncovers the next clue); cc null reads the state. */
export async function POST(req: Request) {
  const player = await getPlayer(false);
  if (!player) return error("forbidden", 403);
  const store = getStore();
  if (!(await rateLimit(store, "guess", player.pid, 60, 60))) return error("rate_limited", 429);
  const body = await readJson(req);
  if (!body || typeof body.runId !== "string" || !/^[a-f0-9]{24}$/.test(body.runId) || !(body.cc === null || (typeof body.cc === "string" && /^[a-z]{2}$/.test(body.cc)))) {
    return error("bad_request", 400);
  }
  try {
    return json(await guessMystery(store, player.pid, body.runId, body.cc as string | null));
  } catch (e) {
    return handleError(e);
  }
}
