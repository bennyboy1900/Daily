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
