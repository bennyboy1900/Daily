"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { MemoryTimer } from "@/components/shell/Countdown";
import { GetReady, Paused, SubmitButton } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { MIN_PLAYERS_DISTRIBUTION } from "@/lib/api-types";
import { useMemorySequence } from "@/lib/hooks/useMemorySequence";
import { gameCopy, t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import { SPOT_COLORS, SPOT_GRID, type SpotAnswer, type SpotChallenge, type SpotDetail } from "./core";
import { Crosshair } from "./preview";

export function Play({ challenge, accent, onSubmit, busy }: PlayProps<SpotChallenge, SpotAnswer>) {
  const { phase, restart, countdown } = useMemorySequence({ showMs: challenge.showMs, readyMs: 900, gapMs: challenge.delayMs });
  const [mark, setMark] = useState<SpotAnswer | null>(null);
  const [decoy, setDecoy] = useState<number | null>(null);
  const field = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const input = phase === "input";

  // Decoys flash during the pause in later rounds.
  useEffect(() => {
    if (phase !== "gap") return;
    const timers = challenge.distractors.flatMap((d, i) => [
      window.setTimeout(() => setDecoy(i), d.atMs),
      window.setTimeout(() => setDecoy((c) => (c === i ? null : c)), d.atMs + 170),
    ]);
    return () => timers.forEach(clearTimeout);
  }, [phase, challenge.distractors]);

  const place = (e: React.PointerEvent) => {
    const r = field.current?.getBoundingClientRect();
    if (!r) return;
    setMark({ x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) });
  };

  const d = challenge.distractors[decoy ?? -1];
  const tw = challenge.twist ?? "classic";
  const turned = (phase === "gap" || input) && tw === "turn";
  const prompt = !input
    ? phase === "show" || phase === "ready" || phase === "gap" ? SHOW_HINT[tw] : " "
    : challenge.ask ? `where was the ${challenge.ask} dot?` : tw === "move" ? "where is it now?" : tw === "turn" ? "where is it now, after the turn?" : gameCopy.spot.prompt;
  const dotStyle = (x: number, y: number, color: string) => ({ left: `${x * 100}%`, top: `${y * 100}%`, width: `${challenge.r * 200}%`, aspectRatio: "1 / 1", borderRadius: "9999px", translate: "-50% -50%", background: color, boxShadow: `0 0 22px ${color}` });
  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-8">
      <div className="mb-3 flex h-11 items-end justify-between text-[14px] font-semibold text-white/55">
        <span className="mb-1" style={input && challenge.ask ? { color: SPOT_COLORS[challenge.ask] } : undefined} data-testid="spot-prompt">{prompt}</span>
        <MemoryTimer compact ms={challenge.showMs} running={phase === "show"} />
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center">
        <div
          ref={field}
          className="no-touch-scroll relative aspect-square h-full max-h-full max-w-full cursor-crosshair rounded-[26px] bg-white/[0.045]"
          style={{ touchAction: "none" }}
          onPointerDown={(e) => {
            if (!input) return;
            e.preventDefault();
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            dragging.current = true;
            place(e);
          }}
          onPointerMove={(e) => dragging.current && place(e)}
          onPointerUp={() => (dragging.current = false)}
          onPointerCancel={() => (dragging.current = false)}
        >
          {/* The field itself (turns in the "turn" twist); the marker layer below never turns. */}
          <motion.div
            className="pointer-events-none absolute inset-0 rounded-[26px]"
            initial={false}
            animate={{ rotate: turned ? challenge.turn ?? 0 : 0 }}
            transition={turned ? { duration: 0.8, ease: [0.65, 0, 0.35, 1] } : { duration: 0 }}
          >
            {tw === "turn" && <span className="absolute left-1/2 top-2 h-1.5 w-14 -translate-x-1/2 rounded-full" style={{ background: accent }} />}
            {phase === "show" && tw === "turn" && challenge.seen && (
              <motion.span className="absolute" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ duration: 0.08 }} style={dotStyle(challenge.seen.x, challenge.seen.y, accent)} />
            )}
          </motion.div>
          {phase === "show" && (tw === "classic" || (!challenge.dots && !challenge.from && !challenge.seen)) && (
            <motion.span className="absolute" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ duration: 0.08 }} style={dotStyle(challenge.x, challenge.y, accent)} />
          )}
          {phase === "show" &&
            challenge.dots?.map((p, i) => (
              <motion.span key={i} className="absolute" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ duration: 0.08 }} style={dotStyle(p.x, p.y, SPOT_COLORS[p.color])} />
            ))}
          {phase === "show" && challenge.from && challenge.to && (
            <motion.span
              className="absolute"
              initial={{ left: `${challenge.from.x * 100}%`, top: `${challenge.from.y * 100}%` }}
              animate={{ left: `${challenge.to.x * 100}%`, top: `${challenge.to.y * 100}%` }}
              transition={{ duration: challenge.showMs / 1000, ease: "linear" }}
              style={{ ...dotStyle(challenge.from.x, challenge.from.y, accent), left: undefined, top: undefined }}
            />
          )}
          {d && <span className="absolute h-2.5 w-2.5 rounded-full bg-white/40" style={{ left: `${d.x * 100}%`, top: `${d.y * 100}%`, translate: "-50% -50%" }} />}
          {input && mark && (
            <motion.span className="pointer-events-none absolute" style={{ left: `${mark.x * 100}%`, top: `${mark.y * 100}%`, translate: "-50% -50%" }} initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 500, damping: 26 }}>
              <Crosshair size={44} />
            </motion.span>
          )}
          {phase === "ready" && <GetReady active={countdown} accent={accent} />}
        </div>
      </div>
      {phase === "paused" && <Paused onResume={restart} />}
      <div className="mt-5 flex items-center justify-between">
        <span className="text-[14px] text-white/45">{input ? (mark ? "Drag to adjust." : "Tap the spot.") : ""}</span>
        <SubmitButton onClick={() => mark && onSubmit(mark)} disabled={!input || !mark || busy} label={t.play.submit} />
      </div>
    </div>
  );
}

const SHOW_HINT: Record<NonNullable<SpotChallenge["twist"]>, string> = {
  classic: " ",
  pair: "remember both dots",
  trio: "remember all three",
  move: "it keeps moving when it vanishes",
  turn: "the field will turn",
};

export function Heat({ buckets }: { buckets: Record<string, number> }) {
  const max = Math.max(1, ...Object.values(buckets));
  return (
    <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${SPOT_GRID}, 1fr)` }}>
      {Array.from({ length: SPOT_GRID * SPOT_GRID }, (_, i) => {
        const v = (buckets[`c:${i % SPOT_GRID},${Math.floor(i / SPOT_GRID)}`] ?? 0) / max;
        return <motion.span key={i} initial={{ opacity: 0 }} animate={{ opacity: v }} transition={{ delay: 0.4 + v * 0.3 }} style={{ background: "radial-gradient(circle, rgba(255,255,255,0.55), rgba(255,255,255,0) 70%)" }} />;
      })}
    </div>
  );
}

export function Result({ outcome, accent }: ResultProps<SpotChallenge, SpotAnswer, SpotDetail>) {
  const c = outcome.challenge, a = outcome.answer;
  const buckets = outcome.community?.buckets;
  const avgDist = outcome.community?.avg?.distance;
  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex min-h-0 flex-1 justify-center">
        <div className="relative aspect-square h-full max-h-[260px] overflow-hidden rounded-[22px] bg-white/[0.045]">
          {buckets && outcome.community && outcome.community.players >= MIN_PLAYERS_DISTRIBUTION && <Heat buckets={buckets} />}
          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            {c.from && <line x1={c.from.x * 100} y1={c.from.y * 100} x2={c.x * 100} y2={c.y * 100} stroke={accent} strokeOpacity="0.35" strokeWidth="0.8" />}
            <motion.line x1={c.x * 100} y1={c.y * 100} x2={a.x * 100} y2={a.y * 100} stroke="#fff" strokeWidth="0.6" strokeDasharray="1.5 1.2" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.45, duration: 0.6, ease: [0.22, 1, 0.36, 1] }} />
          </svg>
          <motion.span className="absolute h-3.5 w-3.5 rounded-full" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.2, type: "spring", stiffness: 400, damping: 18 }} style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%`, translate: "-50% -50%", background: c.ask ? SPOT_COLORS[c.ask] : accent, boxShadow: `0 0 18px ${c.ask ? SPOT_COLORS[c.ask] : accent}` }} />
          <motion.span className="absolute" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.35, type: "spring", stiffness: 400, damping: 20 }} style={{ left: `${a.x * 100}%`, top: `${a.y * 100}%`, translate: "-50% -50%" }}>
            <Crosshair size={30} />
          </motion.span>
        </div>
      </div>
      <StatRow
        stats={[
          { label: "distance", value: `${(outcome.detail.distance * 100).toFixed(1)}%` },
          ...(avgDist !== undefined ? [{ label: "avg distance", value: `${(avgDist * 100).toFixed(1)}%` }] : []),
        ]}
      />
      <p className="text-[12px] text-white/40">Distance in percent of the field width.{buckets ? " Glow shows where everyone tapped." : ""}</p>
    </div>
  );
}

export function Mini({ outcome, accent }: ResultProps<SpotChallenge, SpotAnswer, SpotDetail>) {
  const c = outcome.challenge, a = outcome.answer;
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full">
      <line x1={c.x * 100} y1={c.y * 100} x2={a.x * 100} y2={a.y * 100} stroke="#fff" strokeWidth="1.5" strokeDasharray="3 2" />
      <circle cx={c.x * 100} cy={c.y * 100} r="5" fill={accent} />
      <circle cx={a.x * 100} cy={a.y * 100} r="5" fill="none" stroke="#fff" strokeWidth="2" />
    </svg>
  );
}
