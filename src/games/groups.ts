/** Sampling comparable entities out of a "group" item (bars, order, higher). */
import type { GroupItem } from "@/content/types";
import type { Rng } from "@/lib/rng";

export type Member = GroupItem["items"][number];

/** Minimum ratio between neighbours by difficulty: easy groups are far apart. */
export const MIN_GAP = [0, 1.6, 1.35, 1.2, 1.1, 1.05];

/** Picks n members whose sorted neighbours differ by at least `gap`. Null if impossible. */
export function sampleSpread(rng: Rng, items: Member[], n: number, gap: number): Member[] | null {
  for (let attempt = 0; attempt < 40; attempt++) {
    const pool = rng.shuffle(items);
    const chosen: Member[] = [];
    for (const m of pool) {
      if (chosen.every((c) => Math.max(c.value, m.value) / Math.max(1e-9, Math.min(c.value, m.value)) >= gap)) chosen.push(m);
      if (chosen.length === n) return chosen;
    }
    gap = 1 + (gap - 1) * 0.8;
  }
  return null;
}
