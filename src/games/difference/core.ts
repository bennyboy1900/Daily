import { curveScore } from "@/lib/scoring";
import type { Rng } from "@/lib/rng";
import { isObj, num, type GameCore, type GenContext, type StatContribution } from "../types";
import { OBJECT_LIST, OBJECT_RINGS } from "./objects.data";
import { pickVariants, type VariantDef } from "../variety";
import { SIZEUP_OBJECTS } from "./sizeup.objects";
import type { SizeupAnswer, SizeupChallenge, SizeupDetail, SizeupItem, SizeupObject } from "./sizeup-types";

/** v3 variants: classic (same outline), mixed (two objects of a kind), nested (one inside the
 *  other), squash (stretched wide vs tall), outline (strokes only), glimpse (a short look). */
export type DiffVariant = "classic" | "mixed" | "nested" | "squash" | "outline" | "glimpse";

export type DiffKind = "circle" | "square" | "triangle" | "hexagon" | "star" | "drop";
export const GEOMETRIC: DiffKind[] = ["circle", "square", "triangle", "hexagon", "star", "drop"];
export interface DiffShape {
  /** A geometric shape (v1) or a real object's id from objects.data.ts (v2). */
  kind: DiffKind | string;
  /** Centre in a 1000 × 640 field. */
  x: number;
  y: number;
  /** Linear scale: unit shapes are drawn at `s` field units. */
  s: number;
  rot: number;
  /** v3 squash: x is stretched by `aspect`, y squeezed by it (area unchanged). */
  aspect?: number;
}
export interface DifferenceChallenge {
  a: DiffShape;
  b: DiffShape;
  /** How many percent larger (by area) the big shape is. Hidden until answered. */
  pct?: number;
  variant?: DiffVariant;
  /** v3 glimpse: visible this long, then answer from memory. */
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

const isGeometric = (kind: string): kind is DiffKind => (GEOMETRIC as string[]).includes(kind);

/** The polygons that are drawn and measured: one for a shape, one or more for an object. */
export function rings(kind: string): [number, number][][] {
  if (isGeometric(kind)) return [outline(kind)];
  const flat = OBJECT_RINGS[kind];
  if (!flat) throw new Error(`unknown object ${kind}`);
  return flat.map((r) => Array.from({ length: r.length / 2 }, (_, i) => [r[2 * i]!, r[2 * i + 1]!] as [number, number]));
}

const areaCache = new Map<string, number>();
/** Exact area of the unit outline (sum of its disjoint polygons, shoelace formula). */
export function unitArea(kind: string): number {
  const hit = areaCache.get(kind);
  if (hit !== undefined) return hit;
  let total = 0;
  for (const p of rings(kind)) {
    let s = 0;
    for (let i = 0; i < p.length; i++) {
      const [x1, y1] = p[i] as [number, number];
      const [x2, y2] = p[(i + 1) % p.length] as [number, number];
      s += x1 * y2 - x2 * y1;
    }
    total += Math.abs(s) / 2;
  }
  areaCache.set(kind, total);
  return total;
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

// v2: outlines of real objects (plus the old shapes now and then).
interface Pool { id: string; group: string; size: number }
const POOL: Pool[] = [...OBJECT_LIST, ...GEOMETRIC.map((id) => ({ id, group: "shapes", size: 0 }))];
// "other" is a grab bag (tooth, planet, bomb …): its objects only ever meet a copy of themselves.
const GROUPS = [...new Set(OBJECT_LIST.map((o) => o.group))].filter((g) => g !== "other");
const ROUNDS_V2: { pct: [number, number]; mixed: boolean; rot: number }[] = [
  { pct: [35, 140], mixed: false, rot: 0 },
  { pct: [20, 100], mixed: false, rot: 20 },
  { pct: [20, 110], mixed: true, rot: 0 },
  { pct: [10, 65], mixed: false, rot: 25 },
  { pct: [8, 55], mixed: true, rot: 15 },
];
/** Largest unit-outline reach (from the box centre) so turned objects stay in their half. */
const reach = (kind: string) => Math.max(...rings(kind).flat().map(([x, y]) => Math.hypot(x, y)));

type Fresh = (list: Pool[]) => Pool;

/** Picks the pair for one round and sizes it so the big one has exactly `target` % more area. */
function pickPair(rng: Rng, target: number, mixed: boolean, fresh: Fresh, fitLimit = 230) {
  let small: Pool, large: Pool;
  if (!mixed) {
    // Same outline twice; one round in six uses a plain shape.
    small = large = fresh(rng.chance(1 / 6) ? POOL.filter((o) => o.group === "shapes") : OBJECT_LIST);
  } else {
    // Two objects of one group. The one that is bigger in real life is drawn bigger,
    // and the pair must differ clearly in real size so that order is never doubtful.
    const g = rng.pick(GROUPS);
    const inG = OBJECT_LIST.filter((o) => o.group === g);
    const p = fresh(inG);
    // The real-life bigger one must also look bigger: its drawn outline may not be the smaller one.
    const looksRight = (o: Pool) => {
      const [sm, lg] = o.size <= p.size ? [o, p] : [p, o];
      return Math.sqrt(((1 + target / 100) * unitArea(sm.id)) / unitArea(lg.id)) * reach(lg.id) >= reach(sm.id);
    };
    const clear = inG.filter((o) => o.id !== p.id && Math.max(o.size, p.size) / Math.min(o.size, p.size) >= 1.4);
    const good = clear.filter(looksRight);
    const q = fresh(good.length ? good : clear.length ? clear : inG.filter((o) => o.id !== p.id));
    [small, large] = p.size <= q.size ? [p, q] : [q, p];
  }
  // Area of the small one ≈ a circle of radius 95–130, the big one exactly target% more.
  let sSmall = rng.range(95, 130) / Math.sqrt(unitArea(small.id) / Math.PI);
  let sLarge = Math.sqrt(((1 + target / 100) * unitArea(small.id) * sSmall * sSmall) / unitArea(large.id));
  // Sparse outlines (scissors, ladder) get big at equal area: shrink both alike to fit.
  const fit = Math.min(1, fitLimit / (sLarge * reach(large.id)), fitLimit / (sSmall * reach(small.id)));
  sSmall *= fit;
  sLarge *= fit;
  return { small, large, sSmall, sLarge };
}

function freshPicker(rng: Rng): Fresh {
  const used = new Set<string>();
  return (list) => {
    const open = list.filter((o) => !used.has(o.id));
    const o = rng.pick(open.length ? open : list);
    used.add(o.id);
    return o;
  };
}

function generateV2(rng: Rng, ctx: GenContext): DifferenceChallenge[] {
  const fresh = freshPicker(rng);
  return ROUNDS_V2.map((r) => {
    const target = rng.range(r.pct[0], r.pct[1]) * (ctx.daily ? 1 : LEVEL_SPAN[ctx.level]);
    const { small, large, sSmall, sLarge } = pickPair(rng, target, r.mixed, fresh);
    const bigLeft = rng.chance(0.5);
    const mk = (o: Pool, s: number, x: number): DiffShape => ({
      kind: o.id, s: Math.round(s * 100) / 100, x: Math.round(x), y: Math.round(320 + (r.rot ? rng.range(-30, 30) : 0)), rot: r.rot ? Math.round(rng.range(-r.rot, r.rot)) : 0,
    });
    const L = bigLeft ? mk(large, sLarge, 250) : mk(small, sSmall, 250);
    const R = bigLeft ? mk(small, sSmall, 750) : mk(large, sLarge, 750);
    return { a: L, b: R, pct: Math.round(percentBigger(L, R) * 10) / 10 };
  });
}

// ---------------------------------------------------------------- v3: variant deck

export const DIFF_VARIANTS: readonly VariantDef<DiffVariant>[] = [
  { id: "classic", tier: 1, weight: 2 },
  { id: "outline", tier: 1 },
  { id: "mixed", tier: 2, weight: 2 },
  { id: "squash", tier: 2 },
  { id: "nested", tier: 3 },
  { id: "glimpse", tier: 3 },
];
const SLOT_PCT: [number, number][] = [[35, 140], [20, 100], [15, 85], [12, 70], [8, 55]];
const SQUASHABLE: DiffKind[] = ["circle", "square", "hexagon"];

function generateV3(rng: Rng, ctx: GenContext): DifferenceChallenge[] {
  const fresh = freshPicker(rng);
  return pickVariants("difference", rng, ctx, DIFF_VARIANTS).map((variant, slot) => {
    const [lo, hi] = SLOT_PCT[slot]!;
    const target = rng.range(lo, hi) * (ctx.daily ? 1 : LEVEL_SPAN[ctx.level]);
    const rotMax = slot === 0 ? 0 : 25;
    const rot = () => (rotMax ? Math.round(rng.range(-rotMax, rotMax)) : 0);
    const mk = (kind: string, s: number, x: number, y: number, extra: Partial<DiffShape> = {}): DiffShape => ({ kind, s: Math.round(s * 100) / 100, x: Math.round(x), y: Math.round(y), rot: rot(), ...extra });
    let a: DiffShape, b: DiffShape;
    if (variant === "squash") {
      // Plain shapes stretched wide on one side and tall on the other; area stays put.
      const kind = rng.pick(SQUASHABLE);
      const sSmall = rng.range(90, 115) / Math.sqrt(unitArea(kind) / Math.PI);
      const sLarge = sSmall * Math.sqrt(1 + target / 100);
      const k = Math.round(rng.range(1.35, 1.7) * 100) / 100;
      const bigLeft = rng.chance(0.5);
      a = mk(kind, bigLeft ? sLarge : sSmall, 250 + rng.range(-20, 20), 320 + rng.range(-40, 40), { aspect: k });
      b = mk(kind, bigLeft ? sSmall : sLarge, 750 + rng.range(-20, 20), 320 + rng.range(-40, 40), { aspect: Math.round((1 / k) * 100) / 100 });
    } else if (variant === "nested") {
      // The small copy sits inside the big one, a little off centre.
      const { small, large, sSmall, sLarge } = pickPair(rng, target, false, fresh, 290);
      const bigFirst = rng.chance(0.5);
      const big = mk(large.id, sLarge, 500, 320);
      const sm = mk(small.id, sSmall, 500 + rng.range(-25, 25), 320 + rng.range(-18, 18), { rot: big.rot });
      [a, b] = bigFirst ? [big, sm] : [sm, big];
    } else {
      const { small, large, sSmall, sLarge } = pickPair(rng, target, variant === "mixed", fresh);
      const bigLeft = rng.chance(0.5);
      const L = bigLeft ? mk(large.id, sLarge, 250, 320 + rng.range(-30, 30)) : mk(small.id, sSmall, 250, 320 + rng.range(-30, 30));
      const R = bigLeft ? mk(small.id, sSmall, 750, 320 + rng.range(-30, 30)) : mk(large.id, sLarge, 750, 320 + rng.range(-30, 30));
      [a, b] = [L, R];
    }
    const c: DifferenceChallenge = { a, b, pct: Math.round(percentBigger(a, b) * 10) / 10, variant };
    if (variant === "glimpse") Object.assign(c, { peekMs: Math.round(rng.range(1300, 1800)), tol: 1.25 });
    return c;
  });
}

/** v2: optional per-round tolerance (glimpse rounds are judged a little more gently). */
function scoreV2(c: DifferenceChallenge, a: DifferenceAnswer): { score: number; detail: DifferenceDetail } {
  const actual = Math.round(percentBigger(c.a, c.b) * 10) / 10;
  const e = Math.abs(Math.log((1 + a.pct / 100) / (1 + actual / 100)));
  return { score: curveScore(e, 0.16 * (c.tol ?? 1), 1.35), detail: { actual, ratio: (1 + a.pct / 100) / (1 + actual / 100) } };
}

/** Error on the size ratio: 5% → 9.2, 10% → 7.6, 20% → 4.4. */
function scoreV1(c: DifferenceChallenge, a: DifferenceAnswer): { score: number; detail: DifferenceDetail } {
  const actual = Math.round(percentBigger(c.a, c.b) * 10) / 10;
  const e = Math.abs(Math.log((1 + a.pct / 100) / (1 + actual / 100)));
  return { score: curveScore(e, 0.16, 1.35), detail: { actual, ratio: (1 + a.pct / 100) / (1 + actual / 100) } };
}

// ---------------------------------------------------------------- v4: size it up

/** Any round of the game: the old area comparisons (v1–v3) or a size-it-up round (v4). */
export type AnyDiffChallenge = DifferenceChallenge | SizeupChallenge;
export const isSizeup = (c: unknown): c is SizeupChallenge => isObj(c) && (c as { v?: unknown }).v === 4;

/** The guess may run from 1/7 to 7 times the reference's size; every real answer lies within 1/5 to 5. */
export const SIZEUP_SPAN = 7;
const SIZEUP_RATIO = { easy: [1.5, 4], normal: [1.2, 5], hard: [1.15, 5] } as const;

function item(o: SizeupObject): SizeupItem & { cm: number } {
  const { ref: _ref, ...rest } = o;
  return rest;
}

/**
 * v4: five rounds, each a known reference and a different object to size beside it. Every
 * object is a target at most once a day; references are the familiar, exactly defined ones.
 */
function generateV4(rng: Rng, ctx: GenContext): SizeupChallenge[] {
  const [rmin, rmax] = SIZEUP_RATIO[ctx.daily ? "normal" : ctx.level];
  const used = new Set<string>();
  const out: SizeupChallenge[] = [];
  while (out.length < 5) {
    const open = SIZEUP_OBJECTS.filter((o) => !used.has(o.id));
    const target = rng.pick(open);
    const fits = (o: SizeupObject) => {
      const k = Math.max(o.cm, target.cm) / Math.min(o.cm, target.cm);
      return o.id !== target.id && o.icon !== target.icon && !used.has(o.id) && k >= rmin && k <= rmax;
    };
    const refs = SIZEUP_OBJECTS.filter((o) => o.ref && fits(o));
    const any = SIZEUP_OBJECTS.filter(fits);
    const pool = refs.length ? refs : any;
    used.add(target.id);
    if (!pool.length) continue;
    const ref = rng.pick(pool);
    used.add(ref.id);
    out.push({ v: 4, ref: item(ref), target: item(target), lo: Math.round((ref.cm / SIZEUP_SPAN) * 1000) / 1000, hi: Math.round(ref.cm * SIZEUP_SPAN * 100) / 100 });
  }
  return out;
}

/** Relative error on a log scale, so half and double are equally far off: 10% → 8.1, 25% → 4.9, 50% → 2.2. */
function scoreSizeup(c: SizeupChallenge, a: SizeupAnswer): { score: number; detail: SizeupDetail } {
  const actual = c.target.cm!;
  const ratio = a.cm / actual;
  return { score: curveScore(Math.abs(Math.log(ratio)), 0.25, 1.5), detail: { actual, guess: a.cm, ratio: Math.round(ratio * 10000) / 10000 } };
}

export const differenceCore: GameCore<AnyDiffChallenge, DifferenceAnswer | SizeupAnswer, DifferenceDetail | SizeupDetail> = {
  id: "difference",
  gameVersion: 1,
  mixable: false,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  generators: { 1: generateV1, 2: generateV2, 3: generateV3, 4: generateV4 } as Record<number, (rng: Rng, ctx: GenContext) => AnyDiffChallenge[]>,
  generatorSchedule: [
    { version: 1, since: "2000-01-01" },
    // v2 (real objects) and the v3 variant deck were planned for 2026-12-17; size it up (v4)
    // replaced them the same day, before anyone else played (Ben: changes count at once).
    { version: 4, since: "2026-12-17" },
  ],
  scorers: {
    1: (c, a) => scoreV1(c as DifferenceChallenge, a as DifferenceAnswer),
    2: (c, a) => scoreV2(c as DifferenceChallenge, a as DifferenceAnswer),
    3: (c, a) => scoreSizeup(c as SizeupChallenge, a as SizeupAnswer),
  },
  scoringSchedule: [
    { version: 1, since: "2000-01-01" },
    { version: 3, since: "2026-12-17" },
  ],
  parseAnswer(raw, c) {
    if (!isObj(raw)) return null;
    if (isSizeup(c)) {
      const cm = num(raw.cm, c.lo * 0.999, c.hi * 1.001);
      return cm === null ? null : { cm: Math.round(cm * 1000) / 1000 };
    }
    const p = num(raw.pct, 0, DIFF_MAX);
    return p === null ? null : { pct: Math.round(p) };
  },
  publicChallenge(c) {
    if (isSizeup(c)) {
      const { cm: _cm, src: _src, note: _note, ...target } = c.target;
      return { ...c, target };
    }
    const { pct: _hidden, ...rest } = c;
    return rest;
  },
  contribute(c, a, d): StatContribution {
    if (isSizeup(c)) {
      const sd = d as SizeupDetail;
      return { sums: { ratio: sd.ratio }, buckets: [`r:${Math.max(-14, Math.min(14, Math.round(Math.log(sd.ratio) / Math.log(1.1))))}`] };
    }
    return { sums: { pct: (a as DifferenceAnswer).pct }, buckets: [`r:${Math.max(-14, Math.min(14, Math.round(Math.log((d as DifferenceDetail).ratio) / Math.log(1.04))))}`] };
  },
};
