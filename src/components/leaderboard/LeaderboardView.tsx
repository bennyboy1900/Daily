"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/nav/PageHeader";
import { GameRail, GameSwitch, type Pick } from "@/components/nav/GameSwitcher";
import { GameIcon } from "@/components/icons/GameIcon";
import { useApp } from "@/components/providers/AppProviders";
import { Avatar } from "@/components/nav/ProfileMenu";
import { runAccent, runName, runSince } from "@/games/meta";
import type { RunId } from "@/games/types";
import { api } from "@/lib/api";
import type { LeaderboardEntry, LeaderboardResponse } from "@/lib/api-types";
import { addDays, formatDateLong, LAUNCH_DATE } from "@/lib/daily";
import { t } from "@/i18n";

const MEDALS = ["#FFC93C", "#C9CED6", "#E39B5B"];

/** Top three as a podium: second, first, third. */
function Podium({ top, accent }: { top: LeaderboardEntry[]; accent: string }) {
  const order = [top[1], top[0], top[2]];
  const heights = [96, 128, 78];
  return (
    <div className="grid grid-cols-3 items-end gap-2 sm:gap-3">
      {order.map((e, k) =>
        e ? (
          <motion.div key={`${e.rank}-${e.name}`} className="flex min-w-0 flex-col items-center" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 * [1, 0, 2][k]!, type: "spring", stiffness: 260, damping: 24 }}>
            <Avatar name={e.name} size={k === 1 ? 48 : 40} />
            <span className="mt-1.5 max-w-full truncate px-1 text-[14px] font-semibold">{e.name}</span>
            <span className="font-display text-[18px] font-bold tnum">{e.total.toFixed(2)}</span>
            <motion.div
              className="mt-2 grid w-full place-items-start justify-center rounded-t-[18px] pt-2 font-display text-[26px] font-bold"
              style={{ height: heights[k], background: `linear-gradient(180deg, ${MEDALS[e.rank - 1]}55, ${MEDALS[e.rank - 1]}10)`, color: MEDALS[e.rank - 1], boxShadow: e.you ? `inset 0 0 0 2px ${accent}` : undefined }}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ delay: 0.15 + 0.08 * k, type: "spring", stiffness: 180, damping: 22 }}
            >
              {e.rank}
            </motion.div>
          </motion.div>
        ) : (
          <div key={k} />
        ),
      )}
    </div>
  );
}

const PAGE = 10;

function Row({ e, accent, i }: { e: LeaderboardEntry; accent: string; i: number }) {
  return (
    <motion.li
      className="flex min-h-[46px] items-center gap-3 rounded-xl px-3"
      style={{ background: e.you ? `${accent}24` : undefined, boxShadow: e.you ? `inset 0 0 0 1.5px ${accent}` : undefined }}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(i, 12) * 0.025 }}
    >
      <span className="w-8 text-right font-display text-[16px] font-bold tnum" style={{ color: e.rank <= 3 ? MEDALS[e.rank - 1] : "rgba(255,255,255,0.45)" }}>
        {e.rank}
      </span>
      <Avatar name={e.name} size={26} />
      <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">
        {e.name}
        {e.you && <span className="ml-2 text-[12px] font-semibold uppercase tracking-wider text-white/50">{t.leaderboard.you}</span>}
      </span>
      <span className="font-display text-[17px] font-bold tracking-[-0.02em] tnum">{e.total.toFixed(2)}</span>
    </motion.li>
  );
}

export function LeaderboardView({ initialRun, initialDate, initialView, today }: { initialRun: RunId; initialDate: string; initialView: "daily" | "alltime"; today: string }) {
  const router = useRouter();
  const [run, setRun] = useState<RunId>(initialRun);
  const [date, setDate] = useState(initialDate);
  const [view, setView] = useState(initialView);
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [limit, setLimit] = useState(PAGE);

  useEffect(() => {
    let live = true;
    setLoading(true);
    setLimit(PAGE);
    api.leaderboard(run, view, date).then(
      (d) => live && (setData(d), setLoading(false)),
      () => live && setLoading(false),
    );
    router.replace(`/leaderboard?run=${run}&view=${view}${view === "daily" ? `&date=${date}` : ""}`, { scroll: false });
    return () => {
      live = false;
    };
  }, [run, date, view, router]);

  const accent = run === "mix" ? "#FFC93C" : runAccent(run);
  const entries = data?.entries ?? [];
  const podium = entries.length >= 3 ? entries.slice(0, 3) : [];
  const rest = entries.slice(podium.length);
  const shown = rest.slice(0, limit);
  const youEntry = data?.you ?? entries.find((e) => e.you) ?? null;
  const youVisible = !!youEntry && (podium.some((e) => e.you) || shown.some((e) => e.you));

  const { me } = useApp();
  const played = useMemo(() => new Set(Object.keys(me?.results ?? {}) as RunId[]), [me]);
  const pick = (r: Pick) => r !== "all" && setRun(r);

  return (
    <div className="mx-auto w-full max-w-[1120px]">
      <div className="grid gap-x-10 lg:grid-cols-[300px_minmax(0,760px)]">
        <div className="lg:row-span-2 lg:pt-[52px]">
          <GameRail title="Choose a board" value={run} onPick={pick} marks={played} markLabel="you're on today's board" />
        </div>
        <PageHeader title={t.leaderboard.title} body={t.leaderboard.body} />
        <div className="mt-6 min-w-0">
      {/* Narrow screens: the game switch stays pinned while the board scrolls. */}
      <div className="sticky top-0 z-20 -mx-4 bg-[var(--page)] px-4 py-2 lg:hidden">
        <GameSwitch value={run} onPick={pick} marks={played} markLabel="you're on today's board" />
      </div>
      <div className="panel mt-3 p-5 sm:p-8 lg:mt-0">
        <div className="mb-5 hidden items-center gap-3 lg:flex">
          <GameIcon id={run} size={40} />
          <h2 className="min-w-0 flex-1 truncate font-display text-[26px] font-bold tracking-[-0.035em]" data-testid="board-title">{runName(run)}</h2>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex rounded-full bg-white/[0.07] p-1">
            {(["daily", "alltime"] as const).map((v) => (
              <button key={v} onClick={() => setView(v)} className="relative min-h-[40px] rounded-full px-4 text-[14px] font-semibold">
                {view === v && <motion.span layoutId="lbview" className="absolute inset-0 rounded-full bg-white" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                <span className="relative" style={{ color: view === v ? "#111" : "rgba(255,255,255,0.7)" }}>
                  {v === "daily" ? t.leaderboard.daily : t.leaderboard.allTime}
                </span>
              </button>
            ))}
          </div>
          {view === "daily" && (
            <div className="flex items-center gap-1">
              <button className="icon-btn hover:!bg-white/10 disabled:opacity-25" disabled={date <= runSince(run)} onClick={() => setDate(addDays(date, -1))} aria-label="Previous day">
                <ChevronLeft size={20} />
              </button>
              <span className="min-w-[150px] text-center text-[15px] font-semibold sm:min-w-[180px]">{date === today ? `Today · ${formatDateLong(date).split(",")[1]}` : formatDateLong(date)}</span>
              <button className="icon-btn hover:!bg-white/10 disabled:opacity-25" disabled={date >= today} onClick={() => setDate(addDays(date, 1))} aria-label="Next day">
                <ChevronRight size={20} />
              </button>
            </div>
          )}
        </div>
        <div className="mt-4 flex gap-4 px-1 text-[14px] text-white/50">
          {data && <span>{t.leaderboard.players(data.players)}</span>}
          {data?.avgTotal != null && <span>{t.leaderboard.average(data.avgTotal.toFixed(2))}</span>}
          {view === "alltime" && data?.minDailies && <span>{t.leaderboard.allTimeNote(data.minDailies)}</span>}
        </div>
        <div className="mt-4 min-h-[240px]">
          <AnimatePresence mode="wait">
            {loading ? (
              <motion.div key="l" className="flex flex-col gap-2" exit={{ opacity: 0 }}>
                {Array.from({ length: 5 }, (_, i) => (
                  <div key={i} className="shimmer h-[56px] rounded-2xl" />
                ))}
              </motion.div>
            ) : data && entries.length ? (
              <motion.div key={`${run}${date}${view}`}>
                {podium.length > 0 && <Podium top={podium} accent={accent} />}
                <ol className={`flex flex-col gap-0.5 ${podium.length ? "mt-4 border-t border-white/[0.06] pt-3" : ""}`}>
                  {shown.map((e, i) => (
                    <Row key={`${e.rank}-${e.name}`} e={e} accent={accent} i={i} />
                  ))}
                </ol>
                {rest.length > limit && (
                  <button className="mt-3 w-full rounded-xl bg-white/[0.05] py-3 text-[14px] font-semibold text-white/70 transition-colors hover:bg-white/[0.09]" onClick={() => setLimit((l) => l + 20)}>
                    Show more · {rest.length - limit} left
                  </button>
                )}
                {youEntry && !youVisible && (
                  <div className="sticky bottom-0 mt-3 rounded-xl bg-[var(--panel)] pb-1 pt-1">
                    <ol>
                      <Row e={youEntry} accent={accent} i={0} />
                    </ol>
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.p key="e" className="py-16 text-center text-[15px] text-white/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                {t.leaderboard.empty}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>
        </div>
      </div>
    </div>
  );
}
