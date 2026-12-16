"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Check } from "@/components/icons/Check";
import { GameIcon } from "@/components/icons/GameIcon";
import { useApp } from "@/components/providers/AppProviders";
import { ORDERED_GAMES } from "@/games/meta";
import type { RunId } from "@/games/types";
import { t } from "@/i18n";

/** Quiet list of other games beside the panel. Fades back while a round is running. */
export function MoreGames({ current, dim }: { current: RunId; dim: boolean }) {
  const { me } = useApp();
  const list = [...ORDERED_GAMES.filter((g) => g.id !== current).map((g) => ({ id: g.id as RunId, name: g.copy.name, line: g.copy.card }))];
  if (current !== "mix") list.unshift({ id: "mix", name: t.home.mixTitle, line: t.home.mixKicker });
  return (
    <aside className="w-full transition-opacity duration-500" style={{ opacity: dim ? 0.28 : 1 }} aria-label={t.meta.more}>
      <div className="mb-3 px-3 text-[13px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-3)]">{t.meta.more}</div>
      <div className="flex flex-col">
        {list.map((g) => {
          const res = me?.results[g.id];
          return (
            <Link key={g.id} href={`/play/${g.id}`} className="group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors hover:bg-[var(--chip)]">
              <GameIcon id={g.id} size={38} />
              <span className="min-w-0 flex-1">
                <span className="block font-display text-[18px] font-bold leading-tight tracking-[-0.03em]">{g.name}</span>
                <span className="block truncate text-[13px] text-[var(--ink-3)]">{g.line}</span>
              </span>
              {res ? (
                <span className="inline-flex items-center gap-1 text-[13px] font-semibold tnum">
                  <Check size={13} color="#22a35a" animate={false} />
                  {res.total.toFixed(1)}
                </span>
              ) : (
                <ArrowRight size={17} className="text-[var(--ink-3)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--ink)]" />
              )}
            </Link>
          );
        })}
      </div>
    </aside>
  );
}
