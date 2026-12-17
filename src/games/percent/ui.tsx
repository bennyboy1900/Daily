"use client";

import { photoOf } from "@/components/knowledge/Lightbox";
import { Minus, Plus } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useCallback, useRef, useState } from "react";
import { Question } from "@/components/knowledge/Question";
import { SubmitButton } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { Histogram } from "@/components/ui/Histogram";
import { t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import { PERCENT_BUCKETS, type PercentAnswer, type PercentChallenge, type PercentDetail } from "./core";

const W = 320, H = 190, CX = 160, CY = 168, R = 132;
/** 0..100 → point on the upper half circle (left to right). */
const pt = (p: number, r = R) => {
  const a = Math.PI * (1 - p / 100);
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)] as const;
};
const arc = (from: number, to: number, r = R) => {
  const [x1, y1] = pt(from, r), [x2, y2] = pt(to, r);
  return `M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`;
};

function Dial({ value, accent, onChange, markers = [], interactive = true }: { value: number; accent: string; onChange?: (v: number) => void; markers?: { at: number; color: string; label: string }[]; interactive?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState(false);
  const reduce = useReducedMotion();
  const fromEvent = useCallback((e: React.PointerEvent) => {
    const el = ref.current;
    if (!el) return value;
    const r = el.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W - CX;
    const y = CY - ((e.clientY - r.top) / r.height) * H;
    let a = Math.atan2(Math.max(y, -40), x); // radians, 0 = right, π = left
    if (a < 0) a = x < 0 ? Math.PI : 0;
    return Math.round((1 - a / Math.PI) * 1000) / 10;
  }, [value]);
  const [kx, ky] = pt(value);
  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${W} ${H}`}
      className={`w-full max-w-[420px] touch-none select-none ${interactive ? "cursor-grab" : ""}`}
      onPointerDown={interactive ? (e) => { (e.currentTarget as Element).setPointerCapture(e.pointerId); setDrag(true); onChange?.(fromEvent(e)); } : undefined}
      onPointerMove={interactive ? (e) => drag && onChange?.(fromEvent(e)) : undefined}
      onPointerUp={() => setDrag(false)}
      onPointerCancel={() => setDrag(false)}
      role={interactive ? "slider" : "img"}
      aria-label="Percentage dial"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      tabIndex={interactive ? 0 : -1}
      onKeyDown={interactive ? (e) => {
        const step = e.shiftKey ? 5 : 0.5;
        if (e.key === "ArrowRight" || e.key === "ArrowUp") onChange?.(Math.min(100, value + step));
        else if (e.key === "ArrowLeft" || e.key === "ArrowDown") onChange?.(Math.max(0, value - step));
        else return;
        e.preventDefault();
      } : undefined}
    >
      {Array.from({ length: 21 }, (_, i) => {
        const [x1, y1] = pt(i * 5, R + 14), [x2, y2] = pt(i * 5, R + (i % 2 ? 19 : 24));
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="white" strokeOpacity={i % 2 ? 0.2 : 0.45} strokeWidth={1.5} strokeLinecap="round" />;
      })}
      <path d={arc(0, 100)} stroke="rgba(255,255,255,0.1)" strokeWidth={22} fill="none" strokeLinecap="round" />
      <motion.path
        d={arc(0, Math.max(0.01, value))}
        stroke={accent}
        strokeWidth={22}
        fill="none"
        strokeLinecap="round"
        initial={false}
        animate={{ d: arc(0, Math.max(0.01, value)) }}
        transition={drag || reduce ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 30 }}
      />
      {markers.map((m) => {
        const [x1, y1] = pt(m.at, R - 20), [x2, y2] = pt(m.at, R + 20);
        return <motion.line key={m.label} x1={x1} y1={y1} x2={x2} y2={y2} stroke={m.color} strokeWidth={4} strokeLinecap="round" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} />;
      })}
      {interactive && <circle cx={kx} cy={ky} r={drag ? 19 : 17} fill="#fff" style={{ filter: "drop-shadow(0 4px 10px rgba(0,0,0,.4))", transition: "r 120ms" }} />}
    </svg>
  );
}

export function Play({ challenge: c, accent, onSubmit, busy }: PlayProps<PercentChallenge, PercentAnswer>) {
  const [v, setV] = useState(50);
  const nudge = (d: number) => setV((x) => Math.round(Math.min(100, Math.max(0, x + d)) * 10) / 10);
  return (
    <div className="absolute inset-0 flex flex-col px-6 pb-6 pt-16 game-surface sm:px-10 sm:pb-8">
      <Question kicker={[c.region, c.year].filter(Boolean).join(" · ")} text={c.question} accent={accent} photo={photoOf(c)} />
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
       <div className="relative flex w-full flex-col items-center">
        <Dial value={v} accent={accent} onChange={setV} />
        <div className="pointer-events-none absolute bottom-[6%] font-display text-[clamp(54px,14vw,84px)] font-bold leading-none tracking-[-0.06em] tnum">
          {v.toFixed(1)}<span className="text-[0.45em] text-white/45">%</span>
        </div>
       </div>
      </div>
      <div className="mt-4 flex items-center justify-between">
        <div className="flex gap-2">
          <button className="icon-btn !bg-white/[0.08]" onClick={() => nudge(-0.5)} aria-label="Less"><Minus size={20} /></button>
          <button className="icon-btn !bg-white/[0.08]" onClick={() => nudge(0.5)} aria-label="More"><Plus size={20} /></button>
        </div>
        <SubmitButton onClick={() => onSubmit({ value: v })} disabled={busy} label={t.play.submit} className="!h-16 !w-16" />
      </div>
    </div>
  );
}

export function Result({ outcome, accent }: ResultProps<PercentChallenge, PercentAnswer, PercentDetail>) {
  const actual = outcome.detail.actual;
  const guess = outcome.answer.value;
  const avg = outcome.community?.avg?.g;
  const median = outcome.community?.extra?.median as number | null | undefined;
  const buckets = outcome.community?.buckets ?? null;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[15px] leading-snug text-white/70">{outcome.challenge.question}</p>
      <div className="relative flex justify-center">
        <Dial value={actual} accent="#fff" interactive={false} markers={[{ at: guess, color: accent, label: "you" }, ...(avg !== undefined ? [{ at: avg, color: "rgba(255,255,255,0.4)", label: "avg" }] : [])]} />
        <div className="absolute bottom-[4%] font-display text-[52px] font-bold leading-none tracking-[-0.05em] tnum">{actual.toFixed(1)}%</div>
      </div>
      <StatRow
        stats={[
          { label: "your guess", value: `${guess.toFixed(1)}%`, color: accent },
          { label: "off by", value: `${Math.abs(outcome.detail.diff).toFixed(1)} pp` },
          ...(median != null ? [{ label: "median", value: `${median.toFixed(1)}%` }] : avg !== undefined ? [{ label: t.play.average, value: `${avg.toFixed(1)}%` }] : []),
        ]}
      />
      {buckets && (
        <Histogram
          values={Array.from({ length: PERCENT_BUCKETS }, (_, i) => buckets[`p:${i}`] ?? 0)}
          accent="rgba(255,255,255,0.3)"
          markers={[{ at: (actual / 100) * PERCENT_BUCKETS, color: "#fff", label: "actual" }, { at: (guess / 100) * PERCENT_BUCKETS, color: accent, label: t.play.you }]}
          labels={["0%", "100%"]}
          height={60}
        />
      )}
    </div>
  );
}

export function Mini({ outcome, accent }: ResultProps<PercentChallenge, PercentAnswer, PercentDetail>) {
  return (
    <div className="absolute inset-0 flex items-end justify-center p-3">
      <Dial value={outcome.detail.actual} accent={accent} interactive={false} />
    </div>
  );
}
