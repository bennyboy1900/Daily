"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { RunPicker } from "@/components/nav/RunPicker";
import { Avatar } from "@/components/nav/ProfileMenu";
import { runAccent, runSince } from "@/games/meta";
import type { RunId } from "@/games/types";
import { api } from "@/lib/api";
import type { LeaderboardEntry, LeaderboardResponse } from "@/lib/api-types";
import { addDays, formatDateLong, LAUNCH_DATE } from "@/lib/daily";
import { t } from "@/i18n";

const MEDALS = ["#FFC93C", "#C9CED6", "#E39B5B"];

function Row({ e, accent, i }: { e: LeaderboardEntry; accent: string; i: number }) {
  return (
    <motion.li
      className="flex min-h-[56px] items-center gap-4 rounded-2xl px-4"
      style={{ background: e.you ? `${accent}24` : undefined, boxShadow: e.you ? `inset 0 0 0 1.5px ${accent}` : undefined }}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(i, 12) * 0.025 }}
    >
      <span className="w-8 text-right font-display text-[18px] font-bold tnum" style={{ color: e.rank <= 3 ? MEDALS[e.rank - 1] : "rgba(255,255,255,0.45)" }}>
        {e.rank}
      </span>
      <Avatar name={e.name} size={30} />
      <span className="min-w-0 flex-1 truncate text-[16px] font-semibold">
        {e.name}
        {e.you && <span className="ml-2 text-[12px] font-semibold uppercase tracking-wider text-white/50">{t.leaderboard.you}</span>}
      </span>
      <span className="font-display text-[20px] font-bold tracking-[-0.02em] tnum">{e.total.toFixed(2)}</span>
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

  useEffect(() => {
    let live = true;
    setLoading(true);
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
  const youVisible = data?.entries.some((e) => e.you);

  return (
    <div className="mx-auto w-full max-w-[760px]">
      <h1 className="title-lg px-1">{t.leaderboard.title}</h1>
      <div className="mt-6">
        <RunPicker value={run} onChange={setRun} />
      </div>
      <div className="panel mt-5 p-5 sm:p-8">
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
              <span className="min-w-[180px] text-center text-[15px] font-semibold">{date === today ? `Today · ${formatDateLong(date).split(",")[1]}` : formatDateLong(date)}</span>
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
            ) : data && data.entries.length ? (
              <motion.ol key={`${run}${date}${view}`} className="flex flex-col gap-1">
                {data.entries.map((e, i) => (
                  <Row key={`${e.rank}-${e.name}`} e={e} accent={accent} i={i} />
                ))}
                {data.you && !youVisible && (
                  <>
                    <li className="py-1 text-center text-white/25">···</li>
                    <Row e={data.you} accent={accent} i={0} />
                  </>
                )}
              </motion.ol>
            ) : (
              <motion.p key="e" className="py-16 text-center text-[15px] text-white/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                {t.leaderboard.empty}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
