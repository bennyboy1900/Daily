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

/** Room left above / beside the target after each drag, so it can grow without the camera moving. */
const HEADROOM = 1.35;

interface Camera {
  /** px per cm. */
  k: number;
  /** Centre of the reference object. */
  refX: number;
  /** Left edge of the target: it grows to the right and upwards from here. */
  left: number;
}

/**
 * The camera eases to its goal, except while `held` (during a drag): then it is exactly the held
 * camera, so the object under the finger never jumps or slides away.
 */
function useCamera(goal: Camera, held: Camera | null): Camera {
  const reduce = useReducedMotion();
  const [cam, setCam] = useState(goal);
  const cur = useRef(goal);
  const { k, refX, left } = goal;
  if (held) cur.current = held;
  useEffect(() => {
    if (held) return;
    const from = cur.current;
    if (reduce || (Math.abs(from.k - k) / k < 0.001 && Math.abs(from.left - left) < 0.5 && Math.abs(from.refX - refX) < 0.5)) {
      cur.current = { k, refX, left };
      setCam(cur.current);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / 320);
      const e = 1 - Math.pow(1 - p, 3);
      cur.current = {
        k: from.k * Math.pow(k / from.k, e),
        refX: from.refX + (refX - from.refX) * e,
        left: from.left + (left - from.left) * e,
      };
      setCam(cur.current);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [k, refX, left, held, reduce]);
  return held ?? cam;
}

/** Scene px from the right (or top) edge where holding the finger keeps growing the object. */
const EDGE = 36;

export function SizeupPlay({ challenge: c, accent, onSubmit, busy }: PlayProps<SizeupChallenge, SizeupAnswer>) {
  const [cm, setCm] = useState(c.ref.cm);
  const clamp = (v: number) => Math.min(c.hi, Math.max(c.lo, v));
  const [held, setHeld] = useState<Camera | null>(null);
  const drag = useRef<{ id: number; off: number; cam: Camera; p: { x: number; y: number }; cm: number; raf: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  const st = sizeShape(c.target);
  const axisY = (c.target.axis ?? (c.target.dim === "height" || c.target.dim === "diameter" ? "y" : "x")) === "y";
  const refP: Placed = { item: c.ref, cm: c.ref.cm };

  /** A camera where both fit and the target, grown by `room`, still fits; the target grows from `left`. */
  const camFor = (size: number, room: number): Camera => {
    const kk = fit(refP, { item: c.target, cm: size * room });
    // The pair is centred as if the target were already `room` larger, so it has room to the right.
    const x = centres(refP, st.w * size * room, kk);
    return { k: kk, refX: x[0], left: x[1] - (st.w * size * room * kk) / 2 };
  };
  const cam = useCamera(camFor(cm, HEADROOM), held);
  const k = cam.k;
  const tH = st.h * cm * k, tW = st.w * cm * k;
  const tx = cam.left + tW / 2;

  /** Pointer position in scene units. */
  const scene = (e: React.PointerEvent) => {
    const el = svg.current, m = el?.getScreenCTM();
    if (!el || !m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };
  /** The counted size, in scene px, that a pointer position stands for. */
  const reach = (p: { x: number; y: number }, at: Camera) => (axisY ? GROUND - p.y : p.x - at.left);
  const atEdge = (p: { x: number; y: number }) => (axisY ? p.y < EDGE : p.x > VW - EDGE);

  /**
   * While the finger rests at the edge the object keeps growing and the camera zooms out with it;
   * once the finger comes back, the size follows it again from where it now is.
   */
  const edgeLoop = () => {
    const d = drag.current;
    if (!d) return;
    if (!atEdge(d.p) || d.cm >= c.hi) {
      d.raf = 0;
      return;
    }
    d.cm = clamp(d.cm * 1.012);
    d.cam = camFor(d.cm, 1.04);
    d.off = d.cm * d.cam.k - reach(d.p, d.cam);
    setCm(d.cm);
    setHeld(d.cam);
    d.raf = requestAnimationFrame(edgeLoop);
  };

  const onDown = (e: React.PointerEvent) => {
    if (busy) return;
    const p = scene(e);
    if (!p) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    // Grab the object where it is: the size follows the pointer from here, without a jump.
    drag.current = { id: e.pointerId, off: cm * cam.k - reach(p, cam), cam, p, cm, raf: 0 };
    setHeld(cam);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const p = scene(e);
    if (!p) return;
    d.p = p;
    if (atEdge(p) && reach(p, d.cam) + d.off >= d.cm * d.cam.k) {
      if (!d.raf) d.raf = requestAnimationFrame(edgeLoop);
      return;
    }
    d.cm = clamp(Math.max(1, reach(p, d.cam) + d.off) / d.cam.k);
    setCm(d.cm);
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    if (d.raf) cancelAnimationFrame(d.raf);
    drag.current = null;
    setHeld(null);
  };
  useEffect(() => () => {
    if (drag.current?.raf) cancelAnimationFrame(drag.current.raf);
  }, []);
  const nudge = (f: number) => setCm((v) => clamp(v * f));
  const onKey = (e: React.KeyboardEvent) => {
    const f = SIZE_KEYS[e.key];
    if (f) {
      e.preventDefault();
      nudge(e.shiftKey ? f ** 5 : f);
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
  const hx = cam.left + tW, hy = GROUND - tH;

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
          <path d={sizePath(sizeShape(c.ref), c.ref.cm * k, cam.refX, GROUND)} fill={REF_INK} />
          <Ribs item={c.ref} cm={c.ref.cm} k={k} x={cam.refX} />
          <Measure item={c.ref} cm={c.ref.cm} k={k} x={cam.refX} color={REF_INK} label={formatCm(c.ref.cm)} />
          <path d={sizePath(st, cm * k, tx, GROUND)} fill={accent} />
          <Ribs item={c.target} cm={cm} k={k} x={tx} />
          <Measure item={c.target} cm={cm} k={k} x={tx} color={accent} />
          <Names ref={c.ref} target={c.target} xs={[cam.refX, tx]} />
          <g transform={`translate(${hx} ${hy})`} className="pointer-events-none">
            <circle r={held ? 26 : 22} fill="#111" stroke={accent} strokeWidth={4} />
            <path d={axisY ? "M0 -9 L0 9 M-6 -3 L0 -9 L6 -3 M-6 3 L0 9 L6 3" : "M-9 0 L9 0 M-3 -6 L-9 0 L-3 6 M3 -6 L9 0 L3 6"} stroke={accent} strokeWidth={3.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </svg>
      </div>
      <div className="mt-2 flex items-center gap-3">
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
          <div className="font-display text-[clamp(32px,9vw,44px)] font-bold leading-none tracking-[-0.05em] tnum">{formatCm(cm)}</div>
          <div className="mt-1 text-[12px] text-white/35">{axisY ? "drag it up or down" : "drag it left or right"} · − + to fine-tune</div>
        </div>
        <div className="flex shrink-0 flex-col gap-1.5">
          <Nudge label="Grow 2%" onClick={() => nudge(1.02)} disabled={busy}>+</Nudge>
          <Nudge label="Shrink 2%" onClick={() => nudge(1 / 1.02)} disabled={busy}>−</Nudge>
        </div>
        <SubmitButton onClick={() => onSubmit({ cm: Math.round(cm * 1000) / 1000 })} disabled={busy} label={t.play.submit} className="!h-16 !w-16 shrink-0" />
      </div>
    </div>
  );
}

/** A small fine-tune key; holding it keeps stepping. */
function Nudge({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  const start = (e: React.PointerEvent) => {
    if (disabled) return;
    e.preventDefault();
    onClick();
    const repeat = (delay: number) => {
      timer.current = setTimeout(() => {
        onClick();
        repeat(Math.max(45, delay * 0.8));
      }, delay);
    };
    repeat(380);
  };
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      className="grid h-[30px] w-11 place-items-center rounded-full bg-white/10 font-display text-[20px] font-bold leading-none text-white/85 transition active:scale-95 active:bg-white/20 disabled:opacity-40"
      style={{ touchAction: "manipulation" }}
    >
      {children}
    </button>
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
