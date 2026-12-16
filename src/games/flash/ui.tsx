"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { GetReady, Paused, SubmitButton } from "@/components/shell/Paused";
import { Legend, StatRow } from "@/components/results/Stats";
import { useMemorySequence } from "@/lib/hooks/useMemorySequence";
import { gameCopy, t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import type { FlashAnswer, FlashChallenge, FlashDetail } from "./core";

export function Play({ challenge, accent, onSubmit, busy }: PlayProps<FlashChallenge, FlashAnswer>) {
  const { phase, restart, countdown } = useMemorySequence({ showMs: challenge.showMs, readyMs: 900, gapMs: 200 });
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const lit = new Set(challenge.lit);
  const input = phase === "input";
  const toggle = (i: number) => {
    if (!input) return;
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });
  };
  const n = challenge.size;
  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-8">
      <div className="mb-3 flex h-7 items-center justify-between text-[14px] font-semibold text-white/55">
        <span>{input ? gameCopy.flash.prompt : phase === "show" ? "remember" : " "}</span>
        {input && <span className="tnum">{picked.size} selected</span>}
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center">
        <div className="grid aspect-square h-full max-h-full max-w-full" style={{ gridTemplateColumns: `repeat(${n}, minmax(0,1fr))`, gap: n > 4 ? 8 : 10 }}>
          {Array.from({ length: n * n }, (_, i) => {
            const on = phase === "show" && lit.has(i);
            const sel = input && picked.has(i);
            return (
              <motion.button
                key={i}
                type="button"
                onClick={() => toggle(i)}
                disabled={!input}
                className="aspect-square rounded-[24%] outline-none focus-visible:ring-2 focus-visible:ring-white"
                aria-label={`Tile ${i + 1}`}
                aria-pressed={sel}
                animate={{
                  backgroundColor: on ? accent : sel ? "#f4f4f0" : "rgba(255,255,255,0.08)",
                  boxShadow: on ? `0 0 28px ${accent}aa` : "0 0 0 transparent",
                  scale: sel ? 0.94 : 1,
                }}
                whileTap={input ? { scale: 0.88 } : undefined}
                transition={{ duration: on ? 0.08 : 0.2, scale: { type: "spring", stiffness: 500, damping: 24 } }}
              />
            );
          })}
        </div>
        {phase === "ready" && <GetReady active={countdown} accent={accent} />}
      </div>
      {phase === "paused" && <Paused onResume={restart} />}
      <div className="mt-5 flex justify-end">
        <SubmitButton onClick={() => onSubmit({ picked: [...picked] })} disabled={!input || busy || picked.size === 0} label={t.play.submit} />
      </div>
    </div>
  );
}

export function ResultGrid({ c, picked, accent, heat }: { c: FlashChallenge; picked: number[]; accent: string; heat?: Record<string, number> | null }) {
  const lit = new Set(c.lit), sel = new Set(picked);
  const maxHeat = heat ? Math.max(1, ...Object.values(heat)) : 1;
  return (
    <div className="grid aspect-square h-full max-h-full" style={{ gridTemplateColumns: `repeat(${c.size}, minmax(0,1fr))`, gap: 6 }}>
      {Array.from({ length: c.size * c.size }, (_, i) => {
        const hit = lit.has(i) && sel.has(i), miss = lit.has(i) && !sel.has(i), wrong = !lit.has(i) && sel.has(i);
        const h = heat ? (heat[`m:${i}`] ?? 0) / maxHeat : 0;
        return (
          <motion.span
            key={i}
            className="relative grid aspect-square place-items-center rounded-[24%]"
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.15 + 0.02 * i, type: "spring", stiffness: 380, damping: 24 }}
            style={{
              background: hit ? accent : heat ? `rgba(255,201,60,${0.06 + h * 0.6})` : "rgba(255,255,255,0.07)",
              outline: miss ? "2px dashed #FFC93C" : wrong ? "2px solid #FF5D5D" : undefined,
              outlineOffset: -2,
            }}
          >
            {hit && <svg width="40%" viewBox="0 0 16 16" fill="none"><path d="M3.5 8.5l3 3 6-7" stroke="#111" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>}
            {wrong && <svg width="34%" viewBox="0 0 16 16" fill="none"><path d="M4 4l8 8M12 4l-8 8" stroke="#FF5D5D" strokeWidth="2.4" strokeLinecap="round" /></svg>}
            {miss && <span className="h-[18%] w-[18%] rounded-full bg-[#FFC93C]" />}
          </motion.span>
        );
      })}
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
          <div className="hidden flex-col items-center gap-1.5 sm:flex">
            <ResultGrid c={{ ...outcome.challenge, lit: [] }} picked={[]} accent={accent} heat={heat} />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-white/40">often forgotten</span>
          </div>
        )}
      </div>
      <Legend items={[{ label: "correct", color: accent }, { label: "wrong tap", color: "#FF5D5D" }, { label: "forgotten", color: "#FFC93C", dashed: true }]} />
      <StatRow
        stats={[
          { label: "found", value: `${d.hits}/${d.hits + d.misses}` },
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
    <div className="grid h-full w-full p-2" style={{ gridTemplateColumns: `repeat(${c.size}, 1fr)`, gap: 2 }}>
      {Array.from({ length: c.size * c.size }, (_, i) => (
        <span key={i} className="rounded-[3px]" style={{ background: lit.has(i) && sel.has(i) ? accent : lit.has(i) ? "#FFC93C55" : sel.has(i) ? "#FF5D5D" : "rgba(255,255,255,0.08)" }} />
      ))}
    </div>
  );
}
