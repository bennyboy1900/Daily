import { deltaE, hsvToOklab, type HSV } from "@/lib/color";
import { curveScore, MAX_ROUND_SCORE } from "@/lib/scoring";
import type { Rng } from "@/lib/rng";
import { isObj, num, type GameCore, type GenContext } from "../types";

export interface ColorChallenge {
  target: HSV;
  /** Where the sliders start, so nobody gets a free head start. */
  start: HSV;
  showMs: number;
}
export type ColorAnswer = HSV;
export interface ColorDetail {
  dE: number;
}

const ROUNDS = [
  { s: [0.62, 0.95], v: [0.72, 0.95], show: 3000 },
  { s: [0.48, 0.88], v: [0.55, 0.92], show: 2600 },
  { s: [0.34, 0.72], v: [0.42, 0.88], show: 2300 },
  { s: [0.2, 0.55], v: [0.3, 0.92], show: 2000 },
  { s: [0.1, 0.42], v: [0.22, 0.95], show: 1800 },
] as const;

const LEVEL_TIME = { easy: 1.4, normal: 1, hard: 0.7 } as const;

function generateV1(rng: Rng, ctx: GenContext): ColorChallenge[] {
  // One hue from each 72° sector, then shuffled: a varied set of five.
  const offset = rng.range(0, 360);
  const hues = rng.shuffle([0, 1, 2, 3, 4].map((i) => (offset + i * 72 + rng.range(6, 66)) % 360));
  return ROUNDS.map((r, i) => {
    let v = rng.range(r.v[0], r.v[1]);
    if (i >= 3 && rng.chance(0.5)) v = rng.chance(0.5) ? rng.range(0.22, 0.42) : rng.range(0.82, 0.97);
    return {
      target: { h: hues[i] as number, s: rng.range(r.s[0], r.s[1]), v },
      start: { h: rng.range(0, 360), s: rng.range(0.3, 0.7), v: rng.range(0.35, 0.75) },
      showMs: Math.round(r.show * LEVEL_TIME[ctx.level]),
    };
  });
}

/** dE (OKLab ×100): 1 → 9.7, 3 → 8.8, 6 → 7.2, 10 → 5.1, 20 → 2.3. */
function scoreV1(c: ColorChallenge, a: ColorAnswer) {
  const dE = deltaE(hsvToOklab(c.target), hsvToOklab(a));
  const score = dE < 0.6 ? MAX_ROUND_SCORE : curveScore(dE, 12, 1.3);
  return { score, detail: { dE: Math.round(dE * 100) / 100 } };
}

export const colorCore: GameCore<ColorChallenge, ColorAnswer, ColorDetail> = {
  id: "color",
  gameVersion: 1,
  generators: { 1: generateV1 },
  generatorSchedule: [{ version: 1, since: "2000-01-01" }],
  scorers: { 1: scoreV1 },
  scoringSchedule: [{ version: 1, since: "2000-01-01" }],
  parseAnswer(raw) {
    if (!isObj(raw)) return null;
    const h = num(raw.h, 0, 360), s = num(raw.s, 0, 1), v = num(raw.v, 0, 1);
    return h === null || s === null || v === null ? null : { h, s, v };
  },
  contribute(_c, a, d) {
    const lab = hsvToOklab(a);
    return { sums: { L: lab.L, a: lab.a, b: lab.b, dE: d.dE } };
  },
};
