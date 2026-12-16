"use client";

import { motion } from "motion/react";
import { useMemo, useRef, useState } from "react";
import { Question } from "@/components/knowledge/Question";
import { SubmitButton } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { compact, formatNumber } from "@/lib/format";
import { t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import { COVER_BINS, potentialRange, rangePos, type RangeAnswer, type RangeChallenge, type RangeDetail } from "./core";

/** 0..1 → value on the challenge's scale, rounded to its precision or 3 significant digits. */
function valueAt(c: RangeChallenge, p: number) {
  const v = c.scale === "log" ? c.min * (c.max / c.min) ** p : c.min + (c.max - c.min) * p;
  const sigStep = 10 ** Math.max(Math.log10(c.precision), Math.floor(Math.log10(Math.abs(v) || 1)) - 2);
  return Math.round(v / sigStep) * sigStep;
}
const show = (v: number, unit: string) => `${Math.abs(v) >= 10000 ? compact(v) : formatNumber(v)}${unit === "%" ? "%" : ""}`;

function Ticks({ c }: { c: RangeChallenge }) {
  const ticks = useMemo(() => {
    const out: { at: number; label: string }[] = [];
    if (c.scale === "log") {
      for (let e = Math.floor(Math.log10(c.min)); e <= Math.ceil(Math.log10(c.max)); e++)
        for (const m of [1, 3]) {
          const v = m * 10 ** e;
          const at = rangePos(c, v);
          if (at >= -0.001 && at <= 1.001) out.push({ at, label: compact(v) });
        }
    } else {
      for (let i = 0; i <= 5; i++) out.push({ at: i / 5, label: show(c.min + ((c.max - c.min) * i) / 5, c.unit) });
    }
    return out;
  }, [c]);
  return (
    <>
      {ticks.map((tk, i) => (
        <span key={i} className="absolute top-full mt-2 -translate-x-1/2 text-[11px] font-semibold text-white/40 tnum" style={{ left: `${tk.at * 100}%` }}>
          {tk.label}
        </span>
      ))}
    </>
  );
}

const MIN_W = 0.01;

export function Play({ challenge: c, accent, onSubmit, busy }: PlayProps<RangeChallenge, RangeAnswer>) {
  const [lo, setLo] = useState(0.3);
  const [hi, setHi] = useState(0.7);
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ what: "lo" | "hi" | "mid"; x0: number; lo0: number; hi0: number } | null>(null);
  const at = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
  };
  const onDown = (e: React.PointerEvent) => {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const p = at(e);
    // Grab the nearest handle, or the band itself when the pointer is inside it.
    const what = p > lo + 0.03 && p < hi - 0.03 ? "mid" : Math.abs(p - lo) < Math.abs(p - hi) ? "lo" : "hi";
    drag.current = { what, x0: p, lo0: lo, hi0: hi };
    if (what === "lo") setLo(Math.min(p, hi - MIN_W));
    if (what === "hi") setHi(Math.max(p, lo + MIN_W));
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = at(e);
    if (d.what === "lo") setLo(Math.min(p, hi - MIN_W));
    else if (d.what === "hi") setHi(Math.max(p, lo + MIN_W));
    else {
      const w = d.hi0 - d.lo0;
      const nlo = Math.min(1 - w, Math.max(0, d.lo0 + p - d.x0));
      setLo(nlo);
      setHi(nlo + w);
    }
  };
  const vlo = valueAt(c, lo), vhi = valueAt(c, hi);
  const pot = potentialRange(hi - lo);
  return (
    <div className="absolute inset-0 flex flex-col px-6 pb-6 pt-16 game-surface sm:px-10 sm:pb-8">
      <Question kicker={c.topic} text={c.question} accent={accent} />
      <div className="flex flex-1 flex-col justify-center">
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="text-[12px] font-semibold uppercase tracking-[0.08em] text-white/40">from</div>
            <div className="font-display text-[clamp(28px,8vw,44px)] font-bold leading-none tracking-[-0.04em] tnum">{show(vlo, c.unit)}</div>
          </div>
          <div className="text-right">
            <div className="text-[12px] font-semibold uppercase tracking-[0.08em] text-white/40">to</div>
            <div className="font-display text-[clamp(28px,8vw,44px)] font-bold leading-none tracking-[-0.04em] tnum">{show(vhi, c.unit)}</div>
          </div>
        </div>
        <div className="mt-1 text-[13px] text-white/45">{c.unit !== "%" && c.unit}</div>
        <div
          ref={ref}
          className="relative mt-8 h-14 cursor-pointer touch-none"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          role="group"
          aria-label="Range"
        >
          <div className="absolute inset-x-0 top-1/2 h-[10px] -translate-y-1/2 rounded-full bg-white/10" />
          <div className="absolute top-1/2 h-[26px] -translate-y-1/2 rounded-full" style={{ left: `${lo * 100}%`, width: `${(hi - lo) * 100}%`, background: `linear-gradient(90deg, ${accent}aa, ${accent})`, boxShadow: `0 0 24px -4px ${accent}` }} />
          {[lo, hi].map((p, i) => (
            <span key={i} className="absolute top-1/2 h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_6px_16px_rgba(0,0,0,.4)]" style={{ left: `${p * 100}%` }}>
              <span className="absolute inset-[13px] rounded-full" style={{ background: accent }} />
            </span>
          ))}
          <Ticks c={c} />
        </div>
      </div>
      <div className="mt-10 flex items-center justify-between gap-4">
        <div>
          <div className="text-[12px] font-semibold uppercase tracking-[0.08em] text-white/40">if it's inside</div>
          <motion.div key={Math.round(pot * 4)} className="font-display text-[30px] font-bold leading-none tracking-[-0.03em] tnum" style={{ color: accent }} initial={{ scale: 0.92 }} animate={{ scale: 1 }}>
            {pot.toFixed(2)} <span className="text-[16px] text-white/40">pts</span>
          </motion.div>
        </div>
        <SubmitButton onClick={() => onSubmit({ lo: vlo, hi: vhi })} disabled={busy} label={t.play.submit} className="!h-16 !w-16" />
      </div>
    </div>
  );
}

export function Result({ outcome, accent }: ResultProps<RangeChallenge, RangeAnswer, RangeDetail>) {
  const c = outcome.challenge;
  const a = outcome.answer;
  const actual = outcome.detail.actual;
  const buckets = outcome.community?.buckets ?? null;
  const hitRate = outcome.community?.avg?.hit;
  const avgW = outcome.community?.avg?.w;
  const cov = Array.from({ length: COVER_BINS }, (_, i) => buckets?.[`c:${i}`] ?? 0);
  const maxCov = Math.max(1, ...cov);
  const x = rangePos(c, actual);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[15px] leading-snug text-white/70">{c.question}</p>
      <div className="relative mt-6 h-16">
        {buckets && (
          <div className="absolute inset-x-0 top-0 flex h-4 gap-[2px]" aria-label="How often each value was covered by other players' ranges">
            {cov.map((v, i) => (
              <motion.span key={i} className="flex-1 rounded-[3px]" style={{ background: accent }} initial={{ opacity: 0 }} animate={{ opacity: 0.08 + 0.8 * (v / maxCov) }} transition={{ delay: 0.2 + i * 0.015 }} />
            ))}
          </div>
        )}
        <div className="absolute inset-x-0 top-[34px] h-[8px] rounded-full bg-white/10" />
        <motion.div className="absolute top-[29px] h-[18px] rounded-full" style={{ left: `${rangePos(c, a.lo) * 100}%`, width: `${(rangePos(c, a.hi) - rangePos(c, a.lo)) * 100}%`, background: accent, opacity: 0.85 }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.4 }} />
        <motion.div className="absolute top-[18px] flex -translate-x-1/2 flex-col items-center" style={{ left: `${x * 100}%` }} initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.6, type: "spring", stiffness: 300, damping: 18 }}>
          <span className="h-10 w-[4px] rounded-full bg-white shadow-[0_0_14px_white]" />
        </motion.div>
        <Ticks c={c} />
      </div>
      <div className="mt-4">
        <StatRow
          stats={[
            { label: t.play.actual, value: show(actual, c.unit), color: "#fff" },
            { label: "your range", value: `${show(a.lo, c.unit)}–${show(a.hi, c.unit)}`, color: accent },
            ...(hitRate !== undefined ? [{ label: "players right", value: `${Math.round(hitRate * 100)}%` }] : []),
          ]}
        />
        {avgW !== undefined && <p className="mt-2 text-[13px] text-white/45">Average range width: {Math.round(avgW * 100)}% of the scale. Shaded strip: how often each value was inside other players' ranges.</p>}
      </div>
    </div>
  );
}

export function Mini({ outcome, accent }: ResultProps<RangeChallenge, RangeAnswer, RangeDetail>) {
  const c = outcome.challenge;
  const lo = rangePos(c, outcome.answer.lo), hi = rangePos(c, outcome.answer.hi), x = rangePos(c, outcome.detail.actual);
  return (
    <div className="absolute inset-x-3 top-1/2 h-6 -translate-y-1/2">
      <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/15" />
      <div className="absolute top-1/2 h-3 -translate-y-1/2 rounded-full" style={{ left: `${lo * 100}%`, width: `${(hi - lo) * 100}%`, background: accent }} />
      <div className="absolute top-0 h-6 w-[3px] rounded-full bg-white" style={{ left: `${x * 100}%` }} />
    </div>
  );
}
