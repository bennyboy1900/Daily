/**
 * Read models for the Content Studio: analytics, pool health, calendar, players.
 * Everything here reads pseudonymous, aggregated data; nothing identifies a person.
 */
import { CORES, isContentGame } from "@/games/cores";
import { CATEGORIES, GAMES, runSince } from "@/games/meta";
import { GAME_IDS, RUN_IDS, type GameId, type RunId } from "@/games/types";
import type { ContentItem } from "@/content/types";
import { addDays } from "@/lib/daily";
import { MIN_PLAYERS_DISTRIBUTION } from "@/lib/api-types";
import { loadPool } from "../content";
import { K } from "../keys";
import { COOLDOWN_DAYS, needsManifest, type Manifest } from "../manifest";
import type { Store } from "../store";

export function dateRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to && out.length < 400; d = addDays(d, 1)) out.push(d);
  return out;
}

const num = (h: Record<string, string>, f: string) => Number(h[f] ?? 0);

export interface RunStats {
  run: RunId;
  starts: number;
  done: number;
  completion: number | null;
  avgTotal: number | null;
  avgMinutes: number | null;
  /** Runs that answered round i, as share of starts. */
  reach: number[];
  buckets: number[];
}

export async function analytics(store: Store, from: string, to: string, mode: "daily" | "random" | "archive" | "all" = "daily") {
  const days = dateRange(from, to);
  const [hashes, active] = await Promise.all([store.hgetallMany(days.map(K.anDay)), store.scardMany(days.map(K.anActive))]);
  const modes = mode === "all" ? ["daily", "random", "archive"] : [mode];
  const perDay = days.map((date, i) => {
    const h = hashes[i] ?? {};
    let starts = 0, done = 0;
    for (const [k, v] of Object.entries(h)) {
      const [kind, m] = k.split(":");
      if (!modes.includes(m as string)) continue;
      if (kind === "start") starts += Number(v);
      if (kind === "done") done += Number(v);
    }
    const players = active[i] ?? 0;
    const fresh = num(h, "new");
    return { date, players, new: fresh, returning: Math.max(0, players - fresh), starts, done };
  });
  const runs: RunStats[] = RUN_IDS.map((run) => {
    let starts = 0, done = 0, dur = 0, tot = 0;
    const reach = [0, 0, 0, 0, 0];
    const buckets = Array(10).fill(0) as number[];
    for (const h of hashes) {
      for (const m of modes) {
        starts += num(h, `start:${m}:${run}`);
        done += num(h, `done:${m}:${run}`);
        dur += num(h, `dur:${m}:${run}`);
        tot += num(h, `tot:${m}:${run}`);
        for (let r = 0; r < 5; r++) reach[r]! += num(h, `reach:${m}:${run}:${r}`);
        for (let b = 0; b < 10; b++) buckets[b]! += num(h, `sb:${m}:${run}:${b}`);
      }
    }
    return {
      run, starts, done,
      completion: starts ? done / starts : null,
      avgTotal: done ? tot / done : null,
      avgMinutes: done ? dur / done / 60_000 : null,
      reach: reach.map((x) => (starts ? x / starts : 0)),
      buckets,
    };
  });
  const totals = perDay.reduce((a, d) => ({ starts: a.starts + d.starts, done: a.done + d.done, new: a.new + d.new }), { starts: 0, done: 0, new: 0 });
  const everyone = await store.hlen(K.anFirstSeen());
  return { from, to, mode, perDay, runs, totals: { ...totals, players: everyone } };
}

/** Rounds whose official average looks off: candidates for a content or difficulty check. */
export async function difficultyFlags(store: Store, from: string, to: string) {
  const days = dateRange(from, to);
  const keys: { date: string; run: RunId; round: number; key: string }[] = [];
  for (const date of days) for (const run of RUN_IDS) for (let round = 0; round < 5; round++) keys.push({ date, run, round, key: K.roundStats(date, run, round) });
  const out: { date: string; run: RunId; round: number; n: number; avg: number; flag: "too hard" | "too easy" }[] = [];
  for (let i = 0; i < keys.length; i += 300) {
    const slice = keys.slice(i, i + 300);
    const hs = await store.hgetallMany(slice.map((k) => k.key));
    slice.forEach((k, j) => {
      const h = hs[j] ?? {};
      const n = num(h, "n");
      if (n < MIN_PLAYERS_DISTRIBUTION) return;
      const avg = num(h, "score") / n;
      if (avg < 3) out.push({ ...k, n, avg, flag: "too hard" });
      else if (avg > 8.8) out.push({ ...k, n, avg, flag: "too easy" });
    });
  }
  return out;
}

/** Items a game consumes per daily (match uses five facts on one board). */
const PER_DAY: Partial<Record<GameId, number>> = { match: 5 };
/** Pool size targets from the brief. */
export const POOL_TARGETS: Partial<Record<GameId, number>> = {
  price: 150, auction: 150, match: 450, when: 450, percent: 450, range: 450, trend: 365, bars: 365, slice: 365,
};

export interface PoolHealth {
  game: GameId;
  approved: number;
  pending: number;
  flagged: number;
  usedRecently: number;
  fresh: number;
  daysLeft: number;
  target: number | null;
  level: "ok" | "low" | "critical" | "empty";
}

export async function poolHealth(store: Store, today: string): Promise<PoolHealth[]> {
  const pool = await loadPool(store);
  const all = pool.all();
  const since = addDays(today, -COOLDOWN_DAYS);
  const out: PoolHealth[] = [];
  for (const game of GAME_IDS.filter(isContentGame)) {
    const items = all.filter((x) => x.games.includes(game));
    const approved = items.filter((x) => x.status === "approved");
    const used = await store.hgetall(K.contentUsed(game));
    const usedRecently = approved.filter((x) => (used[x.id] ?? "") >= since).length;
    const fresh = approved.length - usedRecently;
    const perDay = PER_DAY[game] ?? 5;
    const daysLeft = Math.floor(fresh / perDay);
    out.push({
      game, approved: approved.length,
      pending: items.filter((x) => x.status === "pending").length,
      flagged: items.filter((x) => x.status === "flagged").length,
      usedRecently, fresh, daysLeft, target: POOL_TARGETS[game] ?? null,
      level: approved.length < perDay ? "empty" : daysLeft < 14 ? "critical" : daysLeft < 45 ? "low" : "ok",
    });
  }
  return out;
}

export type DayStatus = "published" | "prepared" | "missing" | "generated" | "not-launched";

export async function calendar(store: Store, from: string, days: number) {
  const dates = dateRange(from, addDays(from, days - 1));
  const runs = RUN_IDS.filter(needsManifest);
  const keys = dates.flatMap((d) => runs.map((r) => K.manifest(d, r)));
  const manifests = await Promise.all(keys.map((k) => store.get<Manifest>(k)));
  return dates.map((date, di) => ({
    date,
    runs: Object.fromEntries(
      RUN_IDS.map((run) => {
        if (date < runSince(run)) return [run, { status: "not-launched" as DayStatus }];
        if (!needsManifest(run)) return [run, { status: "generated" as DayStatus }];
        const m = manifests[di * runs.length + runs.indexOf(run)];
        return [run, m ? { status: (m.publishedAt ? "published" : "prepared") as DayStatus, refs: m.refs.length, salt: m.salt } : { status: "missing" as DayStatus }];
      }),
    ) as Record<RunId, { status: DayStatus; refs?: number; salt?: number }>,
  }));
}

export async function players(store: Store, today: string) {
  const days = dateRange(addDays(today, -29), today);
  const active = await store.scardMany(days.map(K.anActive));
  const total = await store.hlen(K.anFirstSeen());
  return { total, active: days.map((d, i) => ({ date: d, players: active[i] ?? 0 })) };
}

export function contentQuery(items: ContentItem[], q: { type?: string; game?: string; status?: string; text?: string; image?: "yes" | "no"; page?: number; size?: number }) {
  const text = q.text?.toLowerCase().trim();
  let list = items;
  if (q.type) list = list.filter((x) => x.type === q.type);
  if (q.game) list = list.filter((x) => x.games.includes(q.game as GameId));
  if (q.status) list = list.filter((x) => x.status === q.status);
  if (q.image === "yes") list = list.filter((x) => !!x.image);
  if (q.image === "no") list = list.filter((x) => !x.image);
  if (text) list = list.filter((x) => JSON.stringify(x).toLowerCase().includes(text));
  list = [...list].sort((a, b) => (a.addedAt === b.addedAt ? a.id.localeCompare(b.id) : b.addedAt.localeCompare(a.addedAt)));
  const size = Math.min(100, q.size ?? 40);
  const page = Math.max(0, q.page ?? 0);
  return { total: list.length, page, size, items: list.slice(page * size, page * size + size) };
}

export function gameSummaries() {
  return GAME_IDS.map((g) => ({
    id: g, name: GAMES[g].copy.name, category: GAMES[g].category,
    content: isContentGame(g), mixable: CORES[g].mixable !== false, bundle: !!CORES[g].bundle,
    since: runSince(g),
  }));
}

export { CATEGORIES };
