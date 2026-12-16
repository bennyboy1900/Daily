/**
 * Pure content pool: filtering and deterministic picking. No I/O here, so it
 * runs identically on the server, in tests and in the admin "test this item" preview.
 */
import type { Rng } from "@/lib/rng";
import { liveGames, type GameId, type Level } from "@/games/types";
import type { ContentItem, ContentType, ItemOf } from "./types";

/** Target difficulty (1..5) per round. Dailies ramp; random mode follows the chosen level. */
export const DIFFICULTY_CURVE: Record<Level | "daily", number[]> = {
  daily: [1, 2, 3, 4, 5],
  easy: [1, 1, 2, 2, 3],
  normal: [1, 2, 3, 3, 4],
  hard: [3, 4, 4, 5, 5],
};

export interface PickOptions {
  /** ISO date: only items added on or before it are eligible (dailies). */
  asOf?: string;
  /** Content ids to avoid (recently used, or already in today's other games). */
  exclude?: ReadonlySet<string>;
  /** Extra filter. */
  filter?: (item: ContentItem) => boolean;
}

export class ContentPool {
  private byId = new Map<string, ContentItem>();
  constructor(items: readonly ContentItem[]) {
    for (const it of items) {
      // Items saved before a game was retired may still name it.
      const games = liveGames(it.games);
      this.byId.set(it.id, games.length === it.games.length && games.every((g, i) => g === it.games[i]) ? it : ({ ...it, games } as ContentItem));
    }
  }
  get size() {
    return this.byId.size;
  }
  get(id: string): ContentItem | undefined {
    return this.byId.get(id);
  }
  all(): ContentItem[] {
    return [...this.byId.values()];
  }
  /** Approved items playable in a game. */
  eligible(game: GameId, opts: PickOptions = {}): ContentItem[] {
    const out: ContentItem[] = [];
    for (const it of this.byId.values()) {
      if (it.status !== "approved" || !it.games.includes(game)) continue;
      if (opts.asOf && it.addedAt > opts.asOf) continue;
      if (opts.exclude?.has(it.id)) continue;
      if (opts.filter && !opts.filter(it)) continue;
      out.push(it);
    }
    // Stable order independent of insertion order, so picks are reproducible.
    return out.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }
  eligibleOf<T extends ContentType>(type: T, game: GameId, opts: PickOptions = {}): ItemOf<T>[] {
    return this.eligible(game, { ...opts, filter: (i) => i.type === type && (!opts.filter || opts.filter(i)) }) as ItemOf<T>[];
  }
}

/**
 * Picks one item per target difficulty: closest difficulty first, prefers topics
 * not used yet in this run, random among equals. Falls back gracefully when
 * a band is empty (and to recently used items if the pool is exhausted).
 */
export function pickByCurve<T extends ContentItem>(rng: Rng, items: readonly T[], targets: number[], key: (i: T) => string = (i) => i.topic): T[] {
  const chosen: T[] = [];
  const used = new Set<string>();
  const usedKeys = new Set<string>();
  const shuffled = rng.shuffle(items);
  for (const target of targets) {
    let best: T | null = null;
    let bestCost = Infinity;
    for (const it of shuffled) {
      if (used.has(it.id)) continue;
      const cost = Math.abs(it.difficulty - target) + (usedKeys.has(key(it)) ? 0.75 : 0);
      if (cost < bestCost) {
        best = it;
        bestCost = cost;
        if (cost === 0) break;
      }
    }
    if (!best) break;
    chosen.push(best);
    used.add(best.id);
    usedKeys.add(key(best));
  }
  return chosen;
}
