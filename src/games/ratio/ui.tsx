"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { SubmitButton } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { Histogram } from "@/components/ui/Histogram";
import { Slider } from "@/components/ui/Slider";
import { gameCopy, t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import type { Prim, RatioAnswer, RatioChallenge, RatioDetail } from "./core";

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
  }
}

export function Shape({ c, accent, base = "#3a3a3c" }: { c: Omit<RatioChallenge, "pct">; accent: string; base?: string }) {
  return (
    <svg viewBox={`-8 -8 ${c.w + 16} ${c.h + 16}`} className="h-full w-full" style={{ maxHeight: "100%" }}>
      <PrimShape p={c.frame} fill={base} />
      {c.accent.map((p, i) => (
        <PrimShape key={i} p={p} fill={accent} />
      ))}
      {c.outlines.map((p, i) => (
        <PrimShape key={`o${i}`} p={p} fill="none" stroke="rgba(0,0,0,0.55)" />
      ))}
      {c.kind === "blocks" && c.accent.map((p, i) => <PrimShape key={`a${i}`} p={p} fill="none" stroke="rgba(0,0,0,0.55)" />)}
    </svg>
  );
}

export function Play({ challenge, accent, onSubmit, busy }: PlayProps<Omit<RatioChallenge, "pct">, RatioAnswer>) {
  const [v, setV] = useState(0.5);
  const pct = Math.round(v * 100);
  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-8">
      <div className="mb-3 h-7 text-[14px] font-semibold text-white/55">{gameCopy.ratio.prompt}</div>
      <motion.div className="flex min-h-0 flex-1 items-center justify-center p-2" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 26 }}>
        <Shape c={challenge} accent={accent} />
      </motion.div>
      <div className="mt-4 text-center font-display text-[64px] font-bold leading-none tracking-[-0.06em] tnum">
        {pct}
        <span className="text-[32px] text-white/45">%</span>
      </div>
      <div className="mt-4 flex items-center gap-4">
        <Slider value={v} onChange={setV} label="Bright share" valueText={`${pct} percent`} track={`linear-gradient(90deg, ${accent} ${pct}%, rgba(255,255,255,0.12) ${pct}%)`} thickness={12} knob={34} />
        <SubmitButton onClick={() => onSubmit({ pct })} disabled={busy} label={t.play.submit} className="!h-16 !w-16 shrink-0" />
      </div>
    </div>
  );
}

export function Result({ outcome, accent }: ResultProps<RatioChallenge, RatioAnswer, RatioDetail>) {
  const actual = outcome.detail.actual;
  const mine = outcome.answer.pct;
  const avg = outcome.community?.avg?.pct;
  const buckets = outcome.community?.buckets;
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
