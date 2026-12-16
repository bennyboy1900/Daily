import { curveScore } from "@/lib/scoring";
import type { Rng } from "@/lib/rng";
import { isObj, num, type GameCore, type GenContext } from "../types";

export type Prim =
  | { t: "rect"; x: number; y: number; w: number; h: number }
  | { t: "circle"; cx: number; cy: number; r: number }
  | { t: "poly"; pts: [number, number][] }
  | { t: "sector"; cx: number; cy: number; r: number; a0: number; a1: number }
  /** Annular sector between radii r0 < r1 (a full ring when a1 − a0 = 2π). */
  | { t: "ring"; cx: number; cy: number; r0: number; r1: number; a0: number; a1: number };

export type RatioKind = "bar" | "pie" | "split" | "blocks" | "composition" | "ring" | "hex" | "triangle" | "nested" | "multi-blocks" | "multi-pie";

export interface RatioChallenge {
  kind: RatioKind;
  w: number;
  h: number;
  /** The whole area (100%). */
  frame: Prim;
  /** Non-overlapping accent shapes, fully inside the frame. */
  accent: Prim[];
  /** Neutral sub-shapes drawn only as outlines (blocks). Purely visual, never overlap the accent. */
  outlines: Prim[];
  /** Exact accent share in percent. Never sent to the client before answering. */
  pct: number;
  /** v2 multi-color rounds: the frame is fully covered by these color groups. */
  groups?: Prim[][];
  /** Exact share of each group in percent (hidden like `pct`). */
  pcts?: number[];
}
export interface RatioAnswer {
  pct: number;
  /** Multi-color rounds: one share per group, summing to 100. */
  parts?: number[];
}
export interface RatioDetail {
  actual: number;
  diff: number;
  actuals?: number[];
}
/** Colors of the second and third group in multi-color rounds (the first is the game accent). */
export const RATIO_COLORS = ["#60A5FA", "#F472B6"] as const;

export function area(p: Prim): number {
  switch (p.t) {
    case "rect":
      return p.w * p.h;
    case "circle":
      return Math.PI * p.r * p.r;
    case "sector":
      return 0.5 * p.r * p.r * (p.a1 - p.a0);
    case "ring":
      return 0.5 * (p.r1 * p.r1 - p.r0 * p.r0) * (p.a1 - p.a0);
    case "poly": {
      let s = 0;
      for (let i = 0; i < p.pts.length; i++) {
        const [x1, y1] = p.pts[i] as [number, number];
        const [x2, y2] = p.pts[(i + 1) % p.pts.length] as [number, number];
        s += x1 * y2 - x2 * y1;
      }
      return Math.abs(s) / 2;
    }
  }
}

/** Sutherland–Hodgman: keep the part of a polygon on the side where a·x + b·y ≤ c. */
function clipHalfPlane(pts: [number, number][], a: number, b: number, c: number): [number, number][] {
  const out: [number, number][] = [];
  const inside = (p: [number, number]) => a * p[0] + b * p[1] <= c;
  for (let i = 0; i < pts.length; i++) {
    const cur = pts[i] as [number, number];
    const prev = pts[(i + pts.length - 1) % pts.length] as [number, number];
    const ci = inside(cur), pi = inside(prev);
    if (ci !== pi) {
      const t = (c - a * prev[0] - b * prev[1]) / (a * (cur[0] - prev[0]) + b * (cur[1] - prev[1]));
      out.push([prev[0] + t * (cur[0] - prev[0]), prev[1] + t * (cur[1] - prev[1])]);
    }
    if (ci) out.push(cur);
  }
  return out;
}

const r1 = (x: number) => Math.round(x * 10) / 10;
const pct = (accent: Prim[], frame: Prim) => (100 * accent.reduce((s, p) => s + area(p), 0)) / area(frame);

function bar(rng: Rng): RatioChallenge {
  const w = 1000, h = 300;
  const p = rng.range(0.12, 0.88);
  const frame: Prim = { t: "rect", x: 0, y: 0, w, h };
  const accent: Prim[] = [{ t: "rect", x: 0, y: 0, w: r1(w * p), h }];
  return { kind: "bar", w, h, frame, accent, outlines: [], pct: pct(accent, frame) };
}

function pie(rng: Rng): RatioChallenge {
  const f = rng.range(0.14, 0.86);
  const a0 = rng.range(-Math.PI, Math.PI);
  const frame: Prim = { t: "circle", cx: 500, cy: 500, r: 460 };
  const accent: Prim[] = [{ t: "sector", cx: 500, cy: 500, r: 460, a0, a1: a0 + f * Math.PI * 2 }];
  return { kind: "pie", w: 1000, h: 1000, frame, accent, outlines: [], pct: pct(accent, frame) };
}

function split(rng: Rng): RatioChallenge {
  const S = 1000;
  const square: [number, number][] = [[0, 0], [S, 0], [S, S], [0, S]];
  const frame: Prim = { t: "rect", x: 0, y: 0, w: S, h: S };
  // A straight cut through two random points on different edges.
  const edgePoint = (e: number): [number, number] => {
    const t = rng.range(0.1, 0.9) * S;
    return e === 0 ? [t, 0] : e === 1 ? [S, t] : e === 2 ? [t, S] : [0, t];
  };
  let best: RatioChallenge | null = null;
  for (let attempt = 0; attempt < 60; attempt++) {
    const e1 = rng.int(0, 3);
    const e2 = (e1 + rng.int(1, 3)) % 4;
    const [p1, p2] = [edgePoint(e1), edgePoint(e2)];
    const sign = rng.chance(0.5) ? 1 : -1;
    const a = sign * (p2[1] - p1[1]), b = sign * (p1[0] - p2[0]);
    const c = a * p1[0] + b * p1[1];
    const pts = clipHalfPlane(square, a, b, c).map(([x, y]) => [r1(x), r1(y)] as [number, number]);
    const accent: Prim[] = [{ t: "poly", pts }];
    best = { kind: "split", w: S, h: S, frame, accent, outlines: [], pct: pct(accent, frame) };
    if (pts.length >= 3 && best.pct > 12 && best.pct < 88 && Math.abs(best.pct - 50) > 3) return best;
  }
  return best as RatioChallenge;
}

function blocks(rng: Rng): RatioChallenge {
  const w = 1000, h = 760;
  let rects: { x: number; y: number; w: number; h: number }[] = [{ x: 0, y: 0, w, h }];
  const target = rng.int(6, 8);
  while (rects.length < target) {
    rects.sort((p, q) => q.w * q.h - p.w * p.h);
    const r = rects.shift() as (typeof rects)[number];
    const t = rng.range(0.3, 0.7);
    if (r.w >= r.h) rects.push({ ...r, w: r1(r.w * t) }, { ...r, x: r1(r.x + r.w * t), w: r1(r.w * (1 - t)) });
    else rects.push({ ...r, h: r1(r.h * t) }, { ...r, y: r1(r.y + r.h * t), h: r1(r.h * (1 - t)) });
  }
  // Snap last edges so the tiling covers the frame exactly.
  rects = rects.map((r) => ({ ...r, w: r.x + r.w > w - 0.5 ? r1(w - r.x) : r.w, h: r.y + r.h > h - 0.5 ? r1(h - r.y) : r.h }));
  const frame: Prim = { t: "rect", x: 0, y: 0, w, h };
  for (let attempt = 0; attempt < 50; attempt++) {
    const chosen = rects.filter(() => rng.chance(0.45));
    const p = pct(chosen.map((r) => ({ t: "rect", ...r }) as Prim), frame);
    if (chosen.length >= 2 && p > 15 && p < 85 && Math.abs(p - 50) > 4) {
      const accent = chosen.map((r) => ({ t: "rect", ...r }) as Prim);
      const outlines = rects.filter((r) => !chosen.includes(r)).map((r) => ({ t: "rect", ...r }) as Prim);
      return { kind: "blocks", w, h, frame, accent, outlines, pct: p };
    }
  }
  const accent = rects.slice(0, 3).map((r) => ({ t: "rect", ...r }) as Prim);
  return { kind: "blocks", w, h, frame, accent, outlines: rects.slice(3).map((r) => ({ t: "rect", ...r }) as Prim), pct: pct(accent, frame) };
}

function composition(rng: Rng): RatioChallenge {
  const S = 1000;
  const frame: Prim = { t: "rect", x: 0, y: 0, w: S, h: S };
  for (let attempt = 0; attempt < 200; attempt++) {
    const bounds: { cx: number; cy: number; r: number }[] = [];
    const accent: Prim[] = [];
    const fits = (cx: number, cy: number, r: number) =>
      cx - r > 20 && cx + r < S - 20 && cy - r > 20 && cy + r < S - 20 &&
      bounds.every((b) => Math.hypot(b.cx - cx, b.cy - cy) > b.r + r + 24);
    // A right triangle anchored in a corner…
    const leg1 = rng.range(260, 520), leg2 = rng.range(260, 520);
    const corner = rng.int(0, 3);
    const sx = corner % 2 === 0 ? 1 : -1, sy = corner < 2 ? 1 : -1;
    const ox = sx > 0 ? 0 : S, oy = sy > 0 ? 0 : S;
    const tri: [number, number][] = [[ox, oy], [ox + sx * leg1, oy], [ox, oy + sy * leg2]].map(([x, y]) => [r1(x as number), r1(y as number)]) as [number, number][];
    accent.push({ t: "poly", pts: tri });
    // Bounding circle of the triangle (circumcircle of a right triangle = hypotenuse midpoint).
    bounds.push({ cx: ox + (sx * leg1) / 2, cy: oy + (sy * leg2) / 2, r: Math.hypot(leg1, leg2) / 2 });
    // …plus two or three circles.
    const k = rng.int(2, 3);
    for (let i = 0, tries = 0; i < k && tries < 300; tries++) {
      const r = r1(rng.range(80, 210));
      const cx = r1(rng.range(r, S - r)), cy = r1(rng.range(r, S - r));
      if (!fits(cx, cy, r)) continue;
      bounds.push({ cx, cy, r });
      accent.push({ t: "circle", cx, cy, r });
      i++;
    }
    const p = pct(accent, frame);
    if (accent.length >= 3 && p > 12 && p < 70 && Math.abs(p - 50) > 4) {
      return { kind: "composition", w: S, h: S, frame, accent, outlines: [], pct: p };
    }
  }
  const accent: Prim[] = [{ t: "circle", cx: 500, cy: 500, r: 300 }];
  return { kind: "composition", w: S, h: S, frame, accent, outlines: [], pct: pct(accent, frame) };
}

// ---------------------------------------------------------------- v2 shapes

function ringShare(rng: Rng): RatioChallenge {
  const f = rng.range(0.14, 0.86);
  const a0 = rng.range(-Math.PI, Math.PI);
  const r0 = r1(rng.range(170, 300));
  const frame: Prim = { t: "ring", cx: 500, cy: 500, r0, r1: 460, a0: 0, a1: Math.PI * 2 };
  const accent: Prim[] = [{ t: "ring", cx: 500, cy: 500, r0, r1: 460, a0, a1: a0 + f * Math.PI * 2 }];
  return { kind: "ring", w: 1000, h: 1000, frame, accent, outlines: [], pct: pct(accent, frame) };
}

function polyFrame(kind: "hex" | "triangle"): [number, number][] {
  const n = kind === "hex" ? 6 : 3;
  const R = kind === "hex" ? 480 : 540;
  const cy = kind === "hex" ? 500 : 590;
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n + (kind === "hex" ? Math.PI / 6 : 0);
    return [r1(500 + R * Math.cos(a)), r1(cy + R * Math.sin(a))] as [number, number];
  });
}

/** A straight cut through a hexagon or triangle. */
function polySplit(rng: Rng, kind: "hex" | "triangle"): RatioChallenge {
  const pts0 = polyFrame(kind);
  const frame: Prim = { t: "poly", pts: pts0 };
  let best: RatioChallenge | null = null;
  for (let attempt = 0; attempt < 80; attempt++) {
    const ang = rng.range(0, Math.PI);
    const a = Math.cos(ang), b = Math.sin(ang);
    const c = a * rng.range(250, 750) + b * rng.range(250, 750);
    const pts = clipHalfPlane(pts0, a, b, c).map(([x, y]) => [r1(x), r1(y)] as [number, number]);
    if (pts.length < 3) continue;
    const accent: Prim[] = [{ t: "poly", pts }];
    best = { kind, w: 1000, h: 1000, frame, accent, outlines: [], pct: pct(accent, frame) };
    if (best.pct > 12 && best.pct < 88 && Math.abs(best.pct - 50) > 4) return best;
  }
  return best as RatioChallenge;
}

/** A circle inside a circle: area grows with the square of the radius, which fools the eye. */
function nested(rng: Rng): RatioChallenge {
  const R = 460;
  const r = r1(R * Math.sqrt(rng.range(0.14, 0.7)));
  const off = rng.range(0, R - r - 20);
  const a = rng.range(0, Math.PI * 2);
  const frame: Prim = { t: "circle", cx: 500, cy: 500, r: R };
  const accent: Prim[] = [{ t: "circle", cx: r1(500 + off * Math.cos(a)), cy: r1(500 + off * Math.sin(a)), r }];
  return { kind: "nested", w: 1000, h: 1000, frame, accent, outlines: [], pct: pct(accent, frame) };
}

function shares(rng: Rng, k: number, min = 13): number[] {
  for (let attempt = 0; attempt < 100; attempt++) {
    const raw = Array.from({ length: k }, () => rng.range(0.4, 1.6));
    const sum = raw.reduce((x, y) => x + y, 0);
    const out = raw.map((x) => x / sum);
    if (out.every((x) => x * 100 >= min)) return out;
  }
  return Array.from({ length: k }, () => 1 / k);
}

function multiPie(rng: Rng): RatioChallenge {
  const f = shares(rng, 3);
  let a = rng.range(-Math.PI, Math.PI);
  const frame: Prim = { t: "circle", cx: 500, cy: 500, r: 460 };
  const groups: Prim[][] = f.map((x) => {
    const p: Prim = { t: "sector", cx: 500, cy: 500, r: 460, a0: a, a1: a + x * Math.PI * 2 };
    a += x * Math.PI * 2;
    return [p];
  });
  const pcts = groups.map((g) => pct(g, frame));
  return { kind: "multi-pie", w: 1000, h: 1000, frame, accent: groups[0]!, outlines: [], pct: pcts[0]!, groups, pcts };
}

function multiBlocks(rng: Rng): RatioChallenge {
  const w = 1000, h = 760;
  const frame: Prim = { t: "rect", x: 0, y: 0, w, h };
  let last: RatioChallenge | null = null;
  for (let attempt = 0; attempt < 60; attempt++) {
    let rects: { x: number; y: number; w: number; h: number }[] = [{ x: 0, y: 0, w, h }];
    const target = rng.int(7, 10);
    while (rects.length < target) {
      rects.sort((p, q) => q.w * q.h - p.w * p.h);
      const r = rects.shift() as (typeof rects)[number];
      const t = rng.range(0.3, 0.7);
      if (r.w >= r.h) rects.push({ ...r, w: r1(r.w * t) }, { ...r, x: r1(r.x + r.w * t), w: r1(r.w * (1 - t)) });
      else rects.push({ ...r, h: r1(r.h * t) }, { ...r, y: r1(r.y + r.h * t), h: r1(r.h * (1 - t)) });
    }
    rects = rects.map((r) => ({ ...r, w: r.x + r.w > w - 0.5 ? r1(w - r.x) : r.w, h: r.y + r.h > h - 0.5 ? r1(h - r.y) : r.h }));
    const color = rects.map(() => rng.int(0, 2));
    const groups: Prim[][] = [0, 1, 2].map((g) => rects.filter((_, i) => color[i] === g).map((r) => ({ t: "rect", ...r }) as Prim));
    if (groups.some((g) => !g.length)) continue;
    const pcts = groups.map((g) => pct(g, frame));
    last = { kind: "multi-blocks", w, h, frame, accent: groups[0]!, outlines: [], pct: pcts[0]!, groups, pcts };
    if (pcts.every((x) => x >= 12)) return last;
  }
  return last ?? multiPie(rng);
}

function generateV2(rng: Rng, ctx: GenContext): RatioChallenge[] {
  // Random mode: easy keeps to plain bars, pies and cuts; hard brings nested circles and color splits.
  if (!ctx.daily && ctx.level === "easy") return [bar(rng), pie(rng), ringShare(rng), split(rng), polySplit(rng, "hex")];
  if (!ctx.daily && ctx.level === "hard") return [nested(rng), polySplit(rng, "triangle"), composition(rng), multiBlocks(rng), multiPie(rng)];
  return [
    rng.chance(0.5) ? bar(rng) : ringShare(rng),
    rng.chance(0.5) ? pie(rng) : polySplit(rng, "hex"),
    rng.pick([0, 1, 2]) === 0 ? split(rng) : rng.chance(0.5) ? polySplit(rng, "triangle") : nested(rng),
    multiBlocks(rng),
    rng.chance(0.5) ? composition(rng) : multiPie(rng),
  ];
}

function generateV1(rng: Rng, _ctx: GenContext): RatioChallenge[] {
  return [bar(rng), pie(rng), split(rng), blocks(rng), composition(rng)];
}

/**
 * Percentage points: 1 → 9.5, 3 → 8.1, 5 → 6.7, 10 → 3.8, 15 → 2.3.
 * Multi-color rounds use half the summed error over all groups, which equals the
 * plain difference when there are only two parts.
 */
function scoreV1(c: RatioChallenge, a: RatioAnswer) {
  if (c.pcts && a.parts) {
    const diff = c.pcts.reduce((s, p, i) => s + Math.abs((a.parts![i] ?? 0) - p), 0) / 2;
    return {
      score: diff < 0.25 ? 10 : curveScore(diff, 9, 1.3),
      detail: { actual: Math.round(c.pcts[0]! * 10) / 10, diff: Math.round(diff * 10) / 10, actuals: c.pcts.map((p) => Math.round(p * 10) / 10) },
    };
  }
  const diff = Math.abs(a.pct - c.pct);
  return {
    score: diff < 0.25 ? 10 : curveScore(diff, 9, 1.3),
    detail: { actual: Math.round(c.pct * 10) / 10, diff: Math.round(diff * 10) / 10 },
  };
}

export const ratioCore: GameCore<RatioChallenge, RatioAnswer, RatioDetail> = {
  id: "ratio",
  gameVersion: 1,
  generators: { 1: generateV1, 2: generateV2 },
  generatorSchedule: [
    { version: 1, since: "2000-01-01" },
    { version: 2, since: "2026-12-17" },
  ],
  scorers: { 1: scoreV1 },
  scoringSchedule: [{ version: 1, since: "2000-01-01" }],
  parseAnswer(raw, c) {
    if (!isObj(raw)) return null;
    // Older clients send only `pct`; that still scores against the first color.
    if (c?.groups && raw.parts !== undefined) {
      if (!Array.isArray(raw.parts) || raw.parts.length !== c.groups.length) return null;
      const parts: number[] = [];
      for (const x of raw.parts) {
        const v = num(x, 0, 100);
        if (v === null) return null;
        parts.push(Math.round(v * 2) / 2);
      }
      if (Math.abs(parts.reduce((s, x) => s + x, 0) - 100) > 1.5) return null;
      return { pct: parts[0]!, parts };
    }
    const p = num(raw.pct, 0, 100);
    return p === null ? null : { pct: Math.round(p * 2) / 2 };
  },
  publicChallenge(c) {
    const { pct: _hidden, pcts: _hidden2, ...rest } = c;
    return rest;
  },
  contribute(_c, a) {
    return { sums: { pct: a.pct }, buckets: [`p:${Math.min(49, Math.floor(a.pct / 2))}`] };
  },
};
