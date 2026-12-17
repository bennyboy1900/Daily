"use client";

import { MiniNumber } from "@/components/ui/Mini";

import { photoOf } from "@/components/knowledge/Lightbox";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { DigitRoller } from "@/components/knowledge/DigitRoller";
import { Question } from "@/components/knowledge/Question";
import { SubjectPhoto } from "@/components/knowledge/SubjectPhoto";
import { SubmitButton } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { Histogram } from "@/components/ui/Histogram";
import { t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import { WHEN_BUCKETS, type WhenAnswer, type WhenChallenge, type WhenDetail } from "./core";

const PX_PER_YEAR = 14;

/** Pixels per year so the whole visible range fits about four screen widths. */
function pxPerYear(span: number) {
  return Math.max(3, Math.min(PX_PER_YEAR, 1400 / span));
}

/**
 * A horizontal dial: drag or flick the scale under a fixed marker. Momentum
 * carries it, then it settles on a whole year with a soft spring.
 */
function Timeline({ min, max, year, onChange, accent }: { min: number; max: number; year: number; onChange: (y: number) => void; accent: string }) {
  const ppy = pxPerYear(max - min);
  const x = useMotionValue(-(year - min) * ppy);
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ start: number; x0: number; last: number; t: number; v: number } | null>(null);
  const [width, setWidth] = useState(360);
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const clampX = (v: number) => Math.min(0, Math.max(-(max - min) * ppy, v));
  const yearAt = (v: number) => Math.round(min - v / ppy);
  useMotionValueEvent(x, "change", (v) => {
    const y = yearAt(v);
    if (y !== year) onChange(y);
  });

  const settle = (target: number) => {
    const snapped = -(yearAt(clampX(target)) - min) * ppy;
    animate(x, snapped, reduce ? { duration: 0 } : { type: "spring", stiffness: 300, damping: 34 });
  };
  const step = (d: number) => settle(x.get() - d * ppy);

  const decades: number[] = [];
  const stepYears = ppy >= 8 ? 10 : ppy >= 4 ? 20 : 50;
  for (let y = Math.ceil(min / stepYears) * stepYears; y <= max; y += stepYears) decades.push(y);

  return (
    <div className="relative">
      <div
        ref={ref}
        className="relative h-[112px] cursor-grab touch-none overflow-hidden rounded-[22px] bg-white/[0.04] active:cursor-grabbing"
        style={{ maskImage: "linear-gradient(90deg, transparent, #000 18%, #000 82%, transparent)" }}
        onPointerDown={(e) => {
          (e.currentTarget as Element).setPointerCapture(e.pointerId);
          x.stop();
          drag.current = { start: e.clientX, x0: x.get(), last: e.clientX, t: performance.now(), v: 0 };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const now = performance.now();
          d.v = (e.clientX - d.last) / Math.max(1, now - d.t);
          d.last = e.clientX;
          d.t = now;
          x.set(clampX(d.x0 + (e.clientX - d.start)));
        }}
        onPointerUp={() => {
          const d = drag.current;
          drag.current = null;
          if (!d) return;
          // Momentum: project the flick forward, then snap to a year.
          settle(x.get() + d.v * 260);
        }}
        onPointerCancel={() => (drag.current = null)}
        role="slider"
        aria-label="Year"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={year}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") step(e.shiftKey ? 10 : 1);
          else if (e.key === "ArrowLeft") step(e.shiftKey ? -10 : -1);
          else return;
          e.preventDefault();
        }}
      >
        <motion.div className="absolute inset-y-0" style={{ x, left: width / 2 }}>
          {Array.from({ length: Math.floor(max - min) + 1 }, (_, i) => {
            const y = min + i;
            const major = y % stepYears === 0;
            const mid = !major && y % (stepYears / 2) === 0;
            if (!major && !mid && ppy < 6) return null;
            return (
              <span
                key={y}
                className="absolute bottom-[34px] w-[2px] -translate-x-1/2 rounded-full bg-white"
                style={{ left: i * ppy, height: major ? 30 : mid ? 18 : 10, opacity: major ? 0.7 : mid ? 0.35 : 0.18 }}
              />
            );
          })}
          {decades.map((y) => (
            <span key={y} className="absolute bottom-[8px] -translate-x-1/2 text-[13px] font-semibold text-white/55 tnum" style={{ left: (y - min) * ppy }}>
              {y < 0 ? `${-y} BC` : y}
            </span>
          ))}
        </motion.div>
        <div className="pointer-events-none absolute inset-y-3 left-1/2 w-[4px] -translate-x-1/2 rounded-full" style={{ background: accent, boxShadow: `0 0 18px ${accent}` }} />
      </div>
      <div className="mt-3 flex items-center justify-center gap-2">
        <button className="icon-btn !bg-white/[0.08]" onClick={() => step(-1)} aria-label="One year earlier"><ChevronLeft size={20} /></button>
        <button className="icon-btn !bg-white/[0.08]" onClick={() => step(1)} aria-label="One year later"><ChevronRight size={20} /></button>
      </div>
    </div>
  );
}

export function Play({ challenge: c, accent, onSubmit, busy }: PlayProps<WhenChallenge, WhenAnswer>) {
  const [year, setYear] = useState(Math.round((c.min + c.max) / 2));
  return (
    <div className="absolute inset-0 flex flex-col px-6 pb-6 pt-16 game-surface sm:px-10 sm:pb-8">
      <Question kicker={c.topic} text={c.question} accent={accent} />
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 pt-3">
        <SubjectPhoto src={photoOf(c)} alt={c.question} fit className="min-h-[80px] w-full flex-1" />
        <div className={`font-display font-bold leading-none tracking-[-0.06em] ${photoOf(c) ? "text-[clamp(60px,15vw,100px)]" : "text-[clamp(72px,19vw,120px)]"}`}>
          <DigitRoller text={String(Math.abs(year))} />
          {year < 0 && <span className="ml-2 text-[0.3em] text-white/50">BC</span>}
        </div>
      </div>
      <Timeline min={c.min} max={c.max} year={year} onChange={setYear} accent={accent} />
      {/* Submit shares the row of the year arrows: the photo gets that height. */}
      <div className="pointer-events-none relative z-10 -mt-[52px] flex justify-end [&>*]:pointer-events-auto">
        <SubmitButton onClick={() => onSubmit({ year })} disabled={busy} label={t.play.submit} className="!h-16 !w-16" />
      </div>
    </div>
  );
}

export function Result({ outcome, accent }: ResultProps<WhenChallenge, WhenAnswer, WhenDetail>) {
  const c = outcome.challenge;
  const actual = outcome.detail.actual;
  const guess = outcome.answer.year;
  const buckets = outcome.community?.buckets ?? null;
  const median = outcome.community?.extra?.median as number | null | undefined;
  const pos = (y: number) => ((y - c.min) / (c.max - c.min)) * WHEN_BUCKETS;
  const diff = outcome.detail.diff;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        {photoOf(c) && <SubjectPhoto src={photoOf(c)} alt={c.question} className="h-[72px] w-[56px] shrink-0 !rounded-xl" />}
        <p className="text-[15px] leading-snug text-white/70">{c.question}</p>
      </div>
      <div className="relative h-[70px] rounded-2xl bg-white/[0.04]">
        {[{ y: actual, color: "#fff", label: String(actual) }, { y: guess, color: accent, label: t.play.you }].map((m, i) => (
          <motion.div key={i} className="absolute top-2 flex -translate-x-1/2 flex-col items-center" style={{ left: `${(100 * (m.y - c.min)) / (c.max - c.min)}%` }} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.2 }}>
            <span className="rounded-full px-2 py-0.5 text-[12px] font-bold" style={{ background: m.color, color: "#111" }}>{m.label}</span>
            <span className="mt-1 h-7 w-[3px] rounded-full" style={{ background: m.color }} />
          </motion.div>
        ))}
        <span className="absolute bottom-1.5 left-3 text-[11px] text-white/40 tnum">{c.min}</span>
        <span className="absolute bottom-1.5 right-3 text-[11px] text-white/40 tnum">{c.max}</span>
      </div>
      <StatRow
        stats={[
          { label: t.play.actual, value: actual, color: "#fff" },
          { label: "your guess", value: guess, color: accent },
          { label: diff === 0 ? "exact" : diff > 0 ? "too late by" : "too early by", value: diff === 0 ? "✓" : `${Math.abs(diff)} y` },
          ...(median != null ? [{ label: "median", value: Math.round(median) }] : []),
        ]}
      />
      {buckets && (
        <Histogram
          values={Array.from({ length: WHEN_BUCKETS }, (_, i) => buckets[`y:${i}`] ?? 0)}
          accent="rgba(255,255,255,0.3)"
          markers={[{ at: pos(actual) + 0.5, color: "#fff", label: String(actual) }, { at: pos(guess) + 0.5, color: accent, label: t.play.you }]}
          labels={[String(c.min), String(c.max)]}
          height={56}
        />
      )}
    </div>
  );
}

export function Mini({ outcome, accent }: ResultProps<WhenChallenge, WhenAnswer, WhenDetail>) {
  // The real year, and how far off the guess was.
  const off = Math.abs(outcome.detail.diff);
  const fmt = (y: number) => (y < 0 ? `${-y} BC` : String(y));
  return <MiniNumber value={fmt(outcome.detail.actual)} color={accent} sub={off === 0 ? "spot on" : `${off} yr${off === 1 ? "" : "s"} off`} subColor={off === 0 ? "#4ade80" : undefined} />;
}
