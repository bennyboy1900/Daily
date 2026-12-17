import { curveScore, logError } from "@/lib/scoring";
import type { Rng } from "@/lib/rng";
import { int, isObj, type GameCore, type GenContext } from "../types";
import { pickVariants, type VariantDef } from "../variety";
import { ratioBucket } from "../time/core";

export type DotLayout = "scatter" | "clusters" | "ring" | "band" | "mixed";
/** v2 round twists. plain: count all. waves: dots come in 2–3 bursts, count them all.
 *  color: count only one color. spin: the whole field turns. combo: color + spin. */
export type DotMode = "plain" | "waves" | "color" | "spin" | "combo" | DotV3Mode;
/** v3 adds: swarm (hundreds to 1500 tiny dots), shapes (count one shape), sizes (count the big ones),
 *  drift (dots float around), inside (count only dots inside a ring), rain (dots pop up one by one),
 *  blink (a big cloud for a split second). */
export type DotV3Mode = "swarm" | "shapes" | "sizes" | "drift" | "inside" | "rain" | "blink";
export type DotShape = "circle" | "square" | "triangle";
/** [x, y, r] normalized to a square field, plus color index and wave index in v2. */
export type Dot = [number, number, number, number?, number?];
export interface DotsChallenge {
  dots: Dot[];
  showMs: number;
  layout: DotLayout;
  mode?: DotMode;
  /** Colors used in this round (color/combo); `target` indexes the one to count. */
  palette?: string[];
  target?: number;
  /** Length of one burst in waves mode. */
  waveMs?: number;
  /** Total turn in degrees while visible (spin/combo). */
  spin?: number;
  /** v3: shape of each class (shapes mode); `target` indexes the one to count. */
  shapes?: DotShape[];
  /** v3 sizes mode: class 0 is the big dots. */
  sizes?: boolean;
  /** v3 drift: per-dot travel [dx, dy] over the whole look (field units). */
  drift?: [number, number][];
  /** v3 inside: the counting zone; dots in it are class 0. */
  zone?: { cx: number; cy: number; r: number };
  /** v3: slider range for this round (default 1 … DOTS_MAX_GUESS). */
  min?: number;
  max?: number;
  /** v3 scoring: tolerance factor on the error curve (swarm and blink are judged more gently). */
  tol?: number;
  /** v3: the round's variant id. */
  variant?: DotMode;
}

/** What the player has to count. */
export const actualCount = (c: Pick<DotsChallenge, "dots" | "target">) => (c.target === undefined ? c.dots.length : c.dots.filter((d) => d[3] === c.target).length);
export const DOT_COLORS = ["#FFD166", "#5CE1E6", "#FF7AB6"] as const;
export const DOT_COLOR_NAMES = ["yellow", "cyan", "pink"] as const;
export interface DotsAnswer {
  guess: number;
}
export interface DotsDetail {
  actual: number;
  ratio: number;
}

export const DOTS_MAX_GUESS = 250;
/** Hard upper bound for any round (swarm). */
export const DOTS_ABS_MAX = 3000;
export const guessRange = (c: Pick<DotsChallenge, "min" | "max">) => ({ min: c.min ?? 1, max: c.max ?? DOTS_MAX_GUESS });

const ROUNDS: { n: [number, number]; show: number; layout: DotLayout[] }[] = [
  { n: [8, 20], show: 1500, layout: ["scatter"] },
  { n: [15, 35], show: 1350, layout: ["scatter", "clusters"] },
  { n: [25, 50], show: 1250, layout: ["clusters", "band"] },
  { n: [35, 80], show: 1150, layout: ["ring", "band", "clusters"] },
  { n: [60, 120], show: 1100, layout: ["mixed"] },
];
const LEVEL_TIME = { easy: 1.4, normal: 1, hard: 0.75 } as const;

function sampler(rng: Rng, layout: DotLayout): () => [number, number] {
  if (layout === "clusters" || layout === "mixed") {
    const k = layout === "mixed" ? rng.int(2, 4) : rng.int(2, 3);
    const centers = Array.from({ length: k }, () => [rng.range(0.22, 0.78), rng.range(0.22, 0.78)] as const);
    return () => {
      if (layout === "mixed" && rng.chance(0.35)) return [rng.next(), rng.next()];
      const [cx, cy] = rng.pick(centers);
      return [cx + rng.normal() * 0.13, cy + rng.normal() * 0.13];
    };
  }
  if (layout === "ring") {
    return () => {
      const a = rng.range(0, Math.PI * 2);
      const r = 0.3 + rng.normal() * 0.08;
      return [0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r];
    };
  }
  if (layout === "band") {
    const angle = rng.range(-0.8, 0.8);
    return () => {
      const t = rng.range(-0.55, 0.55);
      const o = rng.normal() * 0.13;
      return [0.5 + Math.cos(angle) * t - Math.sin(angle) * o, 0.5 + Math.sin(angle) * t + Math.cos(angle) * o];
    };
  }
  return () => [rng.next(), rng.next()];
}

/** Places n non-overlapping, fully visible dots. Shrinks radius if the layout is too tight. */
export function placeDots(rng: Rng, n: number, layout: DotLayout, mixedSizes: boolean, round = false): [number, number, number][] {
  let base = Math.min(0.045, 0.26 / Math.sqrt(n));
  for (let pass = 0; pass < 8; pass++) {
    const sample = sampler(rng, layout);
    const dots: [number, number, number][] = [];
    let tries = 0;
    while (dots.length < n && tries < n * 400) {
      tries++;
      const r = mixedSizes ? base * rng.range(0.7, 1.3) : base;
      const [x, y] = sample();
      const m = r + 0.02;
      if (x < m || x > 1 - m || y < m || y > 1 - m) continue;
      if (round && Math.hypot(x - 0.5, y - 0.5) > 0.48 - r) continue;
      let ok = true;
      for (const [dx, dy, dr] of dots) {
        if (Math.hypot(dx - x, dy - y) < dr + r + base * 0.55) {
          ok = false;
          break;
        }
      }
      if (ok) dots.push([round4(x), round4(y), round4(r)]);
    }
    if (dots.length === n) return dots;
    base *= 0.88;
  }
  throw new Error("could not place dots");
}

const round4 = (x: number) => Math.round(x * 10000) / 10000;

function generateV1(rng: Rng, ctx: GenContext): DotsChallenge[] {
  return ROUNDS.map((r, i) => {
    const n = rng.int(r.n[0], r.n[1]);
    const layout = rng.pick(r.layout);
    return { dots: placeDots(rng, n, layout, i >= 3), showMs: Math.round(r.show * LEVEL_TIME[ctx.level]), layout };
  });
}

const V2_ROUNDS: { n: [number, number]; show: number; layout: DotLayout[] }[] = [
  { n: [10, 22], show: 1500, layout: ["scatter"] },
  { n: [18, 38], show: 1400, layout: ["scatter", "clusters"] },
  { n: [26, 52], show: 1350, layout: ["clusters", "band", "scatter"] },
  { n: [36, 72], show: 1300, layout: ["ring", "band", "clusters"] },
  { n: [50, 100], show: 1350, layout: ["mixed", "clusters"] },
];
/** More dots on harder levels (random mode only; dailies use normal). */
const LEVEL_N = { easy: 0.65, normal: 1, hard: 1.4 } as const;

function generateV2(rng: Rng, ctx: GenContext): DotsChallenge[] {
  // First round is always plain, the last a combo; the twists in between change daily.
  const modes: DotMode[] = ["plain", ...rng.shuffle<DotMode>(["waves", "color", "spin"]), "combo"];
  const time = LEVEL_TIME[ctx.level];
  const nScale = ctx.daily ? 1 : LEVEL_N[ctx.level];
  return V2_ROUNDS.map((r, i) => {
    const mode = modes[i]!;
    const layout = rng.pick(r.layout);
    const round = mode === "spin" || mode === "combo";
    let n = Math.max(5, Math.round(rng.int(r.n[0], r.n[1]) * nScale));
    if (mode === "color" || mode === "combo") n = Math.round(n * 1.25);
    const base = placeDots(rng, n, layout, i >= 3, round);
    const c: DotsChallenge = { dots: base, showMs: Math.round(r.show * time), layout, mode };
    if (mode === "waves") {
      const waves = n > 30 ? 3 : 2;
      const waveMs = Math.round(900 * time);
      c.dots = base.map((d) => [...d, 0, rng.int(0, waves - 1)] as Dot);
      // every wave gets at least one dot
      for (let w = 0; w < waves; w++) c.dots[w]![4] = w;
      c.waveMs = waveMs;
      c.showMs = waves * waveMs;
    }
    if (mode === "color" || mode === "combo") {
      const k = mode === "combo" ? 3 : 2;
      const order = rng.shuffle([0, 1, 2]).slice(0, k);
      c.palette = order.map((x) => DOT_COLORS[x]!);
      c.target = 0;
      const share = rng.range(0.35, 0.6);
      c.dots = base.map((d) => [...d, rng.chance(share) ? 0 : rng.int(1, k - 1)] as Dot);
      c.dots[0]![3] = 0;
      c.showMs = Math.round(c.showMs * 1.15);
    }
    if (round) c.spin = Math.round(rng.range(50, 110)) * (rng.chance(0.5) ? 1 : -1);
    return c;
  });
}


// ---------------------------------------------------------------- v3: variant deck

export const DOTS_VARIANTS: readonly VariantDef<DotMode>[] = [
  { id: "plain", tier: 1, weight: 2 },
  { id: "rain", tier: 1 },
  { id: "shapes", tier: 1 },
  { id: "waves", tier: 2 },
  { id: "color", tier: 2 },
  { id: "spin", tier: 2 },
  { id: "sizes", tier: 2 },
  { id: "drift", tier: 2 },
  { id: "inside", tier: 2 },
  { id: "swarm", tier: 3, weight: 2 },
  { id: "blink", tier: 3 },
  { id: "combo", tier: 3 },
];

/**
 * Fast placement for big fields: a spatial hash instead of checking every dot.
 * `density` shapes where dots land (uniform, a soft gradient or a few blobs).
 */
function placeSwarm(rng: Rng, n: number): [number, number, number][] {
  const kind = rng.pick(["uniform", "gradient", "blobs"] as const);
  const blobs = Array.from({ length: rng.int(2, 4) }, () => ({ x: rng.range(0.2, 0.8), y: rng.range(0.2, 0.8), s: rng.range(0.1, 0.2) }));
  const ang = rng.range(0, Math.PI * 2);
  // A soft, slightly wobbly round cloud: a square full of dots reads as a texture, not a swarm.
  const w1 = rng.range(0, Math.PI * 2), w2 = rng.range(0, Math.PI * 2);
  const inCloud = (x: number, y: number) => {
    const dx = x - 0.5, dy = y - 0.5, th = Math.atan2(dy, dx);
    const R = 0.47 + 0.025 * Math.sin(3 * th + w1) + 0.018 * Math.sin(5 * th + w2);
    const edge = (R - Math.hypot(dx, dy)) / 0.07;
    return edge >= 1 || (edge > 0 && rng.next() < edge);
  };
  const accept = (x: number, y: number) => {
    if (!inCloud(x, y)) return false;
    if (kind === "uniform") return true;
    if (kind === "gradient") return rng.next() < 0.25 + 0.75 * (0.5 + ((x - 0.5) * Math.cos(ang) + (y - 0.5) * Math.sin(ang)));
    return rng.next() < 0.18 + blobs.reduce((m, b) => Math.max(m, Math.exp(-((x - b.x) ** 2 + (y - b.y) ** 2) / (2 * b.s * b.s))), 0);
  };
  let r = Math.min(0.012, 0.3 / Math.sqrt(n));
  for (let pass = 0; pass < 8; pass++) {
    const cell = (2 * r + r * 0.6) * 1.0001;
    const grid = new Map<number, [number, number][]>();
    const key = (i: number, j: number) => i * 4096 + j;
    const out: [number, number, number][] = [];
    for (let tries = 0; out.length < n && tries < n * 60; tries++) {
      const x = rng.range(r + 0.015, 1 - r - 0.015), y = rng.range(r + 0.015, 1 - r - 0.015);
      if (!accept(x, y)) continue;
      const ci = Math.floor(x / cell), cj = Math.floor(y / cell);
      let ok = true;
      for (let di = -1; di <= 1 && ok; di++)
        for (let dj = -1; dj <= 1 && ok; dj++)
          for (const [px, py] of grid.get(key(ci + di, cj + dj)) ?? []) if (Math.hypot(px - x, py - y) < 2 * r + r * 0.6) { ok = false; break; }
      if (!ok) continue;
      const k = key(ci, cj);
      (grid.get(k) ?? grid.set(k, []).get(k)!).push([x, y]);
      out.push([round4(x), round4(y), round4(r)]);
    }
    if (out.length === n) return out;
    r *= 0.85;
  }
  throw new Error("could not place swarm");
}

const V3_SHAPES: DotShape[] = ["circle", "square", "triangle"];
const SHAPE_NAMES: Record<DotShape, string> = { circle: "circles", square: "squares", triangle: "triangles" };
export const shapeName = (s: DotShape) => SHAPE_NAMES[s];

function v3Round(rng: Rng, mode: DotMode, slot: number, time: number, nScale: number): DotsChallenge {
  const layouts: DotLayout[] = ["scatter", "clusters", "band", "ring", "mixed"];
  const layout = rng.pick(layouts.slice(0, 2 + Math.min(3, slot)));
  const n = (lo: number, hi: number) => Math.max(5, Math.round(rng.int(lo, hi) * nScale));
  const base = { layout, variant: mode, mode } as const;
  switch (mode) {
    case "swarm": {
      // Hundreds of tiny dots: no counting possible, only a feel for magnitude.
      const count = Math.round(rng.logRange(220, 1500) * (nScale > 1 ? 1.2 : nScale < 1 ? 0.7 : 1));
      return { ...base, layout: "scatter", dots: placeSwarm(rng, count), showMs: Math.round(1900 * time), min: 50, max: DOTS_ABS_MAX, tol: 1.4 };
    }
    case "blink": {
      const count = n(45, 110);
      return { ...base, dots: placeDots(rng, count, layout, true), showMs: Math.round(480 * time), tol: 1.25 };
    }
    case "rain": {
      // One by one, each dot visible for a moment; uneven gaps so no rhythm can be counted along.
      const count = n(14, 34);
      const dots = placeDots(rng, count, "scatter", false).map((d, i) => [...d, 0, i] as Dot);
      const gap = Math.round(rng.range(95, 140) * time);
      return { ...base, layout: "scatter", dots, waveMs: gap, showMs: gap * count + 500 };
    }
    case "shapes": {
      const count = n(26, 54);
      const order = rng.shuffle([0, 1, 2]);
      const shapes = order.map((k) => V3_SHAPES[k]!);
      const share = rng.range(0.3, 0.5);
      const dots = placeDots(rng, count, layout, false).map((d) => [d[0], d[1], round4(d[2] * 1.05), rng.chance(share) ? 0 : rng.int(1, 2)] as Dot);
      dots[0]![3] = 0;
      return { ...base, dots, shapes, target: 0, showMs: Math.round(1700 * time) };
    }
    case "sizes": {
      const count = n(28, 60);
      const share = rng.range(0.3, 0.5);
      const raw = placeDots(rng, count, layout, false);
      const dots = raw.map((d) => {
        const big = rng.chance(share);
        return [d[0], d[1], round4(d[2] * (big ? 1.25 : 0.62)), big ? 0 : 1] as Dot;
      });
      dots[0]![3] = 0;
      dots[0]![2] = round4(raw[0]![2] * 1.25);
      return { ...base, dots, sizes: true, target: 0, showMs: Math.round(1600 * time) };
    }
    case "drift": {
      const count = n(14, 38);
      const dots = placeDots(rng, count, "scatter", false, false);
      // Straight paths that never cross another dot's path, so nothing merges while counting.
      const drift: [number, number][] = [];
      const clear = (i: number, dx: number, dy: number) =>
        drift.every(([ex, ey], j) => {
          const [x1, y1, r1] = dots[i]!, [x2, y2, r2] = dots[j]!;
          // Closest approach of two linear motions over t ∈ [0, 1].
          const px = x1 - x2, py = y1 - y2, vx = dx - ex, vy = dy - ey;
          const vv = vx * vx + vy * vy;
          const t = vv > 0 ? Math.max(0, Math.min(1, -(px * vx + py * vy) / vv)) : 0;
          return Math.hypot(px + vx * t, py + vy * t) > r1 + r2 + 0.012;
        });
      dots.forEach(([x, y, r], i) => {
        for (let k = 0; k < 40; k++) {
          const a = rng.range(0, Math.PI * 2), len = rng.range(0.05, 0.13);
          const dx = Math.cos(a) * len, dy = Math.sin(a) * len;
          const m = r + 0.02;
          if (x + dx > m && x + dx < 1 - m && y + dy > m && y + dy < 1 - m && clear(i, dx, dy)) return void drift.push([round4(dx), round4(dy)]);
        }
        drift.push([0, 0]);
      });
      return { ...base, layout: "scatter", dots, drift, showMs: Math.round(1900 * time) };
    }
    case "inside": {
      const zone = { cx: round4(rng.range(0.42, 0.58)), cy: round4(rng.range(0.42, 0.58)), r: round4(rng.range(0.26, 0.33)) };
      const want = n(34, 72);
      const raw = placeDots(rng, Math.round(want * 1.5), "scatter", false);
      // No dot may sit on the line.
      const dots = raw
        .map(([x, y, r]) => {
          const d = Math.hypot(x - zone.cx, y - zone.cy);
          return d + r < zone.r - 0.012 ? ([x, y, r, 0] as Dot) : d - r > zone.r + 0.012 ? ([x, y, r, 1] as Dot) : null;
        })
        .filter((d): d is Dot => d !== null)
        .slice(0, want);
      if (!dots.some((d) => d[3] === 0)) dots[0]![3] = 0;
      return { ...base, layout: "scatter", dots, zone, target: 0, showMs: Math.round(1700 * time) };
    }
    case "waves": {
      const count = n(24, 60);
      const dots0 = placeDots(rng, count, layout, slot >= 3);
      const waves = count > 30 ? 3 : 2;
      const dots = dots0.map((d) => [...d, 0, rng.int(0, waves - 1)] as Dot);
      for (let w = 0; w < waves; w++) dots[w]![4] = w;
      const waveMs = Math.round(900 * time);
      return { ...base, dots, waveMs, showMs: waves * waveMs };
    }
    case "color":
    case "combo": {
      const k = mode === "combo" ? 3 : 2;
      const count = Math.round(n(28, 70) * 1.2);
      const round = mode === "combo";
      const dots0 = placeDots(rng, count, layout, slot >= 3, round);
      const order = rng.shuffle([0, 1, 2]).slice(0, k);
      const share = rng.range(0.35, 0.6);
      const dots = dots0.map((d) => [...d, rng.chance(share) ? 0 : rng.int(1, k - 1)] as Dot);
      dots[0]![3] = 0;
      const c: DotsChallenge = { ...base, dots, palette: order.map((x) => DOT_COLORS[x]!), target: 0, showMs: Math.round(1550 * time) };
      if (round) c.spin = Math.round(rng.range(50, 110)) * (rng.chance(0.5) ? 1 : -1);
      return c;
    }
    case "spin":
      return { ...base, dots: placeDots(rng, n(30, 75), layout, slot >= 3, true), showMs: Math.round(1450 * time), spin: Math.round(rng.range(60, 130)) * (rng.chance(0.5) ? 1 : -1) };
    default: {
      const ranges: [number, number][] = [[10, 26], [18, 40], [26, 60], [36, 80], [50, 110]];
      const [lo, hi] = ranges[slot]!;
      return { ...base, mode: "plain", dots: placeDots(rng, n(lo, hi), layout, slot >= 3), showMs: Math.round(1400 * time) };
    }
  }
}

function generateV3(rng: Rng, ctx: GenContext): DotsChallenge[] {
  const time = LEVEL_TIME[ctx.daily ? "normal" : ctx.level];
  const nScale = ctx.daily ? 1 : LEVEL_N[ctx.level];
  return pickVariants("dots", rng, ctx, DOTS_VARIANTS).map((mode, slot) => v3Round(rng, mode, slot, time, nScale));
}

/**
 * v4 (Ben, 17.12.): bigger clouds get a longer look. Static rounds scale with the number of
 * dots on screen (×1 at 25 dots, ×1.35 at 50, ×1.7 at 100, capped at ×2.1; swarms up to ×1.8);
 * a blink stays short but grows a little. Timed sequences (waves, rain) keep their rhythm.
 */
export function lookFactor(c: Pick<DotsChallenge, "dots" | "mode">): number {
  if (c.mode === "waves" || c.mode === "rain") return 1;
  const f = 1 + 0.35 * Math.log2(Math.max(1, c.dots.length / 25));
  if (c.mode === "swarm") return Math.min(1.8, f);
  if (c.mode === "blink") return Math.min(1.5, 1 + (f - 1) / 2);
  return Math.min(2.1, f);
}

function generateV4(rng: Rng, ctx: GenContext): DotsChallenge[] {
  return generateV3(rng, ctx).map((c) => ({ ...c, showMs: Math.round((c.showMs * lookFactor(c)) / 10) * 10 }));
}

/** v2 scoring: like v1, but each round may widen the curve (`tol`) and caps guesses at its own range. */
function scoreV2(c: DotsChallenge, a: DotsAnswer) {
  const actual = actualCount(c);
  const exact = a.guess === actual;
  return {
    score: exact ? 10 : curveScore(logError(a.guess, actual), 0.25 * (c.tol ?? 1), 1.4),
    detail: { actual, ratio: a.guess / actual },
  };
}

/** Relative error: 5% → 9.1, 10% → 7.8, 20% → 5.3, 35% → 2.9. */
function scoreV1(c: DotsChallenge, a: DotsAnswer) {
  const actual = actualCount(c);
  return {
    score: a.guess === actual ? 10 : curveScore(logError(a.guess, actual), 0.25, 1.4),
    detail: { actual, ratio: a.guess / actual },
  };
}

export const dotsCore: GameCore<DotsChallenge, DotsAnswer, DotsDetail> = {
  id: "dots",
  gameVersion: 1,
  generators: { 1: generateV1, 2: generateV2, 3: generateV3, 4: generateV4 },
  generatorSchedule: [
    { version: 1, since: "2000-01-01" },
    // v2 was planned for 2026-12-17; the v3 variant deck replaced it before anyone played it.
    { version: 3, since: "2026-12-17" },
    // Longer looks for bigger clouds, live right away (Ben, 17.12.).
    { version: 4, since: "2026-12-17" },
  ],
  scorers: { 1: scoreV1, 2: scoreV2 },
  scoringSchedule: [
    { version: 1, since: "2000-01-01" },
    { version: 2, since: "2026-12-17" },
  ],
  parseAnswer(raw, c) {
    if (!isObj(raw)) return null;
    const guess = int(raw.guess, 1, c ? guessRange(c).max : DOTS_MAX_GUESS);
    return guess === null ? null : { guess };
  },
  contribute(_c, a, d) {
    return { sums: { guess: a.guess }, buckets: [`r:${ratioBucket(d.ratio, 1.06, 14)}`] };
  },
};
