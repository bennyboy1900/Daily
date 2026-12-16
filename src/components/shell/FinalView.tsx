"use client";

import { ArrowRight, Share2 } from "lucide-react";
import { LeaderboardIcon } from "@/components/icons/LeaderboardIcon";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { GameIcon } from "@/components/icons/GameIcon";
import { useApp } from "@/components/providers/AppProviders";
import { CountUp } from "@/components/ui/CountUp";
import { GAMES, ORDERED_GAMES, runName } from "@/games/meta";
import { GAME_UI } from "@/games/registry";
import type { RunId, RunMode } from "@/games/types";
import type { FinalSummary, RoundOutcome } from "@/lib/api-types";
import { BRAND } from "@/lib/brand";
import { formatDateShort } from "@/lib/daily";
import { feedbackFor } from "@/lib/feedback";
import { t } from "@/i18n";

const square = (s: number) => (s >= 9 ? "🟩" : s >= 7 ? "🟨" : s >= 4 ? "🟧" : "🟥");

export function shareText(run: RunId, date: string, mode: RunMode, final: FinalSummary): string {
  const head = `${BRAND.name} · ${runName(run)} · ${mode === "random" ? "random" : formatDateShort(date)}`;
  return `${head}\n${final.total.toFixed(2)} / 50\n${final.scores.map(square).join("")}\n${typeof window !== "undefined" ? window.location.origin : BRAND.url}/play/${run}`;
}

function Stat({ label, value, sub, i }: { label: string; value: React.ReactNode; sub?: string; i: number }) {
  return (
    <motion.div className="rounded-2xl bg-white/[0.06] px-4 py-3" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 + i * 0.07 }}>
      <div className="text-[12px] font-semibold uppercase tracking-[0.06em] text-white/45">{label}</div>
      <div className="mt-1 font-display text-[24px] font-bold leading-none tracking-[-0.03em] tnum">{value}</div>
      {sub && <div className="mt-1 text-[12px] text-white/45">{sub}</div>}
    </motion.div>
  );
}

/** A short line naming what a round was about, from whatever the challenge carries. */
function roundTitle(o: RoundOutcome | undefined): string | null {
  const c = o?.challenge as Record<string, unknown> | undefined;
  if (!c) return null;
  for (const k of ["title", "label", "question"]) if (typeof c[k] === "string" && (c[k] as string).length) return c[k] as string;
  const board = c.board as { facts?: { clue: string }[] } | undefined;
  const slot = c.slot as number | undefined;
  if (board?.facts && typeof slot === "number") return board.facts[slot]?.clue ?? null;
  return null;
}

const tone = (s: number) => (s >= 9 ? "#4ADE80" : s >= 7 ? "#FACC15" : s >= 4 ? "#FB923C" : "#F87171");

/** Round by round: what it was, and how it went. Best and weakest round are marked. */
function Recap({ outcomes, scores, run }: { outcomes: RoundOutcome[]; scores: number[]; run: RunId }) {
  const best = scores.indexOf(Math.max(...scores));
  const worst = scores.indexOf(Math.min(...scores));
  return (
    <div className="mt-6">
      <div className="mb-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-white/45">your rounds</div>
      <div className="flex flex-col gap-1.5">
        {scores.map((s, i) => {
          const o = outcomes[i];
          const g = o?.gameId ?? (run === "mix" ? null : run);
          const title = roundTitle(o) ?? (g ? `${GAMES[g].copy.name} · round ${i + 1}` : `round ${i + 1}`);
          return (
            <motion.div key={i} className="relative overflow-hidden rounded-2xl bg-white/[0.045] px-3.5 py-2.5" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.7 + i * 0.07 }}>
              <motion.span className="absolute inset-y-0 left-0 origin-left" style={{ width: `${s * 10}%`, background: `linear-gradient(90deg, ${tone(s)}22, ${tone(s)}08)` }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.9 + i * 0.07, duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }} />
              <div className="relative flex items-center gap-3">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: tone(s) }} />
                <span className="min-w-0 flex-1 truncate text-[14px] text-white/85">{title}</span>
                {i === best && scores.length > 1 && <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white/70">best</span>}
                {i === worst && i !== best && <span className="shrink-0 rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white/45">toughest</span>}
                <span className="w-11 shrink-0 text-right font-display text-[16px] font-bold tnum">{s.toFixed(1)}</span>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

export function FinalView({ run, mode, date, final, outcomes, onAgain }: { run: RunId; mode: RunMode; date: string; final: FinalSummary; outcomes: RoundOutcome[]; onAgain: () => void }) {
  const { me } = useApp();
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const text = shareText(run, date, mode, final);
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      }
    } catch {}
  };
  const stats: { label: string; value: React.ReactNode; sub?: string }[] = [];
  if (final.avgTotal !== null) stats.push({ label: t.final.average, value: final.avgTotal.toFixed(2) });
  if (final.rank !== null && final.players) stats.push({ label: t.final.rank, value: `#${final.rank}`, sub: t.final.of(final.players) });
  if (final.betterThan !== null && final.betterThan > 0) stats.push({ label: t.final.betterThan, value: `${final.betterThan}%` });
  if (final.personalBest !== null) stats.push({ label: final.isPersonalBest ? t.final.newBest : t.final.best, value: final.personalBest.toFixed(2) });
  if (final.streak) stats.push({ label: t.final.streak, value: t.final.days(final.streak.current), sub: final.streak.extendedToday ? "+1 today" : undefined });
  if (final.officialTotal !== null) stats.push({ label: "official", value: final.officialTotal.toFixed(2) });

  // Recommendations: unplayed games, one from the same category first, then the other shelves.
  const cat = run === "mix" ? null : GAMES[run].category;
  const unplayed = ORDERED_GAMES.filter((g) => g.id !== run && !me?.results[g.id]);
  const same = unplayed.filter((g) => g.category === cat).slice(0, 1);
  const others = unplayed.filter((g) => g.category !== cat);
  const spread = [...new Map(others.map((g) => [g.category, g])).values()];
  const upNext = [...same, ...spread, ...unplayed].filter((g, i, a) => a.indexOf(g) === i).slice(0, 3);
  const fallback = upNext.length ? upNext : ORDERED_GAMES.filter((g) => g.id !== run).slice(0, 3);

  return (
    <div className="scroll-y absolute inset-0 px-6 pb-8 pt-16 sm:px-10">
      <div className="text-[13px] font-semibold uppercase tracking-[0.08em] text-white/45">
        {mode === "daily" ? `${runName(run)} · ${formatDateShort(date)}` : mode === "archive" ? `${t.final.unranked} · ${formatDateShort(date)}` : t.final.practice}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="font-display text-[clamp(76px,19vw,120px)] font-bold leading-[0.88] tracking-[-0.06em]">
          <CountUp value={final.total} duration={1.4} />
        </span>
        <span className="font-display text-[30px] font-bold text-white/35">/50</span>
      </div>
      <motion.p className="mt-2 font-display text-[20px] font-semibold tracking-[-0.02em] text-white/75" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2 }}>
        {feedbackFor(final.total / 5, Math.round(final.total * 7))}
      </motion.p>

      <div className="scroll-x -mx-6 mt-6 flex gap-3 px-6 pb-1 sm:-mx-10 sm:px-10">
        {final.scores.map((s, i) => {
          const o = outcomes[i];
          const g = o?.gameId ?? (run === "mix" ? "color" : run);
          const { Mini } = GAME_UI[g];
          return (
            <motion.div key={i} className="w-[104px] shrink-0" initial={{ opacity: 0, y: 16, rotate: -2 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ delay: 0.3 + i * 0.08, type: "spring", stiffness: 260, damping: 24 }}>
              <div className="relative aspect-square overflow-hidden rounded-[18px] bg-white/[0.06]">
                {o ? <Mini outcome={o as never} accent={GAMES[g].accent} /> : null}
                {run === "mix" && (
                  <span className="absolute left-1.5 top-1.5">
                    <GameIcon id={g} size={20} />
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex items-baseline justify-between px-0.5">
                <span className="text-[12px] font-semibold text-white/40">{i + 1}</span>
                <span className="font-display text-[17px] font-bold tnum">{s.toFixed(2)}</span>
              </div>
            </motion.div>
          );
        })}
      </div>

      <Recap outcomes={outcomes} scores={final.scores} run={run} />

      {stats.length > 0 ? (
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {stats.map((s, i) => (
            <Stat key={s.label} i={i} {...s} />
          ))}
        </div>
      ) : (
        mode === "daily" && <p className="mt-5 text-[14px] text-white/50">{t.play.beFirst}</p>
      )}

      <div className="mt-6 flex flex-wrap gap-2.5">
        <button className="btn" onClick={share}>
          <Share2 size={18} /> {copied ? t.final.copied : t.final.share}
        </button>
        {mode !== "random" && (
          <Link className="btn btn-on-dark-ghost" href={`/leaderboard?run=${run}&date=${date}`}>
            <LeaderboardIcon size={18} /> {t.final.leaderboard}
          </Link>
        )}
        {mode !== "daily" && (
          <button className="btn btn-on-dark-ghost" onClick={onAgain}>
            {t.final.again}
          </button>
        )}
        <Link className="btn btn-on-dark-ghost" href="/">
          {t.final.back}
        </Link>
      </div>

      <div className="mt-8">
        <div className="mb-3 text-[13px] font-semibold uppercase tracking-[0.08em] text-white/45">{t.final.upNext}</div>
        <div className="flex flex-col gap-1">
          {fallback.map((g) => (
            <Link key={g.id} href={`/play/${g.id}`} className="group flex min-h-[56px] items-center gap-3 rounded-2xl px-2 transition-colors hover:bg-white/[0.05]">
              <GameIcon id={g.id} size={36} />
              <span className="font-display text-[22px] font-bold tracking-[-0.03em]">{g.copy.name}</span>
              <span className="hidden truncate text-[14px] text-white/45 sm:inline">{g.copy.card}</span>
              <ArrowRight size={20} className="ml-auto shrink-0 text-white/40 transition-transform group-hover:translate-x-1 group-hover:text-white" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
