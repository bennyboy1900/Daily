"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { GetReady, Paused, SubmitButton } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { Histogram } from "@/components/ui/Histogram";
import { Slider } from "@/components/ui/Slider";
import { useMemorySequence } from "@/lib/hooks/useMemorySequence";
import { gameCopy, t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import { DOTS_MAX_GUESS, type DotsAnswer, type DotsChallenge, type DotsDetail } from "./core";

/** Non-linear mapping: more precision for small numbers, same range every round. */
const toGuess = (v: number) => Math.max(1, Math.round(1 + (DOTS_MAX_GUESS - 1) * v ** 1.8));
const fromGuess = (g: number) => ((g - 1) / (DOTS_MAX_GUESS - 1)) ** (1 / 1.8);

function Field({ dots, visible, color = "#f4f4f0", stagger = 0.004 }: { dots: [number, number, number][]; visible: boolean; color?: string; stagger?: number }) {
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full">
      {dots.map(([x, y, r], i) => (
        <motion.circle
          key={i}
          cx={x * 100}
          cy={y * 100}
          r={r * 100}
          fill={color}
          initial={{ opacity: 0, scale: 0.4 }}
          animate={{ opacity: visible ? 1 : 0, scale: visible ? 1 : 0.6 }}
          transition={{ duration: visible ? 0.12 : 0.18, delay: visible ? i * stagger : 0 }}
          style={{ transformOrigin: `${x * 100}px ${y * 100}px` }}
        />
      ))}
    </svg>
  );
}

export function Play({ challenge, accent, onSubmit, busy }: PlayProps<DotsChallenge, DotsAnswer>) {
  const { phase, restart, countdown } = useMemorySequence({ showMs: challenge.showMs, readyMs: 800, gapMs: 250 });
  const [v, setV] = useState(0.42);
  const guess = toGuess(v);
  const input = phase === "input";
  const nudge = (d: number) => setV(fromGuess(Math.min(DOTS_MAX_GUESS, Math.max(1, guess + d))));

  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-8">
      <div className="relative min-h-0 flex-1">
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="relative aspect-square h-full max-h-full max-w-full rounded-[26px] bg-white/[0.035]">
            <Field dots={challenge.dots} visible={phase === "show"} />
            {phase === "ready" && <GetReady active={countdown} accent={accent} text={gameCopy.dots.prompt} />}
            {input && (
              <motion.div className="absolute inset-0 grid place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <span className="font-display text-[clamp(72px,18vw,120px)] font-bold leading-none tracking-[-0.06em] tnum" style={{ color: accent }}>
                  {guess}
                </span>
              </motion.div>
            )}
          </div>
        </div>
      </div>
      {phase === "paused" && <Paused onResume={restart} />}
      <motion.div className="mt-5 flex items-center gap-3" initial={false} animate={{ opacity: input ? 1 : 0.15 }} style={{ pointerEvents: input ? "auto" : "none" }}>
        <button className="icon-btn shrink-0 !bg-white/[0.08] text-[22px] font-semibold" onClick={() => nudge(-1)} aria-label="One less">−</button>
        <Slider value={v} onChange={setV} label="Your guess" valueText={`${guess} dots`} track={`linear-gradient(90deg, ${accent}33, ${accent})`} thickness={12} knob={34} />
        <button className="icon-btn shrink-0 !bg-white/[0.08] text-[22px] font-semibold" onClick={() => nudge(1)} aria-label="One more">+</button>
        <SubmitButton onClick={() => onSubmit({ guess })} disabled={!input || busy} label={t.play.submit} className="ml-1 !h-16 !w-16 shrink-0" />
      </motion.div>
    </div>
  );
}

const BUCKETS = 29; // ratio buckets −14..14 (×1.06 each)

export function ratioHistogram(buckets: Record<string, number> | null) {
  return Array.from({ length: BUCKETS }, (_, i) => buckets?.[`r:${i - 14}`] ?? 0);
}

export function Result({ outcome, accent }: ResultProps<DotsChallenge, DotsAnswer, DotsDetail>) {
  const actual = outcome.detail.actual;
  const avg = outcome.community?.avg?.guess;
  const buckets = outcome.community?.buckets ?? null;
  const pos = (g: number) => Math.log(g / actual) / Math.log(1.06) + 14.5;
  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex min-h-0 flex-1 justify-center">
        <div className="aspect-square h-full max-h-[220px] rounded-[20px] bg-white/[0.035]">
          <Field dots={outcome.challenge.dots} visible stagger={0.01} />
        </div>
      </div>
      <StatRow
        stats={[
          { label: t.play.actual, value: actual, color: "#fff" },
          { label: "your guess", value: outcome.answer.guess, color: accent },
          ...(avg !== undefined ? [{ label: t.play.average, value: Math.round(avg) }] : []),
        ]}
      />
      {buckets && (
        <Histogram
          values={ratioHistogram(buckets)}
          accent="rgba(255,255,255,0.3)"
          markers={[{ at: 14.5, color: "#fff", label: `${actual}` }, { at: pos(outcome.answer.guess), color: accent, label: t.play.you }]}
          labels={[`${Math.round(actual * 1.06 ** -14)}`, `${Math.round(actual * 1.06 ** 14)}`]}
          height={64}
        />
      )}
    </div>
  );
}

export function Mini({ outcome }: ResultProps<DotsChallenge, DotsAnswer, DotsDetail>) {
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full p-2">
      {outcome.challenge.dots.map(([x, y, r], i) => (
        <circle key={i} cx={x * 100} cy={y * 100} r={r * 100} fill="#f4f4f0" />
      ))}
    </svg>
  );
}
