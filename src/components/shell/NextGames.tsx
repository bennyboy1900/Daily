"use client";

import { ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { GameIcon } from "@/components/icons/GameIcon";
import { useApp } from "@/components/providers/AppProviders";
import { GAMES } from "@/games/meta";
import { GAME_IDS, type GameId, type RunId } from "@/games/types";

/**
 * After a finished game: two or three games this player has never finished,
 * or, once they have tried everything, games still open today.
 */
export function NextGames({ current }: { current: RunId }) {
  const { me } = useApp();
  const played = new Set<RunId>([...(me?.played ?? []), current]);
  const longest = me?.streak.longest ?? 0;
  const open = (GAME_IDS as readonly GameId[]).filter((g) => g !== current && (!GAMES[g].locked || longest >= GAMES[g].locked!.streak));
  const fresh = open.filter((g) => !played.has(g));
  const todo = open.filter((g) => !me?.results[g]);
  const pool = fresh.length >= 2 ? fresh : [...fresh, ...todo.filter((g) => !fresh.includes(g))];
  // Stable per day, different per game.
  const seed = (me?.today ?? "") + current;
  const score = (g: string) => [...(seed + g)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const picks = [...pool].sort((a, b) => score(a) - score(b)).slice(0, 3);
  if (!picks.length) return null;
  return (
    <aside className="w-full" aria-label={fresh.length ? "Games you haven't tried" : "Still open today"}>
      <div className="mb-3 px-1 text-[13px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-3)]">{fresh.length ? "Try something new" : "Still open today"}</div>
      <div className="flex flex-col gap-2">
        {picks.map((g, i) => (
          <motion.div key={g} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.35 + i * 0.08, type: "spring", stiffness: 260, damping: 26 }}>
            <Link href={`/play/${g}`} className="group flex items-center gap-3 rounded-[20px] bg-[var(--chip)] p-3 transition-colors hover:bg-[var(--chip-hover)]">
              <GameIcon id={g} size={44} />
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold">{GAMES[g].copy.name}</span>
                <span className="block truncate text-[13px] text-[var(--ink-3)]">{GAMES[g].copy.question}</span>
              </span>
              <ArrowRight size={18} className="shrink-0 text-[var(--ink-3)] transition-transform group-hover:translate-x-0.5" />
            </Link>
          </motion.div>
        ))}
      </div>
    </aside>
  );
}
