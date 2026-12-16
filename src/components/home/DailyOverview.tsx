"use client";

import { motion } from "motion/react";
import { useApp } from "@/components/providers/AppProviders";
import { RUN_IDS } from "@/games/types";
import { formatDateLong } from "@/lib/daily";
import { useCountdown } from "@/lib/hooks/useCountdown";
import { t } from "@/i18n";

export function DailyOverview({ today }: { today: string }) {
  const { me } = useApp();
  const countdown = useCountdown();
  const total = RUN_IDS.length;
  const done = me ? Object.keys(me.results).length : 0;
  const streak = me?.streak.current ?? 0;
  return (
    <div className="flex flex-col gap-3 text-[15px] text-[var(--ink-2)] sm:flex-row sm:items-center sm:gap-6">
      <span className="font-display text-[22px] font-semibold tracking-[-0.03em] text-[var(--ink)] sm:text-[24px]">{formatDateLong(today)}</span>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <span className="inline-flex items-center gap-2.5">
          <span className="relative h-1.5 w-24 overflow-hidden rounded-full bg-[var(--chip-hover)]">
            <motion.span
              className="absolute inset-y-0 left-0 rounded-full bg-[var(--ink)]"
              initial={{ width: 0 }}
              animate={{ width: `${(done / total) * 100}%` }}
              transition={{ type: "spring", stiffness: 120, damping: 22, delay: 0.2 }}
            />
          </span>
          <span className="tnum">{t.overview.played(done, total)}</span>
        </span>
        <span className="tnum">
          {t.overview.nextDaily} <span className="font-semibold text-[var(--ink)]">{countdown || "--:--:--"}</span>
        </span>
        {streak > 0 && <span>{t.overview.streak(streak)}</span>}
      </div>
    </div>
  );
}
