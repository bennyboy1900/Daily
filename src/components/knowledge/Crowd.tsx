"use client";

import { motion, useReducedMotion } from "motion/react";
import type { CommunityRound, FinalSummary, RoundOutcome } from "@/lib/api-types";
import { GAMES } from "@/games/meta";
import type { GameId, RunMode } from "@/games/types";
import { t } from "@/i18n";

/** Trivia and data games get the visual crowd comparison. */
export const isKnowledgeGame = (id: GameId | string) => {
  const g = GAMES[id as GameId];
  return !!g && (g.category === "trivia" || g.category === "data");
};

const EASE = [0.22, 1, 0.36, 1] as const;
const topShare = (betterThan: number) => Math.max(1, 100 - betterThan);

/**
 * How everyone scored: one bar per band, yours lit in the game's colour, a pin with
 * your score above it and a dashed line at the average.
 */
export function CrowdHistogram({ counts, max, mine, avg, accent, height = 92, unit = "", delay = 0.2 }: { counts: number[]; max: number; mine: number; avg: number | null; accent: string; height?: number; unit?: string; delay?: number }) {
  const reduce = useReducedMotion();
  const n = counts.length;
  const peak = Math.max(1, ...counts);
  const band = max / n;
  const myBand = Math.min(n - 1, Math.max(0, Math.floor(mine / band)));
  const pct = (v: number) => `${Math.min(100, Math.max(0, (v / max) * 100))}%`;
  const total = counts.reduce((a, b) => a + b, 0);
  return (
    <div className="relative select-none" style={{ paddingTop: 30 }}>
      {/* your pin */}
      <motion.div
        className="absolute top-0 z-10 -translate-x-1/2"
        style={{ left: `${((myBand + 0.5) / n) * 100}%` }}
        initial={reduce ? false : { opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: delay + 0.55, duration: 0.4, ease: EASE }}
      >
        <div className="whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold text-black shadow-[0_6px_16px_rgba(0,0,0,0.4)] tnum" style={{ background: accent }}>
          you {mine.toFixed(1)}{unit}
        </div>
        <div className="mx-auto h-1.5 w-0 border-x-[5px] border-t-[6px] border-x-transparent" style={{ borderTopColor: accent }} />
      </motion.div>
      <div className="relative flex items-end gap-[3px]" style={{ height }}>
        {counts.map((c, i) => {
          const on = i === myBand;
          const share = total ? Math.round((100 * c) / total) : 0;
          return (
            <motion.div
              key={i}
              title={`${(i * band).toFixed(0)}–${((i + 1) * band).toFixed(0)}${unit}: ${c} ${c === 1 ? "player" : "players"} (${share}%)`}
              className="relative flex-1 origin-bottom rounded-t-[5px]"
              style={{
                height: `${Math.max(4, (c / peak) * 100)}%`,
                background: on ? accent : c ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.05)",
                boxShadow: on ? `0 0 24px -4px ${accent}` : undefined,
              }}
              initial={reduce ? false : { scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ delay: delay + i * 0.035, duration: 0.5, ease: EASE }}
            />
          );
        })}
        {avg !== null && (
          <motion.div
            className="pointer-events-none absolute inset-y-0 w-0 border-l-[1.5px] border-dashed border-white/55"
            style={{ left: pct(avg) }}
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: delay + 0.45 }}
          >
            <span className="absolute -top-0.5 left-1 whitespace-nowrap text-[10.5px] font-semibold text-white/60 tnum">avg {avg.toFixed(1)}</span>
          </motion.div>
        )}
      </div>
      <div className="mt-1.5 flex justify-between border-t border-white/10 pt-1 text-[10.5px] font-medium text-white/35 tnum">
        <span>0</span>
        <span>{max / 2}</span>
        <span>{max}</span>
      </div>
    </div>
  );
}

/** One track 0–10 with the crowd's average and you on it: for small samples without bands. */
function AvgTrack({ mine, avg, accent }: { mine: number; avg: number; accent: string }) {
  return (
    <div className="relative mt-6 h-2 rounded-full bg-white/[0.08]">
      <motion.div className="absolute inset-y-0 left-0 rounded-full" style={{ background: `${accent}55` }} initial={{ width: 0 }} animate={{ width: `${mine * 10}%` }} transition={{ duration: 0.7, ease: EASE }} />
      <div className="absolute -top-5 -translate-x-1/2 text-[10.5px] font-semibold text-white/55 tnum" style={{ left: `${avg * 10}%` }}>avg</div>
      <div className="absolute -top-1 h-4 w-0 -translate-x-1/2 border-l-[1.5px] border-dashed border-white/60" style={{ left: `${avg * 10}%` }} />
      <motion.div className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-black" style={{ background: accent }} initial={{ left: "0%" }} animate={{ left: `${mine * 10}%` }} transition={{ duration: 0.7, ease: EASE }} />
    </div>
  );
}

function Headline({ c, mine, accent }: { c: CommunityRound; mine: number; accent: string }) {
  const diff = c.avgScore === null ? null : mine - c.avgScore;
  return (
    <div className="flex items-end justify-between gap-3">
      <div className="min-w-0">
        <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-white/40">you vs {t.play.players(c.players)}</div>
        <div className="mt-0.5 font-display text-[17px] font-semibold leading-tight tracking-[-0.02em] text-white/90">
          {c.betterThan !== null && !c.small
            ? c.betterThan >= 50
              ? `Better than ${c.betterThan}% of players`
              : c.betterThan > 0
                ? `Ahead of ${c.betterThan}%, room to climb`
                : "Tough one: everyone else did better"
            : diff === null
              ? "First results are in"
              : diff >= 0
                ? `${diff.toFixed(1)} above the average`
                : `${Math.abs(diff).toFixed(1)} below the average`}
        </div>
      </div>
      {c.betterThan !== null && !c.small && c.betterThan >= 50 && (
        <motion.div
          className="shrink-0 rounded-2xl px-3 py-1.5 text-center"
          style={{ background: `${accent}22`, boxShadow: `inset 0 0 0 1px ${accent}55` }}
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.9, type: "spring", stiffness: 380, damping: 20 }}
        >
          <div className="text-[10px] font-semibold uppercase tracking-[0.1em]" style={{ color: accent }}>top</div>
          <div className="font-display text-[22px] font-bold leading-none tnum" style={{ color: accent }}>{topShare(c.betterThan)}%</div>
        </motion.div>
      )}
      {c.small && <span className="shrink-0 rounded-full bg-white/[0.08] px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-white/50">{t.play.smallSample}</span>}
    </div>
  );
}

/** Round result: where your score lands among everyone who played this question. */
export function CrowdCard({ outcome, mode, accent }: { outcome: RoundOutcome; mode: RunMode; accent: string }) {
  const c = outcome.community;
  if (mode === "random") return <p className="text-[13px] text-white/40">{t.play.randomNoCommunity}</p>;
  if (!c || c.avgScore === null) return <p className="max-w-[44ch] text-[13px] leading-snug text-white/45">{t.play.beFirst}</p>;
  return (
    <div className="w-full rounded-[20px] bg-white/[0.05] p-3.5 ring-1 ring-white/[0.06]" data-testid="crowd-card">
      <Headline c={c} mine={outcome.score} accent={accent} />
      <div className="mt-2">
        {c.scores ? <CrowdHistogram counts={c.scores} max={10} mine={outcome.score} avg={c.avgScore} accent={accent} height={64} /> : <AvgTrack mine={outcome.score} avg={c.avgScore} accent={accent} />}
      </div>
    </div>
  );
}

/** Compact bar under stage reveals: a tiny histogram with your band lit, then the line of text. */
export function CrowdMini({ outcome, mode, accent }: { outcome: RoundOutcome; mode: RunMode; accent: string }) {
  const c = outcome.community;
  if (mode === "random") return <span className="whitespace-nowrap text-white/40">private</span>;
  if (mode === "archive") return <span className="whitespace-nowrap text-white/40">unranked</span>;
  if (!c || c.avgScore === null) return <span className="text-white/40">too few results yet</span>;
  const counts = c.scores;
  const peak = counts ? Math.max(1, ...counts) : 1;
  const mine = Math.min(9, Math.floor(outcome.score));
  return (
    <span className="flex min-w-0 items-center gap-2" data-testid="crowd-mini">
      {counts && (
        <span className="flex h-[18px] w-[52px] shrink-0 items-end gap-[1.5px]" aria-hidden>
          {counts.map((v, i) => (
            <motion.span
              key={i}
              className="flex-1 origin-bottom rounded-t-[2px]"
              style={{ height: `${Math.max(10, (v / peak) * 100)}%`, background: i === mine ? accent : "rgba(255,255,255,0.22)" }}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ delay: 0.3 + i * 0.03, duration: 0.4, ease: EASE }}
            />
          ))}
        </span>
      )}
      <span className="truncate text-white/55" title={`${t.play.players(c.players)}, average ${c.avgScore.toFixed(2)}`}>
        {c.betterThan !== null && !c.small && c.betterThan >= 50 ? (
          <b className="font-semibold" style={{ color: accent }}>top {topShare(c.betterThan)}%</b>
        ) : (
          <>
            avg <b className="font-semibold text-white tnum">{c.avgScore.toFixed(1)}</b>
          </>
        )}
      </span>
    </span>
  );
}

const tone = (d: number) => (d >= 0.05 ? "#4ade80" : d <= -0.05 ? "#f87171" : "rgba(255,255,255,0.5)");

/**
 * Final screen: where your total lands among today's totals, then round by round
 * your score against everyone's average.
 */
export function FinalCrowd({ final, outcomes, accent, mode }: { final: FinalSummary; outcomes: RoundOutcome[]; accent: string; mode: RunMode }) {
  if (mode !== "daily") return null;
  const avgs = final.roundAvgs ?? outcomes.map((o) => o.community?.avgScore ?? null);
  const hasRounds = avgs.some((a) => a !== null);
  if (!final.totals && !hasRounds) return null;
  return (
    <motion.section className="mt-5 rounded-[22px] bg-white/[0.05] p-4 ring-1 ring-white/[0.06]" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7, duration: 0.5, ease: EASE }} aria-label="You compared with other players" data-testid="final-crowd">
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-white/40">today&apos;s crowd{final.players ? ` · ${t.play.players(final.players)}` : ""}</div>
          <div className="mt-0.5 font-display text-[18px] font-semibold tracking-[-0.02em]">
            {final.betterThan !== null ? (final.betterThan >= 50 ? `You beat ${final.betterThan}% of players` : `You beat ${final.betterThan}%: tomorrow's yours`) : final.avgTotal !== null ? `Average total ${final.avgTotal.toFixed(1)}` : "How everyone did"}
          </div>
        </div>
        {final.betterThan !== null && final.betterThan >= 50 && (
          <motion.div className="shrink-0 rounded-2xl px-3 py-1.5 text-center" style={{ background: `${accent}22`, boxShadow: `inset 0 0 0 1px ${accent}55` }} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 1.3, type: "spring", stiffness: 380, damping: 20 }}>
            <div className="text-[10px] font-semibold uppercase tracking-[0.1em]" style={{ color: accent }}>top</div>
            <div className="font-display text-[24px] font-bold leading-none tnum" style={{ color: accent }}>{topShare(final.betterThan)}%</div>
          </motion.div>
        )}
      </div>
      {final.totals && (
        <div className="mt-3">
          <CrowdHistogram counts={final.totals} max={50} mine={final.total} avg={final.avgTotal} accent={accent} height={78} delay={0.9} />
        </div>
      )}
      {hasRounds && (
        <div className="mt-4 flex flex-col gap-2" aria-label="Your score and the average, round by round">
          <div className="flex items-center gap-3 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-white/35">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: accent }} /> you</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-0 border-l-2 border-white/60" /> average</span>
          </div>
          {outcomes.slice(0, 5).map((o, i) => {
            const a = avgs[i] ?? null;
            const d = a === null ? null : o.score - a;
            const color = GAMES[o.gameId].accent;
            return (
              <div key={i} className="flex items-center gap-3">
                <span className="w-[54px] shrink-0 truncate text-[11.5px] font-semibold text-white/50" title={GAMES[o.gameId].copy.name}>
                  {outcomes.every((x) => x.gameId === o.gameId) ? `Round ${i + 1}` : GAMES[o.gameId].copy.name}
                </span>
                <div className="relative h-2.5 flex-1 rounded-full bg-white/[0.07]">
                  <motion.div className="absolute inset-y-0 left-0 rounded-full" style={{ background: `linear-gradient(90deg, ${color}33, ${color})` }} initial={{ width: 0 }} animate={{ width: `${o.score * 10}%` }} transition={{ delay: 1 + i * 0.08, duration: 0.6, ease: EASE }} />
                  {a !== null && <motion.div className="absolute -inset-y-1 w-0 border-l-2 border-white/70" style={{ left: `${a * 10}%` }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.4 + i * 0.08 }} title={`average ${a.toFixed(2)}`} />}
                </div>
                <span className="w-[74px] shrink-0 text-right text-[12px] tnum">
                  <b className="font-semibold text-white">{o.score.toFixed(1)}</b>
                  {d !== null && <span className="ml-1.5 font-semibold" style={{ color: tone(d) }}>{d >= 0 ? "+" : "−"}{Math.abs(d).toFixed(1)}</span>}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </motion.section>
  );
}
