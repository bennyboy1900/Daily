import { curveScore, logError } from "@/lib/scoring";
import type { Rng } from "@/lib/rng";
import { isObj, num, type GameCore, type GenContext } from "../types";
import { ratioBucket } from "../time/core";

export type SpeedPath = "horizontal" | "vertical" | "diagonal";
export interface SpeedChallenge {
  /** Logical units per second. The field is 1000 × 1000 units on every screen. */
  speed: number;
  path: SpeedPath;
  showMs: number;
  /** Diagonal direction in degrees (diagonal path only). */
  angle: number;
  /** Ball radius in logical units. */
  size: number;
}
export interface SpeedAnswer {
  speed: number;
}
export interface SpeedDetail {
  ratio: number;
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

/** Log error: 5% → 9.0, 10% → 7.4, 20% → 4.6. */
function scoreV1(c: SpeedChallenge, a: SpeedAnswer) {
  const e = logError(a.speed, c.speed);
  return { score: curveScore(e, 0.22, 1.4), detail: { ratio: a.speed / c.speed } };
}

export const speedCore: GameCore<SpeedChallenge, SpeedAnswer, SpeedDetail> = {
  id: "speed",
  gameVersion: 1,
  generators: { 1: generateV1 },
  generatorSchedule: [{ version: 1, since: "2000-01-01" }],
  scorers: { 1: scoreV1 },
  scoringSchedule: [{ version: 1, since: "2000-01-01" }],
  parseAnswer(raw) {
    if (!isObj(raw)) return null;
    const speed = num(raw.speed, SPEED_MIN, SPEED_MAX);
    return speed === null ? null : { speed };
  },
  contribute(_c, a, d) {
    return { sums: { speed: a.speed, absPct: Math.abs(d.ratio - 1) }, buckets: [`r:${ratioBucket(d.ratio, 1.06, 14)}`] };
  },
};

/** Position along a bouncing path after travelling `dist` units. Used by game and previews. */
export function pathPosition(path: SpeedPath, angle: number, dist: number, margin: number): { x: number; y: number } {
  const span = FIELD - 2 * margin;
  const bounce = (d: number) => {
    const m = ((d % (2 * span)) + 2 * span) % (2 * span);
    return margin + (m <= span ? m : 2 * span - m);
  };
  if (path === "horizontal") return { x: bounce(dist), y: FIELD / 2 };
  if (path === "vertical") return { x: FIELD / 2, y: bounce(dist) };
  const a = (angle * Math.PI) / 180;
  return { x: bounce(dist * Math.abs(Math.cos(a)) + span * 0.3), y: bounce(dist * Math.abs(Math.sin(a)) + span * 0.7) };
}
