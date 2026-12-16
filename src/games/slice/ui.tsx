"use client";

import { Minus, Plus } from "lucide-react";
import { animate, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Question } from "@/components/knowledge/Question";
import { SubmitButton } from "@/components/shell/Paused";
import { t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import type { SliceAnswer, SliceChallenge, SliceDetail } from "./core";

const S = 260, C = S / 2, R = 112, RI = 64;
const MIN = 0.5;

const polar = (pct: number, r: number) => {
  const a = (pct / 100) * Math.PI * 2 - Math.PI / 2;
  return [C + r * Math.cos(a), C + r * Math.sin(a)] as const;
};
function sector(from: number, to: number, r = R, ri = RI) {
  if (to - from >= 99.999) to = from + 99.999;
  const large = to - from > 50 ? 1 : 0;
  const [x1, y1] = polar(from, r), [x2, y2] = polar(to, r);
  const [x3, y3] = polar(to, ri), [x4, y4] = polar(from, ri);
  return `M${x1} ${y1} A${r} ${r} 0 ${large} 1 ${x2} ${y2} L${x3} ${y3} A${ri} ${ri} 0 ${large} 0 ${x4} ${y4} Z`;
}
const cutsOf = (shares: number[]) => shares.slice(0, -1).reduce<number[]>((acc, s) => [...acc, (acc[acc.length - 1] ?? 0) + s], []);
const sharesOf = (cuts: number[]) => [...cuts, 100].map((c, i) => Math.round((c - (i ? (cuts[i - 1] as number) : 0)) * 10) / 10);

export function Donut({ shares, colors, active, size = S, onHandle, labels = true }: { shares: number[]; colors: string[]; active?: number | null; size?: number; onHandle?: (k: number, e: React.PointerEvent) => void; labels?: boolean }) {
  const cuts = cutsOf(shares);
  let acc = 0;
  return (
    <svg viewBox={`0 0 ${S} ${S}`} width={size} height={size} className="max-w-full touch-none select-none">
      {shares.map((s, i) => {
        const from = acc;
        acc += s;
        const mid = from + s / 2;
        const [lx, ly] = polar(mid, (R + RI) / 2);
        return (
          <g key={i}>
            <path d={sector(from, from + Math.max(0.01, s), active === i ? R + 6 : R)} fill={colors[i]} stroke="#141414" strokeWidth={2} />
            {labels && s >= 6 && (
              <text x={lx} y={ly + 4} textAnchor="middle" fontSize={12} fontWeight={700} fill="#111" className="tnum">
                {Math.round(s)}%
              </text>
            )}
          </g>
        );
      })}
      {onHandle &&
        cuts.map((c, k) => {
          const [x, y] = polar(c, R + 4);
          return (
            <circle
              key={k}
              cx={x}
              cy={y}
              r={13}
              fill="#fff"
              stroke="#141414"
              strokeWidth={3}
              style={{ cursor: "grab", filter: "drop-shadow(0 3px 6px rgba(0,0,0,.45))" }}
              onPointerDown={(e) => {
                (e.currentTarget as Element).setPointerCapture(e.pointerId);
                onHandle(k, e);
              }}
              onPointerMove={(e) => e.buttons && onHandle(k, e)}
              role="slider"
              aria-label={`Boundary ${k + 1}`}
              aria-valuenow={Math.round(c)}
            />
          );
        })}
    </svg>
  );
}

export function Play({ challenge: c, accent, onSubmit, busy }: PlayProps<SliceChallenge, SliceAnswer>) {
  const n = c.categories.length;
  const [cuts, setCuts] = useState<number[]>(() => Array.from({ length: n - 1 }, (_, i) => ((i + 1) * 100) / n));
  const [active, setActive] = useState<number | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const shares = sharesOf(cuts);
  const colors = c.categories.map((x) => x.color);

  const moveCut = (k: number, pct: number) =>
    setCuts((prev) => {
      const lo = (k ? (prev[k - 1] as number) : 0) + MIN;
      const hi = (k < prev.length - 1 ? (prev[k + 1] as number) : 100) - MIN;
      const next = [...prev];
      next[k] = Math.round(Math.min(hi, Math.max(lo, pct)) * 10) / 10;
      return next;
    });
  const onHandle = (k: number, e: React.PointerEvent) => {
    const svg = (e.currentTarget as SVGElement).ownerSVGElement!;
    const r = svg.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * S - C;
    const y = ((e.clientY - r.top) / r.height) * S - C;
    let a = Math.atan2(y, x) + Math.PI / 2;
    if (a < 0) a += Math.PI * 2;
    let pct = (a / (Math.PI * 2)) * 100;
    // Avoid wrapping across 0/100: keep the handle on its side of the circle.
    const cur = cuts[k] as number;
    if (pct - cur > 50) pct -= 100;
    if (cur - pct > 50) pct += 100;
    setActive(k);
    moveCut(k, pct);
  };
  // +/− change a category against its right neighbour (the last one against its left).
  const bump = (i: number, d: number) => {
    if (i < n - 1) moveCut(i, (cuts[i] as number) + d);
    else moveCut(n - 2, (cuts[n - 2] as number) - d);
  };

  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-8 sm:pb-8" onPointerUp={() => setActive(null)}>
      <Question kicker={c.title} text={c.subtitle} accent={accent} size="sm" />
      <div ref={wrap} className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 sm:flex-row sm:gap-6">
        <div className="w-[min(72vw,300px)] shrink-0">
          <Donut shares={shares} colors={colors} active={active} size={300} onHandle={onHandle} />
        </div>
        <div className="grid w-full max-w-[300px] gap-1.5">
          {c.categories.map((cat, i) => (
            <div key={cat.name} className="flex items-center gap-2 rounded-xl bg-white/[0.05] px-2 py-1.5">
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: cat.color }} />
              <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{cat.name}</span>
              <button className="grid h-8 w-8 place-items-center rounded-lg bg-white/[0.08]" onClick={() => bump(i, -1)} aria-label={`Less ${cat.name}`}><Minus size={14} /></button>
              <span className="w-11 text-right font-display text-[15px] font-bold tnum">{shares[i]?.toFixed(0)}%</span>
              <button className="grid h-8 w-8 place-items-center rounded-lg bg-white/[0.08]" onClick={() => bump(i, 1)} aria-label={`More ${cat.name}`}><Plus size={14} /></button>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <span className="text-[13px] text-white/45">Total {c.totalLabel}</span>
        <SubmitButton onClick={() => onSubmit({ shares })} disabled={busy} label={t.play.submit} className="!h-16 !w-16" />
      </div>
    </div>
  );
}

/** Animates the donut from your split to the real one. */
function Morph({ from, to, colors }: { from: number[]; to: number[]; colors: string[] }) {
  const [cur, setCur] = useState(from);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return setCur(to);
    const ctl = animate(0, 1, { delay: 0.4, duration: 1.1, ease: [0.65, 0, 0.35, 1], onUpdate: (p) => setCur(from.map((f, i) => f + ((to[i] as number) - f) * p)) });
    return () => ctl.stop();
  }, [from, to, reduce]);
  return <Donut shares={cur} colors={colors} size={190} />;
}

export function Result({ outcome, accent }: ResultProps<SliceChallenge, SliceAnswer, SliceDetail>) {
  const c = outcome.challenge;
  const colors = c.categories.map((x) => x.color);
  const avg = outcome.community?.avg;
  const community = avg && c.categories.every((_, i) => avg[`sh:${i}`] !== undefined) ? c.categories.map((_, i) => avg[`sh:${i}`] as number) : null;
  return (
    <div className="flex flex-col gap-3">
      <div className="text-[14px] font-semibold text-white/70">{c.subtitle}</div>
      <div className="flex flex-wrap items-center gap-4">
        <Morph from={outcome.answer.shares} to={outcome.detail.actual} colors={colors} />
        <div className="grid min-w-[200px] flex-1 gap-1 text-[13px]">
          <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-white/40">
            <span />
            <span className="text-right">actual</span>
            <span className="text-right" style={{ color: accent }}>you</span>
            <span className="text-right">{community ? "players" : ""}</span>
          </div>
          {c.categories.map((cat, i) => (
            <motion.div key={cat.name} className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-3" initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 + i * 0.06 }}>
              <span className="flex min-w-0 items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: cat.color }} /><span className="truncate">{cat.name}</span></span>
              <span className="text-right font-bold tnum">{outcome.detail.actual[i]?.toFixed(1)}%</span>
              <span className="text-right tnum text-white/70">{outcome.answer.shares[i]?.toFixed(1)}%</span>
              <span className="text-right tnum text-white/45">{community ? `${community[i]?.toFixed(1)}%` : ""}</span>
            </motion.div>
          ))}
        </div>
      </div>
      {community && (
        <div className="mt-1 space-y-1.5">
          {[{ label: "actual", s: outcome.detail.actual }, { label: "you", s: outcome.answer.shares }, { label: "players", s: community }].map((row) => (
            <div key={row.label} className="flex items-center gap-2">
              <span className="w-12 text-[11px] font-semibold uppercase text-white/40">{row.label}</span>
              <div className="flex h-3 flex-1 overflow-hidden rounded-full">
                {row.s.map((v, i) => (
                  <motion.span key={i} style={{ background: colors[i], width: `${v}%` }} initial={{ width: 0 }} animate={{ width: `${v}%` }} transition={{ delay: 0.8, duration: 0.6 }} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="text-[13px] text-white/45">Off by {outcome.detail.error.toFixed(1)} percentage points in total (half the sum of all differences).</p>
    </div>
  );
}

export function Mini({ outcome }: ResultProps<SliceChallenge, SliceAnswer, SliceDetail>) {
  return (
    <div className="absolute inset-0 grid place-items-center p-2">
      <Donut shares={outcome.detail.actual} colors={outcome.challenge.categories.map((c) => c.color)} size={110} labels={false} />
    </div>
  );
}
