import { deltaE, inGamut, mixOklab, oklabCss, oklch, type OKLab } from "@/lib/color";
import { qualityScore } from "@/lib/scoring";
import type { Rng } from "@/lib/rng";
import { int, isObj, num, type GameCore, type GenContext } from "../types";
import { pickVariants, type VariantDef } from "../variety";

/**
 * v3 variants. classic: square grid, corners fixed. wide: a tall rectangle. radial: colors
 * radiate from the middle. peek: you see the solved picture first, then it scrambles.
 * cross: the middle row and column stay put instead of the corners. pastel: soft, close
 * colors but fewer swaps. neighbours: only adjacent tiles are swapped (small, local slips).
 */
export type PatternVariant = "classic" | "wide" | "radial" | "peek" | "cross" | "pastel" | "neighbours";

export interface PatternChallenge {
  cols: number;
  rows: number;
  /** Solved colors, row-major. Tile identity = its solved index. */
  colors: string[];
  /** start[position] = tile index shown at that position. */
  start: number[];
  /** Anchored positions (corners) that never move. */
  fixed: number[];
  variant?: PatternVariant;
  /** peek: how long the solved picture shows before it scrambles. */
  peekMs?: number;
}
export interface PatternAnswer {
  moves: [number, number][];
  elapsedMs: number;
}
export interface PatternDetail {
  solved: boolean;
  moves: number;
  minMoves: number;
  elapsedMs: number;
  accuracy: number;
}

const ROUNDS = [
  { cols: 4, rows: 4, pairs: 1, chroma: 0.16, minStep: 5.5 },
  { cols: 5, rows: 5, pairs: 2, chroma: 0.15, minStep: 4.5 },
  { cols: 6, rows: 6, pairs: 2, chroma: 0.13, minStep: 3.6 },
  { cols: 6, rows: 6, pairs: 3, chroma: 0.1, minStep: 3.0 },
  { cols: 7, rows: 7, pairs: 4, chroma: 0.12, minStep: 2.6 },
] as const;

function corner(rng: Rng, L: number, C: number, h: number): OKLab {
  for (let c = C; c > 0; c -= 0.01) {
    const col = oklch(L, c, h);
    if (inGamut(col)) return col;
  }
  return oklch(L, 0, h);
}

function buildGrid(rng: Rng, cols: number, rows: number, chroma: number, centerTint: boolean, hue?: number, wide = false): OKLab[] {
  const h0 = hue ?? rng.range(0, 360);
  const spread = (wide ? rng.range(110, 200) : rng.range(70, 150)) * (rng.chance(0.5) ? 1 : -1);
  const lights = rng.shuffle([0.88, 0.74, 0.6, 0.46]);
  const tl = corner(rng, lights[0] as number, chroma, h0);
  const tr = corner(rng, lights[1] as number, chroma, h0 + spread);
  const bl = corner(rng, lights[2] as number, chroma, h0 - spread * 0.7);
  const br = corner(rng, lights[3] as number, chroma, h0 + spread * 1.6);
  const center = corner(rng, 0.68, chroma * 1.2, h0 + 180);
  const out: OKLab[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const u = x / (cols - 1), v = y / (rows - 1);
      let c = mixOklab(mixOklab(tl, tr, u), mixOklab(bl, br, u), v);
      if (centerTint) {
        const d = Math.hypot(u - 0.5, v - 0.5) / 0.7071;
        c = mixOklab(c, center, 0.45 * Math.max(0, 1 - d) ** 1.5);
      }
      out.push(c);
    }
  }
  return out;
}

function minNeighborStep(grid: OKLab[], cols: number, rows: number): number {
  let min = Infinity;
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      if (x + 1 < cols) min = Math.min(min, deltaE(grid[i] as OKLab, grid[i + 1] as OKLab));
      if (y + 1 < rows) min = Math.min(min, deltaE(grid[i] as OKLab, grid[i + cols] as OKLab));
    }
  return min;
}

function generateV1(rng: Rng, _ctx: GenContext): PatternChallenge[] {
  return ROUNDS.map((r, ri) => {
    let grid: OKLab[] = [];
    // Retry until neighbouring tiles are clearly distinguishable.
    for (let attempt = 0; attempt < 40; attempt++) {
      grid = buildGrid(rng, r.cols, r.rows, r.chroma, ri === 4);
      if (minNeighborStep(grid, r.cols, r.rows) >= r.minStep) break;
    }
    const n = r.cols * r.rows;
    const fixed = [0, r.cols - 1, n - r.cols, n - 1];
    const movable = Array.from({ length: n }, (_, i) => i).filter((i) => !fixed.includes(i));
    const start = Array.from({ length: n }, (_, i) => i);
    const used = new Set<number>();
    let made = 0;
    for (let attempt = 0; attempt < 500 && made < r.pairs; attempt++) {
      const a = rng.pick(movable), b = rng.pick(movable);
      if (a === b || used.has(a) || used.has(b)) continue;
      // Swapped tiles must look clearly different from each other.
      if (deltaE(grid[a] as OKLab, grid[b] as OKLab) < r.minStep * 2.2) continue;
      used.add(a);
      used.add(b);
      [start[a], start[b]] = [start[b] as number, start[a] as number];
      made++;
    }
    return { cols: r.cols, rows: r.rows, colors: grid.map(oklabCss), start, fixed };
  });
}

/** v2: grids grow every round (up to 8×8), each round has its own hue family. */
const V2_ROUNDS = [
  { size: 4, pairs: 1, chroma: 0.18, minStep: 5.5 },
  { size: 5, pairs: 2, chroma: 0.17, minStep: 4.6 },
  { size: 6, pairs: 3, chroma: 0.16, minStep: 3.8 },
  { size: 7, pairs: 4, chroma: 0.15, minStep: 3.1 },
  { size: 8, pairs: 5, chroma: 0.15, minStep: 2.6 },
] as const;
/** Random mode only: easy is a size smaller, hard a size bigger with one more pair. */
const LEVEL_SIZE = { easy: -1, normal: 0, hard: 1 } as const;

function generateV2(rng: Rng, ctx: GenContext): PatternChallenge[] {
  const base = rng.range(0, 360);
  const hues = rng.shuffle([0, 1, 2, 3, 4]).map((k) => base + k * 72 + rng.range(-18, 18));
  return V2_ROUNDS.map((r, ri) => {
    const d = ctx.daily ? 0 : LEVEL_SIZE[ctx.level];
    const size = Math.max(3, Math.min(9, r.size + d));
    const pairsWanted = Math.max(1, r.pairs + (d > 0 ? 1 : d < 0 ? -1 : 0));
    let grid: OKLab[] = [];
    for (let attempt = 0; attempt < 40; attempt++) {
      grid = buildGrid(rng, size, size, r.chroma, rng.chance(0.4), hues[ri], true);
      if (minNeighborStep(grid, size, size) >= r.minStep * (size > r.size ? 0.85 : 1)) break;
    }
    const n = size * size;
    const fixed = [0, size - 1, n - size, n - 1];
    const movable = Array.from({ length: n }, (_, i) => i).filter((i) => !fixed.includes(i));
    const start = Array.from({ length: n }, (_, i) => i);
    const used = new Set<number>();
    let made = 0;
    for (let attempt = 0; attempt < 800 && made < pairsWanted; attempt++) {
      const a = rng.pick(movable), b = rng.pick(movable);
      if (a === b || used.has(a) || used.has(b)) continue;
      if (deltaE(grid[a] as OKLab, grid[b] as OKLab) < r.minStep * 2.2) continue;
      used.add(a);
      used.add(b);
      [start[a], start[b]] = [start[b] as number, start[a] as number];
      made++;
    }
    return { cols: size, rows: size, colors: grid.map(oklabCss), start, fixed };
  });
}


// ---------------------------------------------------------------- v3: variant deck

export const PATTERN_VARIANTS: readonly VariantDef<PatternVariant>[] = [
  { id: "classic", tier: 1, weight: 2 },
  { id: "pastel", tier: 1 },
  { id: "peek", tier: 1 },
  { id: "neighbours", tier: 2 },
  { id: "wide", tier: 2 },
  { id: "radial", tier: 2 },
  { id: "cross", tier: 3 },
];

function scramble(rng: Rng, grid: OKLab[], cols: number, rows: number, fixed: number[], pairs: number, minDelta: number, adjacent: boolean): number[] {
  const n = cols * rows;
  const movable = Array.from({ length: n }, (_, i) => i).filter((i) => !fixed.includes(i));
  const start = Array.from({ length: n }, (_, i) => i);
  const used = new Set<number>();
  let made = 0;
  for (let attempt = 0; attempt < 2000 && made < pairs; attempt++) {
    const a = rng.pick(movable);
    let b: number;
    if (adjacent) {
      const x = a % cols, y = Math.floor(a / cols);
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([dx, dy]) => [x + dx!, y + dy!]).filter(([px, py]) => px! >= 0 && py! >= 0 && px! < cols && py! < rows).map(([px, py]) => py! * cols + px!);
      b = rng.pick(nb);
    } else b = rng.pick(movable);
    if (a === b || used.has(a) || used.has(b) || fixed.includes(b)) continue;
    if (deltaE(grid[a] as OKLab, grid[b] as OKLab) < minDelta) continue;
    used.add(a);
    used.add(b);
    [start[a], start[b]] = [start[b] as number, start[a] as number];
    made++;
  }
  return start;
}

function radialGrid(rng: Rng, size: number, chroma: number, hue: number): OKLab[] {
  const inner = corner(rng, rng.range(0.82, 0.9), chroma, hue);
  const mid = corner(rng, 0.66, chroma * 1.1, hue + rng.range(60, 110));
  const outer = corner(rng, rng.range(0.42, 0.52), chroma, hue + rng.range(150, 220));
  const tilt = rng.range(-0.25, 0.25);
  const out: OKLab[] = [];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1) - 0.5, v = y / (size - 1) - 0.5;
      const d = Math.min(1, Math.hypot(u, v + tilt * u) / 0.72);
      out.push(d < 0.5 ? mixOklab(inner, mid, d / 0.5) : mixOklab(mid, outer, (d - 0.5) / 0.5));
    }
  return out;
}

function v3Round(rng: Rng, variant: PatternVariant, slot: number, hue: number, d: number): PatternChallenge {
  const base = V2_ROUNDS[slot]!;
  let size = Math.max(3, Math.min(9, base.size + d));
  let cols = size, rows = size;
  let chroma: number = base.chroma, minStep: number = base.minStep, pairs = Math.max(1, base.pairs + (d > 0 ? 1 : d < 0 ? -1 : 0));
  if (variant === "wide") {
    cols = Math.max(3, size - 1);
    rows = cols + 2 + (slot >= 3 ? 1 : 0);
  }
  if (variant === "cross" && size % 2 === 0) size = cols = rows = Math.min(9, size + 1);
  if (variant === "pastel") {
    chroma = 0.07;
    minStep = minStep * 0.7;
    pairs = Math.max(1, pairs - 1);
  }
  if (variant === "neighbours") pairs += 1;
  if (variant === "peek") pairs += 2;
  let grid: OKLab[] = [];
  for (let attempt = 0; attempt < 40; attempt++) {
    grid = variant === "radial" ? radialGrid(rng, size, chroma, hue) : buildGrid(rng, cols, rows, chroma, rng.chance(0.35), hue, true);
    if (minNeighborStep(grid, cols, rows) >= minStep * (variant === "radial" ? 0.8 : 1)) break;
  }
  const n = cols * rows;
  const mid = Math.floor(size / 2);
  const fixed =
    variant === "cross"
      ? Array.from({ length: n }, (_, i) => i).filter((i) => i % cols === mid || Math.floor(i / cols) === mid)
      : variant === "radial"
        ? [0, cols - 1, n - cols, n - 1, ...(size % 2 ? [mid * cols + mid] : [])]
        : [0, cols - 1, n - cols, n - 1];
  const start = scramble(rng, grid, cols, rows, fixed, pairs, minStep * (variant === "neighbours" ? 1.2 : 2.2), variant === "neighbours");
  return { cols, rows, colors: grid.map(oklabCss), start, fixed, variant, ...(variant === "peek" ? { peekMs: 2200 } : {}) };
}

function generateV3(rng: Rng, ctx: GenContext): PatternChallenge[] {
  const base = rng.range(0, 360);
  const hues = rng.shuffle([0, 1, 2, 3, 4]).map((k) => base + k * 72 + rng.range(-18, 18));
  const d = ctx.daily ? 0 : LEVEL_SIZE[ctx.level];
  return pickVariants("pattern", rng, ctx, PATTERN_VARIANTS).map((v, i) => v3Round(rng, v, i, hues[i]!, d));
}

/**
 * v4 (2026-12-18, Ben): no round types any more. Pattern needs no twist: every round is the
 * classic picture, growing from round to round as before.
 */
function generateV4(rng: Rng, ctx: GenContext): PatternChallenge[] {
  const base = rng.range(0, 360);
  const hues = rng.shuffle([0, 1, 2, 3, 4]).map((k) => base + k * 72 + rng.range(-18, 18));
  const d = ctx.daily ? 0 : LEVEL_SIZE[ctx.level];
  return hues.map((h, i) => v3Round(rng, "classic", i, h, d));
}

/** Minimum swaps to sort a permutation = n − cycles. */
export function minSwaps(perm: number[]): number {
  const seen = new Array<boolean>(perm.length).fill(false);
  let swaps = 0;
  for (let i = 0; i < perm.length; i++) {
    if (seen[i]) continue;
    let j = i, len = 0;
    while (!seen[j]) {
      seen[j] = true;
      j = perm[j] as number;
      len++;
    }
    swaps += len - 1;
  }
  return swaps;
}

export function applyMoves(start: number[], moves: [number, number][]): number[] {
  const p = start.slice();
  for (const [a, b] of moves) [p[a], p[b]] = [p[b] as number, p[a] as number];
  return p;
}

/**
 * Solved: 60% speed (full marks within a generous allowance), 40% move efficiency.
 * Unsolved: partial credit for repaired tiles, capped well below a clean solve.
 */
function scoreV1(c: PatternChallenge, a: PatternAnswer, meta: { serverElapsedMs: number }) {
  const final = applyMoves(c.start, a.moves);
  const minMoves = minSwaps(c.start);
  const misplaced = c.start.filter((t, i) => t !== i).length;
  const wrongNow = final.filter((t, i) => t !== i).length;
  const solved = wrongNow === 0;
  const elapsedMs = Math.min(a.elapsedMs, meta.serverElapsedMs + 1500);
  const moves = a.moves.length;
  const accuracy = misplaced === 0 ? 1 : Math.max(0, (misplaced - wrongNow) / misplaced);
  let q: number;
  if (solved) {
    const allowance = 3000 + 2500 * minMoves;
    const scale = 15000 + 5000 * minMoves;
    const tf = elapsedMs <= allowance ? 1 : Math.exp(-(elapsedMs - allowance) / scale);
    const eff = moves === 0 ? 1 : Math.min(1, minMoves / moves);
    q = 0.6 * tf + 0.4 * eff;
  } else {
    q = 0.42 * accuracy;
  }
  return { score: qualityScore(q), detail: { solved, moves, minMoves, elapsedMs: Math.round(elapsedMs), accuracy } };
}

export const patternCore: GameCore<PatternChallenge, PatternAnswer, PatternDetail> = {
  id: "pattern",
  gameVersion: 1,
  generators: { 1: generateV1, 2: generateV2, 3: generateV3, 4: generateV4 },
  generatorSchedule: [
    { version: 1, since: "2000-01-01" },
    // v2 was planned for 2026-12-17; the v3 variant deck replaced it before anyone played it.
    { version: 3, since: "2026-12-17" },
    // v4 drops the round types; no players yet, so it is live straight away.
    { version: 4, since: "2026-12-17" },
  ],
  scorers: { 1: scoreV1 },
  scoringSchedule: [{ version: 1, since: "2000-01-01" }],
  parseAnswer(raw, c) {
    if (!isObj(raw) || !Array.isArray(raw.moves) || raw.moves.length > 300) return null;
    const n = c.cols * c.rows;
    const moves: [number, number][] = [];
    for (const m of raw.moves) {
      if (!Array.isArray(m) || m.length !== 2) return null;
      const a = int(m[0], 0, n - 1), b = int(m[1], 0, n - 1);
      if (a === null || b === null || a === b || c.fixed.includes(a) || c.fixed.includes(b)) return null;
      moves.push([a, b]);
    }
    const elapsedMs = num(raw.elapsedMs, 0, 30 * 60_000);
    return elapsedMs === null ? null : { moves, elapsedMs };
  },
  contribute(_c, _a, d) {
    return { sums: { time: d.elapsedMs, moves: d.moves, solved: d.solved ? 1 : 0 } };
  },
};
