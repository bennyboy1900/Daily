/**
 * Round variants: every basic game has a catalog of task types ("variants") and
 * each run draws five of them. Dailies walk a deterministic, endless deck per game:
 * the catalog is shuffled into a cycle, cycles are chained, and each day takes the
 * next cards. So consecutive days never repeat the same set, every variant comes
 * round regularly, and because each variant randomizes its own parameters (and
 * often combines with modifiers) no two days are ever alike.
 */
import { daysBetween } from "@/lib/daily";
import { createRng, type Rng } from "@/lib/rng";
import type { GenContext } from "./types";

export interface VariantDef<V extends string> {
  id: V;
  /** Rough feel 1 (gentle) … 3 (demanding). Rounds are ordered by it, so a run warms up. */
  tier: 1 | 2 | 3;
  /** How many cards of this variant one deck cycle holds (default 1). Classics get 2. */
  weight?: number;
  /** Random mode: which levels may draw it (default all). */
  levels?: GenContext["level"][];
}

const EPOCH = "2026-12-17";

/** The deck cycle for a game: each variant `weight` times, shuffled, no two equal cards adjacent. */
function cycle<V extends string>(game: string, catalog: readonly VariantDef<V>[], k: number): V[] {
  const rng = createRng(`${game}:deck:${k}`);
  const cards = catalog.flatMap((v) => Array<V>(v.weight ?? 1).fill(v.id));
  for (let attempt = 0; attempt < 30; attempt++) {
    const s = rng.shuffle(cards);
    if (s.every((c, i) => i === 0 || c !== s[i - 1])) return s;
  }
  return rng.shuffle(cards);
}

/** Cards `from` … `from + n − 1` of the endless chained deck. */
function deckSlice<V extends string>(game: string, catalog: readonly VariantDef<V>[], from: number, n: number): V[] {
  const len = catalog.reduce((s, v) => s + (v.weight ?? 1), 0);
  const out: V[] = [];
  let i = from;
  let cur = Math.floor(i / len);
  let cards = cycle(game, catalog, cur);
  // Skip cards already in today's hand (possible where two cycles meet); the deck keeps going.
  for (let guard = 0; out.length < n && guard < n * 8; guard++, i++) {
    const k = Math.floor(i / len);
    if (k !== cur) {
      cur = k;
      cards = cycle(game, catalog, k);
    }
    const c = cards[i % len]!;
    if (!out.includes(c)) out.push(c);
  }
  return out;
}

/**
 * Picks the variants of a five-round run, ordered gentle → demanding.
 * `fixed` pins variants for some slots (e.g. a classic opener); the rest come from the deck.
 * `ctx.variant` (lab/testing) forces one variant for every round.
 */
export function pickVariants<V extends string>(game: string, rng: Rng, ctx: GenContext, catalog: readonly VariantDef<V>[], opts: { rounds?: number; opener?: V } = {}): V[] {
  const rounds = opts.rounds ?? 5;
  const forced = ctx.variant as V | undefined;
  if (forced && catalog.some((v) => v.id === forced)) return Array<V>(rounds).fill(forced);
  const need = rounds - (opts.opener ? 1 : 0);
  let drawn: V[];
  if (ctx.daily && ctx.asOf) {
    const day = Math.max(0, daysBetween(EPOCH, ctx.asOf));
    drawn = deckSlice(game, catalog.filter((v) => v.id !== opts.opener), day * need, need);
  } else {
    const pool = catalog.filter((v) => v.id !== opts.opener && (!v.levels || v.levels.includes(ctx.level)));
    const bag = pool.flatMap((v) => Array<V>(v.weight ?? 1).fill(v.id));
    drawn = [];
    for (const c of rng.shuffle(bag)) if (!drawn.includes(c) && drawn.length < need) drawn.push(c);
  }
  const tier = (id: V) => catalog.find((v) => v.id === id)?.tier ?? 2;
  // Stable sort by tier keeps the deck order among equals.
  drawn = drawn.map((v, i) => [v, i] as const).sort((a, b) => tier(a[0]) - tier(b[0]) || a[1] - b[1]).map(([v]) => v);
  return opts.opener ? [opts.opener, ...drawn] : drawn;
}

/** Catalog ids, for the lab and tests. */
export const variantIds = <V extends string>(catalog: readonly VariantDef<V>[]) => catalog.map((v) => v.id);
