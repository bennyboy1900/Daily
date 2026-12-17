"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { SubmitButton } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { Histogram } from "@/components/ui/Histogram";
import { Slider } from "@/components/ui/Slider";
import { gameCopy, t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import { RATIO_COLORS, type Prim, type RatioAnswer, type RatioChallenge, type RatioDetail } from "./core";

function PrimShape({ p, fill, stroke }: { p: Prim; fill: string; stroke?: string }) {
  const s = stroke ? { stroke, strokeWidth: 3, vectorEffect: "non-scaling-stroke" as const } : {};
  switch (p.t) {
    case "rect":
      return <rect x={p.x} y={p.y} width={p.w} height={p.h} fill={fill} {...s} />;
    case "circle":
      return <circle cx={p.cx} cy={p.cy} r={p.r} fill={fill} {...s} />;
    case "poly":
      return <polygon points={p.pts.map((q) => q.join(",")).join(" ")} fill={fill} {...s} />;
    case "sector": {
      const x0 = p.cx + p.r * Math.cos(p.a0), y0 = p.cy + p.r * Math.sin(p.a0);
      const x1 = p.cx + p.r * Math.cos(p.a1), y1 = p.cy + p.r * Math.sin(p.a1);
      const large = p.a1 - p.a0 > Math.PI ? 1 : 0;
      return <path d={`M${p.cx},${p.cy} L${x0},${y0} A${p.r},${p.r} 0 ${large} 1 ${x1},${y1} Z`} fill={fill} {...s} />;
    }
    case "ring": {
      if (p.a1 - p.a0 >= Math.PI * 2 - 1e-6) {
        const c = (r: number) => `M${p.cx - r},${p.cy} a${r},${r} 0 1 0 ${2 * r},0 a${r},${r} 0 1 0 ${-2 * r},0`;
        return <path d={`${c(p.r1)} ${c(p.r0)}`} fillRule="evenodd" fill={fill} {...s} />;
      }
      const pt = (r: number, a: number) => `${p.cx + r * Math.cos(a)},${p.cy + r * Math.sin(a)}`;
      const large = p.a1 - p.a0 > Math.PI ? 1 : 0;
      return <path d={`M${pt(p.r1, p.a0)} A${p.r1},${p.r1} 0 ${large} 1 ${pt(p.r1, p.a1)} L${pt(p.r0, p.a1)} A${p.r0},${p.r0} 0 ${large} 0 ${pt(p.r0, p.a0)} Z`} fill={fill} {...s} />;
    }
  }
}

const groupColor = (accent: string, i: number) => (i === 0 ? accent : RATIO_COLORS[i - 1] ?? "#fff");

export function Shape({ c, accent, base = "#3a3a3c" }: { c: Omit<RatioChallenge, "pct">; accent: string; base?: string }) {
  return (
    <svg viewBox={`-8 -8 ${c.w + 16} ${c.h + 16}`} className="h-full w-full" style={{ maxHeight: "100%" }}>
      <PrimShape p={c.frame} fill={base} />
      {c.groups
        ? c.groups.flatMap((g, gi) => g.map((p, i) => <PrimShape key={`${gi}-${i}`} p={p} fill={groupColor(accent, gi)} stroke="rgba(0,0,0,0.5)" />))
        : c.accent.map((p, i) => <PrimShape key={i} p={p} fill={accent} />)}
      {c.outlines.map((p, i) => (
        <PrimShape key={`o${i}`} p={p} fill="none" stroke="rgba(0,0,0,0.55)" />
      ))}
      {(c.kind === "blocks" || c.kind === "grid") && !c.groups && c.accent.map((p, i) => <PrimShape key={`a${i}`} p={p} fill="none" stroke="rgba(0,0,0,0.55)" />)}
    </svg>
  );
}

/** Bar with k−1 handles: drag them to split 100 % into k colored parts. */
function SplitBar({ cuts, onChange, colors }: { cuts: number[]; onChange: (c: number[]) => void; colors: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const active = useRef<number | null>(null);
  const parts = [...cuts, 100].map((c, i) => c - (i ? cuts[i - 1]! : 0));
  const move = (clientX: number) => {
    const el = ref.current;
    const i = active.current;
    if (!el || i === null) return;
    const r = el.getBoundingClientRect();
    const v = Math.round(((clientX - r.left) / r.width) * 100);
    const lo = (i ? cuts[i - 1]! : 0) + 1, hi = (i < cuts.length - 1 ? cuts[i + 1]! : 100) - 1;
    const next = cuts.slice();
    next[i] = Math.max(lo, Math.min(hi, v));
    onChange(next);
  };
  return (
    <div
      ref={ref}
      className="relative h-14 w-full touch-none select-none"
      onPointerDown={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const v = ((e.clientX - r.left) / r.width) * 100;
        active.current = cuts.reduce((best, c, i) => (Math.abs(c - v) < Math.abs(cuts[best]! - v) ? i : best), 0);
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e.clientX);
      }}
      onPointerMove={(e) => active.current !== null && move(e.clientX)}
      onPointerUp={() => (active.current = null)}
      onPointerCancel={() => (active.current = null)}
    >
      <div className="absolute inset-0 flex overflow-hidden rounded-2xl">
        {parts.map((p, i) => (
          <div key={i} className="grid h-full place-items-center font-display text-[18px] font-bold tnum text-black/75" style={{ width: `${p}%`, background: colors[i] }}>
            {p >= 8 ? `${p}%` : ""}
          </div>
        ))}
      </div>
      {cuts.map((c, i) => (
        <button
          key={i}
          type="button"
          role="slider"
          aria-label={`Split ${i + 1}`}
          aria-valuenow={c}
          aria-valuemin={0}
          aria-valuemax={100}
          className="absolute top-1/2 h-[68px] w-7 -translate-x-1/2 -translate-y-1/2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white"
          style={{ left: `${c}%` }}
          onKeyDown={(e) => {
            const d = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
            if (!d) return;
            e.preventDefault();
            const lo = (i ? cuts[i - 1]! : 0) + 1, hi = (i < cuts.length - 1 ? cuts[i + 1]! : 100) - 1;
            const next = cuts.slice();
            next[i] = Math.max(lo, Math.min(hi, c + d));
            onChange(next);
          }}
        >
          <span className="absolute left-1/2 top-0 h-full w-[5px] -translate-x-1/2 rounded-full bg-white shadow-[0_0_0_2px_rgba(0,0,0,0.35),0_6px_18px_rgba(0,0,0,0.45)]" />
        </button>
      ))}
    </div>
  );
}

/** Glimpse rounds: the shape is visible for `ms`, then only its outline stays. */
function usePeek(ms: number | undefined) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (!ms) return;
    const id = window.setTimeout(() => setHidden(true), ms + 450);
    return () => window.clearTimeout(id);
  }, [ms]);
  return hidden;
}

export function Play({ challenge, accent, onSubmit, busy }: PlayProps<Omit<RatioChallenge, "pct">, RatioAnswer>) {
  const hidden = usePeek(challenge.peekMs);
  const [v, setV] = useState(0.5);
  const k = challenge.groups?.length ?? 0;
  const [cuts, setCuts] = useState(() => Array.from({ length: Math.max(0, k - 1) }, (_, i) => Math.round(((i + 1) * 100) / k)));
  const pct = Math.round(v * 100);
  const colors = Array.from({ length: k }, (_, i) => groupColor(accent, i));
  const parts = [...cuts, 100].map((c, i) => c - (i ? cuts[i - 1]! : 0));
  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-8">
      <div className="mb-3 flex h-7 items-center justify-between gap-3 text-[14px] font-semibold text-white/55">
        <span>{challenge.peekMs ? (hidden ? "from memory now" : "only a quick look") : k ? "split 100 % between the colors" : gameCopy.ratio.prompt}</span>
        {challenge.peekMs && (
          <span className="h-1.5 w-20 overflow-hidden rounded-full bg-white/10">
            <motion.span className="block h-full rounded-full" style={{ background: accent, transformOrigin: "left" }} initial={{ scaleX: 1 }} animate={{ scaleX: 0 }} transition={{ delay: 0.45, duration: challenge.peekMs / 1000, ease: "linear" }} />
          </span>
        )}
      </div>
      <motion.div className="relative flex min-h-0 flex-1 items-center justify-center p-2" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 26 }}>
        <motion.div className="absolute inset-2" initial={false} animate={{ opacity: hidden ? 0 : 1, filter: hidden ? "blur(14px)" : "blur(0px)" }} transition={{ duration: 0.45 }}>
          <Shape c={challenge} accent={accent} />
        </motion.div>
        {hidden && (
          <motion.div className="absolute inset-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
            <Shape c={{ ...challenge, accent: [], groups: undefined, outlines: [] }} accent={accent} base="rgba(255,255,255,0.06)" />
          </motion.div>
        )}
      </motion.div>
      {k ? (
        <div className="mt-5 flex items-center gap-4">
          <SplitBar cuts={cuts} onChange={setCuts} colors={colors} />
          <SubmitButton onClick={() => onSubmit({ pct: parts[0]!, parts })} disabled={busy} label={t.play.submit} className="!h-16 !w-16 shrink-0" />
        </div>
      ) : (
        <>
          <div className="mt-4 text-center font-display text-[64px] font-bold leading-none tracking-[-0.06em] tnum">
            {pct}
            <span className="text-[32px] text-white/45">%</span>
          </div>
          <div className="mt-4 flex items-center gap-4">
            <Slider value={v} onChange={setV} label="Bright share" valueText={`${pct} percent`} track={`linear-gradient(90deg, ${accent} ${pct}%, rgba(255,255,255,0.12) ${pct}%)`} thickness={12} knob={34} />
            <SubmitButton onClick={() => onSubmit({ pct })} disabled={busy} label={t.play.submit} className="!h-16 !w-16 shrink-0" />
          </div>
        </>
      )}
    </div>
  );
}

/** Actual vs. your split as two segmented bars. */
function SplitCompare({ actual, mine, accent }: { actual: number[]; mine: number[]; accent: string }) {
  return (
    <div className="flex flex-col gap-2.5">
      {[{ label: t.play.actual, v: actual }, { label: "your split", v: mine }].map((row, ri) => (
        <div key={row.label}>
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-white/45">{row.label}</div>
          <div className="flex h-8 overflow-hidden rounded-xl">
            {row.v.map((p, i) => (
              <motion.div key={i} className="grid h-full place-items-center text-[12px] font-bold tnum text-black/75" style={{ background: groupColor(accent, i), opacity: ri ? 0.85 : 1 }} initial={{ width: 0 }} animate={{ width: `${p}%` }} transition={{ delay: 0.2 + ri * 0.2, type: "spring", stiffness: 140, damping: 22 }}>
                {p >= 9 ? `${Math.round(p)}%` : ""}
              </motion.div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function Result({ outcome, accent }: ResultProps<RatioChallenge, RatioAnswer, RatioDetail>) {
  const actual = outcome.detail.actual;
  const mine = outcome.answer.pct;
  const avg = outcome.community?.avg?.pct;
  const buckets = outcome.community?.buckets;
  const actuals = outcome.detail.actuals;
  if (actuals && outcome.answer.parts) {
    return (
      <div className="flex h-full flex-col gap-4">
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <div className="h-full max-h-[200px] w-2/3">
            <Shape c={outcome.challenge} accent={accent} />
          </div>
        </div>
        <SplitCompare actual={actuals} mine={outcome.answer.parts} accent={accent} />
        <StatRow stats={[{ label: "off by", value: `${outcome.detail.diff} pts` }]} />
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex min-h-0 flex-1 items-center justify-center gap-5">
        <div className="h-full max-h-[200px] w-1/2">
          <Shape c={outcome.challenge} accent={accent} />
        </div>
        <div className="relative h-full max-h-[200px] w-14 overflow-hidden rounded-2xl bg-white/[0.07]">
          <motion.span className="absolute inset-x-0 bottom-0 rounded-2xl" style={{ background: accent, height: `${actual}%`, transformOrigin: "bottom" }} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: 0.25, type: "spring", stiffness: 120, damping: 20 }} />
          <motion.span className="absolute inset-x-0 h-[3px] bg-white" style={{ bottom: `${mine}%` }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }} />
        </div>
      </div>
      <StatRow
        stats={[
          { label: t.play.actual, value: `${actual}%`, color: accent },
          { label: "your estimate", value: `${mine}%`, color: "#fff" },
          ...(avg !== undefined ? [{ label: t.play.average, value: `${avg.toFixed(1)}%` }] : []),
        ]}
      />
      {buckets && (
        <Histogram
          values={Array.from({ length: 50 }, (_, i) => buckets[`p:${i}`] ?? 0)}
          accent="rgba(255,255,255,0.3)"
          markers={[{ at: actual / 2, color: accent, label: `${actual}%` }, { at: mine / 2, color: "#fff", label: t.play.you }]}
          labels={["0%", "100%"]}
          height={56}
        />
      )}
    </div>
  );
}

export function Mini({ outcome, accent }: ResultProps<RatioChallenge, RatioAnswer, RatioDetail>) {
  return (
    <div className="h-full w-full p-2">
      <Shape c={outcome.challenge} accent={accent} />
    </div>
  );
}
