import { curveScore } from "@/lib/scoring";
import type { Rng } from "@/lib/rng";
import { isObj, num, type GameCore, type GenContext } from "../types";
import { pickVariants, type VariantDef } from "../variety";

/** v2 variants: classic (same shape), mixed (two shapes), nested (one inside the other),
 *  squash (stretched: wide vs tall), outline (strokes only), glimpse (a short look). */
export type DiffVariant = "classic" | "mixed" | "nested" | "squash" | "outline" | "glimpse";

export type DiffKind = "circle" | "square" | "triangle" | "hexagon" | "star" | "drop";
export interface DiffShape {
  kind: DiffKind;
  /** Centre in a 1000 × 640 field. */
  x: number;
  y: number;
  /** Linear scale: unit shapes are drawn at `s` field units. */
  s: number;
  rot: number;
  /** v2 squash: x is stretched by `aspect`, y squeezed by it (area unchanged). */
  aspect?: number;
}
export interface DifferenceChallenge {
  a: DiffShape;
  b: DiffShape;
  /** How many percent larger (by area) the big shape is. Hidden until answered. */
  pct?: number;
  variant?: DiffVariant;
  /** glimpse: visible this long, then answer from memory. */
  peekMs?: number;
  tol?: number;
}
export interface DifferenceAnswer {
  pct: number;
}
export interface DifferenceDetail {
  actual: number;
  ratio: number;
}

export const DIFF_MAX = 300;

/** Unit outlines (radius ≈ 1). Polygons, so their area is exact. */
export function outline(kind: DiffKind): [number, number][] {
  const reg = (n: number, r = 1, off = -Math.PI / 2) => Array.from({ length: n }, (_, i) => [r * Math.cos(off + (i * 2 * Math.PI) / n), r * Math.sin(off + (i * 2 * Math.PI) / n)] as [number, number]);
  switch (kind) {
    case "circle":
      return reg(96);
    case "square":
      return reg(4, Math.SQRT2 * 0.82, -Math.PI / 4);
    case "triangle":
      return reg(3, 1.12);
    case "hexagon":
      return reg(6);
    case "star":
      return Array.from({ length: 10 }, (_, i) => {
        const r = i % 2 ? 0.48 : 1.08, a = -Math.PI / 2 + (i * Math.PI) / 5;
        return [r * Math.cos(a), r * Math.sin(a)] as [number, number];
      });
    case "drop":
      return Array.from({ length: 72 }, (_, i) => {
        const t = (i / 72) * 2 * Math.PI;
        const r = 0.82 + 0.22 * Math.sin(t) ** 3 + 0.08 * Math.cos(3 * t);
        return [r * Math.cos(t), r * Math.sin(t)] as [number, number];
      });
  }
}

export function unitArea(kind: DiffKind): number {
  const p = outline(kind);
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i] as [number, number];
    const [x2, y2] = p[(i + 1) % p.length] as [number, number];
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s) / 2;
}

export const shapeArea = (d: DiffShape) => unitArea(d.kind) * d.s * d.s;

export function percentBigger(a: DiffShape, b: DiffShape): number {
  const A = shapeArea(a), B = shapeArea(b);
  return (Math.max(A, B) / Math.min(A, B) - 1) * 100;
}

const ROUNDS: { pct: [number, number]; kinds: DiffKind[]; mixed: boolean; rotate: boolean }[] = [
  { pct: [35, 140], kinds: ["circle", "square"], mixed: false, rotate: false },
  { pct: [20, 100], kinds: ["square", "hexagon", "triangle"], mixed: false, rotate: true },
  { pct: [12, 75], kinds: ["triangle", "star", "drop"], mixed: false, rotate: true },
  { pct: [20, 110], kinds: ["circle", "square", "hexagon", "triangle", "star", "drop"], mixed: true, rotate: true },
  { pct: [6, 50], kinds: ["circle", "square", "hexagon", "triangle", "star", "drop"], mixed: true, rotate: true },
];
const LEVEL_SPAN = { easy: 1.5, normal: 1, hard: 0.7 } as const;

function generateV1(rng: Rng, ctx: GenContext): DifferenceChallenge[] {
  return ROUNDS.map((r) => {
    const target = rng.range(r.pct[0], r.pct[1]) * (ctx.daily ? 1 : LEVEL_SPAN[ctx.level]);
    const ka = rng.pick(r.kinds);
    let kb = ka;
    if (r.mixed) while (kb === ka) kb = rng.pick(r.kinds);
    // Size the small shape, then the big one so its area is exactly target% larger.
    const big = rng.chance(0.5) ? "a" : "b";
    const small: DiffKind = big === "a" ? kb : ka;
    const large: DiffKind = big === "a" ? ka : kb;
    const sSmall = rng.range(95, 130) / Math.sqrt(unitArea(small) / Math.PI);
    const sLarge = Math.sqrt(((1 + target / 100) * unitArea(small) * sSmall * sSmall) / unitArea(large));
    const mk = (kind: DiffKind, s: number, x: number): DiffShape => ({
      kind, s: Math.round(s * 100) / 100, x: Math.round(x), y: Math.round(320 + (r.rotate ? rng.range(-60, 60) : 0)), rot: r.rotate ? Math.round(rng.range(-40, 40)) : 0,
    });
    const a = mk(ka, big === "a" ? sLarge : sSmall, 250 + (r.rotate ? rng.range(-30, 30) : 0));
    const b = mk(kb, big === "b" ? sLarge : sSmall, 750 + (r.rotate ? rng.range(-30, 30) : 0));
    return { a, b, pct: Math.round(percentBigger(a, b) * 10) / 10 };
  });
}


export const DIFF_VARIANTS: readonly VariantDef<DiffVariant>[] = [
  { id: "classic", tier: 1, weight: 2 },
  { id: "outline", tier: 1 },
  { id: "mixed", tier: 2 },
  { id: "squash", tier: 2 },
  { id: "nested", tier: 3 },
  { id: "glimpse", tier: 3 },
];
const ALL_KINDS: DiffKind[] = ["circle", "square", "hexagon", "triangle", "star", "drop"];
const SLOT_PCT: [number, number][] = [[35, 140], [20, 100], [15, 80], [12, 70], [8, 55]];

function generateV2(rng: Rng, ctx: GenContext): DifferenceChallenge[] {
  return pickVariants("difference", rng, ctx, DIFF_VARIANTS).map((variant, slot) => {
    const [lo, hi] = SLOT_PCT[slot]!;
    const target = rng.range(lo, hi) * (ctx.daily ? 1 : LEVEL_SPAN[ctx.level]);
    const ka: DiffKind = variant === "squash" ? rng.pick(["circle", "square", "hexagon"] as DiffKind[]) : rng.pick(ALL_KINDS);
    let kb = ka;
    if (variant === "mixed" || (variant === "nested" && rng.chance(0.5))) while (kb === ka) kb = rng.pick(ALL_KINDS);
    const big = rng.chance(0.5) ? "a" : "b";
    const small: DiffKind = big === "a" ? kb : ka;
    const large: DiffKind = big === "a" ? ka : kb;
    const nested = variant === "nested";
    const sSmall = (nested ? rng.range(80, 105) : rng.range(90, 125)) / Math.sqrt(unitArea(small) / Math.PI);
    const sLarge = Math.sqrt(((1 + target / 100) * unitArea(small) * sSmall * sSmall) / unitArea(large));
    const rot = () => (variant === "classic" && slot === 0 ? 0 : Math.round(rng.range(-40, 40)));
    const aspA = variant === "squash" ? Math.round(rng.range(1.35, 1.7) * 100) / 100 : undefined;
    const mk = (kind: DiffKind, s: number, x: number, y: number, aspect?: number): DiffShape => ({ kind, s: Math.round(s * 100) / 100, x: Math.round(x), y: Math.round(y), rot: rot(), ...(aspect ? { aspect } : {}) });
    let a: DiffShape, b: DiffShape;
    if (nested) {
      // Concentric-ish: the small one sits inside the big one, slightly off centre.
      const ox = rng.range(-30, 30), oy = rng.range(-20, 20);
      a = mk(ka, big === "a" ? sLarge : sSmall, 500 + (big === "a" ? 0 : ox), 320 + (big === "a" ? 0 : oy));
      b = mk(kb, big === "b" ? sLarge : sSmall, 500 + (big === "b" ? 0 : ox), 320 + (big === "b" ? 0 : oy));
    } else {
      a = mk(ka, big === "a" ? sLarge : sSmall, 250 + rng.range(-30, 30), 320 + rng.range(-50, 50), aspA);
      b = mk(kb, big === "b" ? sLarge : sSmall, 750 + rng.range(-30, 30), 320 + rng.range(-50, 50), aspA ? Math.round((1 / aspA) * 100) / 100 : undefined);
    }
    const c: DifferenceChallenge = { a, b, pct: Math.round(percentBigger(a, b) * 10) / 10, variant };
    if (variant === "glimpse") Object.assign(c, { peekMs: Math.round(rng.range(1300, 1800)), tol: 1.25 });
    return c;
  });
}

/** v2: optional per-round tolerance. */
function scoreV2(c: DifferenceChallenge, a: DifferenceAnswer) {
  const actual = Math.round(percentBigger(c.a, c.b) * 10) / 10;
  const e = Math.abs(Math.log((1 + a.pct / 100) / (1 + actual / 100)));
  return { score: curveScore(e, 0.16 * (c.tol ?? 1), 1.35), detail: { actual, ratio: (1 + a.pct / 100) / (1 + actual / 100) } };
}

/** Error on the size ratio: 5% → 9.2, 10% → 7.6, 20% → 4.4. */
function scoreV1(c: DifferenceChallenge, a: DifferenceAnswer) {
  const actual = Math.round(percentBigger(c.a, c.b) * 10) / 10;
  const e = Math.abs(Math.log((1 + a.pct / 100) / (1 + actual / 100)));
  return { score: curveScore(e, 0.16, 1.35), detail: { actual, ratio: (1 + a.pct / 100) / (1 + actual / 100) } };
}

export const differenceCore: GameCore<DifferenceChallenge, DifferenceAnswer, DifferenceDetail> = {
  id: "difference",
  gameVersion: 1,
  mixable: false,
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
  parseAnswer(raw) {
    if (!isObj(raw)) return null;
    const p = num(raw.pct, 0, DIFF_MAX);
    return p === null ? null : { pct: Math.round(p) };
  },
  publicChallenge(c) {
    const { pct: _hidden, ...rest } = c;
    return rest;
  },
  contribute(_c, a, d) {
    return { sums: { pct: a.pct }, buckets: [`r:${Math.max(-14, Math.min(14, Math.round(Math.log(d.ratio) / Math.log(1.04))))}`] };
  },
};
