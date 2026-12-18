import { curveScore, logError } from "@/lib/scoring";
import type { Rng } from "@/lib/rng";
import { isObj, num, type GameCore, type GenContext } from "../types";
import { pickVariants, type VariantDef } from "../variety";

/**
 * v3 variants. classic: an organic bloom, hold as long. silent: a still bloom, no motion
 * to lean on. tempo: the motion runs much faster or slower than usual. gap: two flashes,
 * hold for the time between them. target: no reference, hold for a given number of seconds.
 * scale: hold twice (or half) as long as shown. pair: two blooms, asked afterwards which one.
 */
export type TimeVariant = "classic" | "silent" | "tempo" | "gap" | "target" | "scale" | "pair";

export type TimeStyle = "rings" | "orbit" | "bloom" | "drift" | "tide";
export interface TimeChallenge {
  /** What you must hold. For most variants also how long the bloom stays open. */
  durationMs: number;
  variant?: TimeVariant;
  /** scale: how long the bloom was open; `factor` × shownMs = durationMs. */
  shownMs?: number;
  factor?: number;
  /** tempo: motion playback speed. */
  tempo?: number;
  /** pair: both bloom lengths; `ask` names the one to hold. */
  pair?: [number, number];
  ask?: 0 | 1;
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


/** The v3 deck as it first shipped (kept so v3 still reproduces). */
export const TIME_VARIANTS_V3: readonly VariantDef<TimeVariant>[] = [
  { id: "classic", tier: 1, weight: 2 },
  { id: "silent", tier: 1 },
  { id: "gap", tier: 2 },
  { id: "tempo", tier: 2 },
  { id: "target", tier: 2, weight: 2 },
  { id: "scale", tier: 3 },
  { id: "pair", tier: 3 },
];
/** v4 (2026-12-18, Ben): the same deck without the round types that felt random ("tempo"). */
const RETIRED = new Set<string>(["tempo"]);
export const TIME_VARIANTS: readonly VariantDef<TimeVariant>[] = TIME_VARIANTS_V3.filter((v) => !RETIRED.has(v.id));

export const PAIR_PAUSE_MS = 900;
const ms10 = (x: number) => Math.round(x / 10) * 10;

function generateV3(rng: Rng, ctx: GenContext, catalog: readonly VariantDef<TimeVariant>[] = TIME_VARIANTS_V3): TimeChallenge[] {
  const k = ctx.daily ? 1 : LEVEL_SPAN[ctx.level];
  const styles = rng.shuffle(STYLES);
  const bands = rng.shuffle(BANDS);
  return pickVariants("time", rng, ctx, catalog).map((variant, i) => {
    const [lo, hi] = bands[i]!;
    const base = { variant, style: styles[i]!, motionSeed: rng.int(1, 1_000_000), durationMs: ms10(rng.range(lo, hi) * k) };
    switch (variant) {
      case "tempo":
        return { ...base, tempo: rng.chance(0.5) ? rng.range(2.2, 3) : rng.range(0.25, 0.4) };
      case "gap":
        return { ...base, durationMs: ms10(rng.range(1200, 6500) * k) };
      case "target":
        // A round number of tenths, never a whole second (too easy to count along).
        return { ...base, durationMs: Math.round(rng.range(2.1, 8.9) * k * 10) * 100 + rng.pick([0, 50]) };
      case "scale": {
        const factor = rng.chance(0.5) ? 2 : 0.5;
        const shownMs = ms10(factor === 2 ? rng.range(1400, 3600) * k : rng.range(3200, 8000) * k);
        return { ...base, factor, shownMs, durationMs: ms10(shownMs * factor) };
      }
      case "pair": {
        const a = ms10(rng.range(1500, 4500) * k);
        let b = a;
        while (Math.abs(Math.log(b / a)) < 0.3) b = ms10(rng.range(1500, 4500) * k);
        const ask = rng.chance(0.5) ? 0 : 1;
        return { ...base, pair: [a, b] as [number, number], ask: ask as 0 | 1, durationMs: ask ? b : a };
      }
      default:
        return base;
    }
  });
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
  generators: { 1: generateV1, 2: generateV2, 3: (rng, ctx) => generateV3(rng, ctx), 4: (rng, ctx) => generateV3(rng, ctx, TIME_VARIANTS) },
  generatorSchedule: [
    { version: 1, since: "2000-01-01" },
    // v2 was planned for 2026-12-17; the v3 variant deck replaced it before anyone played it.
    { version: 3, since: "2026-12-17" },
    // v4 drops the random-feeling round types; no players yet, so it is live straight away.
    { version: 4, since: "2026-12-17" },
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
