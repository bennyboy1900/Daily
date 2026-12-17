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
import { DOT_COLOR_NAMES, DOT_COLORS, guessRange, placeDots, shapeName, type DotMode, type DotShape, type DotsAnswer, type DotsChallenge, type DotsDetail } from "./core";

/** Slider mapping for a round's range: a power curve for small ranges, logarithmic for big swarms. */
function mapping(c: DotsChallenge) {
  const { min, max } = guessRange(c);
  if (max > 600) {
    const snap = (g: number) => (g >= 1000 ? Math.round(g / 20) * 20 : g >= 300 ? Math.round(g / 10) * 10 : Math.round(g / 5) * 5);
    return {
      to: (v: number) => Math.max(min, Math.min(max, snap(Math.exp(Math.log(min) + v * (Math.log(max) - Math.log(min)))))),
      from: (g: number) => (Math.log(g) - Math.log(min)) / (Math.log(max) - Math.log(min)),
      step: (g: number) => (g >= 1000 ? 20 : g >= 300 ? 10 : 5),
    };
  }
  return {
    to: (v: number) => Math.max(min, Math.round(min + (max - min) * v ** 1.8)),
    from: (g: number) => ((g - min) / (max - min)) ** (1 / 1.8),
    step: () => 1,
  };
}

const WHITE = "#f4f4f0";

/** One mark: a circle (radius animated, which keeps it round on iOS Safari) or a square/triangle. */
function Mark({ x, y, r, shape = "circle", fill, animate, initial, transition }: { x: number; y: number; r: number; shape?: DotShape; fill: string; animate: { s: number; opacity: number | number[] } | { s: number[]; opacity: number[] }; initial?: { s: number; opacity: number }; transition: object }) {
  const cx = x * 100, cy = y * 100, R = r * 100;
  const sc = (k: number | number[]) => (Array.isArray(k) ? k.map((q) => q * R) : k * R);
  if (shape === "circle") {
    return <motion.circle cx={cx} cy={cy} fill={fill} initial={initial ? { r: initial.s * R, opacity: initial.opacity } : false} animate={{ r: sc(animate.s), opacity: animate.opacity }} transition={transition} />;
  }
  // Same area as the circle so shape never hints at size.
  const pts = shape === "square" ? [[-0.886, -0.886], [0.886, -0.886], [0.886, 0.886], [-0.886, 0.886]] : [[0, -1.32], [1.15, 0.68], [-1.15, 0.68]];
  return (
    <motion.polygon
      points={pts.map(([a, b]) => `${cx + a! * R},${cy + b! * R}`).join(" ")}
      fill={fill}
      style={{ transformOrigin: `${cx}px ${cy}px`, transformBox: "view-box" }}
      initial={initial ? { scale: initial.s, opacity: initial.opacity } : false}
      animate={{ scale: animate.s, opacity: animate.opacity }}
      transition={transition}
    />
  );
}

/**
 * Dot field. Radius is animated instead of a CSS scale, which keeps circles
 * round on iOS Safari (scaled SVG circles there can render as squares).
 */
function Field({ c, visible, stagger = 0.004, dimOthers = false, ghost, still = false }: { c: DotsChallenge; visible: boolean; stagger?: number; dimOthers?: boolean; ghost?: { n: number; color: string }; still?: boolean }) {
  const reduce = useReducedMotion();
  const ghostDots = useMemo(() => {
    if (!ghost || ghost.n < 1 || ghost.n > 400) return [];
    try {
      return placeDots(createRng(`ghost:${ghost.n}:${c.dots.length}:${c.layout}`), ghost.n, c.layout, false, c.spin !== undefined);
    } catch {
      return [];
    }
  }, [ghost, c.dots.length, c.layout, c.spin]);
  const waves = !still && (c.mode === "waves" || c.mode === "rain") && c.waveMs;
  const spin = visible && !still && c.spin && !reduce ? c.spin : 0;
  const big = c.dots.length > 300;
  const zone = c.zone;
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full overflow-visible">
      {zone && (
        <motion.circle cx={zone.cx * 100} cy={zone.cy * 100} r={zone.r * 100} fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.55)" strokeWidth={0.5} strokeDasharray="1.6 1.2" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} style={{ transformOrigin: `${zone.cx * 100}px ${zone.cy * 100}px`, transformBox: "view-box" }} transition={{ duration: 0.35 }} />
      )}
      {ghostDots.map(([x, y, r], i) => (
        <motion.circle key={`g${i}`} cx={x * 100} cy={y * 100} fill={ghost!.color} initial={{ r: 0, opacity: 0 }} animate={{ r: r * 100, opacity: 0.22 }} transition={{ delay: 0.35 + i * 0.006, duration: 0.3 }} />
      ))}
      {big ? (
        // Hundreds of dots: one radial reveal for the whole cloud instead of one tween per dot.
        <motion.g initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: visible ? 1 : 0, scale: visible ? 1 : 1.02 }} transition={{ duration: visible ? 0.22 : 0.2 }} style={{ transformOrigin: "50px 50px", transformBox: "view-box" }}>
          {c.dots.map(([x, y, r], i) => (
            <circle key={i} cx={x * 100} cy={y * 100} r={r * 100} fill={WHITE} />
          ))}
        </motion.g>
      ) : (
        <motion.g initial={{ rotate: 0 }} animate={{ rotate: spin }} transition={{ duration: c.showMs / 1000, ease: "linear" }} style={{ transformOrigin: "50px 50px", transformBox: "view-box" }}>
          {c.dots.map(([x0, y0, r, col, w], i) => {
            const fill = col !== undefined && c.palette ? c.palette[col]! : WHITE;
            const shape = col !== undefined && c.shapes ? c.shapes[col] : undefined;
            const other = dimOthers && c.target !== undefined && col !== c.target;
            const dr = c.drift?.[i];
            const moving = dr && visible && !still && !reduce;
            const x = moving ? x0 : x0 + (still && dr ? dr[0] : 0), y = moving ? y0 : y0 + (still && dr ? dr[1] : 0);
            if (waves && visible) {
              const rain = c.mode === "rain";
              const start = rain ? (w ?? 0) * (c.waveMs! / 1000) : (w ?? 0) * (c.waveMs! / 1000);
              const dur = rain ? 0.42 : c.waveMs! / 1000;
              return (
                <Mark key={i} x={x} y={y} r={r} shape={shape} fill={fill} initial={{ s: 0, opacity: 0 }} animate={{ s: [0, 1, 1, 0.6], opacity: [0, 1, 1, 0] }} transition={{ duration: dur, delay: start + (rain ? 0 : (i % 7) * 0.012), times: rain ? [0, 0.2, 0.7, 1] : [0, 0.14, 0.82, 1] }} />
              );
            }
            if (moving) {
              return (
                <motion.g key={i} initial={{ x: 0, y: 0 }} animate={{ x: dr[0] * 100, y: dr[1] * 100 }} transition={{ duration: c.showMs / 1000, ease: "linear" }}>
                  <Mark x={x} y={y} r={r} shape={shape} fill={fill} initial={{ s: 0, opacity: 0 }} animate={{ s: 1, opacity: 1 }} transition={{ duration: 0.14, delay: i * stagger }} />
                </motion.g>
              );
            }
            return (
              <Mark key={i} x={x} y={y} r={r} shape={shape} fill={fill} initial={{ s: 0, opacity: 0 }} animate={{ s: visible ? 1 : 0.6, opacity: visible ? (other ? 0.22 : 1) : 0 }} transition={{ duration: visible ? 0.14 : 0.18, delay: visible ? i * stagger : 0 }} />
            );
          })}
        </motion.g>
      )}
    </svg>
  );
}

const SHAPE_ICON: Record<DotShape, React.ReactNode> = {
  circle: <circle cx="6" cy="6" r="5" fill="currentColor" />,
  square: <rect x="1.5" y="1.5" width="9" height="9" fill="currentColor" />,
  triangle: <polygon points="6,0.8 11.4,10.6 0.6,10.6" fill="currentColor" />,
};

function Chip({ children, bg = "#f4f4f0" }: { children: React.ReactNode; bg?: string }) {
  return <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[#111]" style={{ background: bg }}>{children}</span>;
}

/** The round's task line: what exactly to count. */
function Task({ c }: { c: DotsChallenge }) {
  if (c.target !== undefined && c.palette) {
    const color = c.palette[c.target]!;
    const name = DOT_COLOR_NAMES[DOT_COLORS.indexOf(color as (typeof DOT_COLORS)[number])] ?? "";
    return (
      <span className="inline-flex items-center gap-2">
        count only
        <Chip bg={color}><span className="h-2 w-2 rounded-full bg-black/40" />{name}</Chip>
        {c.spin ? <span className="text-white/45">· it turns</span> : null}
      </span>
    );
  }
  if (c.shapes && c.target !== undefined) {
    const sh = c.shapes[c.target]!;
    return (
      <span className="inline-flex items-center gap-2">
        count only
        <Chip><svg viewBox="0 0 12 12" className="h-3 w-3">{SHAPE_ICON[sh]}</svg>{shapeName(sh)}</Chip>
      </span>
    );
  }
  const line: Partial<Record<DotMode, string>> = {
    waves: "dots come in waves · count them all",
    spin: "the field turns · count them all",
    sizes: "count only the big dots",
    drift: "they float around · count them all",
    inside: "count only the dots inside the ring",
    rain: "one by one · count every dot",
    swarm: "a swarm · how many, roughly?",
    blink: "just a blink · how many?",
  };
  return <span>{line[c.mode ?? "plain"] ?? gameCopy.dots.prompt}</span>;
}

export function Play({ challenge, accent, onSubmit, busy }: PlayProps<DotsChallenge, DotsAnswer>) {
  const { phase, restart, countdown } = useMemorySequence({ showMs: challenge.showMs, readyMs: 800, gapMs: 250 });
  const map = useMemo(() => mapping(challenge), [challenge]);
  const { min, max } = guessRange(challenge);
  const [v, setV] = useState(0.42);
  const guess = map.to(v);
  const input = phase === "input";
  const nudge = (d: number) => setV(map.from(Math.min(max, Math.max(min, guess + d * map.step(guess)))));

  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-14 game-surface sm:px-8">
      {/* Task on the left, the countdown beside it on the right: the big floating timer covered both. */}
      <div className="mb-3 flex min-h-8 items-end justify-between gap-3 text-[15px] font-semibold text-white/75">
        <span className="min-w-0 pb-1"><Task c={challenge} /></span>
        <MemoryTimer compact label="" ms={challenge.showMs} running={phase === "show"} className="shrink-0" />
      </div>
      <div className="relative min-h-0 flex-1">
        <div className="fit-box absolute inset-0 flex items-center justify-center">
          <div className="fit-square relative rounded-[26px] bg-white/[0.06]">
            <Field c={challenge} visible={phase === "show"} />
            {phase === "ready" && <GetReady active={countdown} accent={accent} text={gameCopy.dots.prompt} />}
            {input && (
              <motion.div className="absolute inset-0 grid place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <span className="font-display text-[clamp(72px,18vw,120px)] font-bold leading-none tracking-[-0.06em] tnum" style={{ color: accent }}>
                  {guess.toLocaleString("en-US")}
                </span>
              </motion.div>
            )}
          </div>
        </div>
      </div>
      {phase === "paused" && <Paused onResume={restart} />}
      <motion.div className="mt-5 flex items-center gap-3" initial={false} animate={{ opacity: input ? 1 : 0.15 }} style={{ pointerEvents: input ? "auto" : "none" }}>
        <button className="icon-btn shrink-0 !bg-white/[0.12] text-[22px] font-semibold" onClick={() => nudge(-1)} aria-label="One less">−</button>
        <Slider value={v} onChange={setV} label="Your guess" valueText={`${guess} dots`} track={`linear-gradient(90deg, ${accent}33, ${accent})`} thickness={12} knob={34} />
        <button className="icon-btn shrink-0 !bg-white/[0.12] text-[22px] font-semibold" onClick={() => nudge(1)} aria-label="One more">+</button>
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
        <div className="relative aspect-square h-full max-h-[240px] rounded-[20px] bg-white/[0.06]">
          <Field c={{ ...outcome.challenge, spin: undefined }} visible still stagger={outcome.challenge.dots.length > 120 ? 0 : 0.01} dimOthers ghost={{ n: outcome.answer.guess, color: accent }} />
        </div>
      </div>
      <div className="-mt-1 flex items-center justify-center gap-4 text-[11px] font-semibold text-white/45">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#f4f4f0]" style={outcome.challenge.target !== undefined && outcome.challenge.palette ? { background: outcome.challenge.palette[outcome.challenge.target] } : undefined} />{outcome.challenge.target !== undefined ? "counted" : "actual"}</span>
        {outcome.answer.guess <= 400 && <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: accent, opacity: 0.45 }} />your guess</span>}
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
