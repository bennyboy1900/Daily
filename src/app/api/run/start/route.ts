import { getPlayer } from "@/server/identity";
import { error, handleError, isRunId, json, readJson } from "@/server/http";
import { rateLimit } from "@/server/ratelimit";
import { startRun } from "@/server/runs";
import { getStore } from "@/server/store";
import { isValidDate } from "@/lib/daily";
import type { Level, RunMode } from "@/games/types";

export const dynamic = "force-dynamic";

const MODES: RunMode[] = ["daily", "random", "archive"];
const LEVELS: Level[] = ["easy", "normal", "hard"];

export async function POST(req: Request) {
  const player = await getPlayer(true);
  if (!player) return error("forbidden", 403);
  const store = getStore();
  if (!(await rateLimit(store, "start", player.pid, 40, 60))) return error("rate_limited", 429);
  const body = await readJson(req);
  if (!body || !isRunId(body.run) || !MODES.includes(body.mode as RunMode)) return error("bad_request", 400);
  const date = typeof body.date === "string" && isValidDate(body.date) ? body.date : undefined;
  const level = LEVELS.includes(body.level as Level) ? (body.level as Level) : "normal";
  try {
    return json(await startRun(store, { pid: player.pid, run: body.run, mode: body.mode as RunMode, date, level }));
  } catch (e) {
    return handleError(e);
  }
}
