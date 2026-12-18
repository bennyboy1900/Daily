import { curveScore } from "@/lib/scoring";
import type { Rng } from "@/lib/rng";
import { isObj, num, type GameCore, type GenContext } from "../types";
import { pickVariants, type VariantDef } from "../variety";

/**
 * v2 twists. classic: one dot. pair/trio: several colored dots; which one to mark is
 * only asked afterwards. move: the dot glides and vanishes, but keeps moving: mark
 * where it is now. turn: the field turns after the dot vanished: mark where it is now.
 */
export type SpotTwist = "classic" | "pair" | "trio" | "move" | "turn"
  /** v3: mirror (the field flips), midpoint (mark the middle between two dots), bounce (a fast dot
   *  bounces off the walls, mark where it vanished), zoom (the field zooms in), crowd (find the one
   *  yellow dot among grey ones), echo (three blinks, mark the first). */
  | "mirror" | "midpoint" | "bounce" | "zoom" | "crowd" | "echo";
export const SPOT_COLORS = { white: "#FFFFFF", yellow: "#FFD23F", blue: "#5AA9FF", grey: "#8A8A8E" } as const;
export type SpotColor = keyof typeof SPOT_COLORS;

export interface SpotChallenge {
  /** The position to mark (for move and turn: where the dot is now, not where it was shown). */
  x: number;
  y: number;
  /** Dot radius as a fraction of the field side. */
  r: number;
  showMs: number;
  /** Blank pause between the dot vanishing and input opening. */
  delayMs: number;
  /** Faint decoys flashed during the pause in later rounds. */
  distractors: { x: number; y: number; atMs: number }[];
  twist?: SpotTwist;
  /** pair/trio: every dot shown (the target among them); `ask` names the one to mark. */
  dots?: { x: number; y: number; color: SpotColor }[];
  ask?: SpotColor;
  /** move: the dot glides from `from` to `to` while visible. */
  from?: { x: number; y: number };
  to?: { x: number; y: number };
  /** turn: clockwise rotation of the field (degrees) during the pause; `seen` is where the dot was shown. */
  turn?: number;
  seen?: { x: number; y: number };
  /** Tolerance factor for harder twists (scoring v2). */
  tol?: number;
  /** v3 mirror: the field flips left ↔ right after the dot vanished. */
  flip?: boolean;
  /** v3 bounce: the path's corner points (first = start, last = where it vanished); echo: the blinks in order. */
  path?: { x: number; y: number }[];
  /** v3 zoom: the field scales by `zoom.k` around (zoom.x, zoom.y). */
  zoom?: { x: number; y: number; k: number };
}
export interface SpotAnswer {
  x: number;
  y: number;
}
export interface SpotDetail {
  distance: number;
}

export const SPOT_GRID = 16;

const ROUNDS = [
  { show: 1200, delay: 400, r: 0.03, distract: 0 },
  { show: 1000, delay: 700, r: 0.026, distract: 0 },
  { show: 850, delay: 1000, r: 0.022, distract: 1 },
  { show: 700, delay: 1300, r: 0.019, distract: 3 },
  { show: 550, delay: 1600, r: 0.016, distract: 5 },
] as const;
const LEVEL_TIME = { easy: 1.4, normal: 1, hard: 0.75 } as const;

function generateV1(rng: Rng, ctx: GenContext): SpotChallenge[] {
  const out: SpotChallenge[] = [];
  let prev: [number, number] | null = null;
  for (const r of ROUNDS) {
    let x = 0.5, y = 0.5;
    for (let i = 0; i < 50; i++) {
      x = rng.range(0.08, 0.92);
      y = rng.range(0.08, 0.92);
      if (!prev || Math.hypot(x - prev[0], y - prev[1]) > 0.3) break;
    }
    prev = [x, y];
    const distractors = Array.from({ length: r.distract }, (_, i) => ({
      x: round4(rng.range(0.08, 0.92)),
      y: round4(rng.range(0.08, 0.92)),
      atMs: Math.round(((i + 0.5) / r.distract) * r.delay * 0.8),
    }));
    out.push({
      x: round4(x),
      y: round4(y),
      r: r.r,
      showMs: Math.round(r.show * LEVEL_TIME[ctx.level]),
      delayMs: r.delay,
      distractors,
    });
  }
  return out;
}

const round4 = (x: number) => Math.round(x * 10000) / 10000;
const P = (x: number, y: number) => ({ x: round4(x), y: round4(y) });
const inField = (x: number, y: number) => x >= 0.08 && x <= 0.92 && y >= 0.08 && y <= 0.92;

function spread(rng: Rng, n: number, minDist: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let tries = 0; out.length < n && tries < 400; tries++) {
    const p = { x: rng.range(0.1, 0.9), y: rng.range(0.1, 0.9) };
    if (out.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= minDist)) out.push(p);
  }
  while (out.length < n) out.push({ x: rng.range(0.1, 0.9), y: rng.range(0.1, 0.9) });
  return out;
}

function distract(rng: Rng, n: number, delay: number) {
  return Array.from({ length: n }, (_, i) => ({ ...P(rng.range(0.08, 0.92), rng.range(0.08, 0.92)), atMs: Math.round(((i + 0.5) / n) * delay * 0.8) }));
}

/** Clockwise rotation of a field point around the center, in screen coordinates (y down). */
export function turnPoint(p: { x: number; y: number }, deg: number) {
  const t = (deg * Math.PI) / 180, dx = p.x - 0.5, dy = p.y - 0.5;
  return P(0.5 + dx * Math.cos(t) - dy * Math.sin(t), 0.5 + dx * Math.sin(t) + dy * Math.cos(t));
}

function twistRound(rng: Rng, twist: SpotTwist, show: number, delay: number, distractN: number): SpotChallenge {
  const base = { r: 0.022, showMs: show, delayMs: delay, distractors: distract(rng, distractN, delay), twist };
  if (twist === "pair" || twist === "trio") {
    const colors = rng.shuffle<SpotColor>(["white", "yellow", "blue"]).slice(0, twist === "pair" ? 2 : 3);
    const pts = spread(rng, colors.length, 0.28);
    const dots = pts.map((p, i) => ({ ...P(p.x, p.y), color: colors[i]! }));
    const target = rng.pick(dots);
    return { ...base, x: target.x, y: target.y, dots, ask: target.color };
  }
  if (twist === "move") {
    for (let i = 0; i < 400; i++) {
      const from = { x: rng.range(0.15, 0.85), y: rng.range(0.15, 0.85) };
      const a = rng.range(0, Math.PI * 2), len = rng.range(0.2, 0.3);
      const to = { x: from.x + Math.cos(a) * len, y: from.y + Math.sin(a) * len };
      const k = (show + delay) / show;
      const now = { x: from.x + Math.cos(a) * len * k, y: from.y + Math.sin(a) * len * k };
      if (inField(to.x, to.y) && inField(now.x, now.y)) return { ...base, ...P(now.x, now.y), from: P(from.x, from.y), to: P(to.x, to.y), tol: 1.6 };
    }
  }
  if (twist === "turn") {
    const seen = P(rng.range(0.1, 0.9), rng.range(0.1, 0.9));
    const turn = rng.pick([90, -90, 180]);
    return { ...base, ...turnPoint(seen, turn), seen, turn, tol: 1.25 };
  }
  const p = spread(rng, 1, 0)[0]!;
  return { ...base, ...P(p.x, p.y), twist: "classic" };
}

/** v2: a classic warm-up, then three twists in random order, then three dots plus decoys. */
function generateV2(rng: Rng, ctx: GenContext): SpotChallenge[] {
  const time = LEVEL_TIME[ctx.daily ? "normal" : ctx.level];
  const middle = rng.shuffle<SpotTwist>(["pair", "move", "turn"]);
  const plan: [SpotTwist, number, number, number][] = [
    ["classic", 800, 700, 0],
    [middle[0]!, 1000, 800, 0],
    [middle[1]!, 950, 1000, 1],
    [middle[2]!, 900, 1200, 2],
    ["trio", 1100, 1100, 3],
  ];
  return plan.map(([tw, show, delay, d]) => {
    // The pause must leave room for the turn animation.
    const c = twistRound(rng, tw, Math.round(show * time), tw === "turn" ? Math.max(delay, 1100) : delay, d);
    return c;
  });
}


// ---------------------------------------------------------------- v3: variant deck

/** The v3 deck as it first shipped (kept so v3 still reproduces). */
export const SPOT_VARIANTS_V3: readonly VariantDef<SpotTwist>[] = [
  { id: "classic", tier: 1, weight: 2 },
  { id: "crowd", tier: 1 },
  { id: "pair", tier: 1 },
  { id: "midpoint", tier: 2 },
  { id: "echo", tier: 2 },
  { id: "mirror", tier: 2 },
  { id: "move", tier: 2 },
  { id: "turn", tier: 3 },
  { id: "zoom", tier: 3 },
  { id: "bounce", tier: 3 },
  { id: "trio", tier: 3 },
];
/** v4 (2026-12-18, Ben): the same deck without the round types that felt random ("zoom"). */
const RETIRED = new Set<string>(["zoom"]);
export const SPOT_VARIANTS: readonly VariantDef<SpotTwist>[] = SPOT_VARIANTS_V3.filter((v) => !RETIRED.has(v.id));


function v3Round(rng: Rng, twist: SpotTwist, slot: number, time: number): SpotChallenge {
  const show = Math.round([850, 900, 950, 1000, 1000][slot]! * time);
  const delay = [700, 800, 1000, 1100, 1200][slot]!;
  const nd = slot < 2 ? 0 : slot - 1;
  const base = { r: 0.022, showMs: show, delayMs: delay, distractors: distract(rng, nd, delay), twist };
  switch (twist) {
    case "mirror": {
      const seen = P(rng.range(0.1, 0.9), rng.range(0.1, 0.9));
      // Keep it off the axis, where a flip would change nothing.
      if (Math.abs(seen.x - 0.5) < 0.12) seen.x = round4(seen.x < 0.5 ? seen.x - 0.15 : seen.x + 0.15);
      return { ...base, ...P(1 - seen.x, seen.y), seen, flip: true, delayMs: Math.max(delay, 1100), tol: 1.2 };
    }
    case "midpoint": {
      const [a, b] = spread(rng, 2, 0.35);
      return { ...base, ...P((a!.x + b!.x) / 2, (a!.y + b!.y) / 2), dots: [{ ...P(a!.x, a!.y), color: "white" }, { ...P(b!.x, b!.y), color: "white" }], showMs: Math.round(1100 * time), tol: 1.2 };
    }
    case "bounce": {
      // A fast dot with two or three wall bounces; mark the point where it vanished.
      const lo = 0.08, hi = 0.92;
      let x = rng.range(0.2, 0.8), y = rng.range(0.2, 0.8);
      const a = rng.range(0, Math.PI * 2);
      let dx = Math.cos(a), dy = Math.sin(a);
      const pts = [P(x, y)];
      let left = rng.range(1.6, 2.4);
      for (let k = 0; k < 8 && left > 1e-6; k++) {
        const tx = dx > 0 ? (hi - x) / dx : dx < 0 ? (lo - x) / dx : Infinity;
        const ty = dy > 0 ? (hi - y) / dy : dy < 0 ? (lo - y) / dy : Infinity;
        const t = Math.min(tx, ty, left);
        x += dx * t;
        y += dy * t;
        left -= t;
        pts.push(P(x, y));
        if (t === tx) dx = -dx;
        if (t === ty) dy = -dy;
      }
      const end = pts[pts.length - 1]!;
      return { ...base, ...end, path: pts, showMs: Math.round(1500 * time), tol: 1.2 };
    }
    case "zoom": {
      for (let i = 0; i < 200; i++) {
        const seen = P(rng.range(0.15, 0.85), rng.range(0.15, 0.85));
        const k = rng.range(1.4, 1.8);
        const z = P(rng.range(0.3, 0.7), rng.range(0.3, 0.7));
        const now = P(z.x + (seen.x - z.x) * k, z.y + (seen.y - z.y) * k);
        if (inField(now.x, now.y)) return { ...base, ...now, seen, zoom: { ...z, k: Math.round(k * 100) / 100 }, delayMs: Math.max(delay, 1100), tol: 1.3 };
      }
      return { ...base, ...P(0.5, 0.5), twist: "classic" };
    }
    case "crowd": {
      const pts = spread(rng, rng.int(12, 18), 0.11);
      const dots = pts.map((p, i) => ({ ...P(p.x, p.y), color: (i === 0 ? "yellow" : "grey") as SpotColor }));
      return { ...base, x: dots[0]!.x, y: dots[0]!.y, dots: rng.shuffle(dots), ask: "yellow", showMs: Math.round(1000 * time), tol: 1.1 };
    }
    case "echo": {
      const pts = spread(rng, 3, 0.3).map((p) => P(p.x, p.y));
      const step = Math.round(420 * time);
      return { ...base, ...pts[0]!, path: pts, showMs: step * 3, tol: 1.2 };
    }
    case "pair":
    case "trio":
    case "move":
    case "turn":
      return twistRound(rng, twist, twist === "trio" ? Math.round(1100 * time) : show, twist === "turn" ? Math.max(delay, 1100) : delay, nd);
    default: {
      const p = spread(rng, 1, 0)[0]!;
      return { ...base, ...P(p.x, p.y), twist: "classic", r: [0.028, 0.025, 0.022, 0.019, 0.017][slot]!, showMs: Math.round([900, 800, 700, 600, 520][slot]! * time) };
    }
  }
}

function generateV3(rng: Rng, ctx: GenContext, catalog: readonly VariantDef<SpotTwist>[] = SPOT_VARIANTS_V3): SpotChallenge[] {
  const time = LEVEL_TIME[ctx.daily ? "normal" : ctx.level];
  return pickVariants("spot", rng, ctx, catalog).map((tw, i) => v3Round(rng, tw, i, time));
}

/** Normalized distance (field side = 1) minus a small touch tolerance: 0.02 → 8.6, 0.05 → 5.6, 0.1 → 2.4. */
function scoreV1(c: SpotChallenge, a: SpotAnswer) {
  const distance = Math.hypot(a.x - c.x, a.y - c.y);
  const e = Math.max(0, distance - 0.008);
  return { score: curveScore(e, 0.06, 1.3), detail: { distance: round4(distance) } };
}

/** v2: harder twists (move, turn) get a proportionally wider tolerance. */
function scoreV2(c: SpotChallenge, a: SpotAnswer) {
  const distance = Math.hypot(a.x - c.x, a.y - c.y);
  const e = Math.max(0, distance - 0.008);
  return { score: curveScore(e, 0.06 * (c.tol ?? 1), 1.3), detail: { distance: round4(distance) } };
}

export const spotCore: GameCore<SpotChallenge, SpotAnswer, SpotDetail> = {
  id: "spot",
  gameVersion: 1,
  generators: { 1: generateV1, 2: generateV2, 3: (rng, ctx) => generateV3(rng, ctx), 4: (rng, ctx) => generateV3(rng, ctx, SPOT_VARIANTS) },
  generatorSchedule: [
    { version: 1, since: "2000-01-01" },
    { version: 2, since: "2026-12-16" },
    { version: 3, since: "2026-12-17" },
    // v4 drops the random-feeling round types; no players yet, so it is live straight away.
    { version: 4, since: "2026-12-17" },
  ],
  scorers: { 1: scoreV1, 2: scoreV2 },
  scoringSchedule: [
    { version: 1, since: "2000-01-01" },
    { version: 2, since: "2026-12-16" },
  ],
  parseAnswer(raw) {
    if (!isObj(raw)) return null;
    const x = num(raw.x, 0, 1), y = num(raw.y, 0, 1);
    return x === null || y === null ? null : { x, y };
  },
  contribute(_c, a, d) {
    const gx = Math.min(SPOT_GRID - 1, Math.floor(a.x * SPOT_GRID));
    const gy = Math.min(SPOT_GRID - 1, Math.floor(a.y * SPOT_GRID));
    return { sums: { distance: d.distance }, buckets: [`c:${gx},${gy}`] };
  },
};
