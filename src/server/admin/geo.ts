/** Studio "Geography content": what the country data covers, and the country rotation ahead. */
import { countryOfDay, roundsFor } from "@/games/country/core";
import { ALL, CORE, FLAG_SIM, SHAPES, STATS } from "@/games/geo/data";
import { drawable } from "@/games/scale/core";
import { addDays } from "@/lib/daily";
import { createRng } from "@/lib/rng";
import fs from "node:fs";
import path from "node:path";

export interface GeoCoverage {
  countries: { core: number; extra: number; withShape: number; withFlag: number; drawableOutline: number; withPopulation: number; withCapital: number; withNeighbours: number };
  indicators: { key: string; label: string; unit: string; year: number | null; countries: number; source: string }[];
  series: { key: string; label: string; years: string; countries: number }[];
  mixes: { key: string; label: string; year: number; countries: number }[];
  /** How many core countries can host each kind of country-game round. */
  roundKinds: Record<string, number>;
  lookAlikeFlags: string[];
  /** Tasks the games can draw from (distinct countries or pairs per game). */
  tasks: Record<string, string>;
  rotation: { date: string; cc: string; name: string; kinds: string[] }[];
  missing: string[];
}

export function geoCoverage(today: string): GeoCoverage {
  const flagDir = path.join(process.cwd(), "public", "flags");
  const hasFlag = (cc: string) => fs.existsSync(path.join(flagDir, `${cc}.svg`));
  const kinds: Record<string, number> = {};
  for (const c of CORE) for (const r of roundsFor(createRng(`coverage:${c.id}`), c)) kinds[r.kind] = (kinds[r.kind] ?? 0) + 1;
  const missing: string[] = [];
  for (const c of CORE) {
    if (!SHAPES[c.id]) missing.push(`${c.name}: no outline`);
    if (!hasFlag(c.id)) missing.push(`${c.name}: no flag`);
    if (!c.population) missing.push(`${c.name}: no population`);
  }
  const ind = Object.entries(STATS.indicators);
  const drawableN = CORE.filter(drawable).length;
  return {
    countries: {
      core: CORE.length,
      extra: ALL.length - CORE.length,
      withShape: CORE.filter((c) => SHAPES[c.id]).length,
      withFlag: CORE.filter((c) => hasFlag(c.id)).length,
      drawableOutline: drawableN,
      withPopulation: CORE.filter((c) => c.population).length,
      withCapital: CORE.filter((c) => c.capital[0]).length,
      withNeighbours: CORE.filter((c) => c.borders.length).length,
    },
    indicators: ind.map(([key, v]) => ({ key, label: v.label, unit: v.unit, year: v.year ?? null, countries: CORE.filter((c) => typeof v.values[c.id] === "number").length, source: v.source.name })),
    series: Object.entries(STATS.series).map(([key, v]) => ({ key, label: v.label, years: `${v.years[0]}–${v.years[v.years.length - 1]}`, countries: CORE.filter((c) => v.values[c.id]).length })),
    mixes: Object.entries(STATS.mixes).map(([key, v]) => ({ key, label: v.label, year: v.year, countries: CORE.filter((c) => v.values[c.id]).length })),
    roundKinds: kinds,
    lookAlikeFlags: FLAG_SIM.same.map(([a, b]) => `${a.toUpperCase()}/${b.toUpperCase()}`),
    tasks: {
      country: `${CORE.length} countries, one per day (a cycle of ${CORE.length} days)`,
      flags: `${CORE.length} target flags × 9-flag grids`,
      scale: `${drawableN} drawable countries → ${(drawableN * (drawableN - 1)) / 2} pairs`,
      versus: `${CORE.length} countries × 11 statistics`,
      rankings: `${CORE.length} countries × 12 statistics`,
      mystery: `${CORE.length} countries, clue sets checked to leave one answer`,
    },
    rotation: Array.from({ length: 14 }, (_, i) => {
      const date = addDays(today, i);
      const c = countryOfDay(date);
      return { date, cc: c.id, name: c.name, kinds: roundsFor(createRng(`${date}:country-intro`), c).map((r) => r.kind) };
    }),
    missing,
  };
}
