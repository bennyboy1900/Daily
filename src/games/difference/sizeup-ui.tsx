"use client";

import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion } from "motion/react";
import { useContext, useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { SubmitButton } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { RecapSize } from "../stage";
import { t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import { DIM_WORD, formatCm, sizePath, sizeShape } from "./sizeup-geo";
import type { SizeupAnswer, SizeupChallenge, SizeupDetail, SizeupItem } from "./sizeup-types";

/** Scene coordinates: everything stands on one ground line. */
const VW = 1000, VH = 640, GROUND = 540, TOP = 70, SIDE = 70, GAP = 90;
const REF_INK = "#f4f4f0";

interface Placed {
  item: SizeupItem;
  /** Real counted size in cm. */
  cm: number;
}

/** px per cm so that both objects fit side by side above the ground. */
function fit(a: Placed, b: Placed, extra?: Placed): number {
  const sa = sizeShape(a.item), sb = sizeShape(b.item);
  const hs = [sa.h * a.cm, sb.h * b.cm];
  let wb = sb.w * b.cm;
  if (extra) {
    const se = sizeShape(extra.item);
    hs.push(se.h * extra.cm);
    wb = Math.max(wb, se.w * extra.cm);
  }
  const byH = (GROUND - TOP) / Math.max(...hs);
  const byW = (VW - 2 * SIDE - GAP) / (sa.w * a.cm + wb);
  return Math.min(byH, byW);
}

/** x centres of the two objects for a given scale (the pair is centred as a group). */
function centres(a: Placed, bWidthCm: number, k: number): [number, number] {
  const wa = sizeShape(a.item).w * a.cm * k, wb = bWidthCm * k;
  const left = (VW - (wa + GAP + wb)) / 2;
  return [left + wa / 2, left + wa + GAP + wb / 2];
}

/** A measure bracket beside an object: shows which dimension counts. */
function Measure({ item, cm, k, x, color, label }: { item: SizeupItem; cm: number; k: number; x: number; color: string; label?: string }) {
  const s = sizeShape(item);
  const axis = item.axis ?? (item.dim === "height" || item.dim === "diameter" ? "y" : "x");
  const size = cm * k;
  if (axis === "y") {
    const bx = x - (s.w * size) / 2 - 18;
    const y0 = GROUND - s.h * size, y1 = y0 + size;
    return (
      <g stroke={color} strokeWidth={3} strokeLinecap="round" opacity={0.7}>
        <line x1={bx} y1={y0} x2={bx} y2={y1} />
        <line x1={bx - 7} y1={y0} x2={bx + 7} y2={y0} />
        <line x1={bx - 7} y1={y1} x2={bx + 7} y2={y1} />
        {label && (
          <text x={bx - 14} y={(y0 + y1) / 2} fill={color} stroke="none" fontSize={26} fontWeight={700} textAnchor="end" dominantBaseline="middle" className="font-display">
            {label}
          </text>
        )}
      </g>
    );
  }
  const by = GROUND + 24;
  const x0 = x - size / 2, x1 = x + size / 2;
  return (
    <g stroke={color} strokeWidth={3} strokeLinecap="round" opacity={0.7}>
      <line x1={x0} y1={by} x2={x1} y2={by} />
      <line x1={x0} y1={by - 7} x2={x0} y2={by + 7} />
      <line x1={x1} y1={by - 7} x2={x1} y2={by + 7} />
      {label && (
        <text x={(x0 + x1) / 2} y={by + 34} fill={color} stroke="none" fontSize={26} fontWeight={700} textAnchor="middle" className="font-display">
          {label}
        </text>
      )}
    </g>
  );
}

/** A shipping container is drawn as a box; a few ribs make it read as one. */
function Ribs({ item, cm, k, x }: { item: SizeupItem; cm: number; k: number; x: number }) {
  if (item.icon !== "box") return null;
  const s = sizeShape(item);
  const w = s.w * cm * k, h = s.h * cm * k;
  const n = 9;
  return (
    <g stroke="rgba(0,0,0,0.22)" strokeWidth={Math.max(1.5, w / 120)}>
      {Array.from({ length: n }, (_, i) => {
        const px = x - w / 2 + ((i + 1) * w) / (n + 1);
        return <line key={i} x1={px} x2={px} y1={GROUND - h + h * 0.1} y2={GROUND - h * 0.1} />;
      })}
    </g>
  );
}

function Ground() {
  return <line x1={20} x2={VW - 20} y1={GROUND} y2={GROUND} stroke="rgba(255,255,255,0.18)" strokeWidth={3} strokeLinecap="round" />;
}

/** Names under the ground line. */
function Names({ ref: r, target, xs }: { ref: SizeupItem & { cm: number }; target: SizeupItem; xs: [number, number] }) {
  return (
    <g className="font-display" fontWeight={700} fontSize={30} textAnchor="middle">
      <text x={xs[0]} y={GROUND + 92} fill="rgba(255,255,255,0.55)">{r.name}</text>
      <text x={xs[1]} y={GROUND + 92} fill="rgba(255,255,255,0.9)">{target.name}</text>
    </g>
  );
}

const SIZE_KEYS: Record<string, number> = { ArrowUp: 1.02, ArrowRight: 1.02, ArrowDown: 1 / 1.02, ArrowLeft: 1 / 1.02, PageUp: 1.1, PageDown: 1 / 1.1 };

export function SizeupPlay({ challenge: c, accent, onSubmit, busy }: PlayProps<SizeupChallenge, SizeupAnswer>) {
  const [cm, setCm] = useState(c.ref.cm);
  const clamp = (v: number) => Math.min(c.hi, Math.max(c.lo, v));
  const drag = useRef<{ x: number; y: number; cm: number; id: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  const refP: Placed = { item: c.ref, cm: c.ref.cm };
  const tgtP: Placed = { item: c.target, cm };
  const k = fit(refP, tgtP);
  const xs = centres(refP, sizeShape(c.target).w * cm, k);
  const st = sizeShape(c.target);
  const tH = st.h * cm * k, tW = st.w * cm * k;
  const axisY = (c.target.axis ?? (c.target.dim === "height" || c.target.dim === "diameter" ? "y" : "x")) === "y";

  const onDown = (e: React.PointerEvent) => {
    if (busy) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, cm, id: e.pointerId };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const box = svg.current?.getBoundingClientRect();
    const unit = box ? VW / box.width : 1;
    // Up and to the right grow it; 240 scene px double or halve it.
    const delta = ((e.clientX - d.x) - (e.clientY - d.y)) * unit;
    setCm(clamp(d.cm * Math.pow(2, delta / 240)));
  };
  const onUp = (e: React.PointerEvent) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
  };
  const onKey = (e: React.KeyboardEvent) => {
    const f = SIZE_KEYS[e.key];
    if (f) {
      e.preventDefault();
      setCm((v) => clamp(v * (e.shiftKey ? f ** 5 : f)));
    } else if (e.key === "Home") {
      e.preventDefault();
      setCm(c.lo);
    } else if (e.key === "End") {
      e.preventDefault();
      setCm(c.hi);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (!busy) onSubmit({ cm: Math.round(cm * 1000) / 1000 });
    }
  };

  // Handle at the growing corner of the target.
  const hx = xs[1] + tW / 2, hy = GROUND - tH;

  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-8">
      <div className="mb-1 text-[14px] font-semibold text-white/55">
        Size the <b className="text-white">{c.target.name}</b> by its <b style={{ color: accent }}>{DIM_WORD[c.target.dim]}</b>
      </div>
      <div className="text-[13px] text-white/40">
        {c.ref.name}: {formatCm(c.ref.cm)} {DIM_WORD[c.ref.dim]}
      </div>
      <div
        className="relative flex min-h-0 flex-1 cursor-grab items-center justify-center active:cursor-grabbing"
        style={{ touchAction: "none" }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <svg ref={svg} viewBox={`0 0 ${VW} ${VH}`} className="h-full w-full overflow-visible" aria-hidden>
          <Ground />
          <path d={sizePath(sizeShape(c.ref), c.ref.cm * k, xs[0], GROUND)} fill={REF_INK} />
          <Ribs item={c.ref} cm={c.ref.cm} k={k} x={xs[0]} />
          <Measure item={c.ref} cm={c.ref.cm} k={k} x={xs[0]} color={REF_INK} label={formatCm(c.ref.cm)} />
          <path d={sizePath(st, cm * k, xs[1], GROUND)} fill={accent} />
          <Ribs item={c.target} cm={cm} k={k} x={xs[1]} />
          <Measure item={c.target} cm={cm} k={k} x={xs[1]} color={accent} />
          <Names ref={c.ref} target={c.target} xs={xs} />
          <g transform={`translate(${hx} ${hy})`} className="pointer-events-none">
            <circle r={22} fill="#111" stroke={accent} strokeWidth={4} />
            <path d={axisY ? "M0 -9 L0 9 M-6 -3 L0 -9 L6 -3 M-6 3 L0 9 L6 3" : "M-9 9 L9 -9 M1 -9 L9 -9 L9 -1 M-9 1 L-9 9 L-1 9"} stroke={accent} strokeWidth={3.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </svg>
      </div>
      <div className="mt-2 flex items-center gap-4">
        <div
          role="slider"
          tabIndex={0}
          aria-label={`${c.target.name} ${DIM_WORD[c.target.dim]}`}
          aria-valuemin={c.lo}
          aria-valuemax={c.hi}
          aria-valuenow={Math.round(cm * 100) / 100}
          aria-valuetext={formatCm(cm)}
          onKeyDown={onKey}
          className="min-w-0 flex-1 rounded-2xl px-1 py-1 outline-none focus-visible:ring-2"
          style={{ ["--tw-ring-color" as string]: accent }}
        >
          <div className="text-[12px] font-semibold uppercase tracking-[0.08em] text-white/40">your guess</div>
          <div className="font-display text-[44px] font-bold leading-none tracking-[-0.05em] tnum">{formatCm(cm)}</div>
          <div className="mt-1 text-[12px] text-white/35">drag up or right to grow it · arrow keys work too</div>
        </div>
        <SubmitButton onClick={() => onSubmit({ cm: Math.round(cm * 1000) / 1000 })} disabled={busy} label={t.play.submit} className="!h-16 !w-16 shrink-0" />
      </div>
    </div>
  );
}

/** "2.1× over", "18% under", "spot on". Symmetric: half and double read as 2.0× under / over. */
export function offBy(ratio: number): string {
  if (Math.abs(ratio - 1) < 0.005) return "spot on";
  const big = ratio > 1;
  const r = big ? ratio : 1 / ratio;
  return r >= 1.5 ? `${r.toFixed(1)}× ${big ? "over" : "under"}` : `${Math.round((r - 1) * 100)}% ${big ? "over" : "under"}`;
}

/**
 * The reveal in the play layout: your guess stays as a fine dashed contour while the real
 * object moves from it to its true size. The camera is fixed so that all three fit.
 */
export function SizeupScene({ c, guess, accent, compact = false, animateTruth = true }: { c: SizeupChallenge; guess: number; accent: string; compact?: boolean; animateTruth?: boolean }) {
  const actual = c.target.cm!;
  const reduce = useReducedMotion();
  const live = animateTruth && !reduce && !compact;
  const mv = useMotionValue(live ? guess : actual);
  const [now, setNow] = useState(live ? guess : actual);
  useMotionValueEvent(mv, "change", setNow);
  useEffect(() => {
    if (!live) return;
    const ctl = animate(mv, actual, { delay: 0.35, duration: 0.9, ease: [0.22, 1, 0.36, 1] });
    return () => ctl.stop();
  }, [live, mv, actual]);

  const refP: Placed = { item: c.ref, cm: c.ref.cm };
  const st = sizeShape(c.target);
  const k = fit(refP, { item: c.target, cm: Math.max(guess, actual) });
  const xs = centres(refP, st.w * Math.max(guess, actual), k);
  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} className="h-full w-full overflow-visible" role="img" aria-label={`${c.target.name}: your guess ${formatCm(guess)}, actually ${formatCm(actual)}`}>
      <Ground />
      <path d={sizePath(sizeShape(c.ref), c.ref.cm * k, xs[0], GROUND)} fill={REF_INK} />
      <Ribs item={c.ref} cm={c.ref.cm} k={k} x={xs[0]} />
      <path d={sizePath(st, now * k, xs[1], GROUND)} fill={accent} />
      <Ribs item={c.target} cm={now} k={k} x={xs[1]} />
      <path d={sizePath(st, guess * k, xs[1], GROUND)} fill="none" stroke="#fff" strokeWidth={compact ? 6 : 3} strokeDasharray={compact ? "16 10" : "10 8"} strokeLinejoin="round" opacity={0.9} />
      {!compact && (
        <>
          <Measure item={c.ref} cm={c.ref.cm} k={k} x={xs[0]} color={REF_INK} label={formatCm(c.ref.cm)} />
          <Measure item={c.target} cm={actual} k={k} x={xs[1]} color={accent} label={formatCm(actual)} />
          <Names ref={c.ref} target={c.target} xs={xs} />
        </>
      )}
    </svg>
  );
}

export function SizeupResult({ outcome, accent }: ResultProps<SizeupChallenge, SizeupAnswer, SizeupDetail>) {
  const c = outcome.challenge;
  const d = outcome.detail;
  const recap = useContext(RecapSize);
  return (
    <div className="flex h-full flex-col">
      <div className="mb-1 text-[14px] font-semibold text-white/55">
        {c.target.name} · {DIM_WORD[c.target.dim]}
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center" style={recap ? { maxHeight: recap } : undefined}>
        <SizeupScene c={c} guess={outcome.answer.cm} accent={accent} animateTruth={!recap} />
      </div>
      <motion.div className="mt-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }}>
        <StatRow
          delay={0.9}
          stats={[
            { label: "your guess", value: formatCm(d.guess), color: "#fff" },
            { label: "actual", value: formatCm(d.actual), color: accent },
            { label: "off by", value: offBy(d.ratio) },
          ]}
        />
        {c.target.src && (
          <a href={c.target.src} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-[12px] text-white/40 underline-offset-2 hover:text-white/70 hover:underline">
            {c.target.note} · Wikipedia <ArrowUpRight size={12} />
          </a>
        )}
      </motion.div>
    </div>
  );
}

export function SizeupMini({ outcome, accent }: ResultProps<SizeupChallenge, SizeupAnswer, SizeupDetail>) {
  return (
    <div className="h-full w-full p-1.5">
      <SizeupScene c={outcome.challenge} guess={outcome.answer.cm} accent={accent} compact />
    </div>
  );
}
