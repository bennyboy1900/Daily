"use client";

import { ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import { RevealNote, revealsOf } from "@/components/knowledge/RevealNote";
import { BACKDROP_GAMES, TopicBackdrop } from "@/components/knowledge/TopicBackdrop";
import { CountUp } from "@/components/ui/CountUp";
import { GAME_UI } from "@/games/registry";
import type { RunMode } from "@/games/types";
import type { RoundOutcome } from "@/lib/api-types";
import { feedbackFor } from "@/lib/feedback";
import { t } from "@/i18n";

function Community({ outcome, mode }: { outcome: RoundOutcome; mode: RunMode }) {
  const c = outcome.community;
  if (mode === "random") return <p className="text-[13px] text-white/40">{t.play.randomNoCommunity}</p>;
  if (!c || c.avgScore === null) return <p className="max-w-[44ch] text-[13px] leading-snug text-white/45">{t.play.beFirst}</p>;
  return (
    <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-[14px]">
      <span className="text-white/50">
        {t.play.average} <span className="font-semibold text-white tnum">{c.avgScore.toFixed(2)}</span>
      </span>
      {c.betterThan !== null && c.betterThan > 0 && <span className="font-semibold">{t.play.betterThan(c.betterThan)}</span>}
      <span className="text-white/40">{t.play.players(c.players)}</span>
      {c.small && <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white/50">{t.play.smallSample}</span>}
    </div>
  );
}

/** The panel turns into this after every answer: big score, a game-specific comparison, community, next. */
export function RoundResult({ outcome, siblings, accent, mode, last, onNext }: { outcome: RoundOutcome; siblings?: RoundOutcome[]; accent: string; mode: RunMode; last: boolean; onNext: () => void }) {
  const { Result } = GAME_UI[outcome.gameId];
  const total = siblings ? siblings.reduce((a, o) => a + o.score, 0) : outcome.score;
  const max = siblings ? siblings.length * 10 : 10;
  const perfect = total >= max;
  const reveals = siblings ? [] : revealsOf(outcome.challenge);
  return (
    <div className="scroll-y absolute inset-0 flex flex-col px-6 pb-6 pt-16 sm:px-10 sm:pb-8">
      {BACKDROP_GAMES.has(outcome.gameId) && <TopicBackdrop topic={(outcome.challenge as { topic?: string })?.topic} />}
      <div className="relative">
        {perfect && (
          <motion.span className="pointer-events-none absolute -left-6 -top-6 h-40 w-40 rounded-full" style={{ border: `2px solid ${accent}` }} initial={{ scale: 0.2, opacity: 0.9 }} animate={{ scale: 2.4, opacity: 0 }} transition={{ duration: 1.1, ease: "easeOut", delay: 0.6 }} />
        )}
        <div className="flex items-baseline gap-2">
          <span className="font-display text-[clamp(72px,17vw,104px)] font-bold leading-[0.9] tracking-[-0.06em]" style={{ color: perfect ? accent : undefined }}>
            <CountUp value={total} duration={1.1} />
          </span>
          <span className="font-display text-[28px] font-bold text-white/35">/{max}</span>
        </div>
        <motion.p className="mt-2 font-display text-[20px] font-semibold tracking-[-0.02em] text-white/80" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }}>
          {feedbackFor((10 * total) / max, outcome.round + total)}
        </motion.p>
      </div>
      <div className="relative mt-5 min-h-[260px] flex-1">
        <Result outcome={outcome as never} siblings={siblings as never} accent={accent} />
        {reveals.map((r, i) => <RevealNote key={i} reveal={r} />)}
      </div>
      <div className="relative mt-5 flex items-end justify-between gap-4">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }}>
          <Community outcome={outcome} mode={mode} />
        </motion.div>
        <motion.button
          className="round-btn shrink-0"
          onClick={onNext}
          aria-label={last ? t.play.finish : t.play.next}
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.45, type: "spring", stiffness: 380, damping: 22 }}
          autoFocus
        >
          <ArrowRight size={26} />
        </motion.button>
      </div>
    </div>
  );
}
