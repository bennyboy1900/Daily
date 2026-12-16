/** Client-safe types for the country game (no data imports). */
import type { CountryCard } from "../geo/common";
import type { ScaleChallenge } from "../scale/core";
import type { SliceChallenge } from "../slice/core";
import type { TrendChallenge } from "../trend/core";

export type CountryKind = "pin" | "capital" | "population" | "neighbours" | "area" | "trend" | "slice";

interface Base<K extends CountryKind> {
  kind: K;
  country: CountryCard;
}

export type CountryChallenge =
  | (Base<"pin"> & { /** Where the globe starts: far from the answer, never on it. */ focus: [number, number]; answer?: { center: [number, number] } })
  | (Base<"capital"> & { options: string[]; answer?: { index: number } })
  | (Base<"population"> & { year: number; min: number; max: number; answer?: { value: number } })
  | (Base<"neighbours"> & { options: CountryCard[]; answer?: { neighbours: number[]; total: number } })
  | (Base<"area"> & { scale: ScaleChallenge })
  | (Base<"trend"> & { trend: TrendChallenge })
  | (Base<"slice"> & { slice: SliceChallenge });

export type CountryAnswer =
  | { kind: "pin"; at: [number, number] }
  | { kind: "capital"; index: number }
  | { kind: "population"; value: number }
  | { kind: "neighbours"; picks: number[] }
  | { kind: "area"; ratio: number }
  | { kind: "trend"; ys: number[] }
  | { kind: "slice"; shares: number[] };

export interface CountryDetail {
  kind: CountryKind;
  /** pin: km to the nearest part (0 = inside). */
  km?: number;
  correct?: boolean;
  /** Kind-specific detail of a reused engine (trend, slice, scale). */
  inner?: unknown;
  actual?: number;
  hits?: number;
  misses?: number;
  wrong?: number;
}

/** What the intro shows: the day's country and the five kinds of round, never an answer. */
export interface CountryIntro {
  cc: string;
  name: string;
  kinds: CountryKind[];
  /** The country's own outline (equal-area, normalised to 1000 units), for the intro. */
  outline: { d: string; w: number; h: number; x: number; y: number } | null;
}

export const KIND_LABEL: Record<CountryKind, string> = {
  pin: "Find it",
  capital: "Capital",
  population: "Population",
  neighbours: "Neighbours",
  area: "True size",
  trend: "Trend",
  slice: "Mix",
};
