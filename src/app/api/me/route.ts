import { cookies } from "next/headers";
import { cookieOptions, PLAYER_COOKIE } from "@/lib/player-cookie";
import { sameOrigin } from "@/server/admin/auth";
import { getPlayer } from "@/server/identity";
import { deletePlayerData } from "@/server/privacy";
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

/** Deletes everything stored for this browser's player id, then forgets the id. */
export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return error("bad_origin", 403);
  const player = await getPlayer(false);
  if (!player) return json({ ok: true, days: 0 });
  const store = getStore();
  if (!(await rateLimit(store, "delete", player.pid, 3, 3600))) return error("rate_limited", 429);
  const res = await deletePlayerData(store, player.pid);
  (await cookies()).set(PLAYER_COOKIE, "", { ...cookieOptions, maxAge: 0 });
  return json({ ok: true, ...res });
}
