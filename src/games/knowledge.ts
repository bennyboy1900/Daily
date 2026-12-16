/** Helpers shared by the knowledge games (Trivia, Numbers & Data). */
import type { ContentItem, ImageRef, Source } from "@/content/types";
import type { Rng } from "@/lib/rng";
import { DIFFICULTY_CURVE } from "@/content/pool";
import type { GenContext } from "./types";

/** Difficulty targets for the five rounds of this context. */
export function targets(ctx: GenContext): number[] {
  return ctx.daily ? DIFFICULTY_CURVE.daily : DIFFICULTY_CURVE[ctx.level];
}

const NICE = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8];

/** Largest "nice" number (1, 2, 2.5, 5 × 10^k) ≤ v. */
export function niceFloor(v: number): number {
  if (v <= 0) return 0;
  const p = 10 ** Math.floor(Math.log10(v));
  let best = p;
  for (const n of NICE) if (n * p <= v + 1e-12) best = n * p;
  return best;
}

/** Smallest nice number ≥ v. */
export function niceCeil(v: number): number {
  if (v <= 0) return 0;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const n of [...NICE, 10]) if (n * p >= v - 1e-12) return n * p;
  return 10 * p;
}

/**
 * Slider bounds on a log scale that contain the answer at a random position,
 * with random, nice-looking ends: the bounds never reveal the answer.
 */
export function logBounds(rng: Rng, value: number, spanDecades: [number, number] = [2.2, 3.2]): { min: number; max: number } {
  const span = rng.range(spanDecades[0], spanDecades[1]);
  const below = span * rng.range(0.2, 0.8);
  const min = niceFloor(value / 10 ** below);
  const max = niceCeil(value * 10 ** (span - below));
  return { min: Math.max(min, value >= 1 ? 0.01 : value / 1000), max };
}

/** Linear bounds with the answer at a random position. */
export function linBounds(rng: Rng, value: number, width: number, floor = -Infinity, ceil = Infinity): { min: number; max: number } {
  const w = niceCeil(width);
  let min = value - w * rng.range(0.15, 0.85);
  const step = niceFloor(w / 10);
  min = Math.floor(min / step) * step;
  let max = min + w;
  if (min < floor) {
    max += floor - min;
    min = floor;
  }
  if (max > ceil) {
    min -= max - ceil;
    max = ceil;
  }
  return { min: Math.max(floor, min), max };
}

/** What every knowledge round reveals after answering. */
export interface Reveal {
  ref: string;
  explain?: string;
  source: Source;
}

export function reveal(item: ContentItem): Reveal {
  return { ref: `${item.id}@${item.v}`, explain: item.explain, source: item.source };
}

export function imageOf(item: { image?: ImageRef }): ImageRef | undefined {
  return item.image;
}

/** Number of pairs (i<j) whose relative order matches the truth. */
export function concordantPairs(order: number[], values: number[]): number {
  let c = 0;
  for (let i = 0; i < order.length; i++)
    for (let j = i + 1; j < order.length; j++) {
      const a = values[order[i] as number] as number;
      const b = values[order[j] as number] as number;
      if (a >= b) c++;
    }
  return c;
}

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? (s[m] as number) : ((s[m - 1] as number) + (s[m] as number)) / 2;
}

export function quantile(xs: number[], q: number): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return (s[lo] as number) + ((s[hi] as number) - (s[lo] as number)) * (pos - lo);
}

export function mean(xs: number[]): number | null {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

/** Throws a clear error when a content game cannot fill five rounds. */
export function need<T>(items: T[], n: number, game: string): T[] {
  if (items.length < n) throw new Error(`content pool too small for ${game}: ${items.length}/${n}`);
  return items;
}
