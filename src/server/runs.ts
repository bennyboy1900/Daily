import { CORES, dailyRounds, mixRounds, publicChallenge, randomRounds, type RoundSpec } from "@/games/cores";
import type { GameId, Level, RunId, RunMode } from "@/games/types";
import type { AnswerResponse, DailyRecord, FinalSummary, RoundOutcome, RunView } from "@/lib/api-types";
import { MIN_PLAYERS_AVERAGE, MIN_PLAYERS_DISTRIBUTION } from "@/lib/api-types";
import { addDays, LAUNCH_DATE, secondsIntoDate, utcDate } from "@/lib/daily";
import { randomSeed } from "@/lib/rng";
import { ROUNDS, round2, sumScores } from "@/lib/scoring";
import { getRoundCommunity, roundStatOps } from "./community";
import { K, TTL } from "./keys";
import { applyCompletion, type StreakState } from "./streak";
import type { BatchOp, Store } from "./store";

export interface RoundRecord {
  gameId: GameId;
  answer: unknown;
  score: number;
  detail: unknown;
  at: number;
}

export interface Run {
  id: string;
  run: RunId;
  mode: RunMode;
  date: string;
  level: Level;
  pid: string;
  rounds: RoundSpec[];
  results: RoundRecord[];
  issuedAt: number;
  createdAt: number;
  final: FinalSummary | null;
}

export class RunError extends Error {
  constructor(public code: "not_found" | "forbidden" | "bad_round" | "bad_answer" | "busy" | "bad_request", message?: string) {
    super(message ?? code);
  }
}

/** Official dailies can still be finished for 3 hours after the UTC day ends. */
const GRACE_MS = 3 * 3600 * 1000;
const LB_TIE_SPACE = 1_000_000;

/** Leaderboard sort key: total first, then earlier completion wins ties. */
export function leaderboardScore(total: number, date: string, now = Date.now()): number {
  const secs = Math.min(LB_TIE_SPACE - 1, secondsIntoDate(date, now));
  return Math.round(total * 100) * LB_TIE_SPACE + (LB_TIE_SPACE - 1 - secs);
}
export const totalFromLeaderboardScore = (z: number) => Math.floor(z / LB_TIE_SPACE) / 100;

function newRunId(): string {
  return randomSeed();
}

function buildRounds(run: RunId, mode: RunMode, date: string, level: Level): RoundSpec[] {
  if (mode === "random") return randomRounds(run, randomSeed(), level);
  return run === "mix" ? mixRounds(date) : dailyRounds(date, run);
}

export function viewOf(r: Run, outcomes: RoundOutcome[]): RunView {
  const current = r.results.length;
  const spec = r.rounds[current];
  return {
    id: r.id,
    run: r.run,
    mode: r.mode,
    date: r.date,
    level: r.level,
    games: r.rounds.map((x) => x.gameId),
    current,
    challenge: spec ? publicChallenge(spec.gameId, spec.challenge) : null,
    results: outcomes,
    final: r.final,
    ranked: r.mode === "daily",
  };
}

async function outcomesOf(store: Store, r: Run): Promise<RoundOutcome[]> {
  return Promise.all(
    r.results.map(async (res, i) => ({
      round: i,
      gameId: res.gameId,
      challenge: (r.rounds[i] as RoundSpec).challenge,
      answer: res.answer,
      score: res.score,
      detail: res.detail,
      community: r.mode === "random" ? null : await getRoundCommunity(store, r.date, r.run, i, res.score),
    })),
  );
}

export interface StartInput {
  pid: string;
  run: RunId;
  mode: RunMode;
  date?: string;
  level?: Level;
  now?: number;
}

export async function startRun(store: Store, input: StartInput): Promise<RunView> {
  const now = input.now ?? Date.now();
  const today = utcDate(now);
  const level: Level = input.mode === "random" ? (input.level ?? "normal") : "normal";
  let date = today;
  if (input.mode === "archive") {
    if (!input.date || input.date < LAUNCH_DATE || input.date >= today) throw new RunError("bad_request", "invalid archive date");
    date = input.date;
  }

  if (input.mode === "daily") {
    // Already played today? Return the stored result, never a new attempt.
    const existingId = await store.get<string>(K.activeRun(date, input.run, input.pid));
    if (existingId) {
      const existing = await store.get<Run>(K.run(existingId));
      if (existing) return viewOf(existing, await outcomesOf(store, existing));
    }
    const done = await store.hget(K.playerDaily(input.pid, input.run), date);
    if (done) {
      const rec = JSON.parse(done) as DailyRecord & { final?: FinalSummary };
      const r: Run = {
        id: "done", run: input.run, mode: "daily", date, level, pid: input.pid,
        rounds: buildRounds(input.run, "daily", date, level), results: [], issuedAt: now, createdAt: now,
        final: rec.final ?? null,
      };
      return { ...viewOf(r, []), current: ROUNDS, challenge: null, final: rec.final ?? summaryFromRecord(rec) };
    }
  }

  const r: Run = {
    id: newRunId(),
    run: input.run,
    mode: input.mode,
    date,
    level,
    pid: input.pid,
    rounds: buildRounds(input.run, input.mode, date, level),
    results: [],
    issuedAt: now,
    createdAt: now,
    final: null,
  };

  if (input.mode === "daily") {
    // One official run per player, game and day. A refresh resumes the same run.
    const claimed = await store.set(K.activeRun(date, input.run, input.pid), r.id, { nx: true, ex: TTL.activeRun });
    if (!claimed) {
      const id = await store.get<string>(K.activeRun(date, input.run, input.pid));
      const existing = id ? await store.get<Run>(K.run(id)) : null;
      if (existing) return viewOf(existing, await outcomesOf(store, existing));
    }
  }
  await store.set(K.run(r.id), r, { ex: TTL.run });
  return viewOf(r, []);
}

function summaryFromRecord(rec: DailyRecord): FinalSummary {
  return {
    total: rec.total, scores: rec.scores, players: null, avgTotal: null, rank: null, betterThan: null,
    personalBest: null, isPersonalBest: false, streak: null, needsName: false, officialTotal: null,
  };
}

export async function getRunView(store: Store, pid: string, runId: string): Promise<RunView> {
  const r = await store.get<Run>(K.run(runId));
  if (!r) throw new RunError("not_found");
  if (r.pid !== pid) throw new RunError("forbidden");
  return viewOf(r, await outcomesOf(store, r));
}

export async function submitAnswer(
  store: Store, pid: string, runId: string, round: number, rawAnswer: unknown, now = Date.now(),
): Promise<AnswerResponse> {
  const lock = await store.set(K.runLock(runId), 1, { nx: true, px: TTL.lock });
  if (!lock) throw new RunError("busy");
  try {
    const r = await store.get<Run>(K.run(runId));
    if (!r) throw new RunError("not_found");
    if (r.pid !== pid) throw new RunError("forbidden");

    // Idempotent: re-submitting an answered round returns the stored outcome.
    if (round < r.results.length) {
      const outcomes = await outcomesOf(store, r);
      const nextSpec = r.rounds[round + 1];
      return {
        outcome: outcomes[round] as RoundOutcome,
        next: nextSpec && round + 1 === r.results.length ? { round: round + 1, challenge: publicChallenge(nextSpec.gameId, nextSpec.challenge) } : null,
        final: round === ROUNDS - 1 ? r.final : null,
      };
    }
    if (round !== r.results.length || round >= ROUNDS) throw new RunError("bad_round");

    const spec = r.rounds[round] as RoundSpec;
    const core = CORES[spec.gameId];
    const answer = core.parseAnswer(rawAnswer, spec.challenge);
    if (answer === null) throw new RunError("bad_answer");
    const scorer = core.scorers[spec.scoringVersion];
    if (!scorer) throw new RunError("bad_request", "unknown scoring version");
    const { score, detail } = scorer(spec.challenge, answer, { serverElapsedMs: now - r.issuedAt });

    // An official run finished long after its day ends is kept, but unranked.
    const official = r.mode === "daily" && now < Date.parse(`${addDays(r.date, 1)}T00:00:00Z`) + GRACE_MS;

    r.results.push({ gameId: spec.gameId, answer, score, detail, at: now });
    r.issuedAt = now;

    const ops: BatchOp[] = [];
    if (official) ops.push(...roundStatOps(r.date, r.run, round, spec.gameId, spec.challenge, answer, detail, score));

    let final: FinalSummary | null = null;
    if (r.results.length === ROUNDS) {
      final = await finishRun(store, r, official, ops, now);
      r.final = final;
    }
    ops.push({ op: "set", key: K.run(r.id), value: r, ex: TTL.run });
    await store.batch(ops);

    const community = r.mode === "random" ? null : await getRoundCommunity(store, r.date, r.run, round, score);
    if (final && official) await fillFinalCommunity(store, r, final);
    if (final) {
      r.final = final;
      await store.set(K.run(r.id), r, { ex: TTL.run });
      if (official) {
        const rec = JSON.parse((await store.hget(K.playerDaily(pid, r.run), r.date)) ?? "null") as (DailyRecord & { final?: FinalSummary }) | null;
        if (rec) await store.batch([{ op: "hset", key: K.playerDaily(pid, r.run), values: { [r.date]: JSON.stringify({ ...rec, final }) } }]);
      }
    }

    const nextSpec = r.rounds[round + 1];
    return {
      outcome: { round, gameId: spec.gameId, challenge: spec.challenge, answer, score, detail, community },
      next: nextSpec ? { round: round + 1, challenge: publicChallenge(nextSpec.gameId, nextSpec.challenge) } : null,
      final,
    };
  } finally {
    await store.del(K.runLock(runId));
  }
}

async function finishRun(store: Store, r: Run, official: boolean, ops: BatchOp[], now: number): Promise<FinalSummary> {
  const scores = r.results.map((x) => x.score);
  const total = sumScores(scores);
  const pkey = K.player(r.pid);
  const player = await store.hgetall(pkey);
  const base: FinalSummary = {
    total, scores, players: null, avgTotal: null, rank: null, betterThan: null,
    personalBest: null, isPersonalBest: false, streak: null, needsName: false, officialTotal: null,
  };

  if (r.mode === "random") {
    const bestKey = `best:${r.run}`;
    const prevBest = Number((await store.hget(K.playerPractice(r.pid), bestKey)) ?? 0);
    ops.push({ op: "hincrby", key: K.playerPractice(r.pid), field: `plays:${r.run}`, by: 1 });
    ops.push({ op: "hincrbyfloat", key: K.playerPractice(r.pid), field: `sum:${r.run}`, by: total });
    if (total > prevBest) ops.push({ op: "hset", key: K.playerPractice(r.pid), values: { [bestKey]: total } });
    return { ...base, personalBest: Math.max(prevBest, total) || null, isPersonalBest: prevBest > 0 && total > prevBest };
  }

  if (!official) {
    // Archive replay (or a daily finished too late): personal record only.
    const officialRaw = await store.hget(K.playerDaily(r.pid, r.run), r.date);
    const prevReplay = Number((await store.hget(K.playerReplay(r.pid, r.run), r.date)) ?? 0);
    if (total > prevReplay) ops.push({ op: "hset", key: K.playerReplay(r.pid, r.run), values: { [r.date]: total } });
    return { ...base, officialTotal: officialRaw ? (JSON.parse(officialRaw) as DailyRecord).total : null };
  }

  // Official: the HSETNX gate guarantees exactly one counted result per player, run and day.
  const record: DailyRecord = { total, scores };
  const first = await store.hsetnx(K.playerDaily(r.pid, r.run), r.date, JSON.stringify(record));
  if (!first) throw new RunError("bad_round", "already submitted");

  const fkey = K.finalStats(r.date, r.run);
  ops.push(
    { op: "zadd", key: K.leaderboard(r.date, r.run), score: leaderboardScore(total, r.date, now), member: r.pid },
    { op: "hincrby", key: fkey, field: "n", by: 1 },
    { op: "hincrbyfloat", key: fkey, field: "total", by: total },
    { op: "sadd", key: K.playerDays(r.pid), member: r.date },
  );

  // Long-term ranking: average official total, eligible after MIN_DAILIES_LONGTERM dailies.
  const prevSum = Number((await store.hget(K.longSum(r.run), r.pid)) ?? 0);
  const prevN = Number((await store.hget(K.longCount(r.run), r.pid)) ?? 0);
  ops.push(
    { op: "hincrbyfloat", key: K.longSum(r.run), field: r.pid, by: total },
    { op: "hincrby", key: K.longCount(r.run), field: r.pid, by: 1 },
  );
  if (prevN + 1 >= MIN_DAILIES_LONGTERM) {
    ops.push({ op: "zadd", key: K.longAvg(r.run), score: round2((prevSum + total) / (prevN + 1)), member: r.pid });
  }

  // Streak, personal best.
  const streak: StreakState = {
    current: Number(player.streak ?? 0),
    longest: Number(player.longest ?? 0),
    lastDate: player.lastDate || null,
  };
  const { state, extended } = applyCompletion(streak, r.date);
  const bestKey = `best:${r.run}`;
  const prevBest = Number(player[bestKey] ?? 0);
  const values: Record<string, string | number> = {
    streak: state.current,
    longest: state.longest,
    lastDate: state.lastDate ?? "",
  };
  if (total > prevBest) values[bestKey] = total;
  if (!player.createdAt) values.createdAt = now;
  ops.push({ op: "hset", key: pkey, values });

  return {
    ...base,
    personalBest: Math.max(prevBest, total),
    isPersonalBest: prevBest > 0 && total > prevBest,
    streak: { current: state.current, longest: state.longest, extendedToday: extended },
    needsName: !player.name,
  };
}

export const MIN_DAILIES_LONGTERM = 3;

async function fillFinalCommunity(store: Store, r: Run, final: FinalSummary) {
  const lb = K.leaderboard(r.date, r.run);
  const [players, rank, stats, z] = await Promise.all([
    store.zcard(lb),
    store.zrevrank(lb, r.pid),
    store.hgetall(K.finalStats(r.date, r.run)),
    store.zscore(lb, r.pid),
  ]);
  final.players = players;
  final.rank = rank === null ? null : rank + 1;
  const n = Number(stats.n ?? 0);
  final.avgTotal = n >= MIN_PLAYERS_AVERAGE ? round2(Number(stats.total ?? 0) / n) : null;
  if (players >= MIN_PLAYERS_DISTRIBUTION && z !== null) {
    const myTotalKey = Math.floor(z / LB_TIE_SPACE) * LB_TIE_SPACE;
    const lower = await store.zcount(lb, 0, myTotalKey - 1);
    final.betterThan = Math.round((100 * lower) / (players - 1));
  }
}
