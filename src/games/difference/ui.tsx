"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { SubmitButton } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { Slider } from "@/components/ui/Slider";
import { gameCopy, t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import { DIFF_MAX, isSizeup, rings, shapeArea, type DiffShape, type DifferenceAnswer, type DifferenceChallenge, type DifferenceDetail } from "./core";
import { SizeupMini, SizeupPlay, SizeupResult } from "./sizeup-ui";

const toPct = (v: number) => Math.round(DIFF_MAX * v ** 1.7);
const path = (d: DiffShape, scale = 1) =>
  rings(d.kind)
    .map(
      (ring) =>
        ring
          .map(([x, y], i) => {
            const a = (d.rot * Math.PI) / 180, s = d.s * scale;
            const k = d.aspect ?? 1;
            const ux = x * k, uy = y / k;
            const px = d.x + s * (ux * Math.cos(a) - uy * Math.sin(a)), py = d.y + s * (ux * Math.sin(a) + uy * Math.cos(a));
            return `${i ? "L" : "M"}${px.toFixed(1)},${py.toFixed(1)}`;
          })
          .join(" ") + "Z",
    )
    .join(" ");

export function Shapes({ c, accent, ghost, hidden = false }: { c: Omit<DifferenceChallenge, "pct">; accent: string; ghost?: number; hidden?: boolean }) {
  const big = shapeArea(c.a) >= shapeArea(c.b) ? "a" : "b";
  const small = big === "a" ? c.b : c.a;
  const outline = c.variant === "outline";
  // Nested: the big one underneath.
  const order: ("a" | "b")[] = c.variant === "nested" ? [big, big === "a" ? "b" : "a"] : ["a", "b"];
  return (
    <svg viewBox="0 0 1000 640" className="h-full w-full overflow-visible">
      {order.map((k, i) => (
        <motion.path
          key={k}
          d={path(c[k])}
          fill={outline ? "none" : k === "a" ? accent : "#f4f4f0"}
          stroke={outline ? (k === "a" ? accent : "#f4f4f0") : c.variant === "nested" && k !== big ? "rgba(0,0,0,0.5)" : undefined}
          strokeWidth={outline ? 6 : 4}
          strokeLinejoin="round"
          initial={{ opacity: 0, scale: 0.6 }}
          animate={hidden ? { opacity: 0, scale: 0.9 } : { opacity: 1, scale: 1 }}
          transition={hidden ? { duration: 0.4 } : { delay: 0.1 + i * 0.12, type: "spring", stiffness: 260, damping: 22 }}
          style={{ transformOrigin: `${c[k].x}px ${c[k].y}px`, transformBox: "view-box" }}
        />
      ))}
      {ghost !== undefined && (
        // The small shape grown by your estimate, laid over the big one.
        <motion.path
          d={path({ ...small, x: (big === "a" ? c.a : c.b).x, y: (big === "a" ? c.a : c.b).y, rot: (big === "a" ? c.a : c.b).rot, kind: (big === "a" ? c.a : c.b).kind, s: (big === "a" ? c.a : c.b).s, aspect: (big === "a" ? c.a : c.b).aspect }, Math.sqrt((1 + ghost / 100) * shapeArea(small) / shapeArea(big === "a" ? c.a : c.b)))}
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

const LINE: Partial<Record<NonNullable<DifferenceChallenge["variant"]>, string>> = {
  nested: "one inside the other · how much bigger?",
  squash: "stretched · compare the areas",
  outline: "just outlines · how much bigger?",
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

/** Size it up (v4) since 2026-12-17; older runs keep the area comparison. */
export function Play(p: PlayProps<Any, Any>) {
  return isSizeup(p.challenge) ? <SizeupPlay {...p} /> : <AreaPlay {...p} />;
}
export function Result(p: ResultProps<Any, Any, Any>) {
  return isSizeup(p.outcome.challenge) ? <SizeupResult {...p} /> : <AreaResult {...p} />;
}
export function Mini(p: ResultProps<Any, Any, Any>) {
  return isSizeup(p.outcome.challenge) ? <SizeupMini {...p} /> : <AreaMini {...p} />;
}

function AreaPlay({ challenge, accent, onSubmit, busy }: PlayProps<Omit<DifferenceChallenge, "pct">, DifferenceAnswer>) {
  const [v, setV] = useState(0.45);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (!challenge.peekMs) return;
    const id = window.setTimeout(() => setHidden(true), challenge.peekMs + 400);
    return () => window.clearTimeout(id);
  }, [challenge.peekMs]);
  const pct = toPct(v);
  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-8">
      <div className="mb-3 h-7 text-[14px] font-semibold text-white/55">{challenge.peekMs ? (hidden ? "from memory now" : "only a quick look") : LINE[challenge.variant ?? "classic"] ?? gameCopy.difference.prompt}</div>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <Shapes c={challenge} accent={accent} hidden={hidden} />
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

function AreaResult({ outcome, accent }: ResultProps<DifferenceChallenge, DifferenceAnswer, DifferenceDetail>) {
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

function AreaMini({ outcome, accent }: ResultProps<DifferenceChallenge, DifferenceAnswer, DifferenceDetail>) {
  return (
    <div className="h-full w-full p-2">
      <Shapes c={outcome.challenge} accent={accent} />
    </div>
  );
}
