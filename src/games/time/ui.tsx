"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { GetReady, Paused } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { useMemorySequence } from "@/lib/hooks/useMemorySequence";
import { gameCopy, t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import type { TimeAnswer, TimeChallenge, TimeDetail } from "./core";
import { TimeCanvas } from "./TimeCanvas";

const secs = (ms: number) => `${(ms / 1000).toFixed(2)}s`;

/** Open/close timing of the bloom, identical for the target and for your hold. */
const OPEN_S = 0.42;
const CLOSE_S = 0.36;

/**
 * The bloom: the round's organic animation inside a circle that opens big and
 * closes again. Target and hold use the same shape, style and motion.
 */
function Bloom({ open, style, seed, accent }: { open: boolean; style: TimeChallenge["style"]; seed: number; accent: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className="absolute inset-0"
      initial={{ clipPath: "circle(0% at 50% 50%)", opacity: 0 }}
      animate={{ clipPath: open ? "circle(46% at 50% 50%)" : "circle(0% at 50% 50%)", opacity: open ? 1 : 0.4 }}
      transition={reduce ? { duration: 0 } : open ? { duration: OPEN_S, ease: [0.2, 0.9, 0.25, 1.15] } : { duration: CLOSE_S, ease: [0.5, 0, 0.75, 0] }}
    >
      <div className="absolute inset-0 rounded-full" style={{ background: `radial-gradient(circle at 50% 45%, ${accent}30, transparent 70%)` }} />
      <TimeCanvas style={style} seed={seed} accent={accent} />
      <motion.div
        className="absolute inset-[4%] rounded-full"
        style={{ boxShadow: `inset 0 0 0 2px ${accent}88, 0 0 60px ${accent}55` }}
        animate={reduce || !open ? {} : { scale: [1, 1.015, 0.99, 1] }}
        transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
      />
    </motion.div>
  );
}

/** Counts up while you hold: 2.54s. Whole seconds white, hundredths dimmed; freezes on release. */
function HoldTimer({ running, accent }: { running: boolean; accent: string }) {
  const sec = useRef<HTMLSpanElement>(null);
  const hund = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!running) return;
    const t0 = performance.now();
    let raf = 0;
    const tick = () => {
      const ms = performance.now() - t0;
      if (sec.current) sec.current.textContent = String(Math.floor(ms / 1000));
      if (hund.current) hund.current.textContent = String(Math.floor((ms % 1000) / 10)).padStart(2, "0");
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [running]);
  return (
    <div className="flex items-baseline font-display text-[clamp(40px,11vw,60px)] font-bold leading-none tracking-[-0.05em] tnum" aria-hidden>
      <span ref={sec} className="text-white">0</span>
      <span className="text-white/45">.</span>
      <span ref={hund} className="inline-block w-[1.15em] text-white/45">00</span>
      <span className="ml-1 text-[0.45em] font-semibold" style={{ color: accent }}>s</span>
    </div>
  );
}

export function Play({ challenge, accent, onSubmit, busy }: PlayProps<TimeChallenge, TimeAnswer>) {
  const { phase, restart, countdown } = useMemorySequence({ showMs: challenge.durationMs, gapMs: 650 });
  const [holding, setHolding] = useState(false);
  const [held, setHeld] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const startAt = useRef<number | null>(null);
  const pointer = useRef<number | null>(null);

  const cancel = (msg: string) => {
    startAt.current = null;
    pointer.current = null;
    setHolding(false);
    setHeld(false);
    setNote(msg);
  };

  useEffect(() => {
    const onVis = () => document.visibilityState === "hidden" && startAt.current !== null && cancel("You switched tabs. Hold again.");
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const down = (e: React.PointerEvent) => {
    if (phase !== "input" || busy || held || startAt.current !== null) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointer.current = e.pointerId;
    startAt.current = performance.now();
    setHolding(true);
    setNote(null);
  };
  const up = (e: React.PointerEvent) => {
    if (startAt.current === null || e.pointerId !== pointer.current) return;
    const ms = performance.now() - startAt.current;
    startAt.current = null;
    setHolding(false);
    if (ms < 120) return setNote("Hold a little longer than a tap.");
    setHeld(true);
    // Let the bloom close, then evaluate.
    window.setTimeout(() => onSubmit({ ms: Math.round(ms) }), CLOSE_S * 1000 + 120);
  };

  const input = phase === "input";
  return (
    <div className="absolute inset-0 game-surface">
      <div className="absolute inset-0 flex flex-col items-center justify-center px-5 pb-8 pt-16">
        <div className="relative aspect-square w-[min(86vw,58vh,420px)]">
          {/* Target: opens with the round, closes when the time is up. */}
          {!input && phase !== "paused" && <Bloom open={phase === "show"} style={challenge.style} seed={challenge.motionSeed} accent={accent} />}
          {input && (
            <button
              className="no-touch-scroll absolute inset-0 rounded-full outline-none"
              onPointerDown={down}
              onPointerUp={up}
              onPointerCancel={() => cancel("Interrupted. Hold again.")}
              onContextMenu={(e) => e.preventDefault()}
              aria-label="Press and hold"
              style={{ touchAction: "none" }}
            >
              <motion.span
                className="absolute inset-[4%] rounded-full"
                style={{ boxShadow: `inset 0 0 0 2px ${accent}55` }}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: holding ? 0 : 1, scale: holding ? 1 : held ? 0.6 : [0.96, 1, 0.96] }}
                transition={holding || held ? { duration: 0.25 } : { duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
              />
              <Bloom open={holding} style={challenge.style} seed={challenge.motionSeed} accent={accent} />
              <AnimatePresence>
                {!holding && !held && (
                  <motion.span className="absolute inset-0 grid place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <span className="grid h-[34%] w-[34%] place-items-center rounded-full bg-white text-[17px] font-semibold text-black shadow-[0_10px_40px_-10px_rgba(255,255,255,0.5)]">hold</span>
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          )}
        </div>
        <div className="mt-6 flex h-[72px] flex-col items-center justify-start">
          {input && (holding || held) ? (
            <HoldTimer running={holding} accent={accent} />
          ) : (
            <span className="text-center text-[15px] text-white/55">{input ? note ?? "Press and hold as long as it was open." : phase === "show" ? "remember how long it stays open" : " "}</span>
          )}
        </div>
      </div>
      {phase === "ready" && <GetReady active={countdown} accent={accent} text={gameCopy.time.prompt} />}
      {phase === "paused" && <Paused onResume={restart} />}
    </div>
  );
}

function Bar({ label, ms, max, color, delay }: { label: string; ms: number; max: number; color: string; delay: number }) {
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-[13px] font-semibold">
        <span className="text-white/55">{label}</span>
        <span className="tnum">{secs(ms)}</span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-white/[0.07]">
        <motion.div className="h-full rounded-full" style={{ background: color, width: `${(ms / max) * 100}%`, transformOrigin: "left" }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay, duration: Math.min(1.6, ms / 4000 + 0.5), ease: [0.33, 0, 0.2, 1] }} />
      </div>
    </div>
  );
}

export function Result({ outcome, accent }: ResultProps<TimeChallenge, TimeAnswer, TimeDetail>) {
  const target = outcome.challenge.durationMs;
  const mine = outcome.answer.ms;
  const avg = outcome.community?.avg?.ms;
  const max = Math.max(target, mine, avg ?? 0) * 1.05;
  const diff = mine - target;
  return (
    <div className="flex h-full flex-col justify-center gap-5">
      <Bar label="original" ms={target} max={max} color="#fff" delay={0.2} />
      <Bar label={t.play.you} ms={mine} max={max} color={accent} delay={0.35} />
      {avg !== undefined && <Bar label={t.play.average} ms={avg} max={max} color="rgba(255,255,255,0.35)" delay={0.5} />}
      <StatRow
        delay={0.9}
        stats={[
          { label: "off by", value: `${diff > 0 ? "+" : "−"}${(Math.abs(diff) / 1000).toFixed(2)}s` },
          { label: "that's", value: `${Math.round(Math.abs(diff / target) * 100)}% ${diff > 0 ? "long" : "short"}` },
        ]}
      />
    </div>
  );
}

export function Mini({ outcome, accent }: ResultProps<TimeChallenge, TimeAnswer, TimeDetail>) {
  const max = Math.max(outcome.challenge.durationMs, outcome.answer.ms);
  return (
    <div className="flex h-full w-full flex-col justify-center gap-2 bg-[#0c0b14] px-3">
      <span className="h-2 rounded-full bg-white" style={{ width: `${(outcome.challenge.durationMs / max) * 100}%` }} />
      <span className="h-2 rounded-full" style={{ width: `${(outcome.answer.ms / max) * 100}%`, background: accent }} />
    </div>
  );
}
