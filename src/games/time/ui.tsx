"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { GetReady, Paused } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { useMemorySequence } from "@/lib/hooks/useMemorySequence";
import { gameCopy, t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import { PAIR_PAUSE_MS, type TimeAnswer, type TimeChallenge, type TimeDetail } from "./core";
import { TimeCanvas } from "./TimeCanvas";

const secs = (ms: number) => `${(ms / 1000).toFixed(2)}s`;

/** Open/close timing of the bloom, identical for the target and for your hold. */
const OPEN_S = 0.42;
const CLOSE_S = 0.36;

/**
 * The bloom: the round's organic animation inside a circle that opens big and
 * closes again. Target and hold use the same shape, style and motion.
 */
function Bloom({ open, style, seed, accent, tempo = 1, still = false }: { open: boolean; style: TimeChallenge["style"]; seed: number; accent: string; tempo?: number; still?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className="absolute inset-0"
      initial={{ clipPath: "circle(0% at 50% 50%)", opacity: 0 }}
      animate={{ clipPath: open ? "circle(46% at 50% 50%)" : "circle(0% at 50% 50%)", opacity: open ? 1 : 0.4 }}
      transition={reduce ? { duration: 0 } : open ? { duration: OPEN_S, ease: [0.2, 0.9, 0.25, 1.15] } : { duration: CLOSE_S, ease: [0.5, 0, 0.75, 0] }}
    >
      <div className="absolute inset-0 rounded-full" style={{ background: `radial-gradient(circle at 50% 45%, ${accent}30, transparent 70%)` }} />
      {still ? <div className="absolute inset-[4%] rounded-full" style={{ background: `radial-gradient(circle at 50% 50%, ${accent}55, ${accent}18 70%)` }} /> : <TimeCanvas style={style} seed={seed} accent={accent} tempo={tempo} />}
      <motion.div
        className="absolute inset-[4%] rounded-full"
        style={{ boxShadow: `inset 0 0 0 2px ${accent}88, 0 0 60px ${accent}55` }}
        animate={reduce || !open || still ? {} : { scale: [1, 1.015, 0.99, 1] }}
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

/** How long the show phase runs, and when the bloom is open within it. */
function timeline(c: TimeChallenge): { showMs: number; open: [number, number][] } {
  switch (c.variant) {
    case "gap":
      return { showMs: c.durationMs + 260, open: [[0, 160], [c.durationMs, c.durationMs + 160]] };
    case "target":
      return { showMs: 2400, open: [] };
    case "scale":
      return { showMs: c.shownMs ?? c.durationMs, open: [[0, c.shownMs ?? c.durationMs]] };
    case "pair": {
      const [a, b] = c.pair ?? [c.durationMs, c.durationMs];
      return { showMs: a + PAIR_PAUSE_MS + b, open: [[0, a], [a + PAIR_PAUSE_MS, a + PAIR_PAUSE_MS + b]] };
    }
    default:
      return { showMs: c.durationMs, open: [[0, c.durationMs]] };
  }
}

/** Index of the open segment right now (−1 when closed). */
function useSegment(showing: boolean, open: [number, number][]) {
  const [seg, setSeg] = useState(-1);
  useEffect(() => {
    if (!showing) return setSeg(-1);
    const timers = open.flatMap(([a, b], i) => [window.setTimeout(() => setSeg(i), a), window.setTimeout(() => setSeg((s) => (s === i ? -1 : s)), b)]);
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showing]);
  return seg;
}

/** Gap rounds: a short burst ring instead of a bloom. */
function Flash({ on, accent }: { on: boolean; accent: string }) {
  return (
    <>
    {/* Where the flashes land, so the pause between them isn't an empty screen. */}
    <div className="absolute inset-[18%] rounded-full border-2 border-dashed border-white/20" />
    <motion.div className="absolute inset-[18%] rounded-full" initial={false} animate={on ? { opacity: [0, 1, 0.9], scale: [0.7, 1.04, 1] } : { opacity: 0, scale: 1.25 }} transition={{ duration: on ? 0.14 : 0.45 }} style={{ background: `radial-gradient(circle, #fff, ${accent} 45%, ${accent}00 72%)`, boxShadow: `0 0 80px ${accent}` }} />
    </>
  );
}

const secsWord = (ms: number) => `${(ms / 1000).toFixed(2)} s`;

function showLine(c: TimeChallenge, seg: number): string {
  switch (c.variant) {
    case "silent":
      return "no motion this time · just feel it";
    case "tempo":
      return "don't let the motion fool you";
    case "gap":
      return "remember the time between the flashes";
    case "scale":
      return c.factor === 2 ? "you'll hold twice as long" : "you'll hold half as long";
    case "pair":
      return seg === 1 ? "second one" : seg === 0 ? "first one" : "remember both";
    case "target":
      return " ";
    default:
      return "remember how long it stays open";
  }
}

function inputLine(c: TimeChallenge): string {
  switch (c.variant) {
    case "gap":
      return "Hold as long as the gap was.";
    case "target":
      return `Hold for exactly ${secsWord(c.durationMs)}.`;
    case "scale":
      return c.factor === 2 ? "Hold twice as long as it was open." : "Hold half as long as it was open.";
    case "pair":
      return `Hold as long as the ${c.ask ? "second" : "first"} one.`;
    default:
      return "Press and hold as long as it was open.";
  }
}

export function Play({ challenge, accent, onSubmit, busy }: PlayProps<TimeChallenge, TimeAnswer>) {
  const tl = timeline(challenge);
  const { phase, restart, countdown } = useMemorySequence({ showMs: tl.showMs, gapMs: 650 });
  const seg = useSegment(phase === "show", tl.open);
  const v = challenge.variant ?? "classic";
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
          {!input && phase !== "paused" && v === "gap" && <Flash on={seg >= 0} accent={accent} />}
          {!input && phase !== "paused" && v === "target" && (
            <motion.div className="absolute inset-0 grid place-items-center" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: phase === "show" ? 1 : 0, scale: 1 }}>
              <div className="text-center">
                <div className="text-[15px] font-semibold text-white/55">hold for exactly</div>
                <div className="font-display text-[clamp(56px,16vw,92px)] font-bold leading-none tracking-[-0.05em] tnum" style={{ color: accent }}>{(challenge.durationMs / 1000).toFixed(2)}<span className="text-[0.45em] text-white/50"> s</span></div>
                <div className="mt-2 text-[13px] text-white/40">no clock while you hold</div>
              </div>
            </motion.div>
          )}
          {!input && phase !== "paused" && v !== "gap" && v !== "target" && <Bloom open={seg >= 0} style={challenge.style} seed={challenge.motionSeed} accent={accent} tempo={challenge.tempo} still={v === "silent"} />}
          {phase === "show" && v === "pair" && seg >= 0 && (
            <motion.span key={seg} className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/40 font-display text-[30px] font-bold text-white backdrop-blur" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>{seg + 1}</motion.span>
          )}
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
              <Bloom open={holding} style={challenge.style} seed={challenge.motionSeed} accent={accent} still={v === "silent" || v === "target"} />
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
          {input && (holding || held) && v !== "target" ? (
            <HoldTimer running={holding} accent={accent} />
          ) : (
            <span className="text-center text-[15px] font-medium text-white/70">{input ? (holding ? "…" : note ?? inputLine(challenge)) : phase === "show" ? showLine(challenge, seg) : " "}</span>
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
      <div className="h-3 overflow-hidden rounded-full bg-white/[0.12]">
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
      <Bar label={outcome.challenge.variant === "target" ? "target" : outcome.challenge.variant === "scale" ? `${outcome.challenge.factor === 2 ? "twice" : "half"} of ${secs(outcome.challenge.shownMs ?? target)}` : outcome.challenge.variant === "pair" ? `${outcome.challenge.ask ? "second" : "first"} one` : outcome.challenge.variant === "gap" ? "the gap" : "original"} ms={target} max={max} color="#fff" delay={0.2} />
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
