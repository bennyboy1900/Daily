import { curveScore, logError } from "@/lib/scoring";
import type { Rng } from "@/lib/rng";
import { isObj, num, type GameCore, type GenContext } from "../types";

export type TimeStyle = "rings" | "orbit" | "bloom" | "drift" | "tide";
export interface TimeChallenge {
  durationMs: number;
  style: TimeStyle;
  /** Seed for the organic animation so it never forms a readable rhythm. */
  motionSeed: number;
}
export interface TimeAnswer {
  ms: number;
}
export interface TimeDetail {
  errorMs: number;
  ratio: number;
}

/** Mixed bands: not simply getting longer. */
const BANDS: [number, number][] = [
  [2200, 3400],
  [1200, 2000],
  [5200, 7600],
  [3200, 4800],
  [7400, 10500],
];
const STYLES: TimeStyle[] = ["rings", "orbit", "bloom", "drift", "tide"];

function generateV1(rng: Rng, _ctx: GenContext): TimeChallenge[] {
  const styles = rng.shuffle(STYLES);
  return BANDS.map(([lo, hi], i) => ({
    durationMs: Math.round(rng.range(lo, hi) / 10) * 10,
    style: styles[i] as TimeStyle,
    motionSeed: rng.int(1, 1_000_000),
  }));
}

/** Random mode: easy keeps durations short, hard stretches them (longer is harder to feel). */
const LEVEL_SPAN = { easy: 0.7, normal: 1, hard: 1.4 } as const;

function generateV2(rng: Rng, ctx: GenContext): TimeChallenge[] {
  const k = ctx.daily ? 1 : LEVEL_SPAN[ctx.level];
  return generateV1(rng, ctx).map((c) => ({ ...c, durationMs: Math.round((c.durationMs * k) / 10) * 10 }));
}

/** Relative (log) error: 5% → 9.1, 10% → 7.8, 20% → 5.3, 30% → 3.6, 50% → 1.6. */
function scoreV1(c: TimeChallenge, a: TimeAnswer) {
  const e = logError(a.ms, c.durationMs);
  return {
    score: curveScore(e, 0.25, 1.4),
    detail: { errorMs: Math.round(a.ms - c.durationMs), ratio: a.ms / c.durationMs },
  };
}

export function ratioBucket(ratio: number, step = 1.05, max = 15): number {
  const b = Math.round(Math.log(ratio) / Math.log(step));
  return Math.max(-max, Math.min(max, b));
}

export const timeCore: GameCore<TimeChallenge, TimeAnswer, TimeDetail> = {
  id: "time",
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
    const ms = num(raw.ms, 80, 60_000);
    return ms === null ? null : { ms: Math.round(ms) };
  },
  contribute(_c, a, d) {
    return { sums: { ms: a.ms }, buckets: [`r:${ratioBucket(d.ratio)}`] };
  },
};
