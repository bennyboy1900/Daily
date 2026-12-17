/**
 * The question catalogue was rewritten in December 2026 (fun.json, Ben's brief of 17.12.):
 * dry generated statistics (energy shares, CO₂ by country, Big Mac prices, Billboard
 * number ones, Nobel years …) leave the live pool. They stay readable, so frozen daily
 * manifests, archives and the content studio keep working; only dailies from RETIRED_FROM on (and random games)
 * stop drawing them; older, never-built days still compose as they would have. Kept: auction lots with a picture, famous film budgets and release
 * years, Steam players, share prices, space launches and the long climate/gold series.
 */
import type { ContentItem } from "./types";

const KEEP_FAMILY: Record<string, (it: ContentItem) => boolean> = {
  // auctions: paintings, sculptures and cars that have a picture
  painting: (it) => !!it.image,
  sculpture: (it) => !!it.image,
  car: (it) => !!it.image,
  // price: well-known film budgets only
  budget: (it) => it.difficulty <= 2,
  // when: well-known film release years only
  film: (it) => it.difficulty <= 2,
  // trend: fun series
  tt_steam: () => true,
  tt_stocks: () => true,
  tt_space: () => true,
  dh_co2ppm: () => true,
  dh_temp: () => true,
  dh_gold: () => true,
  e0: () => true,
};

/** Population by age and electricity mix of well-known countries: easy to estimate, good to know. */
const KEEP_IDS = new Set([
  ..."JPN NER DEU USA IND CHN KOR NGA ITA BRA".split(" ").flatMap((c) => [`dist:age:${c}:1960`, `dist:age:${c}:2023`]),
  ..."DEU FRA NOR USA CHN GBR ISL POL BRA JPN IND DNK".split(" ").map((c) => `dist:elec:${c}:2024`),
]);

/** Whether an item of the original (pre-December 2026) starter set stays in the live pool. */
export function keepLegacy(it: ContentItem): boolean {
  const family = it.id.split(":")[1] ?? "";
  if (family === "q" || family === "n" || KEEP_IDS.has(it.id)) return true; // the new catalogue
  const keep = KEEP_FAMILY[family];
  return !!keep && keep(it);
}

/** Dailies from this day on (and every random game) use the new catalogue. */
export const RETIRED_FROM = "2026-12-17";

/** Legacy items that are not kept get a retirement date (never deleted, never re-statused). */
export function retire(items: readonly ContentItem[]): ContentItem[] {
  return items.map((it) => (keepLegacy(it) ? it : ({ ...it, retiredAt: RETIRED_FROM } as ContentItem)));
}
