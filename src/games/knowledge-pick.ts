/** Re-exports plus a picking helper that tolerates small pools gracefully. */
import { pickByCurve } from "@/content/pool";
import type { ContentItem } from "@/content/types";
import type { Rng } from "@/lib/rng";

export * from "./knowledge";

/** Picks five items following the curve; throws when the pool cannot fill a run. */
export function pickByCurveSafe<T extends ContentItem>(rng: Rng, items: T[], targets: number[], game: string, key?: (i: T) => string): T[] {
  const picked = pickByCurve(rng, items, targets, key);
  if (picked.length < targets.length) throw new Error(`content pool too small for ${game}: ${items.length} items`);
  return picked;
}
