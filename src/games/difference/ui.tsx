"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { SubmitButton } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { Slider } from "@/components/ui/Slider";
import { gameCopy, t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import { DIFF_MAX, rings, shapeArea, type DiffShape, type DifferenceAnswer, type DifferenceChallenge, type DifferenceDetail } from "./core";

const toPct = (v: number) => Math.round(DIFF_MAX * v ** 1.7);
const path = (d: DiffShape, scale = 1) =>
  rings(d.kind)
    .map(
      (ring) =>
        ring
          .map(([x, y], i) => {
            const a = (d.rot * Math.PI) / 180, s = d.s * scale;
            const px = d.x + s * (x * Math.cos(a) - y * Math.sin(a)), py = d.y + s * (x * Math.sin(a) + y * Math.cos(a));
            return `${i ? "L" : "M"}${px.toFixed(1)},${py.toFixed(1)}`;
          })
          .join(" ") + "Z",
    )
    .join(" ");

export function Shapes({ c, accent, ghost }: { c: Omit<DifferenceChallenge, "pct">; accent: string; ghost?: number }) {
  const big = shapeArea(c.a) >= shapeArea(c.b) ? "a" : "b";
  const small = big === "a" ? c.b : c.a;
  return (
    <svg viewBox="0 0 1000 640" className="h-full w-full overflow-visible">
      {(["a", "b"] as const).map((k, i) => (
        <motion.path
          key={k}
          d={path(c[k])}
          fill={k === "a" ? accent : "#f4f4f0"}
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 + i * 0.12, type: "spring", stiffness: 260, damping: 22 }}
          style={{ transformOrigin: `${c[k].x}px ${c[k].y}px`, transformBox: "view-box" }}
        />
      ))}
      {ghost !== undefined && (
        // The small shape grown by your estimate, laid over the big one.
        <motion.path
          d={path({ ...small, x: (big === "a" ? c.a : c.b).x, y: (big === "a" ? c.a : c.b).y, rot: (big === "a" ? c.a : c.b).rot, kind: (big === "a" ? c.a : c.b).kind, s: (big === "a" ? c.a : c.b).s }, Math.sqrt((1 + ghost / 100) * shapeArea(small) / shapeArea(big === "a" ? c.a : c.b)))}
          fill="none"
          stroke="#fff"
          strokeWidth={5}
          strokeDasharray="14 10"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
        />
      )}
    </svg>
  );
}

export function Play({ challenge, accent, onSubmit, busy }: PlayProps<Omit<DifferenceChallenge, "pct">, DifferenceAnswer>) {
  const [v, setV] = useState(0.45);
  const pct = toPct(v);
  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-8">
      <div className="mb-3 h-7 text-[14px] font-semibold text-white/55">{gameCopy.difference.prompt}</div>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <Shapes c={challenge} accent={accent} />
      </div>
      <div className="mt-4 text-center font-display text-[64px] font-bold leading-none tracking-[-0.06em] tnum">
        <span className="text-white/45">+</span>
        {pct}
        <span className="text-[32px] text-white/45">%</span>
      </div>
      <div className="mt-4 flex items-center gap-4">
        <Slider value={v} onChange={setV} label="Percent bigger" valueText={`${pct} percent bigger`} track={`linear-gradient(90deg, rgba(255,255,255,0.12), ${accent})`} thickness={12} knob={34} />
        <SubmitButton onClick={() => onSubmit({ pct })} disabled={busy} label={t.play.submit} className="!h-16 !w-16 shrink-0" />
      </div>
    </div>
  );
}

export function Result({ outcome, accent }: ResultProps<DifferenceChallenge, DifferenceAnswer, DifferenceDetail>) {
  const d = outcome.detail;
  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <div className="h-full max-h-[220px] w-full">
          <Shapes c={outcome.challenge} accent={accent} ghost={outcome.answer.pct} />
        </div>
      </div>
      <p className="text-center text-[13px] text-white/45">dashed: the big one at the size you guessed</p>
      <StatRow
        stats={[
          { label: t.play.actual, value: `+${d.actual}%`, color: "#fff" },
          { label: "your estimate", value: `+${outcome.answer.pct}%`, color: accent },
        ]}
      />
    </div>
  );
}

export function Mini({ outcome, accent }: ResultProps<DifferenceChallenge, DifferenceAnswer, DifferenceDetail>) {
  return (
    <div className="h-full w-full p-2">
      <Shapes c={outcome.challenge} accent={accent} />
    </div>
  );
}
