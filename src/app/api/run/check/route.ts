import { getPlayer } from "@/server/identity";
import { error, handleError, json, readJson } from "@/server/http";
import { rateLimit } from "@/server/ratelimit";
import { checkPlacement } from "@/server/runs";
import { getStore } from "@/server/store";

export const dynamic = "force-dynamic";

/** Live feedback for one match placement (until the strikes are used up). */
export async function POST(req: Request) {
  const player = await getPlayer(false);
  if (!player) return error("forbidden", 403);
  const store = getStore();
  if (!(await rateLimit(store, "check", player.pid, 60, 60))) return error("rate_limited", 429);
  const body = await readJson(req);
  if (!body || typeof body.runId !== "string" || !/^[a-f0-9]{24}$/.test(body.runId) || typeof body.fact !== "number" || typeof body.num !== "number") {
    return error("bad_request", 400);
  }
  try {
    return json(await checkPlacement(store, player.pid, body.runId, body.fact, body.num));
  } catch (e) {
    return handleError(e);
  }
}
