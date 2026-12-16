/**
 * Daily cron job (see vercel.json): plans the content dailies of the next weeks,
 * so the studio calendar shows them ahead of time. Only callable with
 * `Authorization: Bearer $CRON_SECRET`, which Vercel sends for its own cron jobs.
 * Dailies never depend on this job: a day nobody planned is built on first access.
 */
import { timingSafeEqual } from "node:crypto";
import { utcDate } from "@/lib/daily";
import { error, json } from "@/server/http";
import { PLAN_DAYS, planAhead } from "@/server/manifest";
import { getStore } from "@/server/store";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

export async function GET(req: Request) {
  if (!authorized(req)) return error("unauthorized", 401);
  const results = await planAhead(getStore(), utcDate(), PLAN_DAYS);
  const failed = results.filter((r) => !r.ok);
  return json({ ok: failed.length === 0, planned: results.filter((r) => r.created).length, failed }, { status: failed.length ? 500 : 200 });
}
