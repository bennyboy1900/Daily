import { GAMES } from "@/games/meta";
import { CORES, isContentGame, publicChallenge, randomRounds, type RoundSpec } from "@/games/cores";
import { emptyMatchState, MATCH_STRIKES, type MatchChallenge, type MatchState } from "@/games/match/core";
import { isV2 as isMysteryV2, type MysteryChallenge, type MysteryGuessResponse } from "@/games/mystery/core";
import { BY_ID } from "@/games/geo/data";
import type { GameId, Level, RunId, RunMode } from "@/games/types";
import type { AnswerResponse, CheckResponse, DailyRecord, FinalSummary, RoundOutcome, RunView } from "@/lib/api-types";
import { MIN_PLAYERS_AVERAGE, MIN_PLAYERS_DISTRIBUTION, MIN_PLAYERS_PERCENTILE } from "@/lib/api-types";
import { addDays, secondsIntoDate, utcDate } from "@/lib/daily";
import { runSince } from "@/games/meta";
import { randomSeed } from "@/lib/rng";
import { ROUNDS, round2, sumScores } from "@/lib/scoring";
import { finishOps, roundOps, trackStart } from "./analytics";
import { getRoundCommunity, roundStatOps } from "./community";
import { loadPool } from "./content";
import { K, TTL } from "./keys";
import { officialRounds } from "./manifest";
import { applyCompletion, type StreakState } from "./streak";
import type { BatchOp, Store } from "./store";

export interface RoundRecord {
  gameId: GameId;
  answer: unknown;
  score: number;
  detail: unknown;
  at: number;
  /** The round's task had been shown and the page was reloaded before answering: it counts as 0. */
  forfeit?: true;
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
  /** Round whose task the client has started showing (perception games). Reloading after that forfeits it. */
  seen?: number;
  /** Server-side per-run state (match strikes, mystery guesses of the current round). */
  state?: { match?: MatchState; mystery?: { round: number; guesses: string[] } };
}

export class RunError extends Error {
  constructor(public code: "not_found" | "forbidden" | "bad_round" | "bad_answer" | "busy" | "bad_request" | "locked", message?: string) {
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

async function buildRounds(store: Store, run: RunId, mode: RunMode, date: string, level: Level, now: number, region?: string): Promise<RoundSpec[]> {
  if (mode === "random") {
    const pool = run === "mix" || isContentGame(run) ? await loadPool(store) : undefined;
    return randomRounds(run, randomSeed(), level, pool ? { pool } : undefined, region);
  }
  return officialRounds(store, date, run, { publish: mode === "daily", now });
}

export function viewOf(r: Run, outcomes: RoundOutcome[], forfeited?: number): RunView {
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
    ...(forfeited !== undefined ? { forfeited } : {}),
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
      ...(res.forfeit ? { forfeit: true as const } : {}),
      community: r.mode === "random" || res.forfeit ? null : await getRoundCommunity(store, r.date, r.run, i, res.score, res.gameId, (r.rounds[i] as RoundSpec).challenge),
    })),
  );
}

export interface StartInput {
  pid: string;
  run: RunId;
  mode: RunMode;
  date?: string;
  level?: Level;
  /** Geography random mode: one continent. */
  region?: string;
  now?: number;
}

export async function startRun(store: Store, input: StartInput): Promise<RunView> {
  const now = input.now ?? Date.now();
  const today = utcDate(now);
  const level: Level = input.mode === "random" ? (input.level ?? "normal") : "normal";
  let date = today;
  if (input.mode === "archive") {
    if (!input.date || input.date < runSince(input.run) || input.date >= today) throw new RunError("bad_request", "invalid archive date");
    date = input.date;
  }

  // Reward games open with the player's best streak (checked on the server, not only in the UI).
  const lock = input.run !== "mix" ? GAMES[input.run].locked : undefined;
  if (lock) {
    const longest = Number((await store.hget(K.player(input.pid), "longest")) ?? 0);
    if (longest < lock.streak) throw new RunError("locked", `needs a ${lock.streak}-day streak`);
  }

  if (input.mode === "daily") {
    // Already played today? Return the stored result, never a new attempt.
    const existingId = await store.get<string>(K.activeRun(date, input.run, input.pid));
    if (existingId) {
      const existing = await store.get<Run>(K.run(existingId));
      if (existing) return resumeView(store, existing, now);
    }
    const done = await store.hget(K.playerDaily(input.pid, input.run), date);
    if (done) {
      const rec = JSON.parse(done) as DailyRecord & { final?: FinalSummary };
      const r: Run = {
        id: "done", run: input.run, mode: "daily", date, level, pid: input.pid,
        rounds: await buildRounds(store, input.run, "daily", date, level, now), results: [], issuedAt: now, createdAt: now,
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
    rounds: await buildRounds(store, input.run, input.mode, date, level, now, input.mode === "random" ? input.region : undefined),
    results: [],
    issuedAt: now,
    createdAt: now,
    final: null,
  };
  if (r.rounds.some((x) => CORES[x.gameId].bundle)) r.state = { match: emptyMatchState() };

  if (input.mode === "daily") {
    // One official run per player, game and day. A refresh resumes the same run.
    const claimed = await store.set(K.activeRun(date, input.run, input.pid), r.id, { nx: true, ex: TTL.activeRun });
    if (!claimed) {
      const id = await store.get<string>(K.activeRun(date, input.run, input.pid));
      const existing = id ? await store.get<Run>(K.run(id)) : null;
      if (existing) return resumeView(store, existing, now);
    }
  }
  await store.set(K.run(r.id), r, { ex: TTL.run });
  await trackStart(store, input.pid, input.run, input.mode, now);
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
      const bundle = !!CORES[(r.rounds[round] as RoundSpec).gameId].bundle;
      const last = bundle ? r.results.length - 1 : round;
      const nextSpec = r.rounds[last + 1];
      return {
        outcome: outcomes[round] as RoundOutcome,
        outcomes: bundle ? outcomes.slice(round) : undefined,
        next: nextSpec && last + 1 === r.results.length ? { round: last + 1, challenge: publicChallenge(nextSpec.gameId, nextSpec.challenge) } : null,
        final: last === ROUNDS - 1 ? r.final : null,
      };
    }
    if (round !== r.results.length || round >= ROUNDS) throw new RunError("bad_round");

    const spec = r.rounds[round] as RoundSpec;
    const core = CORES[spec.gameId];
    const answer = core.parseAnswer(rawAnswer, spec.challenge);
    if (answer === null) throw new RunError("bad_answer");
    const scorer = core.scorers[spec.scoringVersion];
    if (!scorer) throw new RunError("bad_request", "unknown scoring version");

    // A board (match) answers every remaining round of the same board at once.
    const scored = core.bundle ? r.rounds.slice(round).map((_, k) => round + k) : [round];
    if (isMysteryRound(spec)) {
      // Mystery v2: the guesses checked live on the server are the answer, whatever the client sends.
      const st = r.state?.mystery;
      (answer as { guesses: string[] }).guesses = st && st.round === round ? st.guesses : [];
    }
    if (core.bundle && r.state?.match) {
      // Placements confirmed during live feedback cannot be undone afterwards.
      const a = answer as { assign: number[] };
      for (const [fact, num] of Object.entries(r.state.match.locked)) {
        const f = Number(fact);
        for (let i = 0; i < a.assign.length; i++) if (i !== f && a.assign[i] === num) a.assign[i] = -1;
        a.assign[f] = num;
      }
    }

    // An official run finished long after its day ends is kept, but unranked.
    const official = isOfficial(r, now);
    const ops: BatchOp[] = [];
    const elapsed = now - r.issuedAt;
    for (const i of scored) {
      const sp = r.rounds[i] as RoundSpec;
      const { score, detail } = scorer(sp.challenge, answer, { serverElapsedMs: elapsed, runState: r.state as Record<string, unknown> | undefined, run: r.run, previous: r.results.map((x) => ({ gameId: x.gameId, detail: x.detail })) });
      r.results.push({ gameId: sp.gameId, answer, score, detail, at: now });
      if (official) ops.push(...roundStatOps(r.date, r.run, i, sp.gameId, sp.challenge, answer, detail, score, pid, now));
      ops.push(...roundOps(r.run, r.mode, i, now));
    }
    r.issuedAt = now;
    const final = await saveRun(store, r, official, ops, now);

    const outcomes: RoundOutcome[] = [];
    for (const i of scored) {
      const res = r.results[i] as RoundRecord;
      const community = r.mode === "random" ? null : await getRoundCommunity(store, r.date, r.run, i, res.score, res.gameId, (r.rounds[i] as RoundSpec).challenge);
      outcomes.push({ round: i, gameId: res.gameId, challenge: (r.rounds[i] as RoundSpec).challenge, answer: res.answer, score: res.score, detail: res.detail, community });
    }
    const last = scored[scored.length - 1] as number;
    const nextSpec = r.rounds[last + 1];
    return {
      outcome: outcomes[0] as RoundOutcome,
      outcomes: core.bundle ? outcomes : undefined,
      next: nextSpec ? { round: last + 1, challenge: publicChallenge(nextSpec.gameId, nextSpec.challenge) } : null,
      final,
    };
  } finally {
    await store.del(K.runLock(runId));
  }
}

/** Stores a run after new results; finishes it (leaderboard, streak, community) after the last round. */
async function saveRun(store: Store, r: Run, official: boolean, ops: BatchOp[], now: number): Promise<FinalSummary | null> {
  let final: FinalSummary | null = null;
  if (r.results.length === ROUNDS) {
    final = await finishRun(store, r, official, ops, now);
    r.final = final;
    ops.push(...finishOps(r.run, r.mode, final.total, now - r.createdAt, now));
  }
  ops.push({ op: "set", key: K.run(r.id), value: r, ex: TTL.run });
  await store.batch(ops);

  if (final && official) await fillFinalCommunity(store, r, final);
  if (final) {
    r.final = final;
    await store.set(K.run(r.id), r, { ex: TTL.run });
    if (official) {
      const rec = JSON.parse((await store.hget(K.playerDaily(r.pid, r.run), r.date)) ?? "null") as (DailyRecord & { final?: FinalSummary }) | null;
      if (rec) await store.batch([{ op: "hset", key: K.playerDaily(r.pid, r.run), values: { [r.date]: JSON.stringify({ ...rec, final }) } }]);
    }
  }
  return final;
}

const isOfficial = (r: Run, now: number) => r.mode === "daily" && now < Date.parse(`${addDays(r.date, 1)}T00:00:00Z`) + GRACE_MS;

/** Perception rounds (memory, timing) cannot be retried by reloading once their task was shown. */
export function forfeitsOnReload(gameId: GameId): boolean {
  return GAMES[gameId].category === "basic" && !CORES[gameId].bundle;
}

/**
 * Resuming a run (a reload, or coming back later): a perception round whose task had already
 * been shown is lost (0 points) instead of being shown again for a second scored try.
 */
async function resumeView(store: Store, r: Run, now: number): Promise<RunView> {
  const round = r.results.length;
  const spec = r.rounds[round];
  if (r.seen === round && spec && round < ROUNDS && forfeitsOnReload(spec.gameId)) {
    const lock = await store.set(K.runLock(r.id), 1, { nx: true, px: TTL.lock });
    if (lock) {
      try {
        const fresh = (await store.get<Run>(K.run(r.id))) ?? r;
        if (fresh.seen === round && fresh.results.length === round) {
          fresh.results.push({ gameId: spec.gameId, answer: null, score: 0, detail: null, at: now, forfeit: true });
          fresh.issuedAt = now;
          fresh.seen = undefined;
          await saveRun(store, fresh, isOfficial(fresh, now), [...roundOps(fresh.run, fresh.mode, round, now)], now);
          return viewOf(fresh, await outcomesOf(store, fresh), round);
        }
        r = fresh;
      } finally {
        await store.del(K.runLock(r.id));
      }
    }
  }
  return viewOf(r, await outcomesOf(store, r));
}

/** The client starts showing a round's task (after the countdown). */
export async function markSeen(store: Store, pid: string, runId: string, round: number): Promise<{ ok: true }> {
  const lock = await store.set(K.runLock(runId), 1, { nx: true, px: TTL.lock });
  if (!lock) throw new RunError("busy");
  try {
    const r = await store.get<Run>(K.run(runId));
    if (!r) throw new RunError("not_found");
    if (r.pid !== pid) throw new RunError("forbidden");
    if (r.mode !== "random" && round === r.results.length && round < ROUNDS && r.seen !== round) {
      r.seen = round;
      await store.set(K.run(r.id), r, { ex: TTL.run });
    }
    return { ok: true };
  } finally {
    await store.del(K.runLock(runId));
  }
}

/**
 * Match live feedback: the first two wrong placements are reported (and count
 * as strikes); after that the board goes blind and nothing is revealed until
 * the final answer. Correct placements during live feedback are locked in.
 */
export async function checkPlacement(store: Store, pid: string, runId: string, fact: number, num: number): Promise<CheckResponse> {
  const lock = await store.set(K.runLock(runId), 1, { nx: true, px: TTL.lock });
  if (!lock) throw new RunError("busy");
  try {
    const r = await store.get<Run>(K.run(runId));
    if (!r) throw new RunError("not_found");
    if (r.pid !== pid) throw new RunError("forbidden");
    const spec = r.rounds[r.results.length];
    if (!spec || !CORES[spec.gameId].bundle || !r.state?.match) throw new RunError("bad_round");
    const board = (spec.challenge as MatchChallenge).board;
    if (!Number.isInteger(fact) || !Number.isInteger(num) || fact < 0 || fact >= board.facts.length || num < 0 || num >= board.numbers.length) throw new RunError("bad_answer");
    const st = r.state.match;
    if (st.strikes >= MATCH_STRIKES) return { correct: null, strikes: st.strikes, blind: true };
    if (st.locked[fact] !== undefined) return { correct: st.locked[fact] === num, strikes: st.strikes, blind: false };
    if (Object.values(st.locked).includes(num)) throw new RunError("bad_answer");
    const correct = board.solution![fact] === num;
    if (correct) st.locked[fact] = num;
    else {
      st.strikes += 1;
      st.wrong[fact] = (st.wrong[fact] ?? 0) + 1;
    }
    await store.set(K.run(r.id), r, { ex: TTL.run });
    return { correct, strikes: st.strikes, blind: st.strikes >= MATCH_STRIKES };
  } finally {
    await store.del(K.runLock(runId));
  }
}

function isMysteryRound(spec: RoundSpec | undefined): boolean {
  return spec?.gameId === "mystery" && isMysteryV2(spec.challenge as MysteryChallenge);
}

/**
 * Mystery live guess: records the guess for the current round and answers whether it is
 * right; a wrong guess uncovers the next clue. With cc null it only reports the state
 * (resuming after a reload). Guesses stop at the first right one or when the clues run out.
 */
export async function guessMystery(store: Store, pid: string, runId: string, cc: string | null): Promise<MysteryGuessResponse> {
  const lock = await store.set(K.runLock(runId), 1, { nx: true, px: TTL.lock });
  if (!lock) throw new RunError("busy");
  try {
    const r = await store.get<Run>(K.run(runId));
    if (!r) throw new RunError("not_found");
    if (r.pid !== pid) throw new RunError("forbidden");
    const round = r.results.length;
    const spec = r.rounds[round];
    if (!spec || !isMysteryRound(spec)) throw new RunError("bad_round");
    const c = spec.challenge as Extract<MysteryChallenge, { v: 2 }>;
    const prev = r.state?.mystery;
    const guesses = prev && prev.round === round ? [...prev.guesses] : [];
    const solved = () => guesses.includes(c.answer!.cc);
    if (cc !== null && !solved() && guesses.length < c.total) {
      if (!BY_ID[cc]?.core) throw new RunError("bad_answer");
      if (!guesses.includes(cc)) {
        guesses.push(cc);
        r.state = { ...(r.state ?? {}), mystery: { round, guesses } };
        await store.set(K.run(r.id), r, { ex: TTL.run });
      }
    }
    const correct = solved();
    const wrong = guesses.filter((g) => g !== c.answer!.cc).length;
    return {
      correct,
      guesses: guesses.map((g) => ({ cc: g, name: BY_ID[g]?.name ?? g })),
      clues: c.clues.slice(0, Math.min(c.total, 1 + wrong)),
      done: correct || guesses.length >= c.total,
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
  if (players >= MIN_PLAYERS_PERCENTILE && z !== null) {
    const myTotalKey = Math.floor(z / LB_TIE_SPACE) * LB_TIE_SPACE;
    const lower = await store.zcount(lb, 0, myTotalKey - 1);
    final.betterThan = Math.round((100 * lower) / (players - 1));
  }
  await fillCrowdShape(store, r, final, players);
}

/** For the final comparison: how all totals spread out, and everyone's average per round. */
async function fillCrowdShape(store: Store, r: Run, final: FinalSummary, players: number) {
  if (players < MIN_PLAYERS_DISTRIBUTION) return;
  const lb = K.leaderboard(r.date, r.run);
  // Leaderboard keys are total×100 × LB_TIE_SPACE + tie-break: band k holds totals [5k, 5k+5).
  const band = 500 * LB_TIE_SPACE;
  final.totals = await Promise.all(Array.from({ length: 10 }, (_, k) => store.zcount(lb, k * band, k === 9 ? 5001 * LB_TIE_SPACE : (k + 1) * band - 1)));
  const rounds = await Promise.all(r.rounds.map((_, i) => store.hgetall(K.roundStats(r.date, r.run, i))));
  final.roundAvgs = rounds.map((h) => {
    const n = Number(h.n ?? 0);
    return n >= MIN_PLAYERS_AVERAGE ? round2(Number(h.score ?? 0) / n) : null;
  });
}
