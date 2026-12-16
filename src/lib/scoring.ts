/** Shared score helpers. Every round is scored on a 1.00–10.00 scale. */

export const MIN_ROUND_SCORE = 1;
export const MAX_ROUND_SCORE = 10;
export const ROUNDS = 5;
export const MAX_TOTAL = MAX_ROUND_SCORE * ROUNDS;

export function round2(x: number): number {
  return Math.round(x * 100) / 100;
}

/**
 * Maps a non-negative error onto 1..10 with a stretched-exponential curve:
 * score = 1 + 9 · exp(−(error / scale)^shape). error = 0 → 10.
 * `scale` is the error at which a player keeps ≈ 37% of the variable part.
 */
export function curveScore(error: number, scale: number, shape: number): number {
  if (!Number.isFinite(error)) return MIN_ROUND_SCORE;
  const e = Math.max(0, error);
  const s = 1 + 9 * Math.exp(-((e / scale) ** shape));
  return clampScore(s);
}

/** Maps a quality value 0..1 onto 1..10 linearly. */
export function qualityScore(q: number): number {
  return clampScore(1 + 9 * Math.min(1, Math.max(0, q)));
}

export function clampScore(s: number): number {
  return round2(Math.min(MAX_ROUND_SCORE, Math.max(MIN_ROUND_SCORE, s)));
}

/** Symmetric relative error for magnitudes (durations, counts, speeds). */
export function logError(actual: number, target: number): number {
  if (actual <= 0 || target <= 0) return Infinity;
  return Math.abs(Math.log(actual / target));
}

export function sumScores(scores: number[]): number {
  return round2(scores.reduce((a, b) => a + b, 0));
}
