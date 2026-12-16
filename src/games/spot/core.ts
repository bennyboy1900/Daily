import { curveScore } from "@/lib/scoring";
import type { Rng } from "@/lib/rng";
import { isObj, num, type GameCore, type GenContext } from "../types";

export interface SpotChallenge {
  x: number;
  y: number;
  /** Dot radius as a fraction of the field side. */
  r: number;
  showMs: number;
  /** Blank pause between the dot vanishing and input opening. */
  delayMs: number;
  /** Faint decoys flashed during the pause in later rounds. */
  distractors: { x: number; y: number; atMs: number }[];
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

/** Normalized distance (field side = 1) minus a small touch tolerance: 0.02 → 8.6, 0.05 → 5.6, 0.1 → 2.4. */
function scoreV1(c: SpotChallenge, a: SpotAnswer) {
  const distance = Math.hypot(a.x - c.x, a.y - c.y);
  const e = Math.max(0, distance - 0.008);
  return { score: curveScore(e, 0.06, 1.3), detail: { distance: round4(distance) } };
}

export const spotCore: GameCore<SpotChallenge, SpotAnswer, SpotDetail> = {
  id: "spot",
  gameVersion: 1,
  generators: { 1: generateV1 },
  generatorSchedule: [{ version: 1, since: "2000-01-01" }],
  scorers: { 1: scoreV1 },
  scoringSchedule: [{ version: 1, since: "2000-01-01" }],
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
