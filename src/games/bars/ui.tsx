"use client";

import { photoOf } from "@/components/knowledge/Lightbox";
import { Lock } from "lucide-react";
import { motion } from "motion/react";
import { useRef, useState } from "react";
import { Question } from "@/components/knowledge/Question";
import { SubmitButton } from "@/components/shell/Paused";
import { Legend } from "@/components/results/Stats";
import { compact, formatNumber } from "@/lib/format";
import { t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import type { BarsAnswer, BarsChallenge, BarsDetail } from "./core";

const fmt = (v: number, unit: string) => (unit === "%" ? `${v.toFixed(1)}%` : Math.abs(v) >= 10000 ? compact(v) : formatNumber(v));

function AxisLines({ max, unit }: { max: number; unit: string }) {
  return (
    <div className="pointer-events-none absolute inset-0">
      {[0, 0.25, 0.5, 0.75, 1].map((f) => (
        <div key={f} className="absolute inset-x-0 border-t border-white/[0.07]" style={{ bottom: `${f * 100}%` }}>
          <span className="absolute -top-2 left-0 -translate-x-[calc(100%+6px)] text-[11px] text-white/40 tnum">{fmt(max * f, unit)}</span>
        </div>
      ))}
    </div>
  );
}

/** Redistributes shares so they keep summing to 100 when one bar changes. */
function rebalance(values: number[], i: number, v: number): number[] {
  const next = [...values];
  const clamped = Math.max(0, Math.min(100, v));
  const restOld = 100 - (values[i] as number);
  const restNew = 100 - clamped;
  next[i] = clamped;
  for (let k = 0; k < next.length; k++) {
    if (k === i) continue;
    next[k] = restOld > 0 ? ((values[k] as number) * restNew) / restOld : restNew / (next.length - 1);
  }
  return next.map((x) => Math.round(x * 10) / 10);
}

export function Play({ challenge: c, accent, onSubmit, busy }: PlayProps<BarsChallenge, BarsAnswer>) {
  const shares = c.mode === "shares";
  const [values, setValues] = useState<number[]>(() => c.bars.map((_, i) => (c.anchor?.index === i ? c.anchor.value : shares ? 100 / c.bars.length : c.axisMax * 0.3)));
  const [active, setActive] = useState<number | null>(null);
  const area = useRef<HTMLDivElement>(null);
  const set = (i: number, e: React.PointerEvent) => {
    if (c.anchor?.index === i) return;
    const r = area.current!.getBoundingClientRect();
    const v = Math.max(0, Math.min(1, (r.bottom - e.clientY) / r.height)) * c.axisMax;
    setValues((prev) => (shares ? rebalance(prev, i, v) : prev.map((x, k) => (k === i ? v : x))));
  };
  const sum = values.reduce((a, b) => a + b, 0);
  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-8 sm:pb-8">
      <Question kicker={shares ? "split 100%" : c.unit} text={c.title} accent={accent} size="sm" photo={photoOf(c)} />
      <p className="mt-1 text-[13px] text-white/45">{c.subtitle}</p>
      <div className="relative mb-12 ml-12 mt-5 min-h-0 flex-1" ref={area}>
        <AxisLines max={c.axisMax} unit={c.unit} />
        <div className="absolute inset-0 flex items-end gap-2 sm:gap-3">
          {c.bars.map((b, i) => {
            const anchor = c.anchor?.index === i;
            const h = ((values[i] as number) / c.axisMax) * 100;
            return (
              <div
                key={b.name}
                className={`relative flex h-full flex-1 touch-none flex-col justify-end ${anchor ? "" : "cursor-ns-resize"}`}
                onPointerDown={(e) => {
                  if (anchor) return;
                  (e.currentTarget as Element).setPointerCapture(e.pointerId);
                  setActive(i);
                  set(i, e);
                }}
                onPointerMove={(e) => active === i && set(i, e)}
                onPointerUp={() => setActive(null)}
                onPointerCancel={() => setActive(null)}
                role="slider"
                aria-label={b.name}
                aria-valuenow={Math.round(values[i] as number)}
                aria-valuemin={0}
                aria-valuemax={c.axisMax}
                tabIndex={anchor ? -1 : 0}
                onKeyDown={(e) => {
                  const step = c.axisMax / (e.shiftKey ? 20 : 100);
                  const d = e.key === "ArrowUp" ? step : e.key === "ArrowDown" ? -step : 0;
                  if (!d || anchor) return;
                  e.preventDefault();
                  setValues((prev) => (shares ? rebalance(prev, i, (prev[i] as number) + d) : prev.map((x, k) => (k === i ? Math.max(0, Math.min(c.axisMax, x + d)) : x))));
                }}
              >
                <motion.div
                  className="relative w-full rounded-t-[12px]"
                  style={{ background: anchor ? `repeating-linear-gradient(135deg, ${b.color}, ${b.color} 6px, ${b.color}cc 6px, ${b.color}cc 12px)` : b.color, height: `${h}%`, minHeight: 4 }}
                  animate={{ scaleX: active === i ? 1.06 : 1, filter: active === i ? "brightness(1.15)" : "brightness(1)" }}
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                >
                  <span className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap font-display text-[14px] font-bold tnum">{fmt(values[i] as number, c.unit)}</span>
                  {!anchor && <span className="absolute left-1/2 top-1.5 h-1 w-7 -translate-x-1/2 rounded-full bg-black/35" />}
                  {anchor && <Lock size={14} className="absolute left-1/2 top-2 -translate-x-1/2 text-black/60" />}
                </motion.div>
                <span className="absolute -bottom-10 left-1/2 w-[120%] -translate-x-1/2 text-center text-[12px] font-semibold leading-tight text-white/70">{b.name}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-[13px] text-white/45">{shares ? `Total ${sum.toFixed(0)}%` : c.anchor ? `${c.bars[c.anchor.index]?.name} is given` : ""}</span>
        <SubmitButton onClick={() => onSubmit({ values: values.map((v) => Math.round(v * 100) / 100) })} disabled={busy} label={t.play.submit} className="!h-16 !w-16" />
      </div>
    </div>
  );
}

export function Result({ outcome, accent }: ResultProps<BarsChallenge, BarsAnswer, BarsDetail>) {
  const c = outcome.challenge;
  const actual = outcome.detail.actual;
  const guess = outcome.answer.values;
  const avg = outcome.community?.avg;
  const max = Math.max(c.axisMax, ...guess);
  return (
    <div className="flex flex-col gap-3">
      <div className="text-[14px] font-semibold text-white/70">{c.title}</div>
      <div className="relative ml-12 h-[190px]">
        <AxisLines max={max} unit={c.unit} />
        <div className="absolute inset-0 flex items-end gap-2 sm:gap-3">
          {c.bars.map((b, i) => {
            const a = ((actual[i] as number) / max) * 100;
            const g = ((guess[i] as number) / max) * 100;
            const cm = avg?.[`v:${i}`] !== undefined ? (avg[`v:${i}`] as number) * (c.axisMax / max) * 100 : null;
            return (
              <div key={b.name} className="relative h-full flex-1">
                <motion.div className="absolute inset-x-0 bottom-0 rounded-t-[10px]" style={{ background: b.color, height: `${a}%`, transformOrigin: "bottom" }} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: 0.2 + i * 0.08, type: "spring", stiffness: 160, damping: 22 }} />
                <motion.div className="absolute inset-x-[-3px] bottom-0 rounded-t-[12px] border-2 border-dashed" style={{ borderColor: accent, height: `${g}%` }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }} />
                {cm !== null && <motion.div className="absolute inset-x-[-6px] h-[3px] rounded-full bg-white" style={{ bottom: `${cm}%` }} initial={{ opacity: 0 }} animate={{ opacity: 0.85 }} transition={{ delay: 1.1 }} />}
                <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[12px] font-bold tnum" style={{ bottom: `calc(${Math.max(a, g)}% + 6px)` }}>{fmt(actual[i] as number, c.unit)}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="ml-12 flex gap-2 sm:gap-3">
        {c.bars.map((b) => (
          <span key={b.name} className="flex-1 truncate text-center text-[11px] font-semibold text-white/60">{b.name}</span>
        ))}
      </div>
      <Legend items={[{ label: "actual", color: "#fff" }, { label: "your bars", color: accent, dashed: true }, ...(avg ? [{ label: "players' average", color: "#fff" }] : [])]} />
    </div>
  );
}

export function Mini({ outcome }: ResultProps<BarsChallenge, BarsAnswer, BarsDetail>) {
  const c = outcome.challenge;
  const m = Math.max(...outcome.detail.actual);
  return (
    <div className="absolute inset-3 flex items-end gap-1.5">
      {c.bars.map((b, i) => (
        <div key={b.name} className="flex-1 rounded-t-md" style={{ height: `${(100 * (outcome.detail.actual[i] as number)) / m}%`, background: b.color }} />
      ))}
    </div>
  );
}
