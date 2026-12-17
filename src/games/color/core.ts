import { clamp, deltaE, hsvToOklab, mixOklab, oklabToRgb, rgbToHsv, type HSV } from "@/lib/color";
import { curveScore, MAX_ROUND_SCORE } from "@/lib/scoring";
import type { Rng } from "@/lib/rng";
import { int, isObj, num, type GameCore, type GenContext } from "../types";
import { pickVariants, type VariantDef } from "../variety";

/**
 * v2 variants. classic: a full-screen color. glimpse: a vivid color for a blink.
 * gradient: a two-color gradient, rebuild both ends. patch: a small swatch on a loud
 * surround (the surround bends how you see it). duo: two colors, asked afterwards which
 * one to rebuild. blend: mix the color exactly between two shown ones. lineup: pick the
 * seen color among nine close siblings.
 */
export type ColorVariant = "classic" | "glimpse" | "gradient" | "patch" | "duo" | "blend" | "lineup";

export interface ColorChallenge {
  target: HSV;
  /** Where the sliders start, so nobody gets a free head start. */
  start: HSV;
  showMs: number;
  variant?: ColorVariant;
  /** gradient: the right end (target is the left). duo: the other color. blend: the second color. */
  second?: HSV;
  /** blend: the first shown color (the target is the mix, hidden until answered). */
  first?: HSV;
  /** duo: which side was the target. */
  side?: "left" | "right";
  /** patch: surround color. */
  surround?: HSV;
  /** lineup: nine candidates, one of them equals the target. */
  options?: HSV[];
}
export type ColorAnswer = HSV & { b?: HSV; pick?: number };
export interface ColorDetail {
  dE: number;
  /** gradient: error at the right end. */
  dE2?: number;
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


export const COLOR_VARIANTS: readonly VariantDef<ColorVariant>[] = [
  { id: "classic", tier: 1, weight: 2 },
  { id: "lineup", tier: 1 },
  { id: "glimpse", tier: 2 },
  { id: "patch", tier: 2 },
  { id: "blend", tier: 2 },
  { id: "duo", tier: 3 },
  { id: "gradient", tier: 3, weight: 2 },
];

const hsvMix = (a: HSV, b: HSV): HSV => {
  const rgb = oklabToRgb(mixOklab(hsvToOklab(a), hsvToOklab(b), 0.5));
  return rgbToHsv({ r: clamp(rgb.r), g: clamp(rgb.g), b: clamp(rgb.b) });
};
const r3 = (x: number) => Math.round(x * 1000) / 1000;
const tidy = (c: HSV): HSV => ({ h: r3(((c.h % 360) + 360) % 360), s: r3(clamp(c.s)), v: r3(clamp(c.v)) });

function v2Round(rng: Rng, variant: ColorVariant, hue: number, slot: number, time: number): ColorChallenge {
  const r = ROUNDS[Math.min(4, slot)]!;
  const start = tidy({ h: rng.range(0, 360), s: rng.range(0.3, 0.7), v: rng.range(0.35, 0.75) });
  const col = (h: number, s: [number, number] = r.s as unknown as [number, number], v: [number, number] = r.v as unknown as [number, number]) => tidy({ h, s: rng.range(s[0], s[1]), v: rng.range(v[0], v[1]) });
  const base = { start, variant, showMs: Math.round(r.show * time) };
  switch (variant) {
    case "glimpse":
      return { ...base, target: col(hue, [0.6, 0.95], [0.6, 0.95]), showMs: Math.round(rng.range(650, 850) * time) };
    case "gradient": {
      // Two clearly different ends, 70–160° apart.
      const target = col(hue, [0.45, 0.9], [0.5, 0.95]);
      const second = col(hue + rng.range(70, 160) * (rng.chance(0.5) ? 1 : -1), [0.45, 0.9], [0.4, 0.95]);
      return { ...base, target, second, showMs: Math.round(3400 * time) };
    }
    case "patch": {
      const target = col(hue, [0.35, 0.75], [0.45, 0.85]);
      // A saturated surround from the opposite side of the wheel, lighter or darker than the patch.
      const surround = tidy({ h: hue + 180 + rng.range(-35, 35), s: rng.range(0.7, 1), v: target.v > 0.65 ? rng.range(0.2, 0.4) : rng.range(0.75, 1) });
      return { ...base, target, surround, showMs: Math.round(2800 * time) };
    }
    case "duo": {
      const a = col(hue, [0.45, 0.9], [0.45, 0.92]);
      const b = col(hue + rng.range(90, 200), [0.45, 0.9], [0.45, 0.92]);
      const side = rng.chance(0.5) ? "left" : "right";
      return { ...base, target: a, second: b, side, showMs: Math.round(3000 * time) };
    }
    case "blend": {
      const first = col(hue, [0.55, 0.95], [0.55, 0.95]);
      const second = col(hue + rng.range(60, 140) * (rng.chance(0.5) ? 1 : -1), [0.55, 0.95], [0.45, 0.95]);
      return { ...base, first, second, target: tidy(hsvMix(first, second)), showMs: Math.round(1600 * time) };
    }
    case "lineup": {
      const target = col(hue, [0.35, 0.85], [0.4, 0.9]);
      // Eight siblings 2.5–11 ΔE away, in every direction (hue, saturation, brightness).
      const lab = hsvToOklab(target);
      const options: HSV[] = [target];
      for (let k = 0; options.length < 9 && k < 600; k++) {
        const c = tidy({ h: target.h + rng.range(-14, 14), s: target.s + rng.range(-0.16, 0.16), v: target.v + rng.range(-0.14, 0.14) });
        const d = deltaE(lab, hsvToOklab(c));
        if (d < 2.5 || d > 11) continue;
        if (options.some((o) => deltaE(hsvToOklab(o), hsvToOklab(c)) < 2.2)) continue;
        options.push(c);
      }
      return { ...base, target, options: rng.shuffle(options), showMs: Math.round(1800 * time) };
    }
    default:
      return { ...base, target: col(hue) };
  }
}

function generateV2(rng: Rng, ctx: GenContext): ColorChallenge[] {
  const offset = rng.range(0, 360);
  const hues = rng.shuffle([0, 1, 2, 3, 4].map((i) => (offset + i * 72 + rng.range(6, 66)) % 360));
  const time = LEVEL_TIME[ctx.daily ? "normal" : ctx.level];
  return pickVariants("color", rng, ctx, COLOR_VARIANTS).map((v, i) => v2Round(rng, v, hues[i]!, i, time));
}

const colorScore = (dE: number) => (dE < 0.6 ? MAX_ROUND_SCORE : curveScore(dE, 12, 1.3));

/** v2: gradient averages both ends; lineup is judged on the picked tile (stricter: a neighbour is close by design). */
function scoreV2(c: ColorChallenge, a: ColorAnswer) {
  if (c.variant === "lineup" && c.options) {
    const picked = c.options[a.pick ?? -1] ?? a;
    const dE = deltaE(hsvToOklab(c.target), hsvToOklab(picked));
    return { score: dE < 0.6 ? MAX_ROUND_SCORE : curveScore(dE, 6, 1.3), detail: { dE: Math.round(dE * 100) / 100 } };
  }
  const dE = deltaE(hsvToOklab(c.target), hsvToOklab(a));
  if (c.variant === "gradient" && c.second) {
    const dE2 = deltaE(hsvToOklab(c.second), hsvToOklab(a.b ?? a));
    return { score: Math.round(((colorScore(dE) + colorScore(dE2)) / 2) * 100) / 100, detail: { dE: Math.round(dE * 100) / 100, dE2: Math.round(dE2 * 100) / 100 } };
  }
  return { score: colorScore(dE), detail: { dE: Math.round(dE * 100) / 100 } };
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
  generators: { 1: generateV1, 2: generateV2 },
  generatorSchedule: [
    { version: 1, since: "2000-01-01" },
    { version: 2, since: "2026-12-17" },
  ],
  scorers: { 1: scoreV1, 2: scoreV2 },
  scoringSchedule: [
    { version: 1, since: "2000-01-01" },
    { version: 2, since: "2026-12-17" },
  ],
  parseAnswer(raw, c) {
    if (!isObj(raw)) return null;
    const hsv = (x: unknown): HSV | null => {
      if (!isObj(x)) return null;
      const h = num(x.h, 0, 360), s = num(x.s, 0, 1), v = num(x.v, 0, 1);
      return h === null || s === null || v === null ? null : { h, s, v };
    };
    if (c?.variant === "lineup" && c.options) {
      const pick = int(raw.pick, 0, c.options.length - 1);
      return pick === null ? null : { ...c.options[pick]!, pick };
    }
    const main = hsv(raw);
    if (!main) return null;
    if (c?.variant === "gradient") {
      const b = hsv(raw.b);
      return b ? { ...main, b } : null;
    }
    return main;
  },
  publicChallenge(c) {
    // Blend: the mix itself is the answer.
    if (c.variant !== "blend") return c;
    const { target: _hidden, ...rest } = c;
    return rest;
  },
  contribute(_c, a, d) {
    const lab = hsvToOklab(a);
    return { sums: { L: lab.L, a: lab.a, b: lab.b, dE: d.dE } };
  },
};
