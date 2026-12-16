import { curveScore, logError } from "@/lib/scoring";
import type { Rng } from "@/lib/rng";
import { int, isObj, type GameCore, type GenContext } from "../types";
import { ratioBucket } from "../time/core";

export type DotLayout = "scatter" | "clusters" | "ring" | "band" | "mixed";
/** v2 round twists. plain: count all. waves: dots come in 2–3 bursts, count them all.
 *  color: count only one color. spin: the whole field turns. combo: color + spin. */
export type DotMode = "plain" | "waves" | "color" | "spin" | "combo";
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
  generators: { 1: generateV1, 2: generateV2 },
  generatorSchedule: [
    { version: 1, since: "2000-01-01" },
    { version: 2, since: "2026-12-17" },
  ],
  scorers: { 1: scoreV1 },
  scoringSchedule: [{ version: 1, since: "2000-01-01" }],
  parseAnswer(raw) {
    if (!isObj(raw)) return null;
    const guess = int(raw.guess, 1, DOTS_MAX_GUESS);
    return guess === null ? null : { guess };
  },
  contribute(_c, a, d) {
    return { sums: { guess: a.guess }, buckets: [`r:${ratioBucket(d.ratio, 1.06, 14)}`] };
  },
};
