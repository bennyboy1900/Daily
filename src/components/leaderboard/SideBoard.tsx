"use client";

import { ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/nav/ProfileMenu";
import type { RunId } from "@/games/types";
import { api } from "@/lib/api";
import type { LeaderboardEntry, LeaderboardResponse } from "@/lib/api-types";

const MEDALS = ["#E9A800", "#9AA1AB", "#C9773A"];

/**
 * The day's board beside the finished game, under the suggestions: the top three and your place,
 * real entries only, with a way into the full leaderboard.
 */
export function SideBoard({ run, date, today, total }: { run: RunId; date: string; today: string; total: number }) {
  const [lb, setLb] = useState<LeaderboardResponse | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    // The finish has just been written: a short pause lets the board include it.
    const id = window.setTimeout(() => api.leaderboard(run, "daily", date).then((r) => live && setLb(r)).catch(() => live && setFailed(true)), 250);
    return () => {
      live = false;
      window.clearTimeout(id);
    };
  }, [run, date, total]);
  const top = lb?.entries.slice(0, 3) ?? [];
  const you = lb?.you && lb.you.rank > 3 ? lb.you : null;
  const href = `/leaderboard?run=${run}&view=daily&date=${date}`;
  return (
    <motion.section className="mt-6" aria-label="Leaderboard" data-testid="side-board" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.6, type: "spring", stiffness: 260, damping: 26 }}>
      <div className="mb-3 flex items-baseline justify-between gap-2 px-1">
        <span className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-3)]">{date === today ? "Today's board" : "That day's board"}</span>
        {lb && lb.players > 0 && <span className="text-[12px] text-[var(--ink-3)] tnum">{lb.players} {lb.players === 1 ? "player" : "players"}</span>}
      </div>
      <div className="rounded-[20px] bg-[var(--chip)] p-2">
        {!lb && !failed && Array.from({ length: 3 }, (_, i) => <div key={i} className="m-1 h-8 animate-pulse rounded-xl bg-[var(--chip)]" />)}
        {failed && <p className="px-2 py-2 text-[14px] text-[var(--ink-3)]">The board could not be loaded.</p>}
        {lb && top.length === 0 && <p className="px-2 py-2 text-[14px] text-[var(--ink-3)]">No finished results yet.</p>}
        {top.map((e) => <Line key={e.rank} e={e} />)}
        {you && (
          <>
            <div className="px-3 leading-none text-[var(--ink-3)]" aria-hidden>⋯</div>
            <Line e={you} />
          </>
        )}
        <Link href={href} className="group mt-1 flex h-10 items-center justify-between rounded-[14px] px-3 text-[14px] font-semibold text-[var(--ink-2)] transition-colors hover:bg-[var(--chip)] hover:text-[var(--ink)]">
          Full leaderboard <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
    </motion.section>
  );
}

function Line({ e }: { e: LeaderboardEntry }) {
  return (
    <div className="flex h-10 items-center gap-2.5 rounded-[14px] px-2" style={e.you ? { background: "var(--page)", boxShadow: "inset 0 0 0 1.5px var(--ink)" } : undefined}>
      <span className="w-5 text-right font-display text-[15px] font-bold tnum" style={{ color: e.rank <= 3 ? MEDALS[e.rank - 1] : "var(--ink-3)" }}>{e.rank}</span>
      <Avatar name={e.name} size={22} />
      <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">
        {e.name}
        {e.you && <span className="ml-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-3)]">you</span>}
      </span>
      <span className="font-display text-[15px] font-bold tnum">{e.total.toFixed(2)}</span>
    </div>
  );
}
