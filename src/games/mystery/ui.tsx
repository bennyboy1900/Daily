"use client";

import { Check, Lightbulb, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Flag } from "@/components/geo/Flag";
import { SubmitButton } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import { type MysteryAnswer, type MysteryChallenge, type MysteryDetail } from "./core";

const MAX = [10, 8.5, 7, 5.5, 4];

export function Play({ challenge: c, accent, onSubmit, busy }: PlayProps<MysteryChallenge, MysteryAnswer>) {
  const [shown, setShown] = useState(1);
  const [pick, setPick] = useState<number | null>(null);
  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-10 sm:pb-8">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-semibold uppercase tracking-[0.08em]" style={{ color: accent }}>mystery country</span>
        <span className="text-[13px] font-semibold text-white/55">worth up to <b className="font-display text-[17px] text-white tnum">{MAX[shown - 1]}</b></span>
      </div>
      <ol className="mt-3 flex flex-col gap-2">
        <AnimatePresence initial={false}>
          {c.clues.slice(0, shown).map((clue, i) => (
            <motion.li key={i} initial={{ opacity: 0, y: -6, height: 0 }} animate={{ opacity: 1, y: 0, height: "auto" }} className="flex items-start gap-2.5 rounded-2xl bg-white/[0.06] px-3.5 py-2.5">
              <span className="mt-[1px] grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold" style={{ background: accent, color: "#111" }}>{i + 1}</span>
              <span className="text-[15.5px] font-medium leading-snug sm:text-[16.5px]">{clue}</span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
      {shown < 5 && (
        <button onClick={() => setShown(shown + 1)} className="mt-2 inline-flex items-center gap-1.5 self-start rounded-full bg-white/[0.08] px-3.5 py-2 text-[13.5px] font-semibold text-white/80 hover:bg-white/[0.12]">
          <Lightbulb size={15} /> Next clue <span className="text-white/45">(max {MAX[shown]})</span>
        </button>
      )}
      <div className="flex min-h-0 flex-1 items-end py-3">
        <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-3">
          {c.options.map((o, i) => (
            <button
              key={i}
              onClick={() => setPick(i)}
              className="flex items-center gap-2 rounded-xl bg-white/[0.05] px-2.5 py-2 text-left transition-colors hover:bg-white/[0.09]"
              style={pick === i ? { boxShadow: `0 0 0 2px ${accent}`, background: `${accent}26` } : undefined}
            >
              <Flag cc={o.cc} size={16} rounded={2} shadow={false} />
              <span className="truncate text-[14px] font-semibold">{o.name}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[12px] text-white/40">One guess. More clues, fewer points.</span>
        <SubmitButton onClick={() => pick !== null && onSubmit({ index: pick, clues: shown })} disabled={busy || pick === null} label={t.play.submit} className="!h-16 !w-16" />
      </div>
    </div>
  );
}

export function Result({ outcome, accent }: ResultProps<MysteryChallenge, MysteryAnswer, MysteryDetail>) {
  const c = outcome.challenge;
  const d = outcome.detail;
  const target = c.options[d.index]!;
  const mine = c.options[outcome.answer.index]!;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Flag cc={target.cc} size={44} />
        <div>
          <div className="text-[13px] font-semibold uppercase tracking-[0.06em] text-white/45">{d.correct ? "solved" : "it was"}</div>
          <div className="font-display text-[22px] font-bold leading-tight">{target.name}</div>
        </div>
      </div>
      <ol className="flex flex-col gap-1.5">
        {c.clues.map((clue, i) => (
          <li key={i} className={`flex items-start gap-2 text-[14px] leading-snug ${i < d.clues ? "text-white/85" : "text-white/40"}`}>
            <span className="mt-[2px] grid h-4 w-4 shrink-0 place-items-center rounded-full text-[10px] font-bold" style={{ background: i < d.clues ? accent : "rgba(255,255,255,0.15)", color: "#111" }}>{i + 1}</span>
            {clue}
          </li>
        ))}
      </ol>
      {!d.correct && (
        <p className="flex items-center gap-2 text-[14px] text-white/60"><X size={15} style={{ color: accent }} /> Your guess: <Flag cc={mine.cc} size={14} rounded={2} shadow={false} /> {mine.name}</p>
      )}
      <StatRow stats={[{ label: "answer", value: d.correct ? <Check size={24} /> : <X size={24} />, color: d.correct ? "#4ade80" : accent }, { label: "clues used", value: `${d.clues}/5` }]} />
    </div>
  );
}

export function Mini({ outcome }: ResultProps<MysteryChallenge, MysteryAnswer, MysteryDetail>) {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <Flag cc={outcome.challenge.options[outcome.detail.index]!.cc} size={40} />
    </div>
  );
}
