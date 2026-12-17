/**
 * Central content model for the knowledge games (Trivia, Numbers & Data).
 *
 * One item can feed several games: a "group" of comparable values drives
 * bars, order and higher; a numeric "fact" drives match, range and percent.
 * Items are immutable per version: edits create a new version, and published
 * dailies keep a frozen snapshot of exactly what was played (see manifests).
 */
import type { GameId } from "@/games/types";

export const CONTENT_TYPES = ["fact", "event", "price", "auction", "series", "group", "distribution", "pyramid"] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

export const REVIEW_STATES = ["approved", "pending", "flagged", "rejected", "archived"] as const;
export type ReviewState = (typeof REVIEW_STATES)[number];

export interface Source {
  /** Publisher or dataset name, e.g. "Our World in Data – Energy". */
  name: string;
  /** Exact link to the page, file or record. */
  url: string;
  /** ISO date the data was retrieved. */
  retrieved: string;
  license: string;
  /** Dataset version / vintage, e.g. "WPP 2024" or a git commit. */
  version?: string;
  /** Methodological caveats worth keeping next to the number. */
  note?: string;
}

export interface ImageRef {
  /** Absolute https URL (Wikimedia Commons, own storage) or /public path. */
  src: string;
  width?: number;
  height?: number;
  alt: string;
  credit: string;
  license: string;
  /** Where the license can be checked (file description page). */
  sourceUrl: string;
  /**
   * object: shows the very thing asked about.
   * reference: same model/type, not the exact object.
   * illustration: a picture of the kind of thing.
   */
  kind: "object" | "reference" | "illustration";
  /** CSS object-position, for good crops. */
  focus?: string;
}

interface Base {
  /** Stable id, never reused, e.g. "series:owid-energy:solar_electricity:World". */
  id: string;
  /** Content version. Edits bump it; old versions stay readable. */
  v: number;
  type: ContentType;
  /** Games this item may appear in. */
  games: GameId[];
  topic: Topic;
  /** 1 (easy) … 5 (hard). */
  difficulty: number;
  status: ReviewState;
  source: Source;
  /** Short, verifiable context shown after the answer. */
  explain?: string;
  image?: ImageRef;
  /** ISO date the item entered the pool; dailies only use items added before their date. */
  addedAt: string;
  /** How it got its status: an import rule, the admin, or the seed set. */
  review: { by: "rule" | "admin" | "seed"; at: string; note?: string };
  /** Free tags for search and dedupe. */
  tags?: string[];
  /** Left the live pool on this date: dailies from then on (and random games) skip it. */
  retiredAt?: string;
}

export type Topic =
  | "technology" | "vehicles" | "architecture" | "everyday" | "entertainment" | "history"
  | "science" | "nature" | "economy" | "society" | "energy" | "health" | "sport" | "space" | "collectibles" | "geography";

export const TOPICS: Topic[] = [
  "technology", "vehicles", "architecture", "everyday", "entertainment", "history", "science", "nature",
  "economy", "society", "energy", "health", "sport", "space", "collectibles", "geography",
];

/** A single verifiable number. */
export interface FactItem extends Base {
  type: "fact";
  /** Full question, e.g. "How tall is the Eiffel Tower, including antennas?" */
  question: string;
  /** Short clue for match boards, e.g. "Keys on a standard piano". */
  clue?: string;
  value: number;
  unit: string;
  /** Precision the answer is given at (e.g. 1 for whole numbers, 0.1). */
  precision: number;
  /** Measurement year or period, when relevant. */
  year?: number;
  region?: string;
  /** Whether estimates should be compared on a log scale. */
  scale: "linear" | "log";
  /** For match: style of the number so distractors look alike ("year", "count", "percent", …). */
  numberKind?: string;
}

/** Something that happened in a specific year. */
export interface EventItem extends Base {
  type: "event";
  question: string;
  /** Short label, e.g. "First iPhone goes on sale". */
  label: string;
  year: number;
}

export type PriceKind = "retail" | "construction" | "average" | "budget" | "transaction" | "ticket";

export interface PriceItem extends Base {
  type: "price";
  /** Display name, e.g. "Amazon Kindle (1st generation)". */
  title: string;
  question: string;
  /** Year or period, e.g. "1792–1800". */
  when: string;
  year: number;
  market: string;
  currency: "USD" | "EUR" | "GBP";
  priceKind: PriceKind;
  /** Exact definition, e.g. "Original US retail price at launch, before tax". */
  priceNote: string;
  value: number;
}

export interface AuctionItem extends Base {
  type: "auction";
  title: string;
  /** One-line description of the lot (grade, condition, variant). */
  lot: string;
  house: string;
  /** YYYY-MM-DD, or YYYY-MM when the source gives only the month. */
  saleDate: string;
  location?: string;
  lotId?: string;
  currency: "USD" | "EUR" | "GBP";
  /** "hammer" = without fees, "premium" = including buyer's premium,
   *  "reported" = the sale price as the cited source reports it, when the source does not say which. */
  priceKind: "hammer" | "premium" | "reported";
  value: number;
  condition?: string;
}

export interface SeriesItem extends Base {
  type: "series";
  title: string;
  /** e.g. "terawatt-hours", "% of population". */
  unit: string;
  region: string;
  indicator: string;
  /** Measured points only, sorted by x. Never interpolated. */
  points: [number, number][];
  /** Index of the last visible point; everything after it is guessed. */
  cut: number;
  /** Whether y is shown from zero (most quantities) or a tight band (e.g. temperatures). */
  zero: boolean;
}

export interface GroupItem extends Base {
  type: "group";
  /** e.g. "Coffee consumption per person". */
  title: string;
  /** The compared property in a sentence: "used more electricity per person in 2022". */
  property: string;
  unit: string;
  year?: number;
  items: { name: string; value: number; note?: string; image?: ImageRef; /** ISO 3166 alpha-2, for a flag. */ cc?: string }[];
  /** Whether values may be compared on a log scale (wide ranges). */
  scale: "linear" | "log";
  /** Bars "distribution" mode: the values split a fixed total (shares). */
  shares?: boolean;
}

export interface DistributionItem extends Base {
  type: "distribution";
  title: string;
  /** e.g. "Electricity generation by source, Germany, 2023". */
  subtitle: string;
  total: number;
  totalUnit: string;
  /** Non-overlapping categories that add up to the total. */
  categories: { name: string; value: number; color?: string }[];
}

export interface PyramidItem extends Base {
  type: "pyramid";
  country: string;
  iso: string;
  year: number;
  /** Age bins, youngest first, e.g. "0–4" … "100+". */
  bins: string[];
  /** Thousands of people per bin. */
  male: number[];
  female: number[];
  region: string;
}

export type ContentItem = FactItem | EventItem | PriceItem | AuctionItem | SeriesItem | GroupItem | DistributionItem | PyramidItem;

export type ItemOf<T extends ContentType> = Extract<ContentItem, { type: T }>;

export const ref = (item: Pick<ContentItem, "id" | "v">) => `${item.id}@${item.v}`;
