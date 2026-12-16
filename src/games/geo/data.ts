/**
 * Server-side country data for the geography games: the country list, indicators,
 * flags similarity and shapes. Imported by game cores only (never by UI files):
 * shapes.json alone is ~1.8 MB.
 */
import { geoContains, geoDistance } from "d3-geo";
import countriesJson from "@/content/geo/countries.json";
import flagSimJson from "@/content/geo/flag-sim.json";
import shapesJson from "@/content/geo/shapes.json";
import statsJson from "@/content/geo/stats.json";
import type { Rng } from "@/lib/rng";

export interface Country {
  id: string;
  iso3: string;
  num: string;
  name: string;
  official: string;
  alt: string[];
  /** One of the 195: 193 UN members, the Vatican and Palestine. */
  core: boolean;
  status: string;
  continent: string;
  region: string;
  capital: string[];
  latlng: [number, number];
  landlocked: boolean;
  borders: string[];
  languages: string[];
  currencies: { code: string; name: string; symbol?: string }[];
  tld: string;
  calling: string;
  area: number | null;
  mappedArea: number | null;
  population: number | null;
  populationYear: number | null;
  /** 1 (everyone knows it) … 5 (obscure). */
  fame: number;
  demonym: string;
}

export interface Shape {
  area: number;
  outlineArea: number;
  outlineNote: string | null;
  center: [number, number];
  mainCenter: [number, number];
  bbox: number[];
  outline: { d: string; km: number; w: number; h: number; x: number; y: number };
  geo: number[][][][];
}

export interface SourceRef {
  name: string;
  url: string;
  retrieved: string;
  license: string;
  version?: string;
  note?: string;
}

export interface Indicator {
  label: string;
  unit: string;
  year: number;
  per?: string;
  topic: string;
  higher: string;
  /** Values compare as ratios (population) rather than differences (percentages). */
  ratio: boolean;
  decimals: number | null;
  source: SourceRef;
  values: Record<string, number>;
}

export interface Series {
  label: string;
  unit: string;
  years: number[];
  source: SourceRef;
  values: Record<string, (number | null)[]>;
}

export interface Mix {
  label: string;
  year: number;
  categories: { name: string; color: string }[];
  source: SourceRef;
  values: Record<string, number[]>;
}

export const ALL: Country[] = countriesJson as unknown as Country[];
export const BY_ID: Record<string, Country> = Object.fromEntries(ALL.map((c) => [c.id, c]));
/** The 195 countries the games are about, in a stable order (by id). */
export const CORE: Country[] = ALL.filter((c) => c.core).sort((a, b) => a.id.localeCompare(b.id));
export const SHAPES = shapesJson as unknown as Record<string, Shape>;
export const STATS = statsJson as unknown as { indicators: Record<string, Indicator>; series: Record<string, Series>; mixes: Record<string, Mix> };
export const FLAG_SIM = flagSimJson as unknown as { near: Record<string, [string, number][]>; same: [string, string, number][] };

export { CONTINENTS, type Continent } from "./continents";

export const GEO_SOURCE: SourceRef = {
  name: "REST Countries data (mledoze/countries) and Natural Earth",
  url: "https://github.com/mledoze/countries",
  retrieved: "2026-12-16",
  license: "ODbL (mledoze/countries); public domain (Natural Earth)",
  version: "mledoze/countries@f25f71e; Natural Earth 10m via world-atlas@2.0.2",
};

const SAME = new Set(FLAG_SIM.same.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]));
/** Flags too alike to tell apart in a small grid (Chad/Romania, Indonesia/Monaco …). */
export const lookAlike = (a: string, b: string) => SAME.has(`${a}|${b}`);

export const flagUrl = (cc: string) => `/flags/${cc}.svg`;

/** Countries by fame band for a difficulty step (1 easy … 5 hard), widening when a band is thin. */
export function byFame(maxFame: number, minFame = 1, pool: Country[] = CORE): Country[] {
  return pool.filter((c) => c.fame >= minFame && c.fame <= maxFame);
}

export function indicatorValue(key: string, cc: string): number | null {
  const v = STATS.indicators[key]?.values[cc];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** Picks n countries, at most `perContinent` from one continent, from a shuffled pool. */
export function mixedContinents(rng: Rng, pool: Country[], n: number, perContinent = 2): Country[] {
  const out: Country[] = [];
  const used: Record<string, number> = {};
  for (const c of rng.shuffle(pool)) {
    if ((used[c.continent] ?? 0) >= perContinent) continue;
    out.push(c);
    used[c.continent] = (used[c.continent] ?? 0) + 1;
    if (out.length === n) return out;
  }
  for (const c of rng.shuffle(pool)) if (out.length < n && !out.includes(c)) out.push(c);
  return out;
}

const R_KM = 6371;
const rad = Math.PI / 180;

function toVec([lon, lat]: number[]): [number, number, number] {
  const l = lon! * rad, p = lat! * rad;
  return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)];
}
const dot = (a: number[], b: number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
const cross = (a: number[], b: number[]): [number, number, number] => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];

/** Great-circle distance (km) from p to the arc a–b. */
function arcDistance(p: number[], a: number[], b: number[]): number {
  const P = toVec(p), A = toVec(a), B = toVec(b);
  const n = cross(A, B);
  const nl = Math.hypot(...n);
  if (nl > 1e-12) {
    const N = n.map((x) => x / nl);
    const s = dot(P, N);
    const proj = P.map((x, i) => x - s * N[i]!);
    const pl = Math.hypot(...proj);
    if (pl > 1e-12) {
      const Q = proj.map((x) => x / pl);
      // Q lies on the arc when it is between A and B.
      const onArc = dot(cross(A, Q), n) >= 0 && dot(cross(Q, B), n) >= 0;
      if (onArc) return Math.asin(Math.min(1, Math.abs(s))) * R_KM;
    }
  }
  return Math.min(geoDistance(p as [number, number], a as [number, number]), geoDistance(p as [number, number], b as [number, number])) * R_KM;
}

/** 0 when the point is on the country's land, else the distance (km) to its nearest part. */
export function distanceToCountry(cc: string, point: [number, number]): number {
  const s = SHAPES[cc];
  if (!s) return Infinity;
  const mp = { type: "MultiPolygon" as const, coordinates: s.geo as unknown as [number, number][][][] };
  if (geoContains(mp, point)) return 0;
  let best = Infinity;
  for (const poly of s.geo) {
    for (const ring of poly) {
      for (let i = 1; i < ring.length; i++) {
        const a = ring[i - 1]!, b = ring[i]!;
        // Cheap reject: the arc can't be nearer than its nearer endpoint minus its length.
        const da = geoDistance(point, a as [number, number]) * R_KM;
        const len = geoDistance(a as [number, number], b as [number, number]) * R_KM;
        if (da - len > best) continue;
        const d = arcDistance(point, a, b);
        if (d < best) best = d;
      }
    }
  }
  return best;
}
