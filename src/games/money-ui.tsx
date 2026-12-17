"use client";

import { Gavel, Tag } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { RecapSize } from "./stage";
import { DigitRoller } from "@/components/knowledge/DigitRoller";
import { ItemImage } from "@/components/knowledge/ItemImage";
import { SubmitButton } from "@/components/shell/Paused";
import { useSize } from "@/lib/hooks/useSize";
import { compact, currencySymbol, formatMoney } from "@/lib/format";
import { t } from "@/i18n";
import type { PlayProps, ResultProps } from "./ui-types";
import { type MoneyAnswer, type MoneyChallenge, type MoneyDetail } from "./money";

/** Log slider position ↔ money, rounded to three significant digits so values look like prices. */
export const toMoney = (c: Pick<MoneyChallenge, "min" | "max">, t01: number) => {
  const v = c.min * (c.max / c.min) ** t01;
  const p = 10 ** Math.max(-2, Math.floor(Math.log10(v)) - 2);
  return Math.round(v / p) * p;
};
export const fromMoney = (c: Pick<MoneyChallenge, "min" | "max">, v: number) => Math.log(v / c.min) / Math.log(c.max / c.min);

const MAGNITUDE: [number, string][] = [
  [1e12, "trillion"],
  [1e9, "billion"],
  [1e6, "million"],
  [1e3, "thousand"],
];
/** "≈ 3.2 million" helper under the big number, so long numbers stay readable. */
const magnitude = (v: number) => {
  for (const [m, w] of MAGNITUDE) if (v >= m * 10 || (m >= 1e6 && v >= m)) return `${(v / m).toFixed(v / m >= 100 ? 0 : 1).replace(/\.0$/, "")} ${w}`;
  return null;
};

/** Px of tape per tenfold. Wide enough that small moves feel precise. */
const PX_PER_DECADE = 168;

/**
 * Tape dial: a log ruler that slides under a fixed needle. Drag or flick it,
 * use the wheel, the arrow keys or the ± buttons. Feels like a tape measure.
 */
export function PriceTape({ c, pos, onChange, accent }: { c: Pick<MoneyChallenge, "min" | "max" | "currency">; pos: number; onChange: (p: number) => void; accent: string }) {
  const lmin = Math.log10(c.min);
  const decades = Math.log10(c.max / c.min);
  const width = decades * PX_PER_DECADE;
  const posRef = useRef(pos);
  posRef.current = pos;
  const drag = useRef<{ x: number; p: number; lastX: number; lastT: number; v: number } | null>(null);
  const raf = useRef(0);
  const lastMajor = useRef(Math.floor(lmin + pos * decades));
  const set = (p: number) => {
    const next = Math.max(0, Math.min(1, p));
    const major = Math.floor(lmin + next * decades);
    if (major !== lastMajor.current) {
      lastMajor.current = major;
      if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(6);
    }
    onChange(next);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const ticks = useMemo(() => {
    const out: { x: number; kind: 0 | 1 | 2; label?: string }[] = [];
    for (let e = Math.floor(lmin) - 1; e <= Math.ceil(lmin + decades); e++) {
      for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8, 9]) {
        const v = m * 10 ** e;
        const at = (Math.log10(v) - lmin) / decades;
        if (at < -0.002 || at > 1.002) continue;
        const kind = m === 1 ? 2 : m === 2 || m === 5 ? 1 : 0;
        out.push({ x: at * width, kind, label: kind ? `${currencySymbol(c.currency)}${compact(v)}` : undefined });
      }
    }
    return out;
  }, [lmin, decades, width, c.currency]);

  const step = (dir: number, big = false) => set(posRef.current + (dir * (big ? 0.1 : 0.0125)) / decades);

  return (
    <div className="flex items-center gap-2">
      <button type="button" aria-label="Lower" onClick={() => step(-1)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/[0.07] text-[22px] font-semibold text-white/70 transition active:scale-90 hover:bg-white/[0.12]">−</button>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Your price"
        aria-valuemin={0}
        aria-valuemax={1}
        aria-valuenow={Number(pos.toFixed(3))}
        aria-valuetext={formatMoney(toMoney(c, pos), c.currency)}
        className="relative h-[74px] min-w-0 flex-1 cursor-grab touch-none select-none overflow-hidden rounded-[18px] bg-white/[0.045] outline-none ring-white/30 focus-visible:ring-2 active:cursor-grabbing"
        style={{ maskImage: "linear-gradient(90deg, transparent, #000 10%, #000 90%, transparent)", WebkitMaskImage: "linear-gradient(90deg, transparent, #000 10%, #000 90%, transparent)" }}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft" || e.key === "ArrowDown") (e.preventDefault(), step(-1, e.shiftKey));
          if (e.key === "ArrowRight" || e.key === "ArrowUp") (e.preventDefault(), step(1, e.shiftKey));
        }}
        onWheel={(e) => set(posRef.current + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / width / 2)}
        onPointerDown={(e) => {
          cancelAnimationFrame(raf.current);
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, p: posRef.current, lastX: e.clientX, lastT: performance.now(), v: 0 };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const now = performance.now();
          const dt = Math.max(1, now - d.lastT);
          d.v = 0.7 * d.v + 0.3 * ((e.clientX - d.lastX) / dt);
          d.lastX = e.clientX;
          d.lastT = now;
          set(d.p - (e.clientX - d.x) / width);
        }}
        onPointerUp={() => {
          const d = drag.current;
          drag.current = null;
          if (!d || Math.abs(d.v) < 0.05) return;
          // Flick: glide with friction.
          let v = d.v;
          let last = performance.now();
          const glide = (now: number) => {
            const dt = now - last;
            last = now;
            v *= Math.pow(0.93, dt / 16);
            set(posRef.current - (v * dt) / width);
            if (Math.abs(v) > 0.02 && posRef.current > 0 && posRef.current < 1) raf.current = requestAnimationFrame(glide);
          };
          raf.current = requestAnimationFrame(glide);
        }}
        onPointerCancel={() => (drag.current = null)}
      >
        <div className="absolute inset-y-0 left-1/2" style={{ transform: `translateX(${-pos * width}px)` }}>
          <div className="absolute bottom-0 h-[2px] rounded-full bg-white/10" style={{ left: 0, width }} />
          {ticks.map((tk, i) => (
            <span key={i} className="absolute bottom-0" style={{ left: tk.x }}>
              <span className="absolute bottom-0 -translate-x-1/2 rounded-full bg-white" style={{ width: tk.kind === 2 ? 2.5 : 1.5, height: tk.kind === 2 ? 30 : tk.kind === 1 ? 20 : 11, opacity: tk.kind === 2 ? 0.75 : tk.kind === 1 ? 0.4 : 0.2 }} />
              {tk.label && (
                <span className={`absolute -translate-x-1/2 whitespace-nowrap font-semibold tnum ${tk.kind === 2 ? "bottom-[36px] text-[12px] text-white/70" : "bottom-[26px] text-[10px] text-white/35"}`}>{tk.label}</span>
              )}
            </span>
          ))}
        </div>
        {/* Needle */}
        <div className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2" aria-hidden>
          <span className="absolute left-1/2 top-0 h-0 w-0 -translate-x-1/2 border-x-[7px] border-t-[8px] border-x-transparent" style={{ borderTopColor: accent }} />
          <span className="absolute bottom-0 left-1/2 top-[6px] w-[2px] -translate-x-1/2" style={{ background: accent }} />
        </div>
      </div>
      <button type="button" aria-label="Higher" onClick={() => step(1)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/[0.07] text-[22px] font-semibold text-white/70 transition active:scale-90 hover:bg-white/[0.12]">+</button>
    </div>
  );
}


/** The time frame of the price: it decides the answer, so it leads the catalogue line. */
export function whenOf(c: MoneyChallenge): string | null {
  return c.facts.find((f) => f.label === "When" || f.label === "Sold")?.value ?? null;
}

function Poster({ c, accent }: { c: MoneyChallenge; accent: string }) {
  // Used when no photo exists: a typographic card, never a fake photo.
  const auction = c.category?.kind === "auction";
  return (
    <div className="absolute inset-0 flex items-end p-5" style={{ background: "linear-gradient(160deg, #1d1d1f, #121213)" }}>
      <span className="pointer-events-none absolute -right-6 -top-6 opacity-[0.08]" style={{ color: accent }} aria-hidden>
        {auction ? <Gavel size={170} /> : <Tag size={170} />}
      </span>
      <div className="relative font-display text-[clamp(22px,6vw,34px)] font-bold leading-[1.02] tracking-[-0.04em] text-white/90">{c.title}</div>
    </div>
  );
}

/**
 * Catalogue entry, like an auction lot card: kind, title, then when · where · what
 * kind of price. The date is the one fact that decides the answer, so it is set first and bright.
 */
function Lot({ c, accent, small = false }: { c: MoneyChallenge; accent: string; small?: boolean }) {
  const auction = c.category?.kind === "auction";
  const when = whenOf(c);
  const rest = c.facts.filter((f) => f.label !== "When" && f.label !== "Sold");
  return (
    <div className="min-w-0">
      {c.category && (
        <div className="mb-1 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em]" style={{ color: auction ? accent : "rgba(255,255,255,0.5)" }}>
          {auction ? <Gavel size={12} strokeWidth={2.6} /> : <Tag size={12} strokeWidth={2.6} />}
          {auction ? `Lot · ${c.category.label}` : c.category.label}
        </div>
      )}
      <h2 className={`font-display font-bold tracking-[-0.03em] ${small ? "line-clamp-2 text-[17px] leading-[1.1]" : "text-[clamp(20px,5vw,26px)] leading-[1.05]"}`}>{c.title}</h2>
      <div className={`mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 ${small ? "text-[12.5px]" : "text-[13.5px]"}`}>
        {when && <span className="font-semibold text-white">{auction ? `Sold ${when}` : when}</span>}
        {rest.map((f) => (
          <span key={f.label} className="text-white/50">
            <span className="mr-2 text-white/25">·</span>
            {f.value}
          </span>
        ))}
      </div>
    </div>
  );
}

export function MoneyPlay({ challenge: c, accent, onSubmit, busy }: PlayProps<MoneyChallenge, MoneyAnswer>) {
  const [pos, setPos] = useState(0.5);
  const value = toMoney(c, pos);
  const sym = currencySymbol(c.currency);
  const digits = value >= 1000 ? Math.round(value).toLocaleString("en-US") : value.toFixed(value < 100 ? 2 : 0);
  const mag = magnitude(value);
  return (
    <div className="absolute inset-0 flex flex-col px-4 pb-5 pt-14 game-surface sm:px-7 sm:pb-7">
      <ItemImage image={c.image} zoomable className="max-h-[clamp(120px,28dvh,240px)] min-h-[110px] w-full flex-1 sm:max-h-[clamp(160px,42dvh,380px)]" rounded={18} fallback={<Poster c={c} accent={accent} />}>
        <span className="sr-only">{c.image?.alt}</span>
      </ItemImage>
      <div className="mt-4 shrink-0">
        <Lot c={c} accent={accent} />
        <p className="mt-2 text-[14px] leading-snug text-white/60">{c.question}</p>
        <p className="mt-1 text-[11.5px] leading-snug text-white/35">{c.definition}</p>
      </div>
      <div className="mt-auto flex shrink-0 items-end justify-between gap-3 pt-4">
        <div className="min-w-0">
          <div className="flex items-baseline font-display text-[clamp(34px,9vw,50px)] font-bold leading-none tracking-[-0.035em]" aria-live="polite">
            <span className="mr-1 text-[0.55em] text-white/45">{sym}</span>
            <DigitRoller text={digits} />
            {c.currency !== "USD" && <span className="ml-2 text-[0.32em] font-semibold tracking-normal text-white/40">{c.currency}</span>}
          </div>
          <div className="mt-1 h-4 text-[12px] font-semibold text-white/40 tnum">{mag ? `≈ ${sym}${mag}` : ""}</div>
        </div>
        <SubmitButton onClick={() => onSubmit({ value })} disabled={busy} label={t.play.submit} className="!h-16 !w-16 shrink-0" />
      </div>
      <div className="mt-3 shrink-0">
        <PriceTape c={c} pos={pos} onChange={setPos} accent={accent} />
      </div>
    </div>
  );
}

/** "1.32× too high", "spot on". Factor, not percent: prices are judged on a log scale. */
export function factorText(guess: number, actual: number): string {
  const r = guess / actual;
  if (Math.abs(Math.log(r)) < Math.log(1.03)) return "spot on";
  const f = r >= 1 ? r : 1 / r;
  const s = f >= 10 ? f.toFixed(0) : f >= 2 ? f.toFixed(1) : f.toFixed(2);
  return `${s}× too ${r >= 1 ? "high" : "low"}`;
}

/**
 * The reveal band: the same log ruler as the tape, now standing still, with two pins.
 * Your pin is there first; the actual pin slides out of it to the true price.
 */
function Band({ c, actual, guess, median, accent }: { c: MoneyChallenge; actual: number; guess: number; median: number | null; accent: string }) {
  const reduce = useReducedMotion();
  const [box, size] = useSize<HTMLDivElement>();
  const lo0 = Math.min(actual, guess) / 1.9;
  const hi0 = Math.max(actual, guess) * 1.9;
  // At least one decade, so a near miss doesn't look like a mile.
  const pad = Math.max(1, 10 / (hi0 / lo0)) ** 0.5;
  const lo = lo0 / pad;
  const hi = hi0 * pad;
  const W = size.width;
  const x = (v: number) => (W * Math.log(v / lo)) / Math.log(hi / lo);
  const ticks = useMemo(() => {
    const out: { v: number; major: boolean }[] = [];
    for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++)
      for (const m of [1, 2, 3, 5]) {
        const v = m * 10 ** e;
        if (v >= lo && v <= hi) out.push({ v, major: m === 1 || (hi / lo < 40 && m !== 3) });
      }
    return out;
  }, [lo, hi]);
  const [a, g] = [x(actual), x(guess)];
  const sym = currencySymbol(c.currency);
  return (
    <div ref={box} className="relative h-[96px] w-full select-none" aria-hidden>
      {W > 0 && (
        <>
          {/* axis */}
          <div className="absolute inset-x-0 top-[47px] h-[2px] bg-white/12" />
          {ticks.map((tk) => (
            <span key={tk.v} className="absolute top-[40px] -translate-x-1/2" style={{ left: x(tk.v) }}>
              <span className="mx-auto block w-px bg-white" style={{ height: tk.major ? 16 : 9, marginTop: tk.major ? 0 : 7, opacity: tk.major ? 0.45 : 0.22 }} />
              {tk.major && Math.abs(x(tk.v) - a) > 34 && <span className="absolute left-1/2 top-[18px] -translate-x-1/2 whitespace-nowrap text-[10.5px] font-semibold text-white/35 tnum">{sym}{compact(tk.v)}</span>}
            </span>
          ))}
          {/* the gap between guess and truth */}
          <motion.div
            className="absolute top-[45px] h-[6px] rounded-full"
            style={{ left: Math.min(a, g), width: Math.max(2, Math.abs(a - g)), background: accent, opacity: 0.55, transformOrigin: g < a ? "left" : "right" }}
            initial={reduce ? false : { scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ delay: 0.35, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          />
          {median !== null && median >= lo && median <= hi && (
            <span className="absolute top-[38px] h-[20px] w-[2px] -translate-x-1/2 rounded-full bg-white/40" style={{ left: x(median) }} title="median" />
          )}
          {/* your pin, above */}
          <span className="absolute top-0 flex -translate-x-1/2 flex-col items-center" style={{ left: g }}>
            <span className="whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-bold text-black" style={{ background: accent }}>you {formatMoney(guess, c.currency, { compact: true })}</span>
            <span className="h-[24px] w-[2px]" style={{ background: accent }} />
          </span>
          {/* the actual pin, below: slides out of yours */}
          <motion.span
            className="absolute top-[40px] flex -translate-x-1/2 flex-col items-center"
            initial={reduce ? false : { left: g, opacity: 0 }}
            animate={{ left: a, opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            style={{ left: a }}
          >
            <span className="h-[24px] w-[2px] bg-white" />
            <span className="whitespace-nowrap rounded-full bg-white px-2 py-0.5 text-[11.5px] font-bold text-black">actual</span>
          </motion.span>
        </>
      )}
    </div>
  );
}

/**
 * Reveal on the same stage: the lot shrinks to a catalogue row so the price wins,
 * then the actual price, your guess and the factor, on the same ruler you dragged.
 */
export function MoneyResult({ outcome, accent }: ResultProps<MoneyChallenge, MoneyAnswer, MoneyDetail>) {
  const c = outcome.challenge;
  const actual = outcome.detail.actual;
  const guess = outcome.answer.value;
  const median = (outcome.community?.extra?.median as number | null | undefined) ?? null;
  const reduce = useReducedMotion();
  const [box, size] = useSize<HTMLDivElement>();
  const [small, setSmall] = useState(!!reduce);
  useEffect(() => {
    if (reduce) return;
    const id = setTimeout(() => setSmall(true), 120);
    return () => clearTimeout(id);
  }, [reduce]);
  // Same frame as the play photo (see its max-h), then it gives way to the price.
  const cap = useContext(RecapSize);
  const bigH = cap ? cap * 0.75 : typeof window === "undefined" ? 240 : window.innerWidth >= 640 ? Math.max(160, Math.min(380, window.innerHeight * 0.42)) : Math.max(120, Math.min(240, window.innerHeight * 0.28));
  const sym = currencySymbol(c.currency);
  const off = factorText(guess, actual);
  const close = off === "spot on";
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="sr-only">
        {c.title}. Actual price {formatMoney(actual, c.currency)}. Your guess {formatMoney(guess, c.currency)}: {off}.
      </p>
      <div ref={box} aria-hidden>
        {size.width > 0 && (
          <motion.div
            className="relative overflow-hidden"
            initial={reduce ? false : { height: bigH }}
            animate={{ height: small ? Math.max(104, Math.round(bigH * (cap ? 1 : 0.62))) : bigH }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            style={{ borderRadius: 18 }}
          >
            <ItemImage image={c.image} zoomable className="absolute inset-0" rounded={18} fallback={<div className="absolute inset-0" style={{ background: "linear-gradient(150deg, #262626, #141414)" }} />} />
          </motion.div>
        )}
        <div className="mt-3">
          <Lot c={c} accent={accent} small />
        </div>
      </div>

      <div className="mt-auto pt-5" aria-hidden>
        <motion.div initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}>
          <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/45">{c.category?.kind === "auction" ? "Sold for" : "Actual"}</div>
          <div className="mt-1 flex items-baseline font-display text-[clamp(38px,10vw,56px)] font-bold leading-none tracking-[-0.04em]">
            <span className="mr-1 text-[0.55em] text-white/45">{sym}</span>
            {formatMoney(actual, c.currency).slice(sym.length)}
          </div>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-3 text-[14px] font-semibold">
            <span style={{ color: accent }}>you {formatMoney(guess, c.currency)}</span>
            <span className={close ? "text-[#4ade80]" : "text-white/70"}>{off}</span>
          </div>
        </motion.div>
        <div className="mt-4">
          <Band c={c} actual={actual} guess={guess} median={median} accent={accent} />
        </div>
        {median !== null && <div className="-mt-1 text-[11.5px] text-white/40">Grey tick: median of all players, {formatMoney(median, c.currency, { compact: true })}</div>}
      </div>
    </div>
  );
}

/** Recap tile: the photo crop with the actual price, your guess under it. */
export function MoneyMini({ outcome, accent }: ResultProps<MoneyChallenge, MoneyAnswer, MoneyDetail>) {
  const c = outcome.challenge;
  return (
    <div className="absolute inset-0">
      <ItemImage image={c.image} className="absolute inset-0" rounded={0} fallback={<div className="absolute inset-0" style={{ background: `linear-gradient(150deg, ${accent}55, #141414)` }} />} />
      <div className="absolute inset-x-2 bottom-2 leading-tight drop-shadow">
        <div className="font-display text-[14px] font-bold text-white">{formatMoney(outcome.detail.actual, c.currency, { compact: true })}</div>
        <div className="text-[11px] font-semibold" style={{ color: accent }}>you {formatMoney(outcome.answer.value, c.currency, { compact: true })}</div>
      </div>
    </div>
  );
}

/** Recap row for the final: small crop, title, both prices. */
export function MoneyLine({ outcome, accent }: ResultProps<MoneyChallenge, MoneyAnswer, MoneyDetail>) {
  const c = outcome.challenge;
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <ItemImage image={c.image} className="h-12 w-16 shrink-0" rounded={10} fallback={<span className="absolute inset-0" style={{ background: "linear-gradient(150deg, #262626, #141414)" }} />} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold text-white/90">{c.title}</span>
        <span className="block text-[12.5px] tnum">
          <span className="text-white">{formatMoney(outcome.detail.actual, c.currency, { compact: true })}</span>
          <span className="mx-1.5 text-white/25">·</span>
          <span style={{ color: accent }}>you {formatMoney(outcome.answer.value, c.currency, { compact: true })}</span>
        </span>
      </span>
    </span>
  );
}
