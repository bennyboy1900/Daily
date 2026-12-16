"use client";

import { Check, X } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { SubmitButton } from "@/components/shell/Paused";
import { t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import type { PyramidAnswer, PyramidChallenge, PyramidDetail } from "./core";

const MALE = "#7DD3FC", FEMALE = "#F9A8D4";

export function Pyramid({ c, compact = false, animateIn = true }: { c: Pick<PyramidChallenge, "male" | "female" | "bins" | "year">; compact?: boolean; animateIn?: boolean }) {
  const max = Math.max(...c.male, ...c.female, 0.1);
  const n = c.bins.length;
  return (
    <div className="flex h-full w-full flex-col">
      {!compact && (
        <div className="mb-1 flex justify-between text-[11px] font-semibold uppercase tracking-[0.08em]">
          <span style={{ color: MALE }}>men</span>
          <span className="text-white/40">% of population</span>
          <span style={{ color: FEMALE }}>women</span>
        </div>
      )}
      <div className="flex min-h-0 flex-1 flex-col-reverse gap-[2px]">
        {c.bins.map((b, i) => (
          <div key={b} className="flex min-h-0 flex-1 items-center gap-1">
            <div className="flex h-full flex-1 justify-end">
              <motion.div className="h-full rounded-l-[3px]" style={{ background: MALE, width: `${(100 * (c.male[i] as number)) / max}%`, transformOrigin: "right" }} initial={animateIn ? { scaleX: 0 } : false} animate={{ scaleX: 1 }} transition={{ delay: 0.15 + (n - i) * 0.02, type: "spring", stiffness: 180, damping: 24 }} />
            </div>
            {!compact && <span className="w-[42px] shrink-0 text-center text-[10px] leading-none text-white/45 tnum">{i % 2 === 0 ? b : ""}</span>}
            <div className="flex h-full flex-1">
              <motion.div className="h-full rounded-r-[3px]" style={{ background: FEMALE, width: `${(100 * (c.female[i] as number)) / max}%`, transformOrigin: "left" }} initial={animateIn ? { scaleX: 0 } : false} animate={{ scaleX: 1 }} transition={{ delay: 0.15 + (n - i) * 0.02, type: "spring", stiffness: 180, damping: 24 }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Play({ challenge: c, accent, onSubmit, busy }: PlayProps<PyramidChallenge, PyramidAnswer>) {
  const [pick, setPick] = useState<number | null>(null);
  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-8 sm:pb-8">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em]">Whose population is this?</h2>
        <span className="font-display text-[28px] font-bold tracking-[-0.04em]" style={{ color: accent }}>{c.year}</span>
      </div>
      <div className="mt-3 min-h-0 flex-1">
        <Pyramid c={c} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {c.options.map((o, i) => (
          <motion.button
            key={o}
            className="min-h-[52px] rounded-2xl px-3 text-left font-display text-[16px] font-semibold leading-tight sm:text-[18px]"
            animate={{ background: pick === i ? accent : "rgba(255,255,255,0.07)", color: pick === i ? "#1f1a00" : "#fff", scale: pick === i ? 1.02 : 1 }}
            whileTap={{ scale: 0.97 }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
            onClick={() => setPick(i)}
            aria-pressed={pick === i}
          >
            {o}
          </motion.button>
        ))}
      </div>
      <div className="mt-3 flex justify-end">
        <SubmitButton onClick={() => pick !== null && onSubmit({ pick })} disabled={busy || pick === null} label={t.play.submit} className="!h-16 !w-16" />
      </div>
    </div>
  );
}

export function Result({ outcome, accent }: ResultProps<PyramidChallenge, PyramidAnswer, PyramidDetail>) {
  const c = outcome.challenge;
  const picks = outcome.community?.buckets;
  const total = picks ? c.options.reduce((s, _, i) => s + (picks[`pick:${i}`] ?? 0), 0) : 0;
  return (
    <div className="flex flex-col gap-4 sm:flex-row">
      <div className="h-[200px] sm:w-[46%]">
        <Pyramid c={c} animateIn={false} />
      </div>
      <div className="flex flex-1 flex-col gap-1.5">
        {c.options.map((o, i) => {
          const right = i === outcome.detail.answer;
          const mine = i === outcome.answer.pick;
          const share = total ? Math.round((100 * (picks![`pick:${i}`] ?? 0)) / total) : null;
          return (
            <motion.div key={o} className="relative overflow-hidden rounded-xl px-3 py-2" style={{ background: right ? `${accent}33` : "rgba(255,255,255,0.05)", boxShadow: mine ? `inset 0 0 0 2px ${right ? accent : "rgba(255,255,255,.5)"}` : undefined }} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.08 }}>
              {share !== null && <motion.span className="absolute inset-y-0 left-0 bg-white/[0.07]" initial={{ width: 0 }} animate={{ width: `${share}%` }} transition={{ delay: 0.8, duration: 0.6 }} />}
              <div className="relative flex items-center gap-2">
                <span className="flex-1 font-semibold">{o}</span>
                {share !== null && <span className="text-[12px] text-white/50 tnum">{share}%</span>}
                {right ? <Check size={16} style={{ color: accent }} /> : mine ? <X size={16} className="text-white/60" /> : null}
              </div>
            </motion.div>
          );
        })}
        {share(total)}
      </div>
    </div>
  );
}

function share(total: number) {
  return total ? <p className="text-[12px] text-white/40">Bars show how players voted.</p> : null;
}

export function Mini({ outcome }: ResultProps<PyramidChallenge, PyramidAnswer, PyramidDetail>) {
  return (
    <div className="absolute inset-3">
      <Pyramid c={outcome.challenge} compact animateIn={false} />
    </div>
  );
}
