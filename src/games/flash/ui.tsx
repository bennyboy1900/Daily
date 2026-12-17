"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { MemoryTimer } from "@/components/shell/Countdown";
import { useSquare } from "@/lib/hooks/useSquare";
import { GetReady, Paused, SubmitButton } from "@/components/shell/Paused";
import { Legend, StatRow } from "@/components/results/Stats";
import { useMemorySequence } from "@/lib/hooks/useMemorySequence";
import { gameCopy, t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import { isSequence, type FlashAnswer, type FlashChallenge, type FlashDetail } from "./core";

type Cell = "idle" | "on" | "on2" | "decoy" | "sel" | "hit" | "miss" | "wrong";
const BLUE = "#5AA9FF";

/** Square board of square tiles with equal gaps in both directions. */
function Board({ n, side, cell, onTap, heat, accent, layoutId, label }: { n: number; side: number; cell: (i: number) => Cell; onTap?: (i: number) => void; heat?: (i: number) => number; accent: string; layoutId?: string; label?: (i: number) => string | null }) {
  const gap = Math.max(5, Math.round(side * (n > 4 ? 0.022 : 0.03)));
  return (
    <motion.div layoutId={layoutId} className="grid" style={{ width: side, height: side, gridTemplateColumns: `repeat(${n}, minmax(0,1fr))`, gridTemplateRows: `repeat(${n}, minmax(0,1fr))`, gap }}>
      {Array.from({ length: n * n }, (_, i) => {
        const st = cell(i);
        const h = heat?.(i) ?? 0;
        const bg =
          st === "on" || st === "hit" ? accent : st === "on2" ? BLUE : st === "decoy" ? "rgba(255,255,255,0.5)" : st === "sel" ? "#f4f4f0" : heat ? `rgba(255,201,60,${0.06 + h * 0.6})` : "rgba(255,255,255,0.17)";
        return (
          <motion.button
            key={i}
            type="button"
            onClick={onTap ? () => onTap(i) : undefined}
            disabled={!onTap}
            className="relative grid place-items-center rounded-[24%] outline-none focus-visible:ring-2 focus-visible:ring-white"
            aria-label={`Tile ${i + 1}`}
            aria-pressed={st === "sel"}
            animate={{
              backgroundColor: bg,
              boxShadow: st === "on" ? `0 0 28px ${accent}aa` : st === "on2" ? `0 0 28px ${BLUE}aa` : st === "miss" ? "inset 0 0 0 2px #FFC93C" : st === "wrong" ? "inset 0 0 0 2px #FF5D5D" : "inset 0 0 0 0px transparent",
              scale: st === "sel" ? 0.94 : st === "hit" ? [1, 1.08, 1] : 1,
            }}
            whileTap={onTap ? { scale: 0.88 } : undefined}
            transition={{ duration: st === "on" || st === "on2" || st === "decoy" ? 0.08 : 0.22, scale: { type: "spring", stiffness: 500, damping: 24 } }}
          >
            {label?.(i) != null && (
              <span className="pointer-events-none absolute inset-0 grid place-items-center font-display font-bold tnum" style={{ fontSize: Math.round(side / n / 2.6), color: st === "miss" ? "#FFC93C" : "#111" }}>
                {label(i)}
              </span>
            )}
            {st === "hit" && !label?.(i) && <motion.svg initial={{ scale: 0 }} animate={{ scale: 1 }} width="40%" viewBox="0 0 16 16" fill="none"><path d="M3.5 8.5l3 3 6-7" stroke="#111" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></motion.svg>}
            {st === "wrong" && <motion.svg initial={{ scale: 0 }} animate={{ scale: 1 }} width="34%" viewBox="0 0 16 16" fill="none"><path d="M4 4l8 8M12 4l-8 8" stroke="#FF5D5D" strokeWidth="2.4" strokeLinecap="round" /></motion.svg>}
            {st === "miss" && !label?.(i) && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="h-[18%] w-[18%] rounded-full bg-[#FFC93C]" />}
          </motion.button>
        );
      })}
    </motion.div>
  );
}

/** Which tiles are lit right now during the show phase (handles waves and trails). */
function useShowStep(c: FlashChallenge, showing: boolean) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!showing || !c.steps) return;
    setStep(0);
    if (c.stepTimes) {
      let at = 0;
      const ids = c.stepTimes.slice(0, -1).map((d, i) => window.setTimeout(() => setStep(i + 1), (at += d)));
      return () => ids.forEach(clearTimeout);
    }
    if (!c.stepMs) return;
    const id = window.setInterval(() => setStep((s) => s + 1), c.stepMs);
    return () => window.clearInterval(id);
  }, [showing, c.steps, c.stepMs, c.stepTimes]);
  if (!showing) return new Set<number>();
  if (!c.steps) return new Set(c.shown ?? c.lit);
  return new Set(c.steps[step] ?? []);
}

const TASK: Record<NonNullable<FlashChallenge["mode"]>, string> = {
  all: "remember the lit tiles",
  waves: "they light up in waves · remember all",
  trail: "one after another · remember all",
  decoy: "only the colored ones · ignore grey",
  order: "watch the order · tap it back the same way",
  reverse: "watch the order · you'll tap it backwards",
  mirror: "remember them · you'll tap the mirror image",
  rotate: "remember them · the board will turn",
  missing: "look twice · some will vanish",
  added: "look twice · some will be new",
  colors: "two colors · remember both",
};

function inputLine(c: FlashChallenge, n: number): React.ReactNode {
  switch (c.mode) {
    case "order":
      return `tap them in order · ${n} of ${c.lit.length}`;
    case "reverse":
      return `last one first · ${n} of ${c.lit.length}`;
    case "mirror":
      return `tap the mirror image · ${n} selected`;
    case "rotate":
      return `where are they now? · ${n} selected`;
    case "missing":
      return `tap the ones that vanished · ${n} selected`;
    case "added":
      return `tap the new ones · ${n} selected`;
    case "colors":
      return (
        <span className="inline-flex items-center gap-2">
          tap only the
          <span className="rounded-full px-2.5 py-0.5 text-[#111]" style={{ background: c.blue ? BLUE : "var(--accent)" }}>{c.blue ? "blue" : "green"}</span>
          ones · {n}
        </span>
      );
    default:
      return `${gameCopy.flash.prompt} · ${n} selected`;
  }
}

/** Order rounds: a tile counts as right when it was tapped at its position in the sequence. */
function orderCell(c: FlashChallenge, picked: number[], i: number): Cell {
  const want = c.order!.indexOf(i), got = picked.indexOf(i);
  return want >= 0 && want === got ? "hit" : want >= 0 ? "miss" : got >= 0 ? "wrong" : "idle";
}

export function Play({ challenge, accent, onSubmit, busy }: PlayProps<FlashChallenge, FlashAnswer>) {
  const { phase, restart, countdown } = useMemorySequence({ showMs: challenge.showMs, gapMs: challenge.mode === "rotate" ? 1150 : 200 });
  const [pickedList, setPicked] = useState<number[]>([]);
  const picked = new Set(pickedList);
  const ordered = isSequence(challenge);
  const other = new Set(challenge.other ?? []);
  const [reveal, setReveal] = useState(false);
  const [box, side] = useSquare(560);
  const lit = new Set(challenge.lit);
  const decoys = new Set(challenge.decoys ?? []);
  const showing = phase === "show";
  const on = useShowStep(challenge, showing);
  const input = phase === "input" && !reveal;
  const toggle = (i: number) => {
    if (!input) return;
    // Tapping a chosen tile again takes it back out (later numbers move up).
    setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]));
  };
  const submit = () => {
    if (!input || busy) return;
    // Evaluate in place first, then hand over to the result.
    setReveal(true);
    window.setTimeout(() => onSubmit({ picked: pickedList }), 1150);
  };
  const cell = (i: number): Cell => {
    if (reveal && ordered) return orderCell(challenge, pickedList, i);
    if (reveal) return lit.has(i) && picked.has(i) ? "hit" : lit.has(i) ? "miss" : picked.has(i) ? "wrong" : "idle";
    if (showing && challenge.mode === "colors") return lit.has(i) ? (challenge.blue ? "on2" : "on") : other.has(i) ? (challenge.blue ? "on" : "on2") : "idle";
    if (showing) return on.has(i) ? "on" : challenge.mode === "decoy" && decoys.has(i) ? "decoy" : "idle";
    return phase === "input" && picked.has(i) ? "sel" : "idle";
  };
  const n = challenge.size;
  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-14 game-surface sm:px-8">
      <div className="mb-3 flex h-11 items-end justify-between gap-3 text-[15px] font-semibold text-white/75">
        <span className="mb-1">{input ? inputLine(challenge, picked.size) : reveal ? " " : TASK[challenge.mode ?? "all"]}</span>
        <MemoryTimer compact label="" ms={challenge.showMs} running={showing} />
      </div>
      <div ref={box} className="relative flex min-h-0 flex-1 items-center justify-center">
        {side > 0 && (
          <motion.div
            className="relative"
            initial={false}
            // Rotate: the (empty) board turns during the pause, then snaps back unseen (all tiles look alike).
            animate={challenge.turn && phase === "gap" ? { rotate: challenge.turn, scale: [1, 0.74, 1] } : { rotate: 0, scale: 1 }}
            transition={challenge.turn && phase === "gap" ? { duration: 0.85, ease: [0.65, 0, 0.35, 1] } : { duration: 0 }}
          >
          {challenge.turn && (phase === "show" || phase === "gap") && <span className="absolute -top-3 left-1/2 h-1.5 w-14 -translate-x-1/2 rounded-full" style={{ background: accent }} />}
          {challenge.mode === "mirror" && phase === "input" && !reveal && <span className="pointer-events-none absolute inset-y-[-10px] left-1/2 z-10 w-0 -translate-x-1/2 border-l-2 border-dashed border-white/50" />}
          <Board
            n={n}
            side={side}
            cell={cell}
            onTap={input ? toggle : undefined}
            accent={accent}
            layoutId="flash-board"
            label={ordered ? (i) => (reveal ? (challenge.order!.includes(i) ? String(challenge.order!.indexOf(i) + 1) : null) : picked.has(i) ? String(pickedList.indexOf(i) + 1) : null) : undefined}
          />
          </motion.div>
        )}
        {challenge.turn && phase === "input" && !reveal && side > 0 && (
          // The marker stays where the turn left it.
          <span className="pointer-events-none absolute left-1/2 top-1/2 h-0 w-0" style={{ transform: `rotate(${challenge.turn}deg)` }}>
            <span className="absolute h-1.5 w-14 -translate-x-1/2 rounded-full" style={{ background: accent, top: -side / 2 - 12 }} />
          </span>
        )}
        {phase === "ready" && <GetReady active={countdown} accent={accent} />}
      </div>
      {phase === "paused" && <Paused onResume={restart} />}
      <div className="mt-5 flex justify-end">
        <SubmitButton onClick={submit} disabled={!input || busy || picked.size === 0} label={t.play.submit} />
      </div>
    </div>
  );
}

export function ResultGrid({ c, picked, accent, heat }: { c: FlashChallenge; picked: number[]; accent: string; heat?: Record<string, number> | null }) {
  const [box, side] = useSquare(300);
  const lit = new Set(c.lit), sel = new Set(picked);
  const maxHeat = heat ? Math.max(1, ...Object.values(heat)) : 1;
  return (
    <div ref={box} className="flex h-full min-h-[150px] w-full min-w-0 items-center justify-center">
      {side > 0 && (
        <Board
          n={c.size}
          side={side}
          accent={accent}
          layoutId={heat ? undefined : "flash-board"}
          cell={(i) => (heat ? "idle" : isSequence(c) ? orderCell(c, picked, i) : lit.has(i) && sel.has(i) ? "hit" : lit.has(i) ? "miss" : sel.has(i) ? "wrong" : "idle")}
          label={!heat && isSequence(c) ? (i) => (c.order!.includes(i) ? String(c.order!.indexOf(i) + 1) : null) : undefined}
          heat={heat ? (i) => (heat[`m:${i}`] ?? 0) / maxHeat : undefined}
        />
      )}
    </div>
  );
}

export function Result({ outcome, accent }: ResultProps<FlashChallenge, FlashAnswer, FlashDetail>) {
  const d = outcome.detail;
  const avgF1 = outcome.community?.avg?.f1;
  const heat = outcome.community?.buckets;
  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex min-h-0 flex-1 justify-center gap-4">
        <ResultGrid c={outcome.challenge} picked={outcome.answer.picked} accent={accent} />
        {heat && (
          <div className="hidden w-[45%] min-w-0 flex-col items-center gap-1.5 sm:flex">
            <ResultGrid c={{ ...outcome.challenge, lit: [] }} picked={[]} accent={accent} heat={heat} />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-white/40">often forgotten</span>
          </div>
        )}
      </div>
      <Legend items={[{ label: "correct", color: accent }, { label: "wrong tap", color: "#FF5D5D" }, { label: "forgotten", color: "#FFC93C", dashed: true }]} />
      <StatRow
        stats={[
          { label: "found", value: `${d.hits}/${d.hits + d.misses}` },
          ...(d.inOrder !== undefined ? [{ label: "in order", value: `${d.inOrder}/${d.hits + d.misses}` }] : []),
          { label: "accuracy", value: `${Math.round(d.f1 * 100)}%` },
          ...(avgF1 !== undefined ? [{ label: "avg accuracy", value: `${Math.round(avgF1 * 100)}%` }] : []),
        ]}
      />
    </div>
  );
}

export function Mini({ outcome, accent }: ResultProps<FlashChallenge, FlashAnswer, FlashDetail>) {
  const c = outcome.challenge;
  const lit = new Set(c.lit), sel = new Set(outcome.answer.picked);
  return (
    <div className="grid aspect-square h-full max-w-full p-2" style={{ gridTemplateColumns: `repeat(${c.size}, 1fr)`, gridTemplateRows: `repeat(${c.size}, 1fr)`, gap: 2 }}>
      {Array.from({ length: c.size * c.size }, (_, i) => (
        <span key={i} className="rounded-[3px]" style={{ background: lit.has(i) && sel.has(i) ? accent : lit.has(i) ? "#FFC93C55" : sel.has(i) ? "#FF5D5D" : "rgba(255,255,255,0.17)" }} />
      ))}
    </div>
  );
}
