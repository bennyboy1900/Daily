"use client";

import { motion, useReducedMotion } from "motion/react";
import { useMemo, useState } from "react";
import { MemoryTimer } from "@/components/shell/Countdown";
import { createRng } from "@/lib/rng";
import { GetReady, Paused, SubmitButton } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { Histogram } from "@/components/ui/Histogram";
import { Slider } from "@/components/ui/Slider";
import { useMemorySequence } from "@/lib/hooks/useMemorySequence";
import { gameCopy, t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import { DOT_COLOR_NAMES, DOT_COLORS, DOTS_MAX_GUESS, placeDots, type DotsAnswer, type DotsChallenge, type DotsDetail } from "./core";

/** Non-linear mapping: more precision for small numbers, same range every round. */
const toGuess = (v: number) => Math.max(1, Math.round(1 + (DOTS_MAX_GUESS - 1) * v ** 1.8));
const fromGuess = (g: number) => ((g - 1) / (DOTS_MAX_GUESS - 1)) ** (1 / 1.8);

/**
 * Dot field. Radius is animated instead of a CSS scale, which keeps circles
 * round on iOS Safari (scaled SVG circles there can render as squares).
 */
function Field({ c, visible, stagger = 0.004, dimOthers = false, ghost }: { c: DotsChallenge; visible: boolean; stagger?: number; dimOthers?: boolean; ghost?: { n: number; color: string } }) {
  const reduce = useReducedMotion();
  const ghostDots = useMemo(() => {
    if (!ghost || ghost.n < 1) return [];
    try {
      return placeDots(createRng(`ghost:${ghost.n}:${c.dots.length}:${c.layout}`), ghost.n, c.layout, false, c.spin !== undefined);
    } catch {
      return [];
    }
  }, [ghost, c.dots.length, c.layout, c.spin]);
  const waves = c.mode === "waves" && c.waveMs;
  const spin = visible && c.spin && !reduce ? c.spin : 0;
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full overflow-visible">
      {ghostDots.map(([x, y, r], i) => (
        <motion.circle key={`g${i}`} cx={x * 100} cy={y * 100} fill={ghost!.color} initial={{ r: 0, opacity: 0 }} animate={{ r: r * 100, opacity: 0.22 }} transition={{ delay: 0.35 + i * 0.006, duration: 0.3 }} />
      ))}
      <motion.g
        initial={{ rotate: 0 }}
        animate={{ rotate: spin }}
        transition={{ duration: c.showMs / 1000, ease: "linear" }}
        style={{ transformOrigin: "50px 50px", transformBox: "view-box" }}
      >
        {c.dots.map(([x, y, r, col, w], i) => {
          const fill = col !== undefined && c.palette ? c.palette[col]! : "#f4f4f0";
          const other = dimOthers && c.target !== undefined && col !== c.target;
          if (waves && visible) {
            const start = (w ?? 0) * (c.waveMs! / 1000);
            const dur = c.waveMs! / 1000;
            return (
              <motion.circle
                key={i}
                cx={x * 100}
                cy={y * 100}
                fill={fill}
                initial={{ r: 0, opacity: 0 }}
                animate={{ r: [0, r * 100, r * 100, r * 60], opacity: [0, 1, 1, 0] }}
                transition={{ duration: dur, delay: start + (i % 7) * 0.012, times: [0, 0.14, 0.82, 1] }}
              />
            );
          }
          return (
            <motion.circle
              key={i}
              cx={x * 100}
              cy={y * 100}
              fill={fill}
              initial={{ r: 0, opacity: 0 }}
              animate={{ r: visible ? r * 100 : r * 60, opacity: visible ? (other ? 0.28 : 1) : 0 }}
              transition={{ duration: visible ? 0.14 : 0.18, delay: visible ? i * stagger : 0 }}
            />
          );
        })}
      </motion.g>
    </svg>
  );
}

/** "count only ● yellow" line for color rounds; "count every wave" for waves. */
function Task({ c }: { c: DotsChallenge }) {
  if (c.target !== undefined && c.palette) {
    const color = c.palette[c.target]!;
    const name = DOT_COLOR_NAMES[DOT_COLORS.indexOf(color as (typeof DOT_COLORS)[number])] ?? "";
    return (
      <span className="inline-flex items-center gap-2">
        count only
        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[#111]" style={{ background: color }}>
          <span className="h-2 w-2 rounded-full bg-black/40" />
          {name}
        </span>
      </span>
    );
  }
  if (c.mode === "waves") return <span>dots come in waves · count them all</span>;
  if (c.mode === "spin") return <span>the field turns · count them all</span>;
  return <span>{gameCopy.dots.prompt}</span>;
}

export function Play({ challenge, accent, onSubmit, busy }: PlayProps<DotsChallenge, DotsAnswer>) {
  const { phase, restart, countdown } = useMemorySequence({ showMs: challenge.showMs, readyMs: 800, gapMs: 250 });
  const [v, setV] = useState(0.42);
  const guess = toGuess(v);
  const input = phase === "input";
  const nudge = (d: number) => setV(fromGuess(Math.min(DOTS_MAX_GUESS, Math.max(1, guess + d))));

  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-14 game-surface sm:px-8">
      <MemoryTimer compact={false} ms={challenge.showMs} running={phase === "show"} />
      <div className="mb-3 flex h-8 items-center text-[14px] font-semibold text-white/60">
        <Task c={challenge} />
      </div>
      <div className="relative min-h-0 flex-1">
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="relative aspect-square h-full max-h-full max-w-full rounded-[26px] bg-white/[0.035]">
            <Field c={challenge} visible={phase === "show"} />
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
        <div className="relative aspect-square h-full max-h-[240px] rounded-[20px] bg-white/[0.035]">
          <Field c={{ ...outcome.challenge, mode: "plain", spin: undefined }} visible stagger={0.01} dimOthers ghost={{ n: outcome.answer.guess, color: accent }} />
        </div>
      </div>
      <div className="-mt-1 flex items-center justify-center gap-4 text-[11px] font-semibold text-white/45">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#f4f4f0]" style={outcome.challenge.target !== undefined && outcome.challenge.palette ? { background: outcome.challenge.palette[outcome.challenge.target] } : undefined} />actual</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: accent, opacity: 0.45 }} />your guess</span>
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
      {outcome.challenge.dots.map(([x, y, r, col], i) => (
        <circle key={i} cx={x * 100} cy={y * 100} r={r * 100} fill={col !== undefined && outcome.challenge.palette ? outcome.challenge.palette[col] : "#f4f4f0"} />
      ))}
    </svg>
  );
}
