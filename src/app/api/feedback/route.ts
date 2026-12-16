import { sameOrigin } from "@/server/admin/auth";
import { addFeedback, checkFeedback } from "@/server/feedback";
import { getPlayer } from "@/server/identity";
import { error, json, readJson } from "@/server/http";
import { rateLimit } from "@/server/ratelimit";
import { getStore } from "@/server/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return error("bad_origin", 403);
  const player = await getPlayer(true);
  if (!player) return error("forbidden", 403);
  const store = getStore();
  if (!(await rateLimit(store, "feedback", player.pid, 6, 3600))) return error("rate_limited", 429);
  const check = checkFeedback(await readJson(req));
  if (!check.ok) return json({ error: "invalid_feedback", reason: check.reason }, { status: 422 });
  const saved = await addFeedback(store, player.pid, check);
  if (!saved) return error("full", 503);
  return json({ ok: true });
}
