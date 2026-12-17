"use client";

import { photoOf } from "@/components/knowledge/Lightbox";
import { Minus, Plus } from "lucide-react";
import { animate, motion, useReducedMotion } from "motion/react";
import { useContext, useEffect, useMemo, useState } from "react";
import { RecapSize } from "../stage";
import { Question } from "@/components/knowledge/Question";
import { SubmitButton } from "@/components/shell/Paused";
import { useSize } from "@/lib/hooks/useSize";
import { t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import type { SliceAnswer, SliceChallenge, SliceDetail } from "./core";

/*
 * Slice: one big donut is the whole stage. Input and reveal use the same donut at the
 * same size and place: on reveal the handles go, your split becomes a thin outer ring,
 * the real shares turn into place and the labels around the donut gain the real value.
 */

const S = 260, C = S / 2, R = 112, RI = 66;
const MIN = 0.5;
/** Above this width the labels sit left and right of the donut with leader lines. */
const WIDE = 540;

const polar = (pct: number, r: number, cx = C, cy = C) => {
  const a = (pct / 100) * Math.PI * 2 - Math.PI / 2;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
};
function sector(from: number, to: number, r = R, ri = RI) {
  if (to - from >= 99.999) to = from + 99.999;
  const large = to - from > 50 ? 1 : 0;
  const [x1, y1] = polar(from, r), [x2, y2] = polar(to, r);
  const [x3, y3] = polar(to, ri), [x4, y4] = polar(from, ri);
  return `M${x1} ${y1} A${r} ${r} 0 ${large} 1 ${x2} ${y2} L${x3} ${y3} A${ri} ${ri} 0 ${large} 0 ${x4} ${y4} Z`;
}
const cutsOf = (shares: number[]) => shares.slice(0, -1).reduce<number[]>((acc, s) => [...acc, (acc[acc.length - 1] ?? 0) + s], []);
const sharesFromCuts = (cuts: number[]) => [...cuts, 100].map((c, i) => Math.round((c - (i ? (cuts[i - 1] as number) : 0)) * 10) / 10);
const mids = (shares: number[]) => {
  let acc = 0;
  return shares.map((s) => {
    const m = acc + s / 2;
    acc += s;
    return m;
  });
};

/**
 * Whole-number percentages that add up to exactly 100 (largest remainder), so three
 * thirds read 34 + 33 + 33, never 33 + 33 + 33.
 */
export function round100(shares: number[]): number[] {
  const floor = shares.map((s) => Math.floor(s));
  let left = 100 - floor.reduce((a, b) => a + b, 0);
  const order = shares.map((s, i) => [s - Math.floor(s), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (left <= 0) break;
    floor[i]! += 1;
    left -= 1;
  }
  return floor;
}
const pp = (d: number) => `${d > 0 ? "+" : d < 0 ? "−" : "±"}${Math.abs(d).toFixed(1)}`;

/** The donut itself (viewBox units), with optional handles and an optional ghost ring. */
function Ring({ shares, colors, active, ghost, onHandle, onKeyCut, onPick, cuts }: {
  shares: number[];
  colors: string[];
  active?: number | null;
  ghost?: number[] | null;
  onHandle?: (k: number, e: React.PointerEvent) => void;
  onKeyCut?: (k: number, d: number) => void;
  onPick?: (i: number) => void;
  cuts?: number[];
}) {
  let acc = 0;
  let gacc = 0;
  return (
    <g>
      {shares.map((s, i) => {
        const from = acc;
        acc += s;
        return (
          <path
            key={i}
            d={sector(from, from + Math.max(0.01, s), active === i ? R + 5 : R)}
            fill={colors[i]}
            stroke="#0d0d0f"
            strokeWidth={2}
            onClick={onPick ? () => onPick(i) : undefined}
            style={{ cursor: onPick ? "pointer" : undefined, transition: "d 120ms" }}
          />
        );
      })}
      {/* Your split, kept as a thin outer ring during the reveal. */}
      {ghost?.map((s, i) => {
        const from = gacc;
        gacc += s;
        return <path key={`g${i}`} d={sector(from, from + Math.max(0.01, s), R + 16, R + 11)} fill={colors[i]} fillOpacity={0.9} stroke="#0d0d0f" strokeWidth={1} />;
      })}
      {onHandle &&
        cuts?.map((c, k) => {
          const [x, y] = polar(c, R + 2);
          return (
            <circle
              key={k}
              cx={x}
              cy={y}
              r={12}
              fill="#fff"
              stroke="#0d0d0f"
              strokeWidth={3}
              tabIndex={0}
              className="outline-none focus-visible:stroke-[5]"
              style={{ cursor: "grab", filter: "drop-shadow(0 3px 6px rgba(0,0,0,.45))" }}
              onPointerDown={(e) => {
                (e.currentTarget as Element).setPointerCapture(e.pointerId);
                onHandle(k, e);
              }}
              onPointerMove={(e) => e.buttons && onHandle(k, e)}
              onKeyDown={(e) => {
                const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
                if (d && onKeyCut) {
                  e.preventDefault();
                  onKeyCut(k, d * (e.shiftKey ? 5 : 1));
                }
              }}
              role="slider"
              aria-label={`Border between slice ${k + 1} and ${k + 2}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(c)}
            />
          );
        })}
    </g>
  );
}

interface LabelRow {
  name: string;
  color: string;
  /** Big value: your share while playing, the real share on reveal. */
  value: string;
  /** Second line on reveal: your share and the difference. */
  sub?: { you: string; diff: string; off: number };
}

/**
 * Labels left and right of the donut with short leader lines. Labels on one side are
 * spread so they never overlap; tiny slices still get their own label.
 */
function SideLabels({ rows, mid, D, W, H, active, onPick, accent, reveal }: { rows: LabelRow[]; mid: number[]; D: number; W: number; H: number; active?: number | null; onPick?: (i: number) => void; accent: string; reveal: boolean }) {
  const cx = W / 2, cy = H / 2, rp = (D / S) * (R + (reveal ? 16 : 4));
  const GAP = reveal ? 40 : 32;
  const pos = mid.map((m, i) => {
    const [ax, ay] = polar(m, rp + 3, cx, cy);
    return { i, ax, ay, right: ax >= cx, y: ay };
  });
  for (const side of [true, false]) {
    const list = pos.filter((p) => p.right === side).sort((a, b) => a.y - b.y);
    for (let k = 1; k < list.length; k++) list[k]!.y = Math.max(list[k]!.y, list[k - 1]!.y + GAP);
    const over = list.length ? list[list.length - 1]!.y - (H - 18) : 0;
    if (over > 0) list.forEach((p) => (p.y -= over));
    for (let k = list.length - 2; k >= 0; k--) list[k]!.y = Math.min(list[k]!.y, list[k + 1]!.y - GAP);
  }
  return (
    <g>
      {pos.map((p) => {
        const row = rows[p.i]!;
        const lx = p.right ? cx + rp + 26 : cx - rp - 26;
        const ex = p.right ? cx + rp + 14 : cx - rp - 14;
        const anchor = p.right ? "start" : "end";
        const tx = p.right ? lx + 6 : lx - 6;
        const on = active === p.i;
        return (
          <g key={p.i} onClick={onPick ? () => onPick(p.i) : undefined} style={{ cursor: onPick ? "pointer" : undefined }}>
            <polyline points={`${p.ax},${p.ay} ${ex},${p.y} ${lx},${p.y}`} fill="none" stroke={row.color} strokeOpacity={0.7} strokeWidth={1.25} />
            <circle cx={p.ax} cy={p.ay} r={2.2} fill={row.color} />
            <text x={tx} y={p.y - 5} textAnchor={anchor} fontSize={12.5} fontWeight={600} fill="#fff" fillOpacity={on ? 1 : 0.7}>
              <title>{row.name}</title>
              {row.name.length > 22 ? `${row.name.slice(0, 21)}…` : row.name}
            </text>
            <text x={tx} y={p.y + 13} textAnchor={anchor} fontSize={reveal ? 15 : 16} fontWeight={700} fill="#fff" className="tnum">
              {row.value}
              {row.sub && (
                <>
                  <tspan fontSize={12} fontWeight={600} fill={accent}> · you {row.sub.you}</tspan>
                  <tspan fontSize={12} fontWeight={700} fill={row.sub.off <= 2 ? "#86efac" : row.sub.off <= 6 ? "#fde68a" : "#fca5a5"}> {row.sub.diff}</tspan>
                </>
              )}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/** Narrow screens: the same labels as a compact grid under the donut. */
function GridLabels({ rows, active, onPick, accent }: { rows: LabelRow[]; active?: number | null; onPick?: (i: number) => void; accent: string }) {
  return (
    <div className={`grid w-full gap-x-3 gap-y-1.5 ${rows.length > 2 ? "grid-cols-2" : "grid-cols-1"}`}>
      {rows.map((r, i) => (
        <button
          key={r.name}
          type="button"
          disabled={!onPick}
          onClick={onPick ? () => onPick(i) : undefined}
          className="flex min-w-0 items-center gap-2 rounded-xl px-2 py-1.5 text-left transition-colors"
          style={{ background: active === i ? "rgba(255,255,255,0.09)" : "transparent", boxShadow: active === i ? `inset 0 0 0 1.5px ${r.color}` : undefined }}
        >
          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: r.color }} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[12.5px] font-semibold text-white/70">{r.name}</span>
            <span className="block font-display text-[15px] font-bold leading-tight tnum">
              {r.value}
              {r.sub && (
                <>
                  <span className="text-[12px] font-semibold" style={{ color: accent }}> · you {r.sub.you}</span>
                  <span className="text-[12px] font-bold" style={{ color: r.sub.off <= 2 ? "#86efac" : r.sub.off <= 6 ? "#fde68a" : "#fca5a5" }}> {r.sub.diff}</span>
                </>
              )}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

/** Size of the donut and whether labels fit at its sides, from the stage box. */
function useStage(width: number, height: number, n: number, cap: number | null) {
  const wide = width >= WIDE;
  if (cap) return { wide, D: Math.min(cap, width - 8) };
  // Same reservation in play and reveal, so the donut keeps its size and place.
  const below = BELOW + (wide ? 0 : Math.ceil(n / (n > 2 ? 2 : 1)) * 46 + 12);
  // Never larger than the room left: the panel is a fixed screen, nothing may overlap or scroll.
  const D = Math.max(110, Math.min(wide ? 340 : 300, wide ? width - 236 : width - 8, height - below - 20));
  return { wide, D };
}
/** Height of the strip under the donut: fine controls while playing, one line on reveal. */
const BELOW = 60;

function Stage({ c, shares, ghost, rows, active, onPick, onHandle, onKeyCut, accent, reveal, below }: {
  c: SliceChallenge;
  shares: number[];
  ghost?: number[] | null;
  rows: LabelRow[];
  active?: number | null;
  onPick?: (i: number) => void;
  onHandle?: (k: number, e: React.PointerEvent) => void;
  onKeyCut?: (k: number, d: number) => void;
  accent: string;
  reveal: boolean;
  below?: React.ReactNode;
}) {
  const [box, size] = useSize<HTMLDivElement>();
  const n = c.categories.length;
  const cap = useContext(RecapSize);
  const { wide, D } = useStage(size.width, size.height, n, cap);
  const colors = c.categories.map((x) => x.color);
  const W = wide ? size.width : D;
  const H = wide ? (cap ? D + 40 : Math.max(D + 24, Math.min(size.height - BELOW - 12, D + 80))) : D;
  const k = D / S;
  return (
    <div ref={box} className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-3">
      {size.width > 0 && (
        <>
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="max-w-full shrink-0 touch-none select-none overflow-visible" role="group" aria-label={`${c.title}: ${c.categories.map((x, i) => `${x.name} ${shares[i]?.toFixed(1)}%`).join(", ")}`}>
            <g transform={`translate(${W / 2 - D / 2} ${H / 2 - D / 2}) scale(${k})`}>
              <Ring shares={shares} colors={colors} active={active} ghost={ghost} onHandle={onHandle} onKeyCut={onKeyCut} onPick={onPick} cuts={onHandle ? cutsOf(shares) : undefined} />
            </g>
            {wide && <SideLabels rows={rows} mid={mids(shares)} D={D} W={W} H={H} active={active} onPick={onPick} accent={accent} reveal={reveal} />}
          </svg>
          {!wide && <GridLabels rows={rows} active={active} onPick={onPick} accent={accent} />}
          <div className="flex w-full shrink-0 items-center justify-center" style={{ height: BELOW }}>
            {below}
          </div>
        </>
      )}
    </div>
  );
}

export function Play({ challenge: c, accent, onSubmit, busy }: PlayProps<SliceChallenge, SliceAnswer>) {
  const n = c.categories.length;
  const [cuts, setCuts] = useState<number[]>(() => Array.from({ length: n - 1 }, (_, i) => ((i + 1) * 100) / n));
  const [active, setActive] = useState<number | null>(0);
  const shares = sharesFromCuts(cuts);
  const shown = round100(shares);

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
    const g = (e.currentTarget as SVGGraphicsElement).parentElement as unknown as SVGGraphicsElement;
    const m = g.getScreenCTM();
    if (!m) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    void svg;
    let a = Math.atan2(pt.y - C, pt.x - C) + Math.PI / 2;
    if (a < 0) a += Math.PI * 2;
    let pct = (a / (Math.PI * 2)) * 100;
    // Keep the handle on its side of the circle: no wrapping across 0/100.
    const cur = cuts[k] as number;
    if (pct - cur > 50) pct -= 100;
    if (cur - pct > 50) pct += 100;
    setActive(k);
    moveCut(k, pct);
  };
  // − / + change the chosen slice against its right neighbour (the last one against its left).
  const bump = (i: number, d: number) => {
    if (i < n - 1) moveCut(i, (cuts[i] as number) + d);
    else moveCut(n - 2, (cuts[n - 2] as number) - d);
  };
  const rows: LabelRow[] = c.categories.map((cat, i) => ({ name: cat.name, color: cat.color, value: `${shown[i]}%` }));
  const sel = active ?? 0;
  const fine = (
    <div className="flex items-center gap-2 rounded-full bg-white/[0.06] p-1">
      <button className="grid h-11 w-11 place-items-center rounded-full bg-white/[0.08] active:scale-95" onClick={() => bump(sel, -1)} aria-label={`Less ${c.categories[sel]?.name}`}>
        <Minus size={18} />
      </button>
      <span className="flex min-w-[150px] items-center justify-center gap-2 px-1 text-[14px] font-semibold">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.categories[sel]?.color }} />
        <span className="max-w-[140px] truncate">{c.categories[sel]?.name}</span>
        <span className="font-display text-[16px] font-bold tnum">{shown[sel]}%</span>
      </span>
      <button className="grid h-11 w-11 place-items-center rounded-full bg-white/[0.08] active:scale-95" onClick={() => bump(sel, 1)} aria-label={`More ${c.categories[sel]?.name}`}>
        <Plus size={18} />
      </button>
    </div>
  );

  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-8 sm:pb-8" onPointerUp={() => undefined}>
      <Question kicker={c.title} text={c.subtitle} accent={accent} size="sm" photo={photoOf(c)} />
      <Stage c={c} shares={shares} rows={rows} active={active} onPick={setActive} onHandle={onHandle} onKeyCut={(k, d) => moveCut(k, (cuts[k] as number) + d)} accent={accent} reveal={false} below={fine} />
      <div className="mt-3 flex h-16 items-center justify-between gap-3">
        <span className="text-[13px] text-white/45">Drag the white handles · total {c.totalLabel}</span>
        <SubmitButton onClick={() => onSubmit({ shares })} disabled={busy} label={t.play.submit} className="!h-16 !w-16" />
      </div>
    </div>
  );
}

/** Turns the donut from your split to the real one (instantly with reduced motion). */
function useMorph(from: number[], to: number[], delay = 0.35) {
  const reduce = useReducedMotion();
  const [cur, setCur] = useState(reduce ? to : from);
  const [done, setDone] = useState(!!reduce);
  useEffect(() => {
    if (reduce) {
      setCur(to);
      setDone(true);
      return;
    }
    const ctl = animate(0, 1, { delay, duration: 1, ease: [0.65, 0, 0.35, 1], onUpdate: (p) => setCur(from.map((f, i) => f + ((to[i] as number) - f) * p)), onComplete: () => setDone(true) });
    // The end state never depends on the animation finishing.
    const safety = window.setTimeout(() => {
      setCur(to);
      setDone(true);
    }, (delay + 1.4) * 1000);
    return () => {
      ctl.stop();
      window.clearTimeout(safety);
    };
  }, [from, to, reduce, delay]);
  return { cur, done };
}

/**
 * Reveal on the same stage. Rendered by the round result in stage mode, so the question,
 * the donut and its labels stay where they were while playing.
 */
export function Result({ outcome, accent }: ResultProps<SliceChallenge, SliceAnswer, SliceDetail>) {
  const c = outcome.challenge;
  const mine = outcome.answer.shares;
  const actual = outcome.detail.actual;
  const { cur, done } = useMorph(mine, actual);
  const shownActual = round100(actual);
  const shownMine = round100(mine);
  const rows: LabelRow[] = useMemo(
    () =>
      c.categories.map((cat, i) => {
        const d = (mine[i] ?? 0) - (actual[i] ?? 0);
        return {
          name: cat.name,
          color: cat.color,
          value: done ? `${actual[i]! < 10 ? actual[i]!.toFixed(1) : shownActual[i]}%` : `${shownMine[i]}%`,
          sub: done ? { you: `${shownMine[i]}%`, diff: pp(d), off: Math.abs(d) } : undefined,
        };
      }),
    [c.categories, mine, actual, done, shownActual, shownMine],
  );
  return (
    <div className="flex h-full flex-col">
      <Question kicker={c.title} text={c.subtitle} accent={accent} size="sm" still photo={photoOf(c)} />
      <Stage
        c={c}
        shares={cur}
        ghost={mine}
        rows={rows}
        accent={accent}
        reveal
        below={
          <motion.p className="max-w-[46ch] text-center text-[13px] leading-snug text-white/55" initial={{ opacity: 0 }} animate={{ opacity: done ? 1 : 0 }}>
            Outer ring: your split. <b className="font-semibold text-white/85">{outcome.detail.error.toFixed(1)} percentage points</b> sat in the wrong slice.
          </motion.p>
        }
      />
      <p className="sr-only">
        {c.categories.map((cat, i) => `${cat.name}: actually ${actual[i]?.toFixed(1)}%, you ${mine[i]?.toFixed(1)}%.`).join(" ")}
      </p>
    </div>
  );
}

export function Mini({ outcome }: ResultProps<SliceChallenge, SliceAnswer, SliceDetail>) {
  const colors = outcome.challenge.categories.map((c) => c.color);
  return (
    <div className="absolute inset-0 grid place-items-center p-1.5">
      <svg viewBox={`-20 -20 ${S + 40} ${S + 40}`} className="h-full w-full">
        <Ring shares={outcome.detail.actual} colors={colors} ghost={outcome.answer.shares} />
      </svg>
    </div>
  );
}

/** Still exported for the country game, which reuses the donut. */
export function Donut({ shares, colors, size = S }: { shares: number[]; colors: string[]; active?: number | null; size?: number; labels?: boolean }) {
  return (
    <svg viewBox={`0 0 ${S} ${S}`} width={size} height={size} className="max-w-full">
      <Ring shares={shares} colors={colors} />
    </svg>
  );
}
