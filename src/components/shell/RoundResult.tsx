"use client";

import { ArrowRight } from "lucide-react";
import { Fit } from "@/components/ui/Fit";
import { motion } from "motion/react";
import { RevealNote, revealsOf } from "@/components/knowledge/RevealNote";
import { BACKDROP_GAMES, TopicBackdrop } from "@/components/knowledge/TopicBackdrop";
import { CountUp } from "@/components/ui/CountUp";
import { CrowdCard, CrowdMini, isKnowledgeGame } from "@/components/knowledge/Crowd";
import { GAME_UI } from "@/games/registry";
import { ROUND_SCALE, STAGE_GAMES, bankView } from "@/games/stage";
import { InfoButton } from "@/components/knowledge/InfoButton";
import { sourceLines } from "@/components/knowledge/RevealNote";
import type { RunMode } from "@/games/types";
import type { RoundOutcome } from "@/lib/api-types";
import { feedbackFor } from "@/lib/feedback";
import { t } from "@/i18n";

function Community({ outcome, mode, compact = false }: { outcome: RoundOutcome; mode: RunMode; compact?: boolean }) {
  const c = outcome.community;
  if (compact) {
    if (mode === "random") return <span className="whitespace-nowrap text-white/40">private</span>;
    if (mode === "archive") return <span className="whitespace-nowrap text-white/40">unranked</span>;
    if (!c || c.avgScore === null) return <span className="text-white/40">too few results yet</span>;
    return (
      <span className="truncate text-white/55">
        avg <b className="font-semibold text-white tnum">{c.avgScore.toFixed(2)}</b> · {t.play.players(c.players)}
        {c.betterThan !== null && c.betterThan > 0 && !c.small ? ` · better than ${c.betterThan}%` : ""}
      </span>
    );
  }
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

/** Score that counts up for the eye; the real value is in the accessible text at once. */
function Score({ value, max, className = "", decimals = 2, plus = false }: { value: number; max: number; className?: string; decimals?: number; plus?: boolean }) {
  return (
    <>
      <span className="sr-only">{`Score ${value.toFixed(decimals)} out of ${max}`}</span>
      <span aria-hidden className={className}>
        {plus && "+"}
        <CountUp value={value} duration={0.9} decimals={decimals} />
      </span>
    </>
  );
}

/**
 * Stage mode: the game's own reveal fills the panel in the play layout; under it one
 * compact bar with points, one line of feedback, community and Next where Submit was.
 */
function StageResult({ outcome, siblings, accent, mode, last, onNext }: { outcome: RoundOutcome; siblings?: RoundOutcome[]; accent: string; mode: RunMode; last: boolean; onNext: () => void }) {
  const { Result } = GAME_UI[outcome.gameId];
  // A bundled board (match) scores all its pairs at once; its rows carry their own sources.
  const reveals = siblings ? [] : revealsOf(outcome.challenge);
  const total = siblings ? siblings.reduce((a, o) => a + o.score, 0) : outcome.score;
  const max = siblings ? siblings.length * 10 : 10;
  // Some games count their rounds on their own scale (lean: +28 / 100).
  const scale = siblings ? undefined : ROUND_SCALE[outcome.gameId];
  // lean: the bar shows the bank after this question and how much of it counts.
  const bank = siblings ? null : bankView(outcome.gameId, outcome.detail);
  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 sm:px-8 sm:pb-8">
      <div className="relative flex min-h-0 flex-1 flex-col">
        <Result outcome={outcome as never} siblings={siblings as never} accent={accent} />
      </div>
      <div className="relative mt-3 flex min-h-16 items-center gap-4">
        {bank ? (
          <div className="flex flex-col leading-none">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-white/45">bank</span>
            <span className="mt-1 flex items-baseline gap-1.5">
              <Score value={bank.bank} max={bank.cap} decimals={0} className="font-display text-[40px] font-bold leading-none tracking-[-0.05em]" />
              <span className="font-display text-[16px] font-bold tnum" style={{ color: bank.delta > 0 ? accent : bank.delta < 0 ? "#f87171" : "rgba(255,255,255,.4)" }}>{bank.text}</span>
            </span>
          </div>
        ) : (
          <div className="flex items-baseline gap-1.5">
            <Score value={scale ? total * scale.factor : total} max={scale ? scale.max : max} decimals={scale ? scale.decimals : 2} plus={scale?.plus} className="font-display text-[44px] font-bold leading-none tracking-[-0.05em]" />
            <span className="font-display text-[18px] font-bold text-white/35">/{scale ? scale.max : max}</span>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-[15px] font-semibold text-white/85">{bank ? (bank.bank === 0 ? "Bank's empty." : bank.allIn ? "All in, and right. +25%" : feedbackFor(bank.q, outcome.round + bank.bank)) : feedbackFor((10 * total) / max, outcome.round + total)}</div>
          <div className="mt-0.5 flex items-center gap-2 text-[12.5px]">
            {isKnowledgeGame(outcome.gameId) ? <CrowdMini outcome={outcome} mode={mode} accent={accent} /> : <Community outcome={outcome} mode={mode} compact />}
            {reveals[0] && <InfoButton lines={[...(reveals[0].explain ? [{ label: "Context", value: reveals[0].explain }] : []), ...sourceLines(reveals[0])]} label="Source and context" up />}
          </div>
        </div>
        <button className="round-btn !h-16 !w-16 shrink-0" onClick={onNext} aria-label={last ? t.play.finish : t.play.next} autoFocus>
          <ArrowRight size={24} />
        </button>
      </div>
      {reveals[0]?.explain && <p className="relative mt-2 hidden text-[12.5px] leading-snug text-white/45 sm:block">{reveals[0].explain}</p>}
    </div>
  );
}

/** A round lost to a reload: say so plainly and move on. */
function ForfeitResult({ last, onNext }: { last: boolean; onNext: () => void }) {
  return (
    <div className="absolute inset-0 flex flex-col px-6 pb-6 pt-16 sm:px-10 sm:pb-8">
      <div className="flex items-baseline gap-2">
        <span className="font-display text-[clamp(72px,17vw,104px)] font-bold leading-[0.9] tracking-[-0.06em] text-white/40">0</span>
        <span className="font-display text-[28px] font-bold text-white/35">/10</span>
      </div>
      <p className="mt-3 max-w-[34ch] font-display text-[20px] font-semibold tracking-[-0.02em] text-white/80">This round was already on screen before the page reloaded.</p>
      <p className="mt-2 max-w-[40ch] text-[15px] leading-relaxed text-white/50">Timing and memory tasks can only be played once, so it counts as 0. The next round starts fresh.</p>
      <div className="mt-auto flex justify-end">
        <button className="round-btn shrink-0" onClick={onNext} aria-label={last ? t.play.finish : t.play.next} autoFocus>
          <ArrowRight size={26} />
        </button>
      </div>
    </div>
  );
}

/** The panel turns into this after every answer: big score, a game-specific comparison, community, next. */
export function RoundResult({ outcome, siblings, accent, mode, last, onNext }: { outcome: RoundOutcome; siblings?: RoundOutcome[]; accent: string; mode: RunMode; last: boolean; onNext: () => void }) {
  if (outcome.forfeit) return <ForfeitResult last={last} onNext={onNext} />;
  if (STAGE_GAMES.has(outcome.gameId)) return <StageResult outcome={outcome} siblings={siblings} accent={accent} mode={mode} last={last} onNext={onNext} />;
  const { Result } = GAME_UI[outcome.gameId];
  const total = siblings ? siblings.reduce((a, o) => a + o.score, 0) : outcome.score;
  const max = siblings ? siblings.length * 10 : 10;
  const perfect = total >= max;
  const reveals = siblings ? [] : revealsOf(outcome.challenge);
  return (
    <Fit className="flex flex-col px-6 pb-6 pt-16 sm:px-10 sm:pb-8">
      {BACKDROP_GAMES.has(outcome.gameId) && <TopicBackdrop challenge={outcome.challenge} />}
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
      <div className="relative mt-5 min-h-[260px] flex-[1_0_auto]">
        <Result outcome={outcome as never} siblings={siblings as never} accent={accent} />
        {reveals.map((r, i) => <RevealNote key={i} reveal={r} />)}
      </div>
      <div className="relative mt-5 flex items-end justify-between gap-4">
        <motion.div className={isKnowledgeGame(outcome.gameId) ? "min-w-0 flex-1" : undefined} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }}>
          {isKnowledgeGame(outcome.gameId) ? <CrowdCard outcome={outcome} mode={mode} accent={accent} /> : <Community outcome={outcome} mode={mode} />}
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
    </Fit>
  );
}
