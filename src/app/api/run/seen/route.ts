import { getPlayer } from "@/server/identity";
import { error, handleError, json, readJson } from "@/server/http";
import { rateLimit } from "@/server/ratelimit";
import { markSeen } from "@/server/runs";
import { getStore } from "@/server/store";

export const dynamic = "force-dynamic";

/** The client starts showing a round's task: reloading after this forfeits a perception round. */
export async function POST(req: Request) {
  const player = await getPlayer(false);
  if (!player) return error("forbidden", 403);
  const store = getStore();
  if (!(await rateLimit(store, "seen", player.pid, 90, 60))) return error("rate_limited", 429);
  const body = await readJson(req);
  if (!body || typeof body.runId !== "string" || !/^[a-f0-9]{24}$/.test(body.runId) || typeof body.round !== "number") {
    return error("bad_request", 400);
  }
  try {
    return json(await markSeen(store, player.pid, body.runId, body.round));
  } catch (e) {
    return handleError(e);
  }
}
