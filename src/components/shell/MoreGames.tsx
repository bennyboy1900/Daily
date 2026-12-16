"use client";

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
      <div className="mt-5 border-t border-[var(--line)] px-2 pt-4">
        <div className="mb-2.5 flex items-baseline justify-between text-[13px] text-[var(--ink-3)]">
          <span>{t.sidebar.yourWeek}</span>
          <span>
            {t.sidebar.newGamesIn} <span className="font-semibold text-[var(--ink)] tnum">{countdown}</span>
          </span>
        </div>
        <WeekStrip today={me?.today ?? utcDate()} active={me?.activeDays ?? []} />
        <div className="mt-3 text-[14px] font-semibold">{t.sidebar.daysInRow(me?.streak.current ?? 0)}</div>
      </div>
    </aside>
  );
}
