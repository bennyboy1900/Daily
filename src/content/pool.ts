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
      if (it.retiredAt && (!opts.asOf || opts.asOf >= it.retiredAt)) continue;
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
export function pickByCurve<T extends ContentItem>(rng: Rng, items: readonly T[], targets: number[], key: (i: T) => string = (i) => i.topic, diverse = false): T[] {
  const chosen: T[] = [];
  const used = new Set<string>();
  const usedKeys = new Map<string, number>();
  const usedTopics = new Map<string, number>();
  const usedSources = new Map<string, number>();
  const usedWords = new Map<string, number>();
  const shuffled = rng.shuffle(items);
  for (const target of targets) {
    let best: T | null = null;
    let bestCost = Infinity;
    for (const it of shuffled) {
      if (used.has(it.id)) continue;
      let cost = Math.abs(it.difficulty - target);
      if (diverse) {
        // Five rounds should feel like five different questions: the same family
        // (series, dataset, subject) costs far more than a step in difficulty.
        cost += 5 * (usedKeys.get(key(it)) ?? 0) + 1.2 * (usedTopics.get(it.topic) ?? 0) + 1.5 * (usedSources.get(it.source.name) ?? 0);
        for (const w of subjectWords(it)) cost += 1.5 * (usedWords.get(w) ?? 0);
      } else if (usedKeys.has(key(it))) cost += 0.75;
      if (cost < bestCost) {
        best = it;
        bestCost = cost;
        if (cost === 0) break;
      }
    }
    if (!best) break;
    chosen.push(best);
    used.add(best.id);
    const bump = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
    bump(usedKeys, key(best));
    bump(usedTopics, best.topic);
    bump(usedSources, best.source.name);
    for (const w of subjectWords(best)) bump(usedWords, w);
  }
  return chosen;
}

const STOP = new Set(["the", "and", "for", "with", "from", "that", "what", "which", "share", "percent", "people", "population", "world", "total", "average", "price", "year", "years", "number", "how", "many", "much", "was", "were", "did", "does", "per", "its", "their", "this", "into", "than", "more", "most", "less", "of", "in", "on", "a", "an", "to", "by", "as", "at", "is"]);

/** Content words of an item's title, to keep near-duplicates apart within one daily. */
function subjectWords(it: ContentItem): string[] {
  const raw = (it as unknown as { title?: string; question?: string }).title ?? (it as unknown as { question?: string }).question ?? "";
  return [...new Set(raw.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(" ").filter((w) => w.length > 3 && !STOP.has(w)))];
}
