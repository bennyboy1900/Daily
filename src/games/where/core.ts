import POOL from "@/content/where/questions.json";
import { addDays, daysBetween } from "@/lib/daily";
import { createRng, type Rng } from "@/lib/rng";
import { curveScore } from "@/lib/scoring";
import type { Source } from "@/content/types";
import { isObj, num, type GameCore, type GenContext, type RawAnswer } from "../types";

/** One hand-written question (scripts/where/questions.src.json → build.py). */
export interface WhereItem {
  id: string;
  v: number;
  label: string;
  cat: WhereCategory;
  q: string;
  place: string;
  lat: number;
  lon: number;
  explain: string;
  diff: number;
  addedAt: string;
  source: Source;
  image?: string;
  imageCredit?: { file: string; url: string; license: string };
}
export type WhereCategory = "invention" | "history" | "people" | "origins" | "culture" | "science" | "internet" | "gaming" | "weird" | "sport";
export const WHERE_ITEMS = POOL as WhereItem[];

export const CATEGORY_LABEL: Record<WhereCategory, string> = {
  invention: "Inventions",
  history: "History",
  people: "People",
  origins: "Origins",
  culture: "Culture",
  science: "Science",
  internet: "Internet",
  gaming: "Gaming",
  weird: "Weird but true",
  sport: "Sport",
};
/** The modern side of the pool: at most one per daily keeps it a general-knowledge game. */
const MODERN: ReadonlySet<WhereCategory> = new Set(["internet", "gaming"]);

type LonLat = [number, number];

export interface WhereChallenge {
  id: string;
  label: string;
  cat: WhereCategory;
  question: string;
  image?: string;
  /** Where the globe faces at the start: never near the answer. */
  focus: LonLat;
  answer?: {
    ref: string;
    place: string;
    at: LonLat;
    blurb: string;
    source: Source;
  };
}
export interface WhereAnswer {
  at: LonLat;
}
export interface WhereDetail {
  km: number;
  actual: LonLat;
}

export const EARTH_KM = 6371;
/** Great-circle distance in km between two [lon, lat] points. */
export function distanceKm(a: LonLat, b: LonLat): number {
  const r = Math.PI / 180;
  const dLat = (b[1] - a[1]) * r, dLon = (b[0] - a[0]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Smooth distance curve: the first 10 km are free (a city is not a point), then
 * ≈ 9.8 at 50 km, 9 at 200 km, 7.5 at 500 km, 5.5 at 1,000 km, 3 at 2,000 km and
 * almost nothing from 5,000 km (the wrong side of the world).
 */
export const scoreWhere = (km: number) => curveScore(Math.max(0, km - 10), 1400, 1.1);

/* ---------- picking ---------- */

/** First day of the where dailies; each question returns at the earliest after COOLDOWN days. */
export const WHERE_EPOCH = "2026-12-17";
const COOLDOWN = 25;
/** Answers in one set lie at least this far apart, so two rounds never share a city. */
const MIN_APART_KM = 600;
/** Difficulty wanted per daily slot (1 well known … 3 tricky), best first. */
const DAILY_DIFF: number[][] = [[1], [1, 2], [2, 1], [2, 3], [3, 2]];

const at = (i: WhereItem): LonLat => [i.lon, i.lat];

/**
 * Five questions from different categories (at most one internet/gaming), far apart,
 * following the wanted difficulties. Relaxes the rules step by step if the pool runs thin.
 */
function pickFive(rng: Rng, pool: WhereItem[], diffs: number[][]): WhereItem[] {
  const order = rng.shuffle(pool);
  for (const strict of [3, 2, 1, 0]) {
    const out: WhereItem[] = [];
    for (let slot = 0; slot < 5; slot++) {
      const ok = (i: WhereItem) =>
        !out.includes(i) &&
        (strict < 1 || !out.some((o) => o.cat === i.cat)) &&
        (strict < 2 || !MODERN.has(i.cat) || !out.some((o) => MODERN.has(o.cat))) &&
        (strict < 1 || out.every((o) => distanceKm(at(o), at(i)) >= MIN_APART_KM));
      const wanted = diffs[slot] ?? [1, 2, 3];
      const hit = (strict >= 3 ? wanted.slice(0, 1) : wanted).map((d) => order.find((i) => i.diff === d && ok(i))).find(Boolean) ?? (strict < 3 ? order.find(ok) : undefined);
      if (!hit) break;
      out.push(hit);
    }
    if (out.length === 5) return out;
  }
  throw new Error("where: question pool too small");
}

/** A start view far from the answer (and not straight across from it either). */
function startFocus(rng: Rng, answer: LonLat): LonLat {
  for (let k = 0; k < 40; k++) {
    const f: LonLat = [Math.round(rng.range(-180, 180)), Math.round(rng.range(-25, 45))];
    const d = distanceKm(f, answer);
    if (d > 4500 && d < 15000) return f;
  }
  return [answer[0] + 120 > 180 ? answer[0] - 240 : answer[0] + 120, 15];
}

function toChallenge(rng: Rng, i: WhereItem): WhereChallenge {
  return {
    id: i.id,
    label: i.label,
    cat: i.cat,
    question: i.q,
    ...(i.image ? { image: i.image } : {}),
    focus: startFocus(rng, at(i)),
    answer: { ref: `where:${i.id}@${i.v}`, place: i.place, at: at(i), blurb: i.explain, source: i.source },
  };
}

/**
 * Dailies are a pure function of the date: the schedule is walked from the epoch, one
 * day at a time, and a question used on a day is barred for the next COOLDOWN days.
 * Questions only join from their addedAt date, so new ones never rewrite past dailies.
 */
const schedule = new Map<string, WhereItem[]>();
function dailyPick(date: string): WhereItem[] {
  const hit = schedule.get(date);
  if (hit) return hit;
  const start = date < WHERE_EPOCH ? date : WHERE_EPOCH;
  const recent: string[][] = [];
  let picked: WhereItem[] = [];
  for (let k = 0, d = start; d <= date; k++, d = addDays(start, k)) {
    const cached = schedule.get(d);
    if (cached) picked = cached;
    else {
      const used = new Set(recent.flat());
      // Days before the launch (tests, previews) use the launch pool.
      const live = WHERE_ITEMS.filter((i) => i.addedAt <= (d < WHERE_EPOCH ? WHERE_EPOCH : d));
      const fresh = live.filter((i) => !used.has(i.id));
      const rng = createRng(`${d}:where:daily`);
      try {
        picked = pickFive(rng, fresh.length >= 20 ? fresh : live, DAILY_DIFF);
      } catch {
        picked = pickFive(rng, live, DAILY_DIFF);
      }
      schedule.set(d, picked);
    }
    recent.push(picked.map((i) => i.id));
    if (recent.length > COOLDOWN) recent.shift();
    if (daysBetween(start, d) > 4000) break;
  }
  return picked;
}

function gen(rng: Rng, ctx: GenContext): WhereChallenge[] {
  if (ctx.daily && ctx.asOf) return dailyPick(ctx.asOf).map((i) => toChallenge(rng, i));
  const want = ctx.level === "easy" ? [1, 2] : ctx.level === "hard" ? [3, 2] : [1, 2, 3];
  const live = WHERE_ITEMS.filter((i) => want.includes(i.diff));
  return pickFive(rng, live.length >= 30 ? live : WHERE_ITEMS, [want, want, want, want, want]).map((i) => toChallenge(rng, i));
}

export const whereCore: GameCore<WhereChallenge, WhereAnswer, WhereDetail> = {
  id: "where",
  gameVersion: 1,
  mixable: true,
  generators: { 1: gen },
  generatorSchedule: [{ version: 1, since: "2026-01-01" }],
  scorers: {
    1: (c, a) => {
      const km = distanceKm(a.at, c.answer!.at);
      return { score: scoreWhere(km), detail: { km: Math.round(km), actual: c.answer!.at } };
    },
  },
  scoringSchedule: [{ version: 1, since: "2026-01-01" }],
  parseAnswer(raw) {
    if (!isObj(raw) || !Array.isArray(raw.at) || raw.at.length !== 2) return null;
    const lon = num(raw.at[0], -180, 180), lat = num(raw.at[1], -90, 90);
    return lon === null || lat === null ? null : { at: [lon, lat] };
  },
  publicChallenge: (c) => ({ ...c, answer: undefined }),
  contribute: (_c, _a, d) => ({
    sums: { km: d.km },
    buckets: [`d:${d.km < 100 ? 0 : d.km < 300 ? 1 : d.km < 1000 ? 2 : d.km < 3000 ? 3 : 4}`],
  }),
  community(_c, answers: RawAnswer<WhereAnswer>[]) {
    return { players: answers.length };
  },
};
