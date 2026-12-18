import { clampScore, curveScore, logError } from "@/lib/scoring";
import { createRng, type Rng } from "@/lib/rng";
import { BY_ID, CORE, distanceToCountry, SHAPES, STATS, type Country } from "../geo/data";
import { card, roundPool } from "../geo/common";
import { niceCeil } from "../knowledge";
import { drawable, scaleCore, shape } from "../scale/core";
import { sliceCore, type SliceChallenge } from "../slice/core";
import { trendCore, type TrendChallenge } from "../trend/core";
import { int, isObj, num, type GameCore, type GenContext } from "../types";
import type { CountryAnswer, CountryChallenge, CountryDetail, CountryIntro, CountryKind } from "./types";

/** The first daily of the rotation. Every country comes once per cycle of 195 days. */
export const COUNTRY_EPOCH = "2026-12-16";

const dayIndex = (date: string) => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${COUNTRY_EPOCH}T00:00:00Z`)) / 86_400_000);

/** One cycle's order: shuffled, then spread so that neighbouring days rarely share a continent. */
function cycleOrder(cycle: number): Country[] {
  const rng = createRng(`country-cycle:${cycle}`);
  const left = rng.shuffle(CORE);
  const out: Country[] = [];
  while (left.length) {
    const prev = out.slice(-2).map((c) => c.continent);
    const i = left.findIndex((c) => !prev.includes(c.continent));
    out.push(left.splice(i >= 0 ? i : 0, 1)[0]!);
  }
  return out;
}

/** The country of a daily: deterministic, each country once per cycle, continents mixed. */
export function countryOfDay(date: string): Country {
  const idx = dayIndex(date);
  const cycle = Math.floor(idx / CORE.length);
  const pos = ((idx % CORE.length) + CORE.length) % CORE.length;
  return cycleOrder(cycle)[pos]!;
}

const sig = (x: number) => Number(x.toPrecision(3));
const GLOBE_START: [number, number] = [15, 25];

/* ---------- round builders ---------- */

function capitalRound(rng: Rng, c: Country): CountryChallenge | null {
  const cap = c.capital[0];
  if (!cap) return null;
  const others = rng.shuffle(CORE.filter((o) => o.id !== c.id && o.capital[0] && o.capital[0] !== cap));
  const near = others.filter((o) => o.region === c.region || c.borders.includes(o.id));
  const pickFrom = [...near, ...others.filter((o) => o.continent === c.continent), ...others];
  const opts: string[] = [];
  for (const o of pickFrom) if (opts.length < 3 && !opts.includes(o.capital[0]!)) opts.push(o.capital[0]!);
  // Capitals of neighbours and the same region make the closest decoys.
  const options = rng.shuffle([cap, ...opts]);
  return { kind: "capital", country: card(c), options, answer: { index: options.indexOf(cap) } };
}

function populationRound(rng: Rng, c: Country): CountryChallenge | null {
  const v = c.population;
  if (!v) return null;
  const span = 60;
  const off = Math.exp(rng.range(-0.55, 0.55) * Math.log(span));
  return { kind: "population", country: card(c), year: c.populationYear ?? 2023, min: Math.max(100, sig((v / span) * off)), max: sig(v * span * off), answer: { value: v } };
}

function neighboursRound(rng: Rng, c: Country): CountryChallenge | null {
  const real = c.borders.map((b) => BY_ID[b]).filter((b): b is Country => !!b?.core);
  if (real.length < 1) return null;
  const truth = rng.shuffle(real).slice(0, 5);
  // Distractors: same region or a neighbour's neighbour, but not bordering this country.
  const nn = new Set(real.flatMap((r) => r.borders));
  const cands = rng.shuffle(CORE.filter((o) => o.id !== c.id && !c.borders.includes(o.id) && (o.region === c.region || nn.has(o.id))));
  const filler = rng.shuffle(CORE.filter((o) => o.id !== c.id && !c.borders.includes(o.id) && o.continent === c.continent));
  const wrong: Country[] = [];
  for (const o of [...cands, ...filler]) if (wrong.length < 8 - truth.length && !wrong.includes(o)) wrong.push(o);
  const options = rng.shuffle([...truth, ...wrong]);
  return { kind: "neighbours", country: card(c), options: options.map(card), answer: { neighbours: truth.map((t) => options.indexOf(t)), total: real.length } };
}

function areaRound(rng: Rng, c: Country): CountryChallenge | null {
  if (!drawable(c)) return null;
  const mine = SHAPES[c.id]!.outlineArea;
  // A well-known reference of a comparable size.
  const refs = rng.shuffle(CORE.filter((o) => o.id !== c.id && o.fame === 1 && drawable(o)));
  const ref = refs.find((o) => {
    const r = SHAPES[o.id]!.outlineArea / mine;
    return r > 1 / 25 && r < 25 && Math.abs(Math.log(r)) > Math.log(1.3);
  });
  if (!ref) return null;
  const ratio = mine / SHAPES[ref.id]!.outlineArea;
  const r = Math.max(ratio, 1 / ratio), span = Math.max(8, r * 3);
  const off = Math.exp(rng.range(-0.5, 0.5) * Math.log(span));
  return {
    kind: "area",
    country: card(c),
    scale: { a: shape(ref), b: shape(c), min: sig((ratio / span) * off), max: sig(ratio * span * off), answer: { ratio, areaA: SHAPES[ref.id]!.outlineArea, areaB: mine } },
  };
}

/** The lively ones come first; the classics only fill in for countries with thin data. */
const TREND_FRESH = [
  "internet", "mobile", "broadband", "billionaires", "fertility", "births", "urban", "gdpPc",
  "under5", "military", "farmJobs", "forest", "nuclearShare", "co2World", "solarShare", "windShare",
  "womenGap", "bigMac", "sugar", "computers",
];
const TREND_CLASSIC = ["population", "lifeExp", "medianAge", "co2Pc", "renewShare", "coalShare"];

function trendRound(rng: Rng, c: Country): CountryChallenge | null {
  for (const key of [...rng.shuffle(TREND_FRESH), ...rng.shuffle(TREND_CLASSIC)]) {
    const s = STATS.series[key];
    const vals = s?.values[c.id];
    if (!s || !vals) continue;
    const pts = s.years.map((y, i) => [y, vals[i]] as [number, number | null]).filter((p): p is [number, number] => typeof p[1] === "number");
    if (pts.length < 12) continue;
    const ys = pts.map((p) => p[1]);
    const max = Math.max(...ys), min = Math.min(...ys);
    if (max <= 0 || (max - min) / max < 0.15) continue;
    // Shares that stay tiny (0.1 → 0.4 broadband lines) are noise, not a story.
    if ((s.unit === "%" || s.unit.startsWith("per 100")) && max < 5) continue;
    const cut = Math.floor(pts.length * rng.range(0.5, 0.62));
    const hidden = pts.slice(cut + 1);
    const step = Math.max(1, Math.round(hidden.length / 6));
    const pick = hidden.filter((_, i) => i % step === step - 1 || i === hidden.length - 1);
    const trend: TrendChallenge = {
      title: s.label,
      unit: s.unit,
      region: c.name,
      topic: "geography",
      known: pts.slice(0, cut + 1),
      xs: pick.map((p) => p[0]),
      yMin: 0,
      // Shares never pass 100 %.
      yMax: Math.min(s.unit === "%" ? 100 : Infinity, niceCeil(Math.max(max * rng.range(1.12, 1.4), Math.max(...pts.slice(0, cut + 1).map((p) => p[1])) * 1.8))),
      answer: { ys: pick.map((p) => p[1]), ref: `geo:${c.id}@1`, explain: `${s.label}, ${c.name}, ${pts[0]![0]}–${pts[pts.length - 1]![0]}.`, source: s.source },
    };
    return { kind: "trend", country: card(c), trend };
  }
  return null;
}

function sliceRound(rng: Rng, c: Country): CountryChallenge | null {
  for (const key of rng.shuffle(["electricity", "ages", "jobs"])) {
    const m = STATS.mixes[key];
    const vals = m?.values[c.id];
    if (!m || !vals) continue;
    const keep = m.categories.map((cat, i) => ({ cat, v: vals[i] ?? 0 })).filter((x) => x.v >= 1);
    if (keep.length < 3) continue;
    const total = keep.reduce((s, x) => s + x.v, 0);
    const shares = keep.map((x) => Math.round((1000 * x.v) / total) / 10);
    const diff = Math.round((100 - shares.reduce((s, x) => s + x, 0)) * 10) / 10;
    const big = shares.indexOf(Math.max(...shares));
    shares[big] = Math.round((shares[big]! + diff) * 10) / 10;
    const slice: SliceChallenge = {
      title: m.label,
      subtitle: `${c.name}, ${m.year}`,
      topic: "geography",
      totalLabel: key === "electricity" ? `${c.name}'s electricity in ${m.year}` : key === "jobs" ? `${c.name}'s workers in ${m.year}` : `${c.name}'s population in ${m.year}`,
      categories: keep.map((x) => x.cat),
      answer: { shares, ref: `geo:${c.id}@1`, explain: `${m.label}, ${c.name}, ${m.year}${keep.length < m.categories.length ? " (sources under 1% left out)" : ""}.`, source: m.source },
    };
    return { kind: "slice", country: card(c), slice };
  }
  return null;
}

const BUILDERS: Record<Exclude<CountryKind, "pin">, (rng: Rng, c: Country) => CountryChallenge | null> = {
  capital: capitalRound,
  population: populationRound,
  neighbours: neighboursRound,
  area: areaRound,
  trend: trendRound,
  slice: sliceRound,
};

/** Round 1 always finds the country on the globe; four more come from the pool, in a varied order. */
export function roundsFor(rng: Rng, c: Country): CountryChallenge[] {
  const center = SHAPES[c.id]?.mainCenter ?? [c.latlng[1], c.latlng[0]];
  const out: CountryChallenge[] = [{ kind: "pin", country: card(c), focus: GLOBE_START, answer: { center: center as [number, number] } }];
  const kinds = rng.shuffle(Object.keys(BUILDERS) as Exclude<CountryKind, "pin">[]);
  // A curve to continue is the day's headline statistic: it always makes the cut when the data allows.
  const t = kinds.indexOf("trend");
  if (t > 3) {
    const j = rng.int(0, 3);
    [kinds[t], kinds[j]] = [kinds[j]!, kinds[t]!];
  }
  for (const kind of kinds) {
    if (out.length === 5) break;
    const r = BUILDERS[kind](rng, c);
    if (r) out.push(r);
  }
  // Countries with thin data repeat a kind with a fresh pick rather than run short.
  while (out.length < 5) out.push(populationRound(rng, c) ?? capitalRound(rng, c)!);
  return out;
}

export function countryIntro(date: string): CountryIntro {
  const c = countryOfDay(date);
  const rounds = roundsFor(createRng(`${date}:country-intro`), c);
  const o = SHAPES[c.id]?.outline;
  return { cc: c.id, name: c.name, kinds: rounds.map((r) => r.kind), outline: o ? { d: o.d, w: o.w, h: o.h, x: o.x, y: o.y } : null };
}

function gen(rng: Rng, ctx: GenContext & { continents?: readonly string[] }): CountryChallenge[] {
  const c = ctx.daily && ctx.asOf ? countryOfDay(ctx.asOf) : rng.pick(roundPool(ctx, 2));
  return roundsFor(ctx.daily && ctx.asOf ? createRng(`${ctx.asOf}:country-intro`) : rng, c);
}

/* ---------- scoring ---------- */

/** Inside (or within 30 km, for coasts and microstates) → 10; 500 km off ≈ 6.3, 1,500 km ≈ 2.6. */
export function scorePin(km: number): number {
  if (km <= 30) return 10;
  return curveScore(km - 30, 900, 1.1);
}

function score(c: CountryChallenge, a: CountryAnswer): { score: number; detail: CountryDetail } {
  const meta = { serverElapsedMs: 0 };
  switch (c.kind) {
    case "pin": {
      const km = distanceToCountry(c.country.cc, (a as { at: [number, number] }).at);
      return { score: scorePin(km), detail: { kind: "pin", km: Math.round(km) } };
    }
    case "capital": {
      const correct = (a as { index: number }).index === c.answer!.index;
      return { score: correct ? 10 : 1, detail: { kind: "capital", correct } };
    }
    case "population": {
      const e = logError(c.answer!.value, (a as { value: number }).value);
      return { score: curveScore(e, 0.4, 1.3), detail: { kind: "population", actual: c.answer!.value } };
    }
    case "neighbours": {
      const picks = new Set((a as { picks: number[] }).picks);
      const truth = new Set(c.answer!.neighbours);
      const hits = [...picks].filter((p) => truth.has(p)).length;
      const wrong = picks.size - hits;
      const misses = truth.size - hits;
      return { score: clampScore(1 + (9 * hits) / (truth.size + wrong)), detail: { kind: "neighbours", hits, wrong, misses } };
    }
    case "area": {
      const r = scaleCore.scorers[1]!(c.scale, { ratio: (a as { ratio: number }).ratio }, meta);
      return { score: r.score, detail: { kind: "area", inner: r.detail } };
    }
    case "trend": {
      const r = trendCore.scorers[1]!(c.trend, { ys: (a as { ys: number[] }).ys }, meta);
      return { score: r.score, detail: { kind: "trend", inner: r.detail } };
    }
    case "slice": {
      const r = sliceCore.scorers[1]!(c.slice, { shares: (a as { shares: number[] }).shares }, meta);
      return { score: r.score, detail: { kind: "slice", inner: r.detail } };
    }
  }
}

function parse(raw: unknown, c: CountryChallenge): CountryAnswer | null {
  if (!isObj(raw) || raw.kind !== c.kind) return null;
  switch (c.kind) {
    case "pin": {
      const at = raw.at;
      if (!Array.isArray(at) || at.length !== 2) return null;
      const lon = num(at[0], -180, 180), lat = num(at[1], -90, 90);
      return lon === null || lat === null ? null : { kind: "pin", at: [lon, lat] };
    }
    case "capital": {
      const index = int(raw.index, 0, c.options.length - 1);
      return index === null ? null : { kind: "capital", index };
    }
    case "population": {
      const value = num(raw.value, c.min * 0.999, c.max * 1.001);
      return value === null ? null : { kind: "population", value };
    }
    case "neighbours": {
      const p = raw.picks;
      if (!Array.isArray(p) || p.length > c.options.length || !p.every((x) => Number.isInteger(x) && x >= 0 && x < c.options.length) || new Set(p).size !== p.length) return null;
      return { kind: "neighbours", picks: p as number[] };
    }
    case "area": {
      const r = scaleCore.parseAnswer(raw, c.scale);
      return r && { kind: "area", ratio: r.ratio };
    }
    case "trend": {
      const r = trendCore.parseAnswer(raw, c.trend);
      return r && { kind: "trend", ys: r.ys };
    }
    case "slice": {
      const r = sliceCore.parseAnswer(raw, c.slice);
      return r && { kind: "slice", shares: r.shares };
    }
  }
}

function publicOf(c: CountryChallenge): unknown {
  switch (c.kind) {
    case "area":
      return { ...c, scale: scaleCore.publicChallenge!(c.scale) };
    case "trend":
      return { ...c, trend: trendCore.publicChallenge!(c.trend) };
    case "slice":
      return { ...c, slice: sliceCore.publicChallenge!(c.slice) };
    default:
      return { ...c, answer: undefined };
  }
}

export const countryCore: GameCore<CountryChallenge, CountryAnswer, CountryDetail> = {
  id: "country",
  gameVersion: 1,
  // Five rounds about one country make no sense as a single mix round.
  mixable: false,
  generators: { 1: gen },
  generatorSchedule: [{ version: 1, since: "2026-01-01" }],
  scorers: { 1: (c, a) => score(c, a) },
  scoringSchedule: [{ version: 1, since: "2026-01-01" }],
  parseAnswer: parse,
  publicChallenge: publicOf,
  contentRefs: (c) => [`geo:${c.country.cc}@1`],
  contribute: (c, _a, d) => ({ sums: { km: d.km ?? 0, ok: d.correct ? 1 : 0 }, buckets: [`kind:${c.kind}`] }),
};

