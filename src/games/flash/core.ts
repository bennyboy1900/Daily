import { qualityScore } from "@/lib/scoring";
import type { Rng } from "@/lib/rng";
import { int, isObj, type GameCore, type GenContext } from "../types";

export interface FlashChallenge {
  size: number;
  lit: number[];
  showMs: number;
}
export interface FlashAnswer {
  picked: number[];
}
export interface FlashDetail {
  hits: number;
  misses: number;
  wrong: number;
  f1: number;
}

const ROUNDS = [
  { size: 3, count: 3, show: 1300 },
  { size: 4, count: 4, show: 1300 },
  { size: 4, count: 6, show: 1500 },
  { size: 5, count: 8, show: 1700 },
  { size: 6, count: 10, show: 1900 },
] as const;
const LEVEL_TIME = { easy: 1.4, normal: 1, hard: 0.75 } as const;

function fair(size: number, lit: number[]): boolean {
  // No row or column may be almost entirely lit, and not every lit cell may sit on one line.
  for (let k = 0; k < size; k++) {
    const row = lit.filter((i) => Math.floor(i / size) === k).length;
    const col = lit.filter((i) => i % size === k).length;
    if (row >= size && size > 3) return false;
    if (col >= size && size > 3) return false;
    if (row === lit.length || col === lit.length) return false;
  }
  return true;
}

function generateV1(rng: Rng, ctx: GenContext): FlashChallenge[] {
  return ROUNDS.map((r) => {
    const cells = Array.from({ length: r.size * r.size }, (_, i) => i);
    let lit: number[] = [];
    for (let attempt = 0; attempt < 100; attempt++) {
      lit = rng.shuffle(cells).slice(0, r.count).sort((a, b) => a - b);
      if (fair(r.size, lit)) break;
    }
    return { size: r.size, lit, showMs: Math.round(r.show * LEVEL_TIME[ctx.level]) };
  });
}

/** F1² mapped to 1..10, so tapping every tile is never worth it. */
function scoreV1(c: FlashChallenge, a: FlashAnswer) {
  const lit = new Set(c.lit);
  const hits = a.picked.filter((i) => lit.has(i)).length;
  const wrong = a.picked.length - hits;
  const misses = c.lit.length - hits;
  const precision = a.picked.length ? hits / a.picked.length : 0;
  const recall = hits / c.lit.length;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  return { score: qualityScore(f1 * f1), detail: { hits, misses, wrong, f1: Math.round(f1 * 1000) / 1000 } };
}

export const flashCore: GameCore<FlashChallenge, FlashAnswer, FlashDetail> = {
  id: "flash",
  gameVersion: 1,
  generators: { 1: generateV1 },
  generatorSchedule: [{ version: 1, since: "2000-01-01" }],
  scorers: { 1: scoreV1 },
  scoringSchedule: [{ version: 1, since: "2000-01-01" }],
  parseAnswer(raw, c) {
    if (!isObj(raw) || !Array.isArray(raw.picked)) return null;
    const n = c.size * c.size;
    if (raw.picked.length > n) return null;
    const out = new Set<number>();
    for (const p of raw.picked) {
      const i = int(p, 0, n - 1);
      if (i === null) return null;
      out.add(i);
    }
    return { picked: [...out].sort((a, b) => a - b) };
  },
  contribute(c, a, d) {
    const picked = new Set(a.picked);
    return { sums: { f1: d.f1 }, buckets: c.lit.filter((i) => !picked.has(i)).map((i) => `m:${i}`) };
  },
};
