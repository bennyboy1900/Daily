import type { GenContext } from "../types";
import { CORE, type Country } from "./data";

/** Fame window for a round: dailies ramp from household names to lesser-known countries. */
export function fameWindow(ctx: GenContext, round: number): [number, number] {
  if (ctx.daily) return ([[1, 1], [1, 2], [2, 2], [2, 3], [3, 3]] as [number, number][])[round] ?? [1, 3];
  return ctx.level === "easy" ? [1, 2] : ctx.level === "hard" ? [2, 3] : [1, 3];
}

/** Core countries in the round's fame window, optionally limited to continents (random mode filter). */
export function roundPool(ctx: GenContext & { continents?: readonly string[] }, round: number, extra?: (c: Country) => boolean): Country[] {
  const [lo, hi] = fameWindow(ctx, round);
  const ok = (c: Country) => (!ctx.continents?.length || ctx.continents.includes(c.continent)) && (!extra || extra(c));
  let pool = CORE.filter((c) => c.fame >= lo && c.fame <= hi && ok(c));
  if (pool.length < 12) pool = CORE.filter(ok);
  return pool;
}

/** Public country card: what any geography UI needs to show a country. */
export interface CountryCard {
  cc: string;
  name: string;
}
export const card = (c: Country): CountryCard => ({ cc: c.id, name: c.name });
