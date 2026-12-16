"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { GetReady, Paused } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { useMemorySequence } from "@/lib/hooks/useMemorySequence";
import { gameCopy, t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import type { TimeAnswer, TimeChallenge, TimeDetail } from "./core";
import { TimeCanvas } from "./TimeCanvas";

const secs = (ms: number) => `${(ms / 1000).toFixed(2)}s`;

export function Play({ challenge, accent, onSubmit, busy }: PlayProps<TimeChallenge, TimeAnswer>) {
  const { phase, restart, countdown } = useMemorySequence({ showMs: challenge.durationMs, readyMs: 1000, gapMs: 500 });
  const [holding, setHolding] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const startAt = useRef<number | null>(null);
  const pointer = useRef<number | null>(null);

  const cancel = (msg: string) => {
    startAt.current = null;
    pointer.current = null;
    setHolding(false);
    setNote(msg);
  };

  useEffect(() => {
    const onVis = () => document.visibilityState === "hidden" && startAt.current !== null && cancel("You switched tabs. Hold again.");
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const down = (e: React.PointerEvent) => {
    if (phase !== "input" || busy || startAt.current !== null) return;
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
    onSubmit({ ms: Math.round(ms) });
  };

  return (
    <div className="absolute inset-0 game-surface">
      <motion.div className="absolute inset-0" initial={false} animate={{ opacity: phase === "show" ? 1 : 0 }} transition={{ duration: phase === "show" ? 0.12 : 0.25 }}>
        {phase === "show" && <TimeCanvas style={challenge.style} seed={challenge.motionSeed} accent={accent} />}
      </motion.div>
      {phase === "ready" && <GetReady active={countdown} accent={accent} text={gameCopy.time.prompt} />}
      {phase === "paused" && <Paused onResume={restart} />}

      {phase === "input" && (
        <motion.div className="absolute inset-0 flex flex-col items-center justify-center gap-8" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <AnimatePresence>
            {holding && (
              <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 0.55 }} exit={{ opacity: 0 }}>
                <TimeCanvas style="drift" seed={challenge.motionSeed + 7} accent="#ffffff" calm intensity={0.5} />
              </motion.div>
            )}
          </AnimatePresence>
          <button
            className="no-touch-scroll relative grid h-[min(62vw,250px)] w-[min(62vw,250px)] place-items-center rounded-full outline-none"
            onPointerDown={down}
            onPointerUp={up}
            onPointerCancel={() => cancel("Interrupted. Hold again.")}
            onContextMenu={(e) => e.preventDefault()}
            aria-label="Press and hold"
            style={{ touchAction: "none" }}
          >
            <motion.span
              className="absolute inset-0 rounded-full"
              style={{ background: `radial-gradient(circle at 50% 40%, ${accent}66, ${accent}10 70%)`, boxShadow: `0 0 0 1px ${accent}55` }}
              animate={{ scale: holding ? 0.92 : 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
            />
            <motion.span className="absolute inset-[18%] rounded-full bg-white" animate={{ scale: holding ? 0.85 : 1, opacity: holding ? 0.92 : 1 }} transition={{ type: "spring", stiffness: 300, damping: 22 }} />
            <span className="relative text-[17px] font-semibold text-black">{holding ? "release" : "hold"}</span>
          </button>
          <span className="relative h-5 text-center text-[15px] text-white/55">{note ?? (holding ? " " : "Press and hold. Let go when the time is up.")}</span>
        </motion.div>
      )}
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
