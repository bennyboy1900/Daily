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
 * never depends on a cron job.
 */
import { CORES, dailyRounds, isContentGame, mixGames, mixRounds, roundRefs, type RoundSpec } from "@/games/cores";
import type { GameId, RunId } from "@/games/types";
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
  refs: string[];
  rounds: RoundSpec[];
}

/** Content used in a daily is not reused for this many days (if the pool allows). */
export const COOLDOWN_DAYS = 240;

export function needsManifest(run: RunId): boolean {
  return run === "mix" ? true : isContentGame(run);
}

const idOf = (ref: string) => ref.replace(/@\d+$/, "");

async function recentlyUsed(store: Store, games: GameId[], date: string): Promise<Set<string>> {
  const since = addDays(date, -COOLDOWN_DAYS);
  const out = new Set<string>();
  for (const g of games) {
    const h = await store.hgetall(K.contentUsed(g));
    for (const [id, d] of Object.entries(h)) if (d >= since && d !== date) out.add(id);
  }
  return out;
}

async function build(store: Store, date: string, run: RunId, salt: number): Promise<RoundSpec[]> {
  const pool = await loadPool(store);
  if (run === "mix") {
    // Mix content must differ from the same day's regular dailies.
    const games = mixGames(date).filter(isContentGame);
    const exclude = new Set<string>();
    for (const g of games) for (const ref of (await getManifest(store, date, g)).refs) exclude.add(idOf(ref));
    for (const id of await recentlyUsed(store, games, date)) exclude.add(id);
    try {
      return mixRounds(date, { pool, exclude, salt });
    } catch {
      return mixRounds(date, { pool, exclude: new Set(exclude), salt: salt + 1000 });
    }
  }
  const exclude = await recentlyUsed(store, [run], date);
  try {
    return dailyRounds(date, run, { pool, exclude, salt });
  } catch {
    // Pool too small for the cooldown: fall back to the full pool rather than fail the day.
    return dailyRounds(date, run, { pool, salt });
  }
}

/** Returns the manifest, creating it (atomically, once) if needed. */
export async function getManifest(store: Store, date: string, run: RunId, opts: { publish?: boolean; now?: number } = {}): Promise<Manifest> {
  const key = K.manifest(date, run);
  const existing = await store.get<Manifest>(key);
  if (existing) {
    if (opts.publish && !existing.publishedAt) {
      existing.publishedAt = opts.now ?? Date.now();
      await store.set(key, existing);
    }
    return existing;
  }
  const rounds = await build(store, date, run, 0);
  const m: Manifest = {
    date, run, createdAt: opts.now ?? Date.now(), publishedAt: opts.publish ? (opts.now ?? Date.now()) : null, salt: 0,
    refs: roundRefs(rounds), rounds,
  };
  const created = await store.set(key, m, { nx: true });
  if (!created) return (await store.get<Manifest>(key)) as Manifest;
  await markUsed(store, m);
  return m;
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
  const m: Manifest = { date, run, createdAt: Date.now(), publishedAt: null, salt, refs: roundRefs(rounds), rounds };
  await store.set(key, m);
  await markUsed(store, m);
  return m;
}
