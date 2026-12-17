"use client";

import { Check, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { Flag } from "@/components/geo/Flag";
import { Aurora, DriftingOutline, SpinningGlobe } from "@/components/geo/GeoBackdrop";
import { Question } from "@/components/knowledge/Question";
import { StatRow } from "@/components/results/Stats";
import type { PlayProps, ResultProps } from "../ui-types";
import type { FlagsAnswer, FlagsChallenge, FlagsDetail } from "./core";

/** The flag fills its tile without cropping (Nepal, Switzerland, Qatar keep their shape). */
function Tile({ cc, size }: { cc: string; size: number }) {
  return <Flag cc={cc} size={size} rounded={5} className="max-h-full max-w-full" />;
}

export function Play({ challenge: c, accent, onSubmit, busy }: PlayProps<FlagsChallenge, FlagsAnswer>) {
  const [picked, setPicked] = useState<number | null>(null);
  const reduce = useReducedMotion();
  const pick = (i: number) => {
    if (picked !== null || busy) return;
    setPicked(i);
    // A short beat so the tap registers, then straight on.
    window.setTimeout(() => onSubmit({ index: i }), reduce ? 0 : 160);
  };
  const byFlag = c.mode === "flag";
  return (
    <div className="absolute inset-0 isolate flex flex-col px-5 pb-6 pt-16 game-surface sm:px-10 sm:pb-8">
      <Aurora accent={accent} />
      <SpinningGlobe accent={accent} corner="br" size={380} opacity={0.14} />
      {byFlag && <DriftingOutline cc={c.target.cc} accent={accent} w={300} h={260} fill={0.08} stroke={0.3} className="absolute left-1/2 top-[6%] -z-10 h-[34%] w-[80%] -translate-x-1/2" />}
      {byFlag ? (
        <Question kicker="flags" text={`Which is the flag of ${c.target.name}?`} accent={accent} size="lg" />
      ) : (
        <div className="flex flex-col items-center gap-3">
          <Question kicker="flags" text="Which country flies this flag?" accent={accent} />
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mt-1">
            <Flag cc={c.target.cc} size={96} rounded={8} />
          </motion.div>
        </div>
      )}
      <div className="flex flex-1 items-center justify-center">
        <div className="grid w-full max-w-[460px] grid-cols-3 gap-2.5 sm:gap-3">
          {c.options.map((o, i) => (
            <motion.button
              key={i}
              onClick={() => pick(i)}
              disabled={busy || picked !== null}
              className={`relative grid place-items-center overflow-hidden rounded-2xl bg-white/[0.05] p-2.5 transition-colors hover:bg-white/[0.09] ${byFlag ? "aspect-[4/3]" : "min-h-[64px]"}`}
              style={picked === i ? { boxShadow: `0 0 0 3px ${accent}` } : undefined}
              initial={reduce ? false : { opacity: 0, rotateY: 90, scale: 0.9 }}
              animate={{ opacity: picked !== null && picked !== i ? 0.45 : 1, rotateY: 0, scale: picked === i ? 1.06 : 1 }}
              whileHover={reduce ? undefined : { y: -3 }}
              transition={{ delay: reduce ? 0 : 0.08 + i * 0.05, type: "spring", stiffness: 260, damping: 20 }}
              aria-label={byFlag ? `Flag ${i + 1}` : o.name}
            >
              {byFlag ? <Tile cc={o.cc} size={64} /> : <span className="text-center text-[14px] font-semibold leading-tight sm:text-[15px]">{o.name}</span>}
            </motion.button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Result({ outcome, accent }: ResultProps<FlagsChallenge, FlagsAnswer, FlagsDetail>) {
  const c = outcome.challenge;
  const d = outcome.detail;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Flag cc={c.target.cc} size={44} />
        <div>
          <div className="text-[13px] font-semibold uppercase tracking-[0.06em] text-white/45">{d.correct ? "right" : "it was"}</div>
          <div className="font-display text-[22px] font-bold leading-tight">{c.target.name}</div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {c.options.map((o, i) => {
          const right = i === d.index, mine = i === outcome.answer.index;
          return (
            <motion.div
              key={i}
              className="relative flex flex-col items-center gap-1 rounded-xl bg-white/[0.04] p-2"
              style={right ? { boxShadow: "0 0 0 2px #4ade80" } : mine ? { boxShadow: `0 0 0 2px ${accent}` } : undefined}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: right || mine ? 1 : 0.6, y: 0 }}
              transition={{ delay: 0.1 + i * 0.03 }}
            >
              <div className="grid h-[34px] place-items-center"><Flag cc={o.cc} size={30} rounded={4} /></div>
              <div className="line-clamp-1 text-center text-[11px] font-medium text-white/70">{o.name}</div>
              {(right || mine) && (
                <span className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full" style={{ background: right ? "#4ade80" : accent, color: "#111" }}>
                  {right ? <Check size={12} strokeWidth={3} /> : <X size={12} strokeWidth={3} />}
                </span>
              )}
            </motion.div>
          );
        })}
      </div>
      <StatRow stats={[{ label: "answer", value: d.correct ? "✓" : "✗", color: d.correct ? "#4ade80" : accent }, { label: "time", value: `${d.seconds.toFixed(1)} s` }]} />
    </div>
  );
}

export function Mini({ outcome }: ResultProps<FlagsChallenge, FlagsAnswer, FlagsDetail>) {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <Flag cc={outcome.challenge.target.cc} size={40} />
    </div>
  );
}
