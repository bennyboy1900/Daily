import { getPlayer } from "@/server/identity";
import { json } from "@/server/http";
import { getStreakStats } from "@/server/profile";
import { getStore } from "@/server/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const player = await getPlayer(true);
  return json(await getStreakStats(getStore(), (player as { pid: string }).pid));
}
