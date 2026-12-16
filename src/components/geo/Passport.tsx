"use client";

import { motion, useReducedMotion } from "motion/react";
import type { RoundOutcome } from "@/lib/api-types";
import { formatDateShort } from "@/lib/daily";
import { KIND_LABEL, type CountryChallenge } from "@/games/country/types";
import { Flag } from "./Flag";

/** The country game's final card: a passport page with the day's stamp and the five rounds. */
export function Passport({ outcomes, date, accent }: { outcomes: RoundOutcome[]; date: string; accent: string }) {
  const reduce = useReducedMotion();
  const first = outcomes[0]?.challenge as CountryChallenge | undefined;
  if (!first) return null;
  const total = outcomes.reduce((s, o) => s + o.score, 0);
  return (
    <motion.div
      className="relative mt-6 overflow-hidden rounded-[24px] p-5"
      style={{ background: "linear-gradient(160deg, #1f2a3a, #141b26)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.08)" }}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4 }}
    >
      <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/40">passport · country collection</div>
      <div className="mt-3 flex items-center gap-4">
        <Flag cc={first.country.cc} size={48} rounded={6} />
        <div>
          <div className="font-display text-[26px] font-bold leading-none tracking-[-0.03em]">{first.country.name}</div>
          <div className="mt-1 text-[13px] text-white/50">{formatDateShort(date)}</div>
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-1.5 pr-24">
        {outcomes.map((o, i) => (
          <div key={i} className="flex items-center gap-2 text-[13px]">
            <span className="w-24 shrink-0 font-semibold text-white/60">{KIND_LABEL[(o.challenge as CountryChallenge).kind]}</span>
            <span className="h-[6px] flex-1 overflow-hidden rounded-full bg-white/[0.08]">
              <motion.span className="block h-full rounded-full" style={{ background: accent }} initial={{ width: 0 }} animate={{ width: `${o.score * 10}%` }} transition={{ delay: 0.7 + i * 0.08, duration: 0.6 }} />
            </span>
            <span className="w-9 text-right font-semibold tnum">{o.score.toFixed(1)}</span>
          </div>
        ))}
      </div>
      <motion.div
        className="absolute bottom-5 right-4 grid h-[92px] w-[92px] place-items-center rounded-full border-[3px] text-center font-display font-bold uppercase leading-tight"
        style={{ borderColor: accent, color: accent }}
        initial={reduce ? { opacity: 1, rotate: -14 } : { opacity: 0, scale: 2.2, rotate: -30 }}
        animate={{ opacity: 0.92, scale: 1, rotate: -14 }}
        transition={{ delay: 1.4, type: "spring", stiffness: 380, damping: 18 }}
      >
        <span>
          <span className="block text-[11px] tracking-[0.12em]">explored</span>
          <span className="block text-[22px] tnum">{total.toFixed(1)}</span>
          <span className="block text-[9px] tracking-[0.1em] opacity-80">of 50</span>
        </span>
      </motion.div>
    </motion.div>
  );
}
