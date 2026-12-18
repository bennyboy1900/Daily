"use client";

import { photoOf } from "@/components/knowledge/Lightbox";
import { RotateCcw } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useRef, useState } from "react";
import { Question } from "@/components/knowledge/Question";
import { SubmitButton } from "@/components/shell/Paused";
import { Legend, StatRow } from "@/components/results/Stats";
import { compact, formatNumber } from "@/lib/format";
import { useSize } from "@/lib/hooks/useSize";
import { t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import type { TrendAnswer, TrendChallenge, TrendDetail } from "./core";

const W0 = 600, H0 = 360, PAD = { l: 48, r: 14, t: 14, b: 30 };

function scales(c: TrendChallenge, W = W0, H = H0) {
  const x0 = c.known[0]![0], x1 = c.xs[c.xs.length - 1] ?? c.known[c.known.length - 1]![0];
  const sx = (x: number) => PAD.l + ((x - x0) / Math.max(1, x1 - x0)) * (W - PAD.l - PAD.r);
  const sy = (y: number) => PAD.t + (1 - (y - c.yMin) / (c.yMax - c.yMin)) * (H - PAD.t - PAD.b);
  const iy = (py: number) => c.yMin + (1 - (py - PAD.t) / (H - PAD.t - PAD.b)) * (c.yMax - c.yMin);
  const ix = (px: number) => x0 + ((px - PAD.l) / (W - PAD.l - PAD.r)) * (x1 - x0);
  return { sx, sy, iy, ix, x0, x1, W, H };
}

const path = (pts: [number, number][]) => pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
const fmt = (v: number) => (Math.abs(v) >= 10000 ? compact(v) : formatNumber(v));
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** Years stay years; monthly points (year + month / 12) read as "Mar 2020". */
export const xLabel = (x: number) => {
  const y = Math.floor(x + 1e-6);
  const m = Math.round((x - y) * 12);
  return m === 0 && Number.isInteger(x) ? String(x) : `${MON[m] ?? "Jan"} ${y}`;
};
const monthly = (c: TrendChallenge) => [...c.xs, ...c.known.map((p) => p[0])].some((x) => !Number.isInteger(x));

function Axes({ c, W = W0, H = H0 }: { c: TrendChallenge; W?: number; H?: number }) {
  const { sx, sy, x0, x1 } = scales(c, W, H);
  const yt = Array.from({ length: 5 }, (_, i) => c.yMin + ((c.yMax - c.yMin) * i) / 4);
  const span = x1 - x0;
  const xt: number[] = [];
  if (monthly(c) && span <= 4) {
    // Short monthly series (e.g. a game's first year on Steam): ticks every 3 or 6 months, read as "Jan 2026".
    const stepM = span > 1.5 ? 6 : 3;
    for (let m = Math.ceil((x0 * 12 - 1e-6) / stepM) * stepM; m / 12 <= x1 + 1e-6; m += stepM) xt.push(m / 12);
  } else {
    const stepX = span > 40 ? 10 : span > 20 ? 5 : span > 8 ? 2 : 1;
    for (let x = Math.ceil(x0 / stepX) * stepX; x <= x1; x += stepX) xt.push(x);
  }
  return (
    <g>
      {yt.map((y) => (
        <g key={y}>
          <line x1={PAD.l} x2={W - PAD.r} y1={sy(y)} y2={sy(y)} stroke="white" strokeOpacity={0.07} />
          <text x={PAD.l - 8} y={sy(y) + 4} textAnchor="end" fontSize={12} fill="white" fillOpacity={0.4} className="tnum">{fmt(y)}</text>
        </g>
      ))}
      {xt.map((x) => (
        <text key={x} x={sx(x)} y={H - 8} textAnchor="middle" fontSize={12} fill="white" fillOpacity={0.4} className="tnum">{xLabel(x)}</text>
      ))}
    </g>
  );
}

export function Play({ challenge: c, accent, onSubmit, busy }: PlayProps<TrendChallenge, TrendAnswer>) {
  const [box, size] = useSize<HTMLDivElement>();
  const W = Math.max(200, size.width), H = Math.max(160, size.height);
  const { sx, sy, iy, ix } = useMemo(() => scales(c, W, H), [c, W, H]);
  const [ys, setYs] = useState<(number | null)[]>(() => c.xs.map(() => null));
  const svg = useRef<SVGSVGElement>(null);
  const last = useRef<{ i: number; y: number } | null>(null);
  const cutX = c.known[c.known.length - 1]![0];

  const nearest = (year: number) => {
    let bi = 0;
    for (let i = 0; i < c.xs.length; i++) if (Math.abs((c.xs[i] as number) - year) < Math.abs((c.xs[bi] as number) - year)) bi = i;
    return bi;
  };
  const drawing = useRef(false);
  const draw = (e: { clientX: number; clientY: number }) => {
    const r = svg.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const py = ((e.clientY - r.top) / r.height) * H;
    const year = Math.max(ix(px), c.xs[0] ?? cutX + 1); // a stroke may start on the known line
    const y = Math.min(c.yMax, Math.max(c.yMin, iy(py)));
    const i = nearest(year);
    // Read the previous point now, not inside the updater: React may run queued updaters
    // after later pointer events have already moved last.current (that left gaps).
    const from = last.current;
    setYs((prev) => {
      const next = [...prev];
      // Fill every slot between the previous and current one: fast or backward strokes leave no gaps.
      if (from && from.i !== i) {
        const step = i > from.i ? 1 : -1;
        for (let k = from.i + step; k !== i; k += step) next[k] = from.y + ((y - from.y) * (k - from.i)) / (i - from.i);
      }
      next[i] = y;
      return next;
    });
    last.current = { i, y };
  };
  const done = ys.every((y) => y !== null);
  const filled = ys.filter((y) => y !== null).length;
  const missing = filled > 0 && !done ? c.xs.filter((_, i) => ys[i] === null) : [];
  /** Closes gaps from the player's own drawn values (straight between neighbours, flat at the ends). */
  const fillGaps = () =>
    setYs((prev) => {
      const idx = prev.map((y, i) => (y === null ? -1 : i)).filter((i) => i >= 0);
      if (!idx.length) return prev;
      return prev.map((y, i) => {
        if (y !== null) return y;
        const lo = [...idx].reverse().find((k) => k < i);
        const hi = idx.find((k) => k > i);
        if (lo === undefined) return prev[hi!]!;
        if (hi === undefined) return prev[lo]!;
        return prev[lo]! + ((prev[hi]! - prev[lo]!) * (i - lo)) / (hi - lo);
      });
    });
  const contiguous = c.xs.every((x, i) => i === 0 || Math.abs(x - c.xs[i - 1]! - (monthly(c) ? 1 / 12 : 1)) < 1e-6);
  const unitWord = contiguous ? (monthly(c) ? "months" : "years") : "points";
  const knownPts = c.known.map(([x, y]) => [sx(x), sy(y)] as [number, number]);
  const lastKnown = knownPts[knownPts.length - 1]!;
  const drawn = ys.map((y, i) => (y === null ? null : ([sx(c.xs[i] as number), sy(y)] as [number, number])));
  const segs: [number, number][][] = [];
  let cur: [number, number][] = [lastKnown];
  drawn.forEach((p) => {
    if (p) cur.push(p);
    else if (cur.length > 1) {
      segs.push(cur);
      cur = [];
    } else cur = [];
  });
  if (cur.length > 1) segs.push(cur);

  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-8 sm:pb-8">
      <Question kicker={`${c.region} · ${c.unit}`} text={c.title} accent={accent} size="sm" photo={photoOf(c)} />
      <div ref={box} className="relative mt-3 min-h-0 flex-1">
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          className="absolute inset-0 h-full w-full cursor-crosshair touch-none select-none"
          style={{ WebkitUserSelect: "none", WebkitTouchCallout: "none" } as React.CSSProperties}
          onPointerDown={(e) => {
            e.preventDefault();
            (e.currentTarget as Element).setPointerCapture(e.pointerId);
            drawing.current = true;
            last.current = null;
            draw(e);
          }}
          onPointerMove={(e) => {
            if (!drawing.current) return;
            // Pencil and touch deliver many points per frame: use them all for a smooth stroke.
            const evs = e.nativeEvent.getCoalescedEvents?.() ?? [];
            if (evs.length) evs.forEach((ev) => draw(ev));
            else draw(e);
          }}
          onPointerUp={() => {
            drawing.current = false;
            last.current = null;
          }}
          onPointerCancel={() => {
            drawing.current = false;
            last.current = null;
          }}
          role="img"
          aria-label={`Chart of ${c.title}. Draw the continuation after ${cutX}.`}
        >
          <Axes c={c} W={W} H={H} />
          <rect x={lastKnown[0]} y={PAD.t} width={W - PAD.r - lastKnown[0]} height={H - PAD.t - PAD.b} fill={accent} fillOpacity={0.06} rx={10} />
          <line x1={lastKnown[0]} x2={lastKnown[0]} y1={PAD.t} y2={H - PAD.b} stroke={accent} strokeOpacity={0.6} strokeDasharray="4 5" vectorEffect="non-scaling-stroke" />
          <motion.path d={path(knownPts)} fill="none" stroke="white" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
          {c.xs.map((x, i) => (
            <line key={x} x1={sx(x)} x2={sx(x)} y1={PAD.t} y2={H - PAD.b} stroke="white" strokeOpacity={ys[i] === null ? 0.06 : 0} vectorEffect="non-scaling-stroke" />
          ))}
          {/* Each slot to fill: a tick at the axis; a missing one is marked in red once drawing started. */}
          {c.xs.map((x, i) => (
            <g key={`t${x}`}>
              <line x1={sx(x)} x2={sx(x)} y1={H - PAD.b} y2={H - PAD.b + 5} stroke={missing.includes(x) ? "#ff6b6b" : accent} strokeWidth={2} vectorEffect="non-scaling-stroke" />
              {missing.includes(x) && <circle cx={sx(x)} cy={H - PAD.b - 6} r={4} fill="#ff6b6b" />}
              {!contiguous && ys[i] === null && <text x={sx(x)} y={PAD.t + 12} textAnchor="middle" fontSize={11} fill={accent} fillOpacity={0.7} className="tnum">{xLabel(x)}</text>}
            </g>
          ))}
          {segs.map((s, i) => (
            <path key={i} d={path(s)} fill="none" stroke={accent} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        {ys.every((y) => y === null) && (
          <motion.div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-full px-3 py-1.5 text-[13px] font-semibold" style={{ background: accent, color: "#062a30" }} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1 }}>
            {contiguous ? <>draw {xLabel(c.xs[0]!)}–{xLabel(c.xs[c.xs.length - 1]!)} →</> : <>draw {c.xs.length} points, {xLabel(c.xs[0]!)}–{xLabel(c.xs[c.xs.length - 1]!)} →</>}
          </motion.div>
        )}
      </div>
      <div className="mt-4 flex items-center justify-between">
        <button className="btn-ghost inline-flex h-11 items-center gap-2 rounded-full bg-white/[0.08] px-4 text-[14px] font-semibold" onClick={() => setYs(c.xs.map(() => null))}>
          <RotateCcw size={16} /> Reset
        </button>
        {missing.length > 0 ? (
          <button className="inline-flex h-11 items-center gap-1.5 rounded-full bg-[#ff6b6b22] px-3.5 text-[13px] font-semibold text-[#ff9a9a]" onClick={fillGaps} title={`Missing: ${missing.map(xLabel).join(", ")}`}>
            {missing.length === 1 ? `${xLabel(missing[0]!)} missing` : `${missing.length} ${unitWord} missing`} · fill
          </button>
        ) : (
          <span className="text-[13px] text-white/45 tnum">{filled}/{c.xs.length} {unitWord}</span>
        )}
        <SubmitButton onClick={() => onSubmit({ ys: ys.map((y) => Number((y ?? 0).toPrecision(5))) })} disabled={busy || !done} label={t.play.submit} className="!h-16 !w-16" />
      </div>
    </div>
  );
}

export function Result({ outcome, accent }: ResultProps<TrendChallenge, TrendAnswer, TrendDetail>) {
  const c = outcome.challenge;
  const { sx, sy } = scales(c);
  const known = c.known.map(([x, y]) => [sx(x), sy(y)] as [number, number]);
  const lk = known[known.length - 1]!;
  const actual = [lk, ...c.xs.map((x, i) => [sx(x), sy(outcome.detail.actual[i] as number)] as [number, number])];
  const mine = [lk, ...c.xs.map((x, i) => [sx(x), sy(outcome.answer.ys[i] as number)] as [number, number])];
  const avg = outcome.community?.avg;
  const avgPts = avg && c.xs.every((_, i) => avg[`y:${i}`] !== undefined) ? [lk, ...c.xs.map((x, i) => [sx(x), sy(avg[`y:${i}`] as number)] as [number, number])] : null;
  const p25 = outcome.community?.extra?.p25 as (number | null)[] | undefined;
  const p75 = outcome.community?.extra?.p75 as (number | null)[] | undefined;
  const band = p25 && p75 && p25.every((v) => v !== null) ? [...c.xs.map((x, i) => [sx(x), sy(p75[i] as number)] as [number, number]), ...[...c.xs].reverse().map((x, j) => [sx(x), sy(p25[c.xs.length - 1 - j] as number)] as [number, number])] : null;
  return (
    <div className="flex flex-col gap-3">
      <div className="text-[14px] font-semibold text-white/70">{c.title} <span className="text-white/40">· {c.unit}</span></div>
      <div className="relative aspect-[5/3] w-full">
        <svg viewBox={`0 0 ${W0} ${H0}`} className="absolute inset-0 h-full w-full">
          <Axes c={c} />
          {band && <motion.path d={`${path(band)} Z`} fill="white" fillOpacity={0.09} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.6 }} />}
          <path d={path(known)} fill="none" stroke="white" strokeOpacity={0.9} strokeWidth={3} vectorEffect="non-scaling-stroke" />
          {avgPts && <motion.path d={path(avgPts)} fill="none" stroke="white" strokeOpacity={0.45} strokeWidth={2.5} strokeDasharray="6 6" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 1.4, duration: 0.8 }} />}
          <path d={path(mine)} fill="none" stroke={accent} strokeWidth={3.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          <motion.path d={path(actual)} fill="none" stroke="#fff" strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" style={{ filter: "drop-shadow(0 0 6px rgba(255,255,255,.6))" }} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.3, duration: 1.2, ease: [0.65, 0, 0.35, 1] }} />
        </svg>
      </div>
      <Legend items={[{ label: "actual", color: "#fff" }, { label: "you", color: accent }, ...(avgPts ? [{ label: "players' average", color: "rgba(255,255,255,0.45)", dashed: true }] : []), ...(band ? [{ label: "middle 50% of players", color: "rgba(255,255,255,0.15)" }] : [])]} />
      <StatRow
        stats={[
          { label: `actual ${xLabel(c.xs[c.xs.length - 1]!)}`, value: fmt(outcome.detail.actual[outcome.detail.actual.length - 1] as number), color: "#fff" },
          { label: "you", value: fmt(outcome.answer.ys[outcome.answer.ys.length - 1] as number), color: accent },
          { label: "avg. miss", value: `${Math.round(outcome.detail.error * 100)}%` },
        ]}
      />
    </div>
  );
}

export function Mini({ outcome, accent }: ResultProps<TrendChallenge, TrendAnswer, TrendDetail>) {
  const c = outcome.challenge;
  const { sx, sy } = scales(c);
  const known = c.known.map(([x, y]) => [sx(x), sy(y)] as [number, number]);
  const actual = c.xs.map((x, i) => [sx(x), sy(outcome.detail.actual[i] as number)] as [number, number]);
  const mine = c.xs.map((x, i) => [sx(x), sy(outcome.answer.ys[i] as number)] as [number, number]);
  return (
    <svg viewBox={`0 0 ${W0} ${H0}`} preserveAspectRatio="none" className="absolute inset-2 h-[calc(100%-16px)] w-[calc(100%-16px)]">
      <path d={path([...known, ...actual])} fill="none" stroke="#fff" strokeWidth={4} vectorEffect="non-scaling-stroke" />
      <path d={path([known[known.length - 1]!, ...mine])} fill="none" stroke={accent} strokeWidth={4} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
