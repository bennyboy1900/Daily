import { getPlayer } from "@/server/identity";
import { error, json, readJson } from "@/server/http";
import { checkName } from "@/server/names";
import { getMe, setName } from "@/server/profile";
import { rateLimit } from "@/server/ratelimit";
import { getStore } from "@/server/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const player = await getPlayer(true);
  return json(await getMe(getStore(), (player as { pid: string }).pid));
}

export async function POST(req: Request) {
  const player = await getPlayer(true);
  if (!player) return error("forbidden", 403);
  const store = getStore();
  if (!(await rateLimit(store, "name", player.pid, 10, 3600))) return error("rate_limited", 429);
  const body = await readJson(req);
  const check = checkName(body?.name);
  if (!check.ok) return json({ error: "invalid_name", reason: check.reason }, { status: 422 });
  await setName(store, player.pid, check.name);
  return json(await getMe(store, player.pid));
}
