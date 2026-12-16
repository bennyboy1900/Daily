"use client";

import { Archive, ArrowRight, Flame } from "lucide-react";
import Link from "next/link";
import { LeaderboardIcon } from "@/components/icons/LeaderboardIcon";
import { CategoryNav } from "@/components/nav/CategoryNav";
import { WeekStrip } from "@/components/nav/WeekStrip";
import { useApp } from "@/components/providers/AppProviders";
import type { RunId } from "@/games/types";
import { utcDate } from "@/lib/daily";
import { useCountdown } from "@/lib/hooks/useCountdown";
import { t } from "@/i18n";

/** Sidebar beside the panel: categories, progress, week. Fades back while a round is running. */
export function MoreGames({ current, dim }: { current: RunId; dim: boolean }) {
  const { me } = useApp();
  const countdown = useCountdown();
  return (
    <aside className="w-full transition-opacity duration-500 xl:max-h-[calc(100dvh-64px)] xl:overflow-y-auto xl:pr-1" style={{ opacity: dim ? 0.28 : 1 }} aria-label={t.meta.more}>
      <CategoryNav current={current} compact />
      <div className="mt-5 grid grid-cols-2 gap-2 border-t border-[var(--line)] px-1 pt-4">
        <Link href={`/leaderboard?run=${current}`} className="group flex items-center gap-2.5 rounded-2xl bg-[var(--chip)] px-3 py-3 transition-colors hover:bg-[var(--chip-hover)]">
          <LeaderboardIcon size={22} />
          <span className="text-[14px] font-semibold">{t.intro.leaderboard}</span>
        </Link>
        <Link href={`/archive?run=${current}`} className="group flex items-center gap-2.5 rounded-2xl bg-[var(--chip)] px-3 py-3 transition-colors hover:bg-[var(--chip-hover)]">
          <Archive size={20} />
          <span className="text-[14px] font-semibold">{t.intro.archive}</span>
        </Link>
      </div>
      <Link href="/streak" className="mt-3 block rounded-2xl px-2 pb-2 pt-3 transition-colors hover:bg-[var(--chip)]">
        <div className="mb-2.5 flex items-baseline justify-between text-[13px] text-[var(--ink-3)]">
          <span>{t.sidebar.yourWeek}</span>
          <span>
            {t.sidebar.newGamesIn} <span className="font-semibold text-[var(--ink)] tnum">{countdown}</span>
          </span>
        </div>
        <WeekStrip today={me?.today ?? utcDate()} active={me?.activeDays ?? []} />
        <div className="mt-3 flex items-center justify-between text-[14px] font-semibold">
          <span className="inline-flex items-center gap-1.5"><Flame size={15} className="text-[#FF8A3D]" />{t.sidebar.daysInRow(me?.streak.current ?? 0)}</span>
          <span className="inline-flex items-center gap-1 text-[13px] text-[var(--ink-3)]">calendar <ArrowRight size={14} /></span>
        </div>
      </Link>
    </aside>
  );
}
