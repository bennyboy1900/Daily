"use client";

import { Check, X } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import type { GeoPermissibleObjects } from "d3-geo";
import { Flag } from "@/components/geo/Flag";
import { Globe } from "@/components/geo/Globe";
import { Question } from "@/components/knowledge/Question";
import { SubmitButton } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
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
    <div className="mb-2 flex items-center gap-2.5">
      <Flag cc={c.country.cc} size={22} rounded={3} />
      <span className="font-display text-[16px] font-bold">{c.country.name}</span>
      <span className="rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em]" style={{ background: `${accent}22`, color: accent }}>{KIND_LABEL[c.kind]}</span>
    </div>
  );
}

function Shell({ c, accent, children }: { c: CountryChallenge; accent: string; children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-10 sm:pb-8">
      <Header c={c} accent={accent} />
      {children}
    </div>
  );
}

/* ---------- play ---------- */

function PinPlay({ c, accent, onSubmit, busy }: { c: Of<"pin">; accent: string; onSubmit: (a: CountryAnswer) => void; busy: boolean }) {
  const [at, setAt] = useState<[number, number] | null>(null);
  return (
    <Shell c={c} accent={accent}>
      <Question text={`Where is ${c.country.name}? Tap it on the globe.`} accent={accent} />
      <div className="flex min-h-0 flex-1 items-center justify-center py-2">
        <div className="aspect-square h-full max-h-[460px] max-w-full">
          <Globe focus={c.focus} onPick={setAt} marks={at ? [{ at, color: accent }] : []} accent={accent} spin={!at} />
        </div>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[12px] text-white/45">{at ? "Tap again to move your pin." : "Drag to turn · pinch to zoom"}</span>
        <SubmitButton onClick={() => at && onSubmit({ kind: "pin", at })} disabled={busy || !at} label={t.play.submit} className="!h-16 !w-16" />
      </div>
    </Shell>
  );
}

function CapitalPlay({ c, accent, onSubmit, busy }: { c: Of<"capital">; accent: string; onSubmit: (a: CountryAnswer) => void; busy: boolean }) {
  return (
    <Shell c={c} accent={accent}>
      <Question text={`What is the capital of ${c.country.name}?`} accent={accent} size="lg" />
      <div className="flex flex-1 flex-col justify-center gap-2.5">
        {c.options.map((o, i) => (
          <motion.button key={o} disabled={busy} onClick={() => onSubmit({ kind: "capital", index: i })} className="rounded-2xl bg-white/[0.06] px-4 py-4 text-left font-display text-[19px] font-bold transition-colors hover:bg-white/[0.11]" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i }}>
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
      <Question text={`How many people lived in ${c.country.name} in ${c.year}?`} accent={accent} />
      <div className="flex flex-1 items-center justify-center">
        <div className="font-display text-[clamp(56px,15vw,96px)] font-bold leading-none tracking-[-0.05em] tnum">{compact(shown)}</div>
      </div>
      <Slider value={v} onChange={setV} label="Population" valueText={formatNumber(shown)} track={`linear-gradient(90deg, rgba(255,255,255,0.12), ${accent})`} thickness={12} knob={34} />
      <div className="mt-1 flex justify-between text-[12px] font-semibold text-white/40"><span>{compact(c.min)}</span><span>{compact(c.max)}</span></div>
      <div className="mt-3 flex justify-end">
        <SubmitButton onClick={() => onSubmit({ kind: "population", value: shown })} disabled={busy} label={t.play.submit} className="!h-16 !w-16" />
      </div>
    </Shell>
  );
}

function NeighboursPlay({ c, accent, onSubmit, busy }: { c: Of<"neighbours">; accent: string; onSubmit: (a: CountryAnswer) => void; busy: boolean }) {
  const [picks, setPicks] = useState<number[]>([]);
  const toggle = (i: number) => setPicks((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]));
  return (
    <Shell c={c} accent={accent}>
      <Question text={`Which of these share a land border with ${c.country.name}?`} accent={accent} />
      <div className="flex flex-1 items-center">
        <div className="grid w-full grid-cols-2 gap-2">
          {c.options.map((o, i) => {
            const on = picks.includes(i);
            return (
              <button key={o.cc} onClick={() => toggle(i)} className="flex items-center gap-2.5 rounded-2xl bg-white/[0.05] px-3 py-3 text-left transition-colors hover:bg-white/[0.09]" style={on ? { boxShadow: `0 0 0 2px ${accent}`, background: `${accent}26` } : undefined}>
                <Flag cc={o.cc} size={20} rounded={3} />
                <span className="flex-1 truncate text-[15px] font-semibold">{o.name}</span>
                {on && <Check size={16} style={{ color: accent }} />}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex items-center justify-between gap-3">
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

const shapeCache = new Map<string, Promise<GeoPermissibleObjects | null>>();
function useShape(cc: string) {
  const [shape, setShape] = useState<GeoPermissibleObjects | null>(null);
  useEffect(() => {
    let live = true;
    if (!shapeCache.has(cc)) shapeCache.set(cc, fetch(`/api/geo/shape/${cc}`).then((r) => (r.ok ? r.json() : null)).catch(() => null));
    shapeCache.get(cc)!.then((s) => live && setShape(s));
    return () => {
      live = false;
    };
  }, [cc]);
  return shape;
}

function PinResult({ c, answer, d, accent }: { c: Of<"pin">; answer: Extract<CountryAnswer, { kind: "pin" }>; d: CountryDetail; accent: string }) {
  const shape = useShape(c.country.cc);
  const [fly, setFly] = useState<[number, number] | null>(null);
  useEffect(() => {
    const id = window.setTimeout(() => setFly(c.answer!.center), 350);
    return () => clearTimeout(id);
  }, [c.answer]);
  const km = d.km ?? 0;
  return (
    <div className="flex flex-col gap-4">
      <div className="mx-auto aspect-square w-full max-w-[340px]">
        <Globe focus={answer.at} marks={[{ at: answer.at, color: accent, label: "you" }]} highlight={shape} highlightColor="#4ade80" flyTo={fly} flyZoom={km < 300 ? 3.2 : km < 1500 ? 2 : 1.3} accent={accent} />
      </div>
      <StatRow stats={[{ label: km === 0 ? "inside" : "distance", value: km <= 30 ? "✓" : `${formatNumber(km)} km`, color: km <= 30 ? "#4ade80" : accent }]} />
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
        <div className="flex flex-col gap-2">
          {c.options.map((o, i) => {
            const right = i === c.answer!.index;
            return (
              <div key={o} className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3.5 py-2.5" style={right ? { boxShadow: "0 0 0 2px #4ade80" } : i === mine ? { boxShadow: `0 0 0 2px ${accent}` } : undefined}>
                <span className="font-display text-[17px] font-bold">{o}</span>
                {right ? <Check size={18} className="text-[#4ade80]" /> : i === mine ? <X size={18} style={{ color: accent }} /> : null}
              </div>
            );
          })}
        </div>
      );
    }
    case "population": {
      const guess = (a as { value: number }).value;
      const actual = c.answer!.value;
      return (
        <div className="flex flex-col gap-3">
          <p className="text-[14px] text-white/60">People in {c.country.name}, {c.year} (UN World Population Prospects 2024)</p>
          <StatRow stats={[{ label: t.play.actual, value: compact(actual), color: "#fff" }, { label: "your guess", value: compact(guess), color: accent }, { label: "off by", value: `${guess > actual ? "×" : "÷"}${(Math.max(guess, actual) / Math.min(guess, actual)).toFixed(2)}` }]} />
        </div>
      );
    }
    case "neighbours": {
      const picks = (a as { picks: number[] }).picks;
      const truth = c.answer!.neighbours;
      return (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-1.5">
            {c.options.map((o, i) => {
              const real = truth.includes(i), mine = picks.includes(i);
              return (
                <div key={o.cc} className={`flex items-center gap-2 rounded-xl px-2.5 py-2 ${real ? "bg-[#4ade80]/15" : "bg-white/[0.03]"}`} style={mine ? { boxShadow: `0 0 0 2px ${real ? "#4ade80" : accent}` } : undefined}>
                  <Flag cc={o.cc} size={16} rounded={2} shadow={false} />
                  <span className={`flex-1 truncate text-[13.5px] font-semibold ${real ? "" : "text-white/50"}`}>{o.name}</span>
                  {real && <Check size={14} className="text-[#4ade80]" />}
                </div>
              );
            })}
          </div>
          {c.answer!.total > truth.length && <p className="text-[12px] text-white/45">{c.country.name} borders {c.answer!.total} countries in total.</p>}
          <StatRow stats={[{ label: "found", value: `${d.hits}/${truth.length}`, color: "#4ade80" }, { label: "wrong picks", value: d.wrong ?? 0, color: accent }]} />
        </div>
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
