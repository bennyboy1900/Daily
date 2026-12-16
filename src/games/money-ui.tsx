"use client";

import { Gavel, Tag } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { DigitRoller } from "@/components/knowledge/DigitRoller";
import { ItemImage } from "@/components/knowledge/ItemImage";
import { SubmitButton } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { Histogram } from "@/components/ui/Histogram";
import { compact, currencySymbol, formatMoney, signedPct } from "@/lib/format";
import { t } from "@/i18n";
import type { PlayProps, ResultProps } from "./ui-types";
import { MONEY_BUCKET, type MoneyAnswer, type MoneyChallenge, type MoneyDetail } from "./money";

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
        className="relative h-[74px] min-w-0 flex-1 cursor-grab touch-none select-none overflow-hidden rounded-[22px] bg-white/[0.045] outline-none ring-white/30 focus-visible:ring-2 active:cursor-grabbing"
        style={{ maskImage: "linear-gradient(90deg, transparent, #000 18%, #000 82%, transparent)", WebkitMaskImage: "linear-gradient(90deg, transparent, #000 18%, #000 82%, transparent)" }}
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
          <span className="absolute bottom-0 left-1/2 top-[6px] w-[3px] -translate-x-1/2 rounded-full" style={{ background: accent, boxShadow: `0 0 18px 2px ${accent}88` }} />
        </div>
      </div>
      <button type="button" aria-label="Higher" onClick={() => step(1)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/[0.07] text-[22px] font-semibold text-white/70 transition active:scale-90 hover:bg-white/[0.12]">+</button>
    </div>
  );
}

function CategoryBadge({ c, accent }: { c: MoneyChallenge; accent: string }) {
  if (!c.category) return null;
  const auction = c.category.kind === "auction";
  return (
    <span
      className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full py-1 pl-2 pr-3 text-[11px] font-bold uppercase tracking-[0.08em] backdrop-blur-md"
      style={auction ? { background: accent, color: "#1a1200" } : { background: "rgba(0,0,0,0.45)", color: "#fff" }}
    >
      {auction ? <Gavel size={13} strokeWidth={2.6} /> : <Tag size={13} strokeWidth={2.6} />}
      {c.category.label}
    </span>
  );
}

/** The time frame of the price, big and on the picture: it decides the answer. */
export function whenOf(c: MoneyChallenge): string | null {
  return c.facts.find((f) => f.label === "When" || f.label === "Sold")?.value ?? null;
}

function WhenChip({ c }: { c: MoneyChallenge }) {
  const when = whenOf(c);
  if (!when) return null;
  return (
    <motion.span
      className="absolute right-3 top-3 flex flex-col items-end rounded-[14px] bg-black/55 px-3 py-1.5 text-right backdrop-blur-md"
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.25, type: "spring", stiffness: 300, damping: 22 }}
    >
      <span className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-white/55">{c.category?.kind === "auction" ? "sold" : "price in"}</span>
      <span className="font-display text-[clamp(17px,4.4vw,22px)] font-bold leading-none tracking-[-0.02em] text-white">{when}</span>
    </motion.span>
  );
}

function Poster({ c, accent }: { c: MoneyChallenge; accent: string }) {
  // Used when no licensed photo exists: a typographic card, never a fake photo.
  const auction = c.category?.kind === "auction";
  return (
    <div className="absolute inset-0 flex flex-col justify-end p-5" style={{ background: `radial-gradient(120% 90% at 85% 0%, ${accent}38, transparent 60%), linear-gradient(160deg, #1d1d1f, #121213)` }}>
      <span className="pointer-events-none absolute -right-6 -top-6 opacity-[0.07]" style={{ color: accent }} aria-hidden>
        {auction ? <Gavel size={190} /> : <Tag size={190} />}
      </span>
      <div className="relative font-display text-[clamp(26px,7vw,40px)] font-bold leading-[1.02] tracking-[-0.04em] text-white/90">{c.title}</div>
    </div>
  );
}

export function MoneyPlay({ challenge: c, accent, onSubmit, busy }: PlayProps<MoneyChallenge, MoneyAnswer>) {
  const [pos, setPos] = useState(0.5);
  const value = toMoney(c, pos);
  const sym = currencySymbol(c.currency);
  const digits = value >= 1000 ? Math.round(value).toLocaleString("en-US") : value.toFixed(value < 100 ? 2 : 0);
  const mag = magnitude(value);
  const auction = c.category?.kind === "auction";
  return (
    <div className="absolute inset-0 flex flex-col px-4 pb-5 pt-14 game-surface sm:px-7 sm:pb-7">
      <motion.div
        className="relative min-h-[140px] flex-1 overflow-hidden rounded-[26px]"
        style={auction ? { boxShadow: `0 0 0 1px ${accent}55, 0 24px 60px -30px ${accent}` } : undefined}
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 220, damping: 26 }}
      >
        <ItemImage image={c.image} className="absolute inset-0" rounded={26} fallback={<Poster c={c} accent={accent} />}>
          <CategoryBadge c={c} accent={accent} />
          <WhenChip c={c} />
        </ItemImage>
      </motion.div>

      <div className="mt-4">
        {c.image && <h2 className="font-display text-[clamp(21px,5vw,28px)] font-bold leading-[1.05] tracking-[-0.035em]">{c.title}</h2>}
        <p className="mt-1 text-[15px] leading-snug text-white/65">{c.question}</p>
        <div className="mt-2.5 flex flex-wrap gap-1.5 text-[12.5px]">
          {c.facts.filter((f) => f.label !== "When" && f.label !== "Sold").map((f) => (
            <span key={f.label} className="rounded-full bg-white/[0.06] px-2.5 py-1">
              <span className="text-white/40">{f.label} </span>
              <span className="font-semibold text-white/85">{f.value}</span>
            </span>
          ))}
        </div>
        <p className="mt-2 text-[12px] leading-snug text-white/40">{c.definition}</p>
      </div>

      <div className="mt-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-baseline font-display text-[clamp(32px,9vw,48px)] font-bold leading-none tracking-[-0.035em]">
            <span className="mr-1 text-[0.6em] text-white/45">{sym}</span>
            <DigitRoller text={digits} />
          </div>
          <div className="mt-1 h-4 text-[12px] font-semibold text-white/40 tnum">{mag ? `≈ ${sym}${mag}` : ""}</div>
        </div>
        <SubmitButton onClick={() => onSubmit({ value })} disabled={busy} label={t.play.submit} className="!h-16 !w-16 shrink-0" />
      </div>
      <div className="mt-3">
        <PriceTape c={c} pos={pos} onChange={setPos} accent={accent} />
      </div>
    </div>
  );
}

/** Log scale strip with the actual price, your guess and the community median. */
function Scale({ c, actual, guess, median, accent }: { c: MoneyChallenge; actual: number; guess: number; median: number | null; accent: string }) {
  const lo = Math.min(actual, guess, median ?? actual) / 2.2;
  const hi = Math.max(actual, guess, median ?? actual) * 2.2;
  const pos = (v: number) => `${(100 * Math.log(v / lo)) / Math.log(hi / lo)}%`;
  return (
    <div className="relative mt-2 h-[58px]">
      <div className="absolute inset-x-0 top-[34px] h-[6px] rounded-full bg-white/10" />
      <motion.div className="absolute top-[34px] h-[6px] rounded-full" style={{ background: `${accent}88`, left: pos(Math.min(actual, guess)), width: `calc(${pos(Math.max(actual, guess))} - ${pos(Math.min(actual, guess))})` }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.3, duration: 0.6 }} />
      {[
        { v: actual, color: "#fff", label: formatMoney(actual, c.currency, { compact: true }), top: 0 },
        { v: guess, color: accent, label: t.play.you, top: 0 },
        ...(median ? [{ v: median, color: "rgba(255,255,255,0.45)", label: "median", top: 0 }] : []),
      ].map((m, i) => (
        <motion.div key={i} className="absolute top-0 flex -translate-x-1/2 flex-col items-center" style={{ left: pos(m.v) }} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 + i * 0.12 }}>
          <span className="whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: m.color, color: "#111" }}>{m.label}</span>
          <span className="mt-1 h-[22px] w-[3px] rounded-full" style={{ background: m.color }} />
        </motion.div>
      ))}
    </div>
  );
}

export function MoneyResult({ outcome, accent }: ResultProps<MoneyChallenge, MoneyAnswer, MoneyDetail>) {
  const c = outcome.challenge;
  const actual = outcome.detail.actual;
  const guess = outcome.answer.value;
  const median = (outcome.community?.extra?.median as number | null | undefined) ?? null;
  const buckets = outcome.community?.buckets ?? null;
  const hist = Array.from({ length: 25 }, (_, i) => buckets?.[`r:${i - 12}`] ?? 0);
  const bucketPos = (v: number) => Math.log(v / actual) / MONEY_BUCKET + 12.5;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <ItemImage image={c.image} className="h-[84px] w-[112px] shrink-0" rounded={16} fallback={<div className="absolute inset-0" style={{ background: `linear-gradient(150deg, ${accent}40, #161616)` }} />} />
        <div className="min-w-0">
          {c.category && (
            <div className="mb-1 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.08em]" style={{ color: c.category.kind === "auction" ? accent : "rgba(255,255,255,0.5)" }}>
              {c.category.kind === "auction" ? <Gavel size={12} strokeWidth={2.6} /> : <Tag size={12} strokeWidth={2.6} />}
              {c.category.label}
            </div>
          )}
          <div className="font-display text-[19px] font-bold leading-tight tracking-[-0.02em]">{c.title}</div>
          <div className="mt-0.5 text-[13px] text-white/50">{c.facts.map((f) => f.value).join(" · ")}</div>
        </div>
      </div>
      <StatRow
        stats={[
          { label: t.play.actual, value: formatMoney(actual, c.currency, { compact: true }), color: "#fff" },
          { label: "your guess", value: formatMoney(guess, c.currency, { compact: true }), color: accent },
          { label: "off by", value: signedPct(guess / actual) },
        ]}
      />
      <Scale c={c} actual={actual} guess={guess} median={median} accent={accent} />
      {buckets && (
        <Histogram
          values={hist}
          accent="rgba(255,255,255,0.3)"
          markers={[{ at: 12.5, color: "#fff", label: "actual" }, { at: Math.max(0, Math.min(25, bucketPos(guess))), color: accent, label: t.play.you }]}
          labels={["½× or less", "2× or more"]}
          height={60}
        />
      )}
    </div>
  );
}

export function MoneyMini({ outcome, accent }: ResultProps<MoneyChallenge, MoneyAnswer, MoneyDetail>) {
  const c = outcome.challenge;
  return (
    <div className="absolute inset-0">
      <ItemImage image={c.image} className="absolute inset-0" rounded={0} fallback={<div className="absolute inset-0" style={{ background: `linear-gradient(150deg, ${accent}55, #141414)` }} />} />
      <div className="absolute inset-x-3 bottom-3 font-display text-[15px] font-bold leading-tight text-white drop-shadow">{formatMoney(outcome.detail.actual, c.currency, { compact: true })}</div>
    </div>
  );
}
