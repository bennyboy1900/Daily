import { RUN_IDS, type RunId } from "@/games/types";
import { runSince } from "@/games/meta";
import { LAUNCH_DATE } from "@/lib/daily";
import { plannedMixGames } from "./manifest";
import { MIN_PLAYERS_AVERAGE, type ArchiveDay, type ArchiveDayDetail, type ArchiveIssue, type ArchiveOverview, type LeaderboardEntry, type LeaderboardResponse, type DailyRecord } from "@/lib/api-types";
import { round2 } from "@/lib/scoring";
import { K } from "./keys";
import { fallbackName } from "./names";
import { MIN_DAILIES_LONGTERM, totalFromLeaderboardScore } from "./runs";
import type { Store } from "./store";

const TOP = 50;

async function names(store: Store, pids: string[]): Promise<string[]> {
  const raw = await store.hmgetMany(pids.map((p) => ({ key: K.player(p), field: "name" })));
  return pids.map((p, i) => raw[i] || fallbackName(p));
}

export async function dailyLeaderboard(store: Store, run: RunId, date: string, pid: string | null): Promise<LeaderboardResponse> {
  const key = K.leaderboard(date, run);
  const [top, players, stats, myRank, myZ] = await Promise.all([
    store.zrevrange(key, 0, TOP - 1),
    store.zcard(key),
    store.hgetall(K.finalStats(date, run)),
    pid ? store.zrevrank(key, pid) : Promise.resolve(null),
    pid ? store.zscore(key, pid) : Promise.resolve(null),
  ]);
  const nm = await names(store, top.map((t) => t.member));
  const entries: LeaderboardEntry[] = top.map((t, i) => ({
    rank: i + 1,
    name: nm[i] as string,
    total: totalFromLeaderboardScore(t.score),
    you: t.member === pid,
  }));
  let you: LeaderboardEntry | null = null;
  if (pid && myRank !== null && myZ !== null) {
    const [myName] = await names(store, [pid]);
    you = { rank: myRank + 1, name: myName as string, total: totalFromLeaderboardScore(myZ), you: true };
  }
  const n = Number(stats.n ?? 0);
  return {
    run, view: "daily", date, players, entries, you,
    avgTotal: n >= MIN_PLAYERS_AVERAGE ? round2(Number(stats.total ?? 0) / n) : null,
  };
}

/** Long-term: average official total, for players with at least MIN_DAILIES_LONGTERM dailies. */
export async function allTimeLeaderboard(store: Store, run: RunId, pid: string | null, today: string): Promise<LeaderboardResponse> {
  const key = K.longAvg(run);
  const [top, players, myRank, myScore] = await Promise.all([
    store.zrevrange(key, 0, TOP - 1),
    store.zcard(key),
    pid ? store.zrevrank(key, pid) : Promise.resolve(null),
    pid ? store.zscore(key, pid) : Promise.resolve(null),
  ]);
  const nm = await names(store, top.map((t) => t.member));
  // Ties on equal averages: zset order (member id) is arbitrary, so tied players share a rank.
  let lastScore = NaN, lastRank = 0;
  const entries = top.map((t, i) => {
    if (t.score !== lastScore) {
      lastRank = i + 1;
      lastScore = t.score;
    }
    return { rank: lastRank, name: nm[i] as string, total: t.score, you: t.member === pid };
  });
  let you: LeaderboardEntry | null = null;
  if (pid && myRank !== null && myScore !== null) {
    const ahead = await store.zcount(key, myScore + 0.001, 1e9);
    const [myName] = await names(store, [pid]);
    you = { rank: ahead + 1, name: myName as string, total: myScore, you: true };
  }
  return { run, view: "alltime", date: today, players, entries, you, avgTotal: null, minDailies: MIN_DAILIES_LONGTERM };
}

export async function archiveMonth(store: Store, run: RunId, pid: string, month: string): Promise<ArchiveDay[]> {
  const [official, replay] = await Promise.all([
    store.hgetall(K.playerDaily(pid, run)),
    store.hgetall(K.playerReplay(pid, run)),
  ]);
  const out: ArchiveDay[] = [];
  for (const [date, raw] of Object.entries(official)) {
    if (!date.startsWith(month)) continue;
    out.push({ date, total: (JSON.parse(raw) as DailyRecord).total, replay: replay[date] ? Number(replay[date]) : null });
  }
  for (const [date, v] of Object.entries(replay)) {
    if (date.startsWith(month) && !official[date]) out.push({ date, total: null, replay: Number(v) });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** Every game's official and replay score per day of a month, for the archive's overview. */
export async function archiveMonthAll(store: Store, pid: string, month: string): Promise<ArchiveOverview> {
  const runs = [...RUN_IDS];
  const hashes = await store.hgetallMany(runs.flatMap((r) => [K.playerDaily(pid, r), K.playerReplay(pid, r)]));
  const days: ArchiveOverview["days"] = {};
  runs.forEach((run, i) => {
    const official = hashes[i * 2] ?? {}, replay = hashes[i * 2 + 1] ?? {};
    for (const date of new Set([...Object.keys(official), ...Object.keys(replay)])) {
      if (!date.startsWith(month)) continue;
      const total = official[date] ? (JSON.parse(official[date]) as DailyRecord).total : null;
      (days[date] ??= {})[run] = { total, replay: replay[date] ? Number(replay[date]) : null };
    }
  });
  return { month, days };
}

export async function archiveDay(store: Store, run: RunId, pid: string, date: string): Promise<ArchiveDayDetail> {
  const [raw, replay, stats, rank] = await Promise.all([
    store.hget(K.playerDaily(pid, run), date),
    store.hget(K.playerReplay(pid, run), date),
    store.hgetall(K.finalStats(date, run)),
    store.zrevrank(K.leaderboard(date, run), pid),
  ]);
  const n = Number(stats.n ?? 0);
  return {
    date,
    total: raw ? (JSON.parse(raw) as DailyRecord).total : null,
    replay: replay ? Number(replay) : null,
    avgTotal: n >= MIN_PLAYERS_AVERAGE ? round2(Number(stats.total ?? 0) / n) : null,
    players: n,
    rank: rank === null ? null : rank + 1,
  };
}

/** A day's edition: the runs that had a daily that day, the mix lineup and the real number of ranked finishers per run. */
export async function archiveIssue(store: Store, date: string): Promise<ArchiveIssue> {
  if (date < LAUNCH_DATE) return { date, runs: [], mix: [], players: {} };
  const runs = RUN_IDS.filter((r) => runSince(r) <= date);
  const [mix, counts] = await Promise.all([plannedMixGames(store, date), Promise.all(runs.map((r) => store.zcard(K.leaderboard(date, r))))]);
  const players: ArchiveIssue["players"] = {};
  runs.forEach((r, i) => {
    if (counts[i]) players[r] = counts[i];
  });
  return { date, runs, mix, players };
}
