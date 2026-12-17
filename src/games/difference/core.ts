import { curveScore } from "@/lib/scoring";
import type { Rng } from "@/lib/rng";
import { isObj, num, type GameCore, type GenContext } from "../types";
import { OBJECT_LIST, OBJECT_RINGS } from "./objects.data";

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
}
export interface DifferenceChallenge {
  a: DiffShape;
  b: DiffShape;
  /** How many percent larger (by area) the big shape is. Hidden until answered. */
  pct?: number;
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

function generateV2(rng: Rng, ctx: GenContext): DifferenceChallenge[] {
  const used = new Set<string>();
  const fresh = (list: Pool[]) => {
    const open = list.filter((o) => !used.has(o.id));
    const o = rng.pick(open.length ? open : list);
    used.add(o.id);
    return o;
  };
  return ROUNDS_V2.map((r) => {
    const target = rng.range(r.pct[0], r.pct[1]) * (ctx.daily ? 1 : LEVEL_SPAN[ctx.level]);
    let small: Pool, large: Pool;
    if (!r.mixed) {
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
    const fit = Math.min(1, 230 / (sLarge * reach(large.id)), 230 / (sSmall * reach(small.id)));
    sSmall *= fit;
    sLarge *= fit;
    const bigLeft = rng.chance(0.5);
    const mk = (o: Pool, s: number, x: number): DiffShape => ({
      kind: o.id, s: Math.round(s * 100) / 100, x: Math.round(x), y: Math.round(320 + (r.rot ? rng.range(-30, 30) : 0)), rot: r.rot ? Math.round(rng.range(-r.rot, r.rot)) : 0,
    });
    const L = bigLeft ? mk(large, sLarge, 250) : mk(small, sSmall, 250);
    const R = bigLeft ? mk(small, sSmall, 750) : mk(large, sLarge, 750);
    return { a: L, b: R, pct: Math.round(percentBigger(L, R) * 10) / 10 };
  });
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
  scorers: { 1: scoreV1 },
  scoringSchedule: [{ version: 1, since: "2000-01-01" }],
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
