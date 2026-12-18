/**
 * Daily manifests: the frozen composition of every content-based daily.
 *
 * The first time a daily is needed (a player opens it, the optional cron job
 * prepares it, or the admin previews it) its rounds are generated
 * deterministically from the date and the approved pool, then stored with
 * SET NX. From then on that exact snapshot — content included — is what
 * everybody plays, and later imports or edits can never change it. Archive
 * replays read the same manifest.
 *
 * Days nobody opened are generated on first access from the pool as it was
 * on that date (items added later are ignored via `addedAt`), so availability
 * never depends on a cron job. A daily cron (and the admin) still plans the
 * coming weeks ahead with `planAhead`, so they can be checked in the studio.
 *
 * When the pool runs low, the cooldown shrinks step by step (240 → … → 0 days):
 * the questions that were used longest ago come back first, and no daily is ever
 * left empty.
 */
import { CORES, dailyRounds, isContentGame, mixGames, mixRounds, roundRefs, type RoundSpec } from "@/games/cores";
import { runSince } from "@/games/meta";
import { GAME_IDS, type GameId, type RunId } from "@/games/types";
import { addDays } from "@/lib/daily";
import { loadPool } from "./content";
import { K } from "./keys";
import type { Store } from "./store";

export interface Manifest {
  date: string;
  run: RunId;
  createdAt: number;
  /** First time a player received it. Unpublished manifests may still be recomposed. */
  publishedAt: number | null;
  salt: number;
  /** Content edition the manifest was built from (missing = 1). */
  edition?: number;
  refs: string[];
  rounds: RoundSpec[];
}

/** Content used in a daily is not reused for this many days (if the pool allows). */
export const COOLDOWN_DAYS = 240;
/** Shorter cooldowns tried in turn once the pool cannot fill a daily: oldest content returns first. */
export const COOLDOWN_STEPS = [COOLDOWN_DAYS, 180, 120, 90, 60, 30, 14, 7, 0];
/** How far ahead the cron job plans content dailies. */
export const PLAN_DAYS = 30;

/**
 * Bumped when the question catalogue is replaced. Manifests nobody has played yet
 * (planned ahead, or opened only by the studio) are rebuilt from the new catalogue;
 * published ones never change.
 */
export const CONTENT_EDITION = 6;

/**
 * Ben, 18.12.: the big new trivia catalogue goes live the same day, so the dailies of
 * these days are rebuilt once even though they are already published. Their old
 * questions are released from the cooldown and come back on the next days. Runs that
 * were started before keep the rounds they were given.
 */
export const REBUILD_PUBLISHED = { from: "2026-12-18", until: "2026-12-18", edition: 6 };

function rebuildDue(m: Manifest): boolean {
  if ((m.edition ?? 1) >= CONTENT_EDITION) return false;
  if (!m.publishedAt) return true;
  return m.date >= REBUILD_PUBLISHED.from && m.date <= REBUILD_PUBLISHED.until && (m.edition ?? 1) < REBUILD_PUBLISHED.edition;
}

export function needsManifest(run: RunId): boolean {
  return run === "mix" ? true : isContentGame(run);
}

const idOf = (ref: string) => ref.replace(/@\d+$/, "");

type UsedLog = Record<string, string>[];

async function usedLog(store: Store, games: GameId[]): Promise<UsedLog> {
  return games.length ? store.hgetallMany(games.map((g) => K.contentUsed(g))) : [];
}

/**
 * Ids used within `days` days around `date` (dailies planned ahead count too), never
 * including `date` itself. With days = 0 nothing is excluded.
 */
function recentIds(log: UsedLog, date: string, days: number): Set<string> {
  const out = new Set<string>();
  if (days <= 0) return out;
  const since = addDays(date, -days), until = addDays(date, days);
  for (const h of log) for (const [id, d] of Object.entries(h)) if (d >= since && d <= until && d !== date) out.add(id);
  return out;
}

/** Tries the full cooldown first, then shorter ones, so the least recently used content returns first. */
function withCooldown<T>(log: UsedLog, date: string, base: Set<string>, make: (exclude: Set<string>, attempt: number) => T): T {
  let last: unknown;
  for (const [i, days] of COOLDOWN_STEPS.entries()) {
    const exclude = new Set([...base, ...recentIds(log, date, days)]);
    try {
      return make(exclude, i);
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

async function build(store: Store, date: string, run: RunId, salt: number): Promise<RoundSpec[]> {
  const pool = await loadPool(store);
  if (run === "mix") {
    // Mix content should differ from the same day's regular dailies (if the pool allows).
    const games = mixGames(date).filter(isContentGame);
    const sameDay = new Set<string>();
    for (const g of games) for (const ref of (await getManifest(store, date, g)).refs) sameDay.add(idOf(ref));
    const log = await usedLog(store, games);
    try {
      return withCooldown(log, date, sameDay, (exclude) => mixRounds(date, { pool, exclude, salt }));
    } catch {
      return withCooldown(log, date, new Set(), (exclude) => mixRounds(date, { pool, exclude, salt: salt + 1000 }));
    }
  }
  const log = await usedLog(store, [run]);
  // The first attempt keeps the original seed, so dailies already built stay reproducible.
  return withCooldown(log, date, new Set(), (exclude) => dailyRounds(date, run, { pool, exclude, salt }));
}

/** Returns the manifest, creating it (atomically, once) if needed. */
export async function getManifest(store: Store, date: string, run: RunId, opts: { publish?: boolean; now?: number } = {}): Promise<Manifest> {
  const key = K.manifest(date, run);
  let existing = await store.get<Manifest>(key);
  if (existing && rebuildDue(existing)) {
    await releaseUsed(store, existing);
    const rounds = await build(store, date, run, existing.salt);
    existing = { ...existing, edition: CONTENT_EDITION, refs: roundRefs(rounds), rounds };
    await store.set(key, existing);
    await markUsed(store, existing);
  }
  if (existing) {
    if (opts.publish && !existing.publishedAt) {
      existing.publishedAt = opts.now ?? Date.now();
      await store.set(key, existing);
    }
    return existing;
  }
  const rounds = await build(store, date, run, 0);
  const m: Manifest = {
    date, run, createdAt: opts.now ?? Date.now(), publishedAt: opts.publish ? (opts.now ?? Date.now()) : null, salt: 0, edition: CONTENT_EDITION,
    refs: roundRefs(rounds), rounds,
  };
  const created = await store.set(key, m, { nx: true });
  if (!created) return (await store.get<Manifest>(key)) as Manifest;
  await markUsed(store, m);
  return m;
}

/** Takes a manifest's content out of the cooldown log (only where it is still logged for that day). */
async function releaseUsed(store: Store, m: Manifest) {
  const byGame = new Map<GameId, string[]>();
  for (const r of m.rounds) for (const ref of CORES[r.gameId].contentRefs?.(r.challenge) ?? []) byGame.set(r.gameId, [...(byGame.get(r.gameId) ?? []), idOf(ref)]);
  const games = [...byGame.keys()];
  if (!games.length) return;
  const logs = await usedLog(store, games);
  const ops = games
    .map((g, i) => ({ op: "hdel" as const, key: K.contentUsed(g), fields: (byGame.get(g) ?? []).filter((id) => logs[i]?.[id] === m.date) }))
    .filter((o) => o.fields.length);
  if (ops.length) await store.batch(ops);
}

async function markUsed(store: Store, m: Manifest) {
  const byGame = new Map<GameId, Record<string, string>>();
  for (const r of m.rounds) {
    for (const ref of CORES[r.gameId].contentRefs?.(r.challenge) ?? []) {
      const h = byGame.get(r.gameId) ?? {};
      h[idOf(ref)] = m.date;
      byGame.set(r.gameId, h);
    }
  }
  await store.batch([...byGame].map(([g, values]) => ({ op: "hset" as const, key: K.contentUsed(g), values })));
}

export interface PlanResult {
  date: string;
  run: RunId;
  ok: boolean;
  created: boolean;
  error?: string;
}

/**
 * Builds the manifests of every content daily (and the mix) for the next `days`
 * days, in date order, so the cooldown sees each earlier day. Existing manifests
 * are left exactly as they are.
 */
export async function planAhead(store: Store, from: string, days = PLAN_DAYS): Promise<PlanResult[]> {
  const runs: RunId[] = [...GAME_IDS.filter(isContentGame), "mix"];
  const out: PlanResult[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(from, i);
    for (const run of runs) {
      if (date < runSince(run)) continue;
      try {
        const had = await store.get(K.manifest(date, run));
        await getManifest(store, date, run);
        out.push({ date, run, ok: true, created: !had });
      } catch (e) {
        out.push({ date, run, ok: false, created: false, error: (e as Error).message });
      }
    }
  }
  return out;
}

/** The rounds every player gets for an official daily (or its archive replay). */
export async function officialRounds(store: Store, date: string, run: RunId, opts: { publish?: boolean; now?: number } = {}): Promise<RoundSpec[]> {
  if (!needsManifest(run)) return dailyRounds(date, run as GameId);
  return (await getManifest(store, date, run, opts)).rounds;
}

/** Admin: rebuild a daily that nobody has played yet. Published dailies are immutable. */
export async function recompose(store: Store, date: string, run: RunId, today: string): Promise<Manifest> {
  if (date <= today) throw new Error("only future dailies can be recomposed");
  const key = K.manifest(date, run);
  const old = await store.get<Manifest>(key);
  if (old?.publishedAt) throw new Error("already published");
  if (old) {
    const ops = [];
    for (const r of old.rounds)
      for (const ref of CORES[r.gameId].contentRefs?.(r.challenge) ?? []) ops.push({ op: "hdel" as const, key: K.contentUsed(r.gameId), fields: [idOf(ref)] });
    await store.batch(ops);
  }
  const salt = (old?.salt ?? 0) + 1;
  const rounds = await build(store, date, run, salt);
  const m: Manifest = { date, run, createdAt: Date.now(), publishedAt: null, salt, edition: CONTENT_EDITION, refs: roundRefs(rounds), rounds };
  await store.set(key, m);
  await markUsed(store, m);
  return m;
}

/**
 * The games of a day's mix as players will get them: a manifest that already
 * exists (planned or published) wins over the current mix rules.
 */
export async function plannedMixGames(store: Store, date: string): Promise<GameId[]> {
  const m = await store.get<Manifest>(K.manifest(date, "mix")).catch(() => null);
  return m?.rounds?.length ? m.rounds.map((r) => r.gameId) : mixGames(date);
}
