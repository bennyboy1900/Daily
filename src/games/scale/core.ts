import { clampScore, round2 } from "@/lib/scoring";
import type { Rng } from "@/lib/rng";
import { SHAPES, type Country } from "../geo/data";
import { roundPool } from "../geo/common";
import { isObj, num, type GameCore, type GenContext } from "../types";

export interface ScaleShape {
  cc: string;
  name: string;
  /** Equal-area outline (azimuthal, centred on the country): 1000 units = `km` km. */
  d: string;
  km: number;
  w: number;
  h: number;
  x: number;
  y: number;
  /** Set when the outline leaves out far-away parts (e.g. "main territory"). */
  note: string | null;
}
export interface ScaleChallenge {
  /** The reference, drawn at a fixed size. */
  a: ScaleShape;
  /** The one the player sizes. */
  b: ScaleShape;
  /** Slider range for area(b) / area(a), log scale. */
  min: number;
  max: number;
  answer?: { ratio: number; areaA: number; areaB: number };
}
export interface ScaleAnswer {
  /** Guessed area(b) / area(a). */
  ratio: number;
}
export interface ScaleDetail {
  ratio: number;
  areaA: number;
  areaB: number;
  /** Linear size error: guess side length / true side length. */
  linear: number;
}

const sig = (x: number) => Number(x.toPrecision(3));

export const shape = (c: Country): ScaleShape => {
  const s = SHAPES[c.id]!;
  return { cc: c.id, name: c.name, d: s.outline.d, km: s.outline.km, w: s.outline.w, h: s.outline.h, x: s.outline.x, y: s.outline.y, note: s.outlineNote };
};

/** Countries whose drawn outline matches their area: microstates and scattered archipelagos are left out. */
export const drawable = (c: Country) => {
  const s = SHAPES[c.id];
  return !!s && s.outlineArea >= 2000 && s.outlineArea >= 0.6 * s.area;
};

/** Area ratio between the two countries, by round: big gaps are the hardest to judge. */
const BANDS: [number, number][] = [[1.6, 4], [1.3, 6], [1.5, 10], [2, 25], [3, 60]];

function gen(rng: Rng, ctx: GenContext): ScaleChallenge[] {
  const used = new Set<string>();
  return BANDS.map(([lo, hi], i) => {
    const pool = roundPool(ctx, i, drawable).filter((c) => !used.has(c.id));
    for (let tries = 0; ; tries++) {
      const a = rng.pick(pool), b = rng.pick(pool);
      const ra = SHAPES[a.id]!.outlineArea, rb = SHAPES[b.id]!.outlineArea;
      const r = Math.max(ra, rb) / Math.min(ra, rb);
      if (a.id === b.id || ((r < lo || r > hi) && tries < 400)) continue;
      used.add(a.id).add(b.id);
      const ratio = rb / ra;
      // The slider spans well past the answer on both sides, never centred on it.
      const span = Math.max(8, r * 3);
      const off = Math.exp(rng.range(-0.5, 0.5) * Math.log(span));
      return { a: shape(a), b: shape(b), min: sig((ratio / span) * off), max: sig(ratio * span * off), answer: { ratio, areaA: ra, areaB: rb } };
    }
  });
}

/** Scored on the side-length error (what the eye compares): ±10 % ≈ 8.9, ±25 % ≈ 5.6, ×2 ≈ 1.6. */
export function scoreScale(guess: number, actual: number): { score: number; linear: number } {
  const linear = Math.sqrt(guess / actual);
  const e = Math.abs(Math.log(linear));
  return { score: clampScore(1 + 9 * Math.exp(-((e / 0.22) ** 1.4))), linear: round2(linear) };
}

export const scaleCore: GameCore<ScaleChallenge, ScaleAnswer, ScaleDetail> = {
  id: "scale",
  gameVersion: 1,
  mixable: true,
  generators: { 1: gen },
  generatorSchedule: [{ version: 1, since: "2026-01-01" }],
  scorers: {
    1: (c, a) => {
      const r = scoreScale(a.ratio, c.answer!.ratio);
      return { score: r.score, detail: { ratio: c.answer!.ratio, areaA: c.answer!.areaA, areaB: c.answer!.areaB, linear: r.linear } };
    },
  },
  scoringSchedule: [{ version: 1, since: "2026-01-01" }],
  parseAnswer(raw, c) {
    if (!isObj(raw)) return null;
    const ratio = num(raw.ratio, c.min * 0.999, c.max * 1.001);
    return ratio === null ? null : { ratio };
  },
  // The outlines' km scale would give the answer away: the client gets shapes normalised to 1000 units only.
  publicChallenge: (c) => ({ ...c, answer: undefined, a: { ...c.a, km: 0 }, b: { ...c.b, km: 0 } }),
  contentRefs: (c) => [`geo:${c.a.cc}@1`, `geo:${c.b.cc}@1`],
  contribute: (_c, a, d) => ({ sums: { le: Math.log(d.linear) }, buckets: [`lr:${Math.round(Math.log(a.ratio / d.ratio) * 4)}`] }),
};
