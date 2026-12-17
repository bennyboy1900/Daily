import { qualityScore } from "@/lib/scoring";
import type { Rng } from "@/lib/rng";
import { int, isObj, type GameCore, type GenContext } from "../types";
import { pickVariants, type VariantDef } from "../variety";

/** v2 round twists. all: everything at once. waves: two or three bursts, remember all of them.
 *  trail: tiles light one after another. decoy: grey decoys flash too, tap only the colored ones. */
export type FlashMode = "all" | "waves" | "trail" | "decoy" | "order"
  /** v4: reverse (tap the sequence backwards), mirror (tap the mirror image), rotate (the board turns,
   *  tap where they are now), missing / added (a second look: tap what vanished / what is new),
   *  colors (two colors; which to tap is asked afterwards). */
  | "reverse" | "mirror" | "rotate" | "missing" | "added" | "colors";
export interface FlashChallenge {
  size: number;
  /** The tiles to tap. */
  lit: number[];
  showMs: number;
  mode?: FlashMode;
  /** waves/trail: groups shown one after another, `stepMs` each. */
  steps?: number[][];
  stepMs?: number;
  /** decoy: tiles that flash in grey and must not be tapped. */
  decoys?: number[];
  /** order (v3): the tiles light one after another and must be tapped in that order. */
  order?: number[];
  /** v4: per-step durations when steps are uneven (missing/added: look, blank, second look). */
  stepTimes?: number[];
  /** v4 mirror/rotate: what is lit during the look (`lit` is where to tap). */
  shown?: number[];
  /** v4 rotate: clockwise quarter turns after the look. */
  turn?: 90 | -90 | 180;
  /** v4 colors: the tiles in the other color; `blue` says the asked tiles were the blue ones. */
  other?: number[];
  blue?: boolean;
}
export interface FlashAnswer {
  picked: number[];
}
export interface FlashDetail {
  hits: number;
  misses: number;
  wrong: number;
  f1: number;
  /** order rounds: longest run of tiles tapped in the right order. */
  inOrder?: number;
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

const V2_ROUNDS = [
  { size: 4, count: 4, show: 1300 },
  { size: 4, count: 6, show: 1500 },
  { size: 5, count: 7, show: 1600 },
  { size: 5, count: 9, show: 1800 },
  { size: 6, count: 11, show: 2000 },
] as const;
/** Random mode: easy is one size smaller with fewer tiles, hard bigger with more. */
const LEVEL_GRID = { easy: { size: -1, count: 0.7 }, normal: { size: 0, count: 1 }, hard: { size: 1, count: 1.3 } } as const;

function pickLit(rng: Rng, size: number, count: number, avoid: ReadonlySet<number> = new Set()): number[] {
  const cells = Array.from({ length: size * size }, (_, i) => i).filter((i) => !avoid.has(i));
  let lit: number[] = [];
  for (let attempt = 0; attempt < 100; attempt++) {
    lit = rng.shuffle(cells).slice(0, count).sort((a, b) => a - b);
    if (fair(size, lit)) break;
  }
  return lit;
}

function generateV2(rng: Rng, ctx: GenContext): FlashChallenge[] {
  const modes: FlashMode[] = ["all", ...rng.shuffle<FlashMode>(["waves", "trail", "decoy"]), rng.pick<FlashMode>(["waves", "decoy"])];
  const time = LEVEL_TIME[ctx.level];
  const lv = ctx.daily ? LEVEL_GRID.normal : LEVEL_GRID[ctx.level];
  return V2_ROUNDS.map((r, i) => {
    const mode = modes[i]!;
    const size = Math.max(3, r.size + lv.size);
    const count = Math.max(3, Math.min(size * size - 3, Math.round(r.count * lv.count)));
    if (mode === "waves") {
      const waves = count >= 8 ? 3 : 2;
      const lit = pickLit(rng, size, count);
      const order = rng.shuffle(lit);
      const steps = Array.from({ length: waves }, (_, w) => order.filter((_, k) => k % waves === w).sort((a, b) => a - b));
      const stepMs = Math.round(r.show * 0.62 * time);
      return { size, lit, mode, steps, stepMs, showMs: stepMs * waves };
    }
    if (mode === "trail") {
      const n = Math.max(3, Math.round(count * 0.8));
      const lit = pickLit(rng, size, n);
      const steps = rng.shuffle(lit).map((x) => [x]);
      const stepMs = Math.round(430 * time);
      return { size, lit, mode, steps, stepMs, showMs: stepMs * n + 200 };
    }
    if (mode === "decoy") {
      const lit = pickLit(rng, size, count);
      const decoys = pickLit(rng, size, Math.max(2, Math.round(count * 0.5)), new Set(lit));
      return { size, lit, mode, decoys, showMs: Math.round(r.show * 1.15 * time) };
    }
    return { size, lit: pickLit(rng, size, count), mode, showMs: Math.round(r.show * time) };
  });
}

/**
 * v3 (harder): fewer and shorter looks, more tiles, and two sequence rounds in
 * which the order counts: one short, one long at the end.
 */
const V3_ROUNDS: { size: number; count: number; show: number }[] = [
  { size: 4, count: 6, show: 1100 },
  { size: 4, count: 5, show: 420 },
  { size: 5, count: 9, show: 1400 },
  { size: 5, count: 10, show: 1500 },
  { size: 5, count: 7, show: 380 },
];

function generateV3(rng: Rng, ctx: GenContext): FlashChallenge[] {
  const twists = rng.shuffle<FlashMode>(["waves", "decoy"]);
  const modes: FlashMode[] = ["all", "order", twists[0]!, twists[1]!, "order"];
  const time = LEVEL_TIME[ctx.daily ? "normal" : ctx.level];
  const lv = ctx.daily ? LEVEL_GRID.normal : LEVEL_GRID[ctx.level];
  return V3_ROUNDS.map((r, i) => {
    const mode = modes[i]!;
    const size = Math.max(3, r.size + lv.size);
    const count = Math.max(3, Math.min(size * size - 3, Math.round(r.count * lv.count)));
    if (mode === "order") {
      const lit = pickLit(rng, size, count);
      const order = rng.shuffle(lit);
      const stepMs = Math.round(r.show * time);
      return { size, lit, mode, order, steps: order.map((x) => [x]), stepMs, showMs: stepMs * count + 150 };
    }
    if (mode === "waves") {
      const lit = pickLit(rng, size, count);
      const ord = rng.shuffle(lit);
      const steps = Array.from({ length: 3 }, (_, w) => ord.filter((_, k) => k % 3 === w).sort((a, b) => a - b));
      const stepMs = Math.round(r.show * 0.5 * time);
      return { size, lit, mode, steps, stepMs, showMs: stepMs * 3 };
    }
    if (mode === "decoy") {
      const lit = pickLit(rng, size, count);
      const decoys = pickLit(rng, size, Math.max(3, Math.round(count * 0.7)), new Set(lit));
      return { size, lit, mode, decoys, showMs: Math.round(r.show * time) };
    }
    return { size, lit: pickLit(rng, size, count), mode, showMs: Math.round(r.show * time) };
  });
}


// ---------------------------------------------------------------- v4: variant deck

export const FLASH_VARIANTS: readonly VariantDef<FlashMode>[] = [
  { id: "all", tier: 1, weight: 2 },
  { id: "trail", tier: 1 },
  { id: "added", tier: 1 },
  { id: "waves", tier: 2 },
  { id: "decoy", tier: 2 },
  { id: "missing", tier: 2 },
  { id: "colors", tier: 2 },
  { id: "mirror", tier: 2 },
  { id: "order", tier: 3 },
  { id: "reverse", tier: 3 },
  { id: "rotate", tier: 3 },
];

export const rotateCell = (i: number, n: number, turn: number) => {
  const x = i % n, y = Math.floor(i / n);
  const [nx, ny] = turn === 90 ? [n - 1 - y, x] : turn === -90 ? [y, n - 1 - x] : [n - 1 - x, n - 1 - y];
  return ny * n + nx;
};
export const mirrorCell = (i: number, n: number) => Math.floor(i / n) * n + (n - 1 - (i % n));

const V4_SIZE = [4, 4, 5, 5, 5];

function v4Round(rng: Rng, mode: FlashMode, slot: number, time: number, lv: { size: number; count: number }): FlashChallenge {
  const size = Math.max(3, V4_SIZE[slot]! + lv.size);
  const cnt = (base: number) => Math.max(3, Math.min(size * size - 4, Math.round(base * lv.count * (size / 5) ** 2 * 1.1)));
  const sorted = (a: number[]) => a.slice().sort((x, y) => x - y);
  switch (mode) {
    case "order":
    case "reverse": {
      const count = cnt(slot < 2 ? 5 : 7);
      const lit = pickLit(rng, size, count);
      const seq = rng.shuffle(lit);
      const stepMs = Math.round((mode === "reverse" ? 520 : 440) * time);
      return { size, lit, mode, order: mode === "reverse" ? seq.slice().reverse() : seq, steps: seq.map((x) => [x]), stepMs, showMs: stepMs * count + 150 };
    }
    case "mirror":
    case "rotate": {
      const shown = pickLit(rng, size, cnt(7));
      const turn = rng.pick([90, -90, 180] as const);
      const lit = sorted(shown.map((i) => (mode === "mirror" ? mirrorCell(i, size) : rotateCell(i, size, turn))));
      return { size, lit, shown, mode, ...(mode === "rotate" ? { turn } : {}), showMs: Math.round(1600 * time) };
    }
    case "missing":
    case "added": {
      const k = rng.int(2, slot < 3 ? 3 : 4);
      const base = pickLit(rng, size, cnt(8) + (mode === "missing" ? k : 0));
      if (mode === "missing") {
        const gone = sorted(rng.shuffle(base).slice(0, k));
        const look = Math.round(1700 * time);
        return { size, lit: gone, mode, steps: [base, [], base.filter((i) => !gone.includes(i))], stepTimes: [look, 450, Math.round(1500 * time)], showMs: look + 450 + Math.round(1500 * time) };
      }
      const extra = pickLit(rng, size, k, new Set(base));
      const look = Math.round(1700 * time);
      return { size, lit: sorted(extra), mode, steps: [base, [], sorted([...base, ...extra])], stepTimes: [look, 450, Math.round(1500 * time)], showMs: look + 450 + Math.round(1500 * time) };
    }
    case "colors": {
      const total = cnt(10);
      const all = pickLit(rng, size, total);
      const mixed = rng.shuffle(all);
      const a = sorted(mixed.slice(0, Math.ceil(total / 2))), b = sorted(mixed.slice(Math.ceil(total / 2)));
      const blue = rng.chance(0.5);
      return { size, lit: blue ? b : a, other: blue ? a : b, blue, mode, showMs: Math.round(1900 * time) };
    }
    case "waves": {
      const count = cnt(9);
      const lit = pickLit(rng, size, count);
      const ord = rng.shuffle(lit);
      const steps = Array.from({ length: 3 }, (_, w) => ord.filter((_, k) => k % 3 === w).sort((x, y) => x - y));
      const stepMs = Math.round(700 * time);
      return { size, lit, mode, steps, stepMs, showMs: stepMs * 3 };
    }
    case "trail": {
      const n = cnt(6);
      const lit = pickLit(rng, size, n);
      const stepMs = Math.round(430 * time);
      return { size, lit, mode, steps: rng.shuffle(lit).map((x) => [x]), stepMs, showMs: stepMs * n + 200 };
    }
    case "decoy": {
      const lit = pickLit(rng, size, cnt(8));
      const decoys = pickLit(rng, size, Math.max(3, Math.round(lit.length * 0.6)), new Set(lit));
      return { size, lit, mode, decoys, showMs: Math.round(1500 * time) };
    }
    default:
      return { size, lit: pickLit(rng, size, cnt([5, 7, 8, 9, 10][slot]!)), mode: "all", showMs: Math.round([1300, 1300, 1500, 1500, 1600][slot]! * time) };
  }
}

function generateV4(rng: Rng, ctx: GenContext): FlashChallenge[] {
  const time = LEVEL_TIME[ctx.daily ? "normal" : ctx.level];
  const lv = ctx.daily ? LEVEL_GRID.normal : LEVEL_GRID[ctx.level];
  return pickVariants("flash", rng, ctx, FLASH_VARIANTS).map((m, i) => v4Round(rng, m, i, time, lv));
}

export const isSequence = (c: Pick<FlashChallenge, "mode" | "order">) => (c.mode === "order" || c.mode === "reverse") && !!c.order;

/** v3: v2 for every sequence round (order and reverse). */
function scoreV3(c: FlashChallenge, a: FlashAnswer) {
  return scoreV2(isSequence(c) ? { ...c, mode: "order" } : c, a);
}

/** Longest common subsequence: how much of the sequence was tapped in the right order. */
export function inOrder(order: readonly number[], picked: readonly number[]): number {
  const m = order.length, n = picked.length;
  const dp = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++) dp[i]![j] = order[i - 1] === picked[j - 1] ? dp[i - 1]![j - 1]! + 1 : Math.max(dp[i - 1]![j]!, dp[i]![j - 1]!);
  return dp[m]![n]!;
}

/** v2: like v1; in order rounds half the score is for the right tiles, half for the right order. */
function scoreV2(c: FlashChallenge, a: FlashAnswer) {
  const base = scoreV1(c, a);
  if (c.mode !== "order" || !c.order) return base;
  const seq = inOrder(c.order, a.picked);
  const f1 = base.detail.f1;
  return { score: qualityScore(0.5 * f1 * f1 + 0.5 * (seq / c.order.length) ** 2), detail: { ...base.detail, inOrder: seq } };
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
  generators: { 1: generateV1, 2: generateV2, 3: generateV3, 4: generateV4 },
  generatorSchedule: [
    { version: 1, since: "2000-01-01" },
    // v2 was planned for 2026-12-17 but never went live: v3 replaced it right away.
    { version: 3, since: "2026-12-16" },
    { version: 4, since: "2026-12-17" },
  ],
  scorers: { 1: scoreV1, 2: scoreV2, 3: scoreV3 },
  scoringSchedule: [
    { version: 1, since: "2000-01-01" },
    { version: 2, since: "2026-12-16" },
    { version: 3, since: "2026-12-17" },
  ],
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
    // Sequence rounds keep the tap order (first tap of each tile wins).
    return { picked: c.mode === "order" || c.mode === "reverse" ? [...out] : [...out].sort((a, b) => a - b) };
  },
  contribute(c, a, d) {
    const picked = new Set(a.picked);
    return { sums: { f1: d.f1 }, buckets: c.lit.filter((i) => !picked.has(i)).map((i) => `m:${i}`) };
  },
};
