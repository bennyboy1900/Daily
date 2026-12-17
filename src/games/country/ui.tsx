"use client";

import { Check, Hand, MapPin, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useContext, useEffect, useState } from "react";
import { RecapSize } from "../stage";
import { geoDistance, geoInterpolate, type GeoPermissibleObjects } from "d3-geo";
import { Flag } from "@/components/geo/Flag";
import { Globe } from "@/components/geo/Globe";
import { useShape } from "@/components/geo/useShape";
import { Question } from "@/components/knowledge/Question";
import { SubmitButton } from "@/components/shell/Paused";
import { Slider } from "@/components/ui/Slider";
import { compact, formatNumber } from "@/lib/format";
import { t } from "@/i18n";
import * as Scale from "../scale/ui";
import * as Slice from "../slice/ui";
import * as Trend from "../trend/ui";
import type { PlayProps, ResultProps } from "../ui-types";
import { KIND_LABEL, type CountryAnswer, type CountryChallenge, type CountryDetail } from "./types";

type Of<K extends CountryChallenge["kind"]> = Extract<CountryChallenge, { kind: K }>;

/** The country's flag and name over every round, with what this round asks. */
function Header({ c, accent }: { c: CountryChallenge; accent: string }) {
  return (
    <div className="mb-2">
      <span className="rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em]" style={{ background: `${accent}22`, color: accent }}>{KIND_LABEL[c.kind]}</span>
      {/* The country is the round's headline, set big and heavy like the basic games' numbers. */}
      <div className="mt-2 flex items-center gap-3">
        <Flag cc={c.country.cc} size={34} rounded={4} />
        <span className="min-w-0 truncate font-display text-[clamp(30px,7vw,42px)] font-bold leading-none tracking-[-0.045em]">{c.country.name}</span>
      </div>
    </div>
  );
}

/** Play frame. The reveal uses the same header and question inside the round result's frame. */
function Shell({ c, accent, children }: { c: CountryChallenge; accent: string; children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-8 sm:pb-8">
      <Header c={c} accent={accent} />
      {children}
    </div>
  );
}
function Frame({ c, accent, question, children }: { c: CountryChallenge; accent: string; question: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Header c={c} accent={accent} />
      <Question text={question} accent={accent} still />
      {children}
    </div>
  );
}
const QUESTION = {
  pin: (n: string) => `Where is ${n}? Put a pin on it.`,
  capital: (n: string) => `What is the capital of ${n}?`,
  population: (n: string, y: number) => `How many people lived in ${n} in ${y}?`,
  neighbours: (n: string) => `Which of these share a land border with ${n}?`,
};

/* ---------- play ---------- */

function PinPlay({ c, accent, onSubmit, busy }: { c: Of<"pin">; accent: string; onSubmit: (a: CountryAnswer) => void; busy: boolean }) {
  const [at, setAt] = useState<[number, number] | null>(null);
  const [pinMode, setPinMode] = useState(false);
  const mode = (m: boolean, Icon: typeof Hand, label: string) => (
    <button
      type="button"
      onClick={() => setPinMode(m)}
      aria-pressed={pinMode === m}
      className="flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition-colors"
      style={pinMode === m ? { background: m ? accent : "#fff", color: "#111" } : { color: "rgba(255,255,255,0.6)" }}
    >
      <Icon size={15} strokeWidth={2.4} />
      {label}
    </button>
  );
  return (
    <Shell c={c} accent={accent}>
      <Question text={QUESTION.pin(c.country.name)} accent={accent} />
      <div className="flex min-h-0 flex-1 items-center justify-center py-2">
        <div className="aspect-square h-full max-h-[460px] max-w-full">
          <Globe focus={c.focus} onPick={(p) => setAt(p)} pinMode={pinMode} marks={at ? [{ at, color: accent }] : []} accent={accent} spin={!at} />
        </div>
      </div>
      <div className="mt-3 flex min-h-16 items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="inline-flex rounded-full bg-white/[0.07] p-1" role="group" aria-label="What a drag does">
            {mode(false, Hand, "Turn")}
            {mode(true, MapPin, "Pin")}
          </div>
          <div className="mt-1.5 text-[12px] text-white/45">{pinMode ? "Drag to move the pin." : at ? "Drag to turn · tap to move the pin." : "Drag to turn · tap to place a pin."}</div>
        </div>
        <SubmitButton onClick={() => at && onSubmit({ kind: "pin", at })} disabled={busy || !at} label={t.play.submit} className="!h-16 !w-16 shrink-0" />
      </div>
    </Shell>
  );
}

const OPTION = "flex min-h-[60px] items-center justify-between rounded-2xl bg-white/[0.06] px-4 text-left font-display text-[19px] font-bold transition-colors hover:bg-white/[0.11]";

function CapitalPlay({ c, accent, onSubmit, busy }: { c: Of<"capital">; accent: string; onSubmit: (a: CountryAnswer) => void; busy: boolean }) {
  return (
    <Shell c={c} accent={accent}>
      <Question text={QUESTION.capital(c.country.name)} accent={accent} />
      <div className="flex flex-1 flex-col justify-center gap-2.5 py-3">
        {c.options.map((o, i) => (
          <motion.button key={o} disabled={busy} onClick={() => onSubmit({ kind: "capital", index: i })} className={OPTION} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i }}>
            {o}
          </motion.button>
        ))}
      </div>
    </Shell>
  );
}

function PopulationPlay({ c, accent, onSubmit, busy }: { c: Of<"population">; accent: string; onSubmit: (a: CountryAnswer) => void; busy: boolean }) {
  const [v, setV] = useState(0.5);
  const value = c.min * (c.max / c.min) ** v;
  const shown = Number(value.toPrecision(2));
  return (
    <Shell c={c} accent={accent}>
      <Question text={QUESTION.population(c.country.name, c.year)} accent={accent} />
      <div className="flex flex-1 items-center justify-center">
        <div className="font-display text-[clamp(56px,15vw,96px)] font-bold leading-none tracking-[-0.05em] tnum">{compact(shown)}</div>
      </div>
      <div className="h-[64px]">
        <Slider value={v} onChange={setV} label="Population" valueText={formatNumber(shown)} track={`linear-gradient(90deg, rgba(255,255,255,0.12), ${accent})`} thickness={12} knob={34} />
        <div className="mt-1 flex justify-between text-[12px] font-semibold text-white/40"><span>{compact(c.min)}</span><span>{compact(c.max)}</span></div>
      </div>
      <div className="mt-3 flex min-h-16 justify-end">
        <SubmitButton onClick={() => onSubmit({ kind: "population", value: shown })} disabled={busy} label={t.play.submit} className="!h-16 !w-16" />
      </div>
    </Shell>
  );
}

const CELL = "flex h-[52px] items-center gap-2.5 rounded-2xl px-3 text-left";

function NeighboursPlay({ c, accent, onSubmit, busy }: { c: Of<"neighbours">; accent: string; onSubmit: (a: CountryAnswer) => void; busy: boolean }) {
  const [picks, setPicks] = useState<number[]>([]);
  const toggle = (i: number) => setPicks((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]));
  return (
    <Shell c={c} accent={accent}>
      <Question text={QUESTION.neighbours(c.country.name)} accent={accent} />
      <div className="flex flex-1 items-center py-3">
        <div className="grid w-full grid-cols-2 gap-2">
          {c.options.map((o, i) => {
            const on = picks.includes(i);
            return (
              <button key={o.cc} onClick={() => toggle(i)} aria-pressed={on} className={CELL + " bg-white/[0.05] transition-colors hover:bg-white/[0.09]"} style={on ? { boxShadow: `0 0 0 2px ${accent}`, background: `${accent}26` } : undefined}>
                <Flag cc={o.cc} size={20} rounded={3} />
                <span className="flex-1 truncate text-[15px] font-semibold">{o.name}</span>
                {on && <Check size={16} style={{ color: accent }} />}
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-3 flex min-h-16 items-center justify-between gap-3">
        <span className="text-[12px] text-white/45">Pick all that apply. Wrong picks cost points.</span>
        <SubmitButton onClick={() => onSubmit({ kind: "neighbours", picks })} disabled={busy || picks.length === 0} label={t.play.submit} className="!h-16 !w-16" />
      </div>
    </Shell>
  );
}

export function Play(p: PlayProps<CountryChallenge, CountryAnswer>) {
  const { challenge: c, accent, onSubmit, busy } = p;
  switch (c.kind) {
    case "pin":
      return <PinPlay c={c} accent={accent} onSubmit={onSubmit} busy={busy} />;
    case "capital":
      return <CapitalPlay c={c} accent={accent} onSubmit={onSubmit} busy={busy} />;
    case "population":
      return <PopulationPlay c={c} accent={accent} onSubmit={onSubmit} busy={busy} />;
    case "neighbours":
      return <NeighboursPlay c={c} accent={accent} onSubmit={onSubmit} busy={busy} />;
    case "area":
      return <Scale.Play {...p} challenge={c.scale} onSubmit={(a) => onSubmit({ kind: "area", ratio: a.ratio })} />;
    case "trend":
      return <Trend.Play {...p} challenge={c.trend} onSubmit={(a) => onSubmit({ kind: "trend", ys: a.ys })} />;
    case "slice":
      return <Slice.Play {...p} challenge={c.slice} onSubmit={(a) => onSubmit({ kind: "slice", shares: a.shares })} />;
  }
}

/* ---------- result ---------- */

type Ring = [number, number][];
/** All outer and inner rings of a (multi)polygon, a feature or a collection. */
function ringsOf(g: unknown): Ring[] {
  const o = g as { type?: string; coordinates?: unknown; geometry?: unknown; features?: unknown[]; geometries?: unknown[] };
  if (!o) return [];
  if (o.type === "Feature") return ringsOf(o.geometry);
  if (o.type === "FeatureCollection") return (o.features ?? []).flatMap(ringsOf);
  if (o.type === "GeometryCollection") return (o.geometries ?? []).flatMap(ringsOf);
  if (o.type === "Polygon") return o.coordinates as Ring[];
  if (o.type === "MultiPolygon") return (o.coordinates as Ring[][]).flat();
  return [];
}
/** Nearest border point of the shape to a point (vertex-precise, fine for a line on a globe). */
function nearestOn(shape: GeoPermissibleObjects, at: [number, number]): [number, number] | null {
  let best: [number, number] | null = null;
  let bd = Infinity;
  for (const ring of ringsOf(shape))
    for (const p of ring) {
      const d = geoDistance(at, p);
      if (d < bd) (bd = d), (best = [p[0], p[1]]);
    }
  return best;
}

function PinResult({ c, answer, d, accent }: { c: Of<"pin">; answer: Extract<CountryAnswer, { kind: "pin" }>; d: CountryDetail; accent: string }) {
  const shape = useShape(c.country.cc);
  const [fly, setFly] = useState<[number, number] | null>(null);
  const km = d.km ?? 0;
  const inside = km <= 30;
  const near = shape && km > 0 ? nearestOn(shape, answer.at) : null;
  // Turn to the middle of your pin and the border, zoomed so both stay in view.
  const mid = near ? (geoInterpolate(answer.at, near)(0.5) as [number, number]) : c.answer!.center;
  useEffect(() => {
    const id = window.setTimeout(() => setFly(mid), 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mid[0], mid[1]]);
  const zoom = km < 150 ? 3.6 : km < 600 ? 2.6 : km < 2000 ? 1.7 : 1.15;
  const cap = useContext(RecapSize);
  return (
    <Frame c={c} accent={accent} question={QUESTION.pin(c.country.name)}>
      <p className="sr-only">{inside ? `Your pin is inside ${c.country.name}.` : `Your pin is ${formatNumber(km)} km from the nearest border of ${c.country.name}.`}</p>
      <div className="flex min-h-0 flex-1 items-center justify-center py-2" aria-hidden>
        <div className="relative aspect-square h-full max-h-[460px] max-w-full" style={cap ? { height: cap + 40 } : undefined}>
          <Globe
            focus={answer.at}
            marks={[{ at: answer.at, color: accent, label: "you" }, ...(near ? [{ at: near, color: "#4ade80" }] : [])]}
            highlight={shape}
            highlightColor="#4ade80"
            arc={near ? [answer.at, near] : null}
            flyTo={fly}
            flyZoom={zoom}
            accent={accent}
          />
        </div>
      </div>
      <motion.div className="flex items-baseline gap-2" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2 }} aria-hidden>
        <span className="font-display text-[26px] font-bold tracking-[-0.03em] tnum" style={{ color: inside ? "#4ade80" : accent }}>{inside ? "Inside" : `${formatNumber(km)} km`}</span>
        <span className="text-[13.5px] text-white/55">{inside ? `your pin landed in ${c.country.name}` : `to the nearest border of ${c.country.name}`}</span>
      </motion.div>
    </Frame>
  );
}

/** Two markers on the same log track as the slider: your number and the real one. */
function PopulationTrack({ c, guess, actual, accent }: { c: Of<"population">; guess: number; actual: number; accent: string }) {
  const reduce = useReducedMotion();
  const pos = (v: number) => `${Math.max(0, Math.min(100, (100 * Math.log(v / c.min)) / Math.log(c.max / c.min)))}%`;
  const [lo, hi] = guess < actual ? [guess, actual] : [actual, guess];
  return (
    <div className="h-[64px]" aria-hidden>
      <div className="relative h-[34px]">
        <div className="absolute inset-x-0 top-[11px] h-[12px] rounded-full bg-white/[0.10]" />
        <motion.div className="absolute top-[11px] h-[12px] rounded-full" style={{ left: pos(lo), width: `calc(${pos(hi)} - ${pos(lo)})`, background: `${accent}88`, transformOrigin: guess < actual ? "left" : "right" }} initial={reduce ? false : { scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.3, duration: 0.6 }} />
        <span className="absolute top-0 h-[34px] w-[34px] -translate-x-1/2 rounded-full border-[3px] bg-black" style={{ left: pos(guess), borderColor: accent }} />
        <motion.span className="absolute top-[3px] h-[28px] w-[6px] -translate-x-1/2 rounded-full bg-white" style={{ left: pos(actual) }} initial={reduce ? false : { left: pos(guess), opacity: 0 }} animate={{ left: pos(actual), opacity: 1 }} transition={{ delay: 0.3, duration: 0.7, ease: [0.22, 1, 0.36, 1] }} />
      </div>
      <div className="mt-1 flex justify-between text-[12px] font-semibold text-white/40"><span>{compact(c.min)}</span><span>{compact(c.max)}</span></div>
    </div>
  );
}

export function Result(p: ResultProps<CountryChallenge, CountryAnswer, CountryDetail>) {
  const { outcome, accent } = p;
  const c = outcome.challenge;
  const d = outcome.detail;
  const a = outcome.answer;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sub = (challenge: unknown, answer: unknown, detail: unknown): any => ({ ...p, outcome: { ...outcome, challenge, answer, detail } });
  switch (c.kind) {
    case "pin":
      return <PinResult c={c} answer={a as Extract<CountryAnswer, { kind: "pin" }>} d={d} accent={accent} />;
    case "capital": {
      const mine = (a as { index: number }).index;
      return (
        <Frame c={c} accent={accent} question={QUESTION.capital(c.country.name)}>
          <div className="flex flex-1 flex-col justify-center gap-2.5 py-3">
            {c.options.map((o, i) => {
              const right = i === c.answer!.index;
              return (
                <div key={o} className={OPTION + " hover:!bg-white/[0.06]"} style={right ? { boxShadow: "inset 0 0 0 2px #4ade80", background: "rgba(74,222,128,0.12)" } : i === mine ? { boxShadow: `inset 0 0 0 2px ${accent}` } : { opacity: 0.55 }}>
                  <span>{o}</span>
                  <span className="flex items-center gap-2 text-[12px] font-semibold">
                    {i === mine && <span style={{ color: right ? "#4ade80" : accent }}>your pick</span>}
                    {right ? <Check size={18} className="text-[#4ade80]" /> : i === mine ? <X size={18} style={{ color: accent }} /> : null}
                  </span>
                </div>
              );
            })}
          </div>
        </Frame>
      );
    }
    case "population": {
      const guess = (a as { value: number }).value;
      const actual = c.answer!.value;
      const r = Math.max(guess, actual) / Math.min(guess, actual);
      return (
        <Frame c={c} accent={accent} question={QUESTION.population(c.country.name, c.year)}>
          <div className="flex flex-1 flex-col items-center justify-center">
            <div className="font-display text-[clamp(56px,15vw,96px)] font-bold leading-none tracking-[-0.05em] tnum">{compact(actual)}</div>
            <div className="mt-3 text-[14px] font-semibold">
              <span style={{ color: accent }}>you {compact(guess)}</span>
              <span className="text-white/60"> · {r < 1.03 ? "spot on" : `${r.toFixed(r >= 10 ? 0 : r >= 2 ? 1 : 2)}× too ${guess > actual ? "high" : "low"}`}</span>
            </div>
            <div className="mt-1 text-[11.5px] text-white/35">UN World Population Prospects 2024</div>
          </div>
          <PopulationTrack c={c} guess={guess} actual={actual} accent={accent} />
        </Frame>
      );
    }
    case "neighbours": {
      const picks = (a as { picks: number[] }).picks;
      const truth = c.answer!.neighbours;
      return (
        <Frame c={c} accent={accent} question={QUESTION.neighbours(c.country.name)}>
          <div className="flex flex-1 flex-col justify-center py-3">
            <div className="grid w-full grid-cols-2 gap-2">
              {c.options.map((o, i) => {
                const real = truth.includes(i), mine = picks.includes(i);
                return (
                  <div key={o.cc} className={`${CELL} ${real ? "bg-[#4ade80]/15" : "bg-white/[0.03]"}`} style={mine ? { boxShadow: `0 0 0 2px ${real ? "#4ade80" : accent}` } : undefined}>
                    <Flag cc={o.cc} size={20} rounded={3} shadow={false} />
                    <span className={`flex-1 truncate text-[15px] font-semibold ${real ? "" : "text-white/45"}`}>{o.name}</span>
                    {real ? <Check size={16} className="text-[#4ade80]" /> : mine ? <X size={16} style={{ color: accent }} /> : null}
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-[13px] text-white/55">
              Found {d.hits ?? 0} of {truth.length}
              {d.wrong ? ` · ${d.wrong} wrong pick${d.wrong > 1 ? "s" : ""}` : ""}
              {c.answer!.total > truth.length ? ` · ${c.country.name} borders ${c.answer!.total} countries in total` : ""}
            </p>
          </div>
        </Frame>
      );
    }
    case "area":
      return <Scale.Result {...sub(c.scale, { ratio: (a as { ratio: number }).ratio }, d.inner)} />;
    case "trend":
      return <Trend.Result {...sub(c.trend, { ys: (a as { ys: number[] }).ys }, d.inner)} />;
    case "slice":
      return <Slice.Result {...sub(c.slice, { shares: (a as { shares: number[] }).shares }, d.inner)} />;
  }
}

export function Mini({ outcome }: ResultProps<CountryChallenge, CountryAnswer, CountryDetail>) {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <Flag cc={outcome.challenge.country.cc} size={36} />
    </div>
  );
}
