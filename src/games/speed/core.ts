import { curveScore, logError } from "@/lib/scoring";
import type { Rng } from "@/lib/rng";
import { isObj, num, type GameCore, type GenContext } from "../types";
import { ratioBucket } from "../time/core";

export type SpeedPath = "horizontal" | "vertical" | "diagonal" | "circle" | "spiral" | "eight";
export interface SpeedBall {
  speed: number;
  path: SpeedPath;
  angle: number;
  /** Horizontal lane (y) for two-ball rounds. */
  lane?: number;
}
export interface SpeedChallenge {
  /** Logical units per second. The field is 1000 × 1000 units on every screen. */
  speed: number;
  path: SpeedPath;
  showMs: number;
  /** Diagonal direction in degrees (diagonal path only). */
  angle: number;
  /** Ball radius in logical units. */
  size: number;
  /** Horizontal lane (y) for two-ball rounds. */
  lane?: number;
  /** v2 two-ball round: a second ball with its own speed, matched with a second slider. */
  duo?: SpeedBall;
}
export interface SpeedAnswer {
  speed: number;
  speed2?: number;
}
export interface SpeedDetail {
  ratio: number;
  ratio2?: number;
}

export const SPEED_MIN = 60;
export const SPEED_MAX = 3000;
export const FIELD = 1000;

const BANDS: [number, number][] = [
  [380, 620],
  [170, 300],
  [900, 1350],
  [580, 860],
  [1350, 2000],
];
const ROUNDS = [
  { path: "horizontal", show: 3000, size: 34 },
  { path: "horizontal", show: 2800, size: 34 },
  { path: "vertical", show: 2600, size: 30 },
  { path: "diagonal", show: 2400, size: 28 },
  { path: "diagonal", show: 2200, size: 22 },
] as const;
const LEVEL_TIME = { easy: 1.35, normal: 1, hard: 0.8 } as const;

function generateV1(rng: Rng, ctx: GenContext): SpeedChallenge[] {
  return ROUNDS.map((r, i) => {
    const [lo, hi] = BANDS[i] as [number, number];
    return {
      speed: Math.round(rng.logRange(lo, hi)),
      path: r.path,
      showMs: Math.round(r.show * LEVEL_TIME[ctx.level]),
      angle: Math.round(rng.range(25, 65) + (rng.chance(0.5) ? 0 : 90)),
      size: r.size,
    };
  });
}

const V2_ROUNDS: { path: SpeedPath; show: number; size: number; band: [number, number] }[] = [
  { path: "horizontal", show: 3000, size: 34, band: [380, 620] },
  { path: "circle", show: 3000, size: 30, band: [300, 900] },
  { path: "diagonal", show: 2600, size: 28, band: [800, 1300] },
  { path: "spiral", show: 3200, size: 26, band: [450, 1100] },
  { path: "horizontal", show: 3200, size: 26, band: [250, 1500] },
];

function generateV2(rng: Rng, ctx: GenContext): SpeedChallenge[] {
  const twist = rng.chance(0.5) ? "eight" : "spiral";
  return V2_ROUNDS.map((r, i) => {
    const path = i === 3 ? twist : r.path;
    const c: SpeedChallenge = {
      speed: Math.round(rng.logRange(r.band[0], r.band[1])),
      path,
      showMs: Math.round(r.show * LEVEL_TIME[ctx.level]),
      angle: Math.round(rng.range(25, 65) + (rng.chance(0.5) ? 0 : 90)),
      size: r.size,
    };
    if (i === 4) {
      // Two balls in two lanes; speeds clearly apart so they can be told apart.
      let s2 = c.speed;
      for (let k = 0; k < 30 && Math.abs(Math.log(s2 / c.speed)) < 0.45; k++) s2 = Math.round(rng.logRange(r.band[0], r.band[1]));
      c.lane = 330;
      c.duo = { speed: s2, path: "horizontal", angle: 0, lane: 670 };
    }
    return c;
  });
}

/** Log error: 5% → 9.0, 10% → 7.4, 20% → 4.6. Two-ball rounds average both balls. */
function scoreV1(c: SpeedChallenge, a: SpeedAnswer) {
  const one = curveScore(logError(a.speed, c.speed), 0.22, 1.4);
  if (!c.duo) return { score: one, detail: { ratio: a.speed / c.speed } };
  const s2 = a.speed2 ?? a.speed;
  const two = curveScore(logError(s2, c.duo.speed), 0.22, 1.4);
  return { score: Math.round(((one + two) / 2) * 100) / 100, detail: { ratio: a.speed / c.speed, ratio2: s2 / c.duo.speed } };
}

export const speedCore: GameCore<SpeedChallenge, SpeedAnswer, SpeedDetail> = {
  id: "speed",
  gameVersion: 1,
  generators: { 1: generateV1, 2: generateV2 },
  generatorSchedule: [
    { version: 1, since: "2000-01-01" },
    { version: 2, since: "2026-12-17" },
  ],
  scorers: { 1: scoreV1 },
  scoringSchedule: [{ version: 1, since: "2000-01-01" }],
  parseAnswer(raw, c) {
    if (!isObj(raw)) return null;
    const speed = num(raw.speed, SPEED_MIN, SPEED_MAX);
    if (speed === null) return null;
    if (!c?.duo || raw.speed2 === undefined) return { speed };
    const speed2 = num(raw.speed2, SPEED_MIN, SPEED_MAX);
    return speed2 === null ? null : { speed, speed2 };
  },
  contribute(_c, a, d) {
    return { sums: { speed: a.speed, absPct: Math.abs(d.ratio - 1) }, buckets: [`r:${ratioBucket(d.ratio, 1.06, 14)}`] };
  },
};

/** Closed loops, sampled once into an arc-length table so speed stays constant along curves. */
const LOOP_SAMPLES = 2400;
const loopCache = new Map<SpeedPath, { pts: [number, number][]; cum: number[]; total: number }>();
function loopPoint(path: SpeedPath, t: number): [number, number] {
  const c = FIELD / 2;
  const a = t * Math.PI * 2;
  if (path === "circle") return [c + 370 * Math.cos(a), c + 370 * Math.sin(a)];
  if (path === "eight") return [c + 390 * Math.sin(a), c + 250 * Math.sin(2 * a)];
  // spiral: three turns outwards, three turns back in
  const tri = t < 0.5 ? t * 2 : 2 - t * 2;
  const r = 110 + 300 * (0.5 - 0.5 * Math.cos(Math.PI * tri));
  const th = a * 3;
  return [c + r * Math.cos(th), c + r * Math.sin(th)];
}
export function loopTable(path: SpeedPath) {
  let tab = loopCache.get(path);
  if (!tab) {
    const pts: [number, number][] = [];
    const cum: number[] = [0];
    for (let i = 0; i <= LOOP_SAMPLES; i++) pts.push(loopPoint(path, i / LOOP_SAMPLES));
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
    tab = { pts, cum, total: cum[cum.length - 1]! };
    loopCache.set(path, tab);
  }
  return tab;
}
export const isLoop = (p: SpeedPath) => p === "circle" || p === "spiral" || p === "eight";

/** Position along a bouncing path or loop after travelling `dist` units. Used by game and previews. */
export function pathPosition(path: SpeedPath, angle: number, dist: number, margin: number, lane = FIELD / 2): { x: number; y: number } {
  if (isLoop(path)) {
    const { pts, cum, total } = loopTable(path);
    const d = ((dist % total) + total) % total;
    let lo = 0, hi = cum.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid]! <= d) lo = mid;
      else hi = mid;
    }
    const f = (d - cum[lo]!) / Math.max(1e-9, cum[hi]! - cum[lo]!);
    return { x: pts[lo]![0] + (pts[hi]![0] - pts[lo]![0]) * f, y: pts[lo]![1] + (pts[hi]![1] - pts[lo]![1]) * f };
  }
  const span = FIELD - 2 * margin;
  const bounce = (d: number) => {
    const m = ((d % (2 * span)) + 2 * span) % (2 * span);
    return margin + (m <= span ? m : 2 * span - m);
  };
  if (path === "horizontal") return { x: bounce(dist), y: lane };
  if (path === "vertical") return { x: FIELD / 2, y: bounce(dist) };
  const a = (angle * Math.PI) / 180;
  return { x: bounce(dist * Math.abs(Math.cos(a)) + span * 0.3), y: bounce(dist * Math.abs(Math.sin(a)) + span * 0.7) };
}
