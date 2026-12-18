"use client";

import { ArrowRight, ChevronLeft, ChevronRight, Lock, RotateCcw } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { GameIcon } from "@/components/icons/GameIcon";
import { LeaderboardIcon } from "@/components/icons/LeaderboardIcon";
import { useApp } from "@/components/providers/AppProviders";
import { GAMES, runAccent, runName, runSince } from "@/games/meta";
import type { GameId, RunId } from "@/games/types";
import { api } from "@/lib/api";
import type { ArchiveDay } from "@/lib/api-types";
import { addDays, daysBetween, formatDateLong, LAUNCH_DATE } from "@/lib/daily";
import { MAX_TOTAL } from "@/lib/scoring";
import { t } from "@/i18n";
import { monthGrid, monthLabel, shiftMonth } from "./ArchiveCalendar";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const fmt = (n: number) => n.toFixed(2);
const short = (n: number) => (n >= 10 ? n.toFixed(1) : n.toFixed(2));

/**
 * One game's archive: every daily of that game on one month calendar, each day showing your score
 * (or a dot when it is still open). Tap a day and its play / replay button is right beside it.
 */
export function GameArchive({ run, date, today, onDate }: { run: RunId; date: string; today: string; onDate: (d: string) => void }) {
  const { me } = useApp();
  const since = runSince(run) > LAUNCH_DATE ? runSince(run) : LAUNCH_DATE;
  const [month, setMonth] = useState(date.slice(0, 7));
  const [days, setDays] = useState<Record<string, Record<string, ArchiveDay>>>({});
  const [players, setPlayers] = useState<Record<string, number>>({});
  const accent = runAccent(run);
  const need = run === "mix" ? undefined : GAMES[run as GameId].locked?.streak;
  const locked = !!need && (me?.streak.longest ?? 0) < need;

  useEffect(() => setMonth(date.slice(0, 7)), [date]);
  useEffect(() => setDays({}), [run]);

  // Your scores for the shown month (and the selected day's month).
  const meReady = !!me;
  useEffect(() => {
    if (!meReady) return;
    let live = true;
    for (const m of new Set([month, date.slice(0, 7)])) {
      if (days[m]) continue;
      api.archive(run, m).then((r) => live && setDays((x) => ({ ...x, [m]: Object.fromEntries(r.days.map((d) => [d.date, d])) })), () => {});
    }
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, month, date, meReady, days]);

  // Ranked players of the selected day.
  useEffect(() => {
    let live = true;
    const key = `${run}|${date}`;
    if (players[key] != null) return;
    api.archiveIssue(date).then((r) => live && setPlayers((x) => ({ ...x, [key]: r.players[run] ?? 0 })), () => {});
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, date]);

  const score = (d: string): ArchiveDay | undefined => {
    const rec = days[d.slice(0, 7)]?.[d];
    if (d === today && me?.results[run]) return { date: d, total: me.results[run]!.total, replay: rec?.replay ?? null };
    return rec;
  };

  const stats = useMemo(() => {
    const all = Object.values(days).flatMap((m) => Object.values(m)).filter((d) => d.date.slice(0, 7) === month);
    const ranked = all.filter((d) => d.total != null);
    const open = monthGrid(month).filter((d): d is string => !!d && d >= since && d <= today && !all.some((x) => x.date === d && (x.total != null || x.replay != null))).length;
    return { played: ranked.length, avg: ranked.length ? ranked.reduce((s, d) => s + d.total!, 0) / ranked.length : null, open };
  }, [days, month, since, today]);

  const sel = score(date);
  const official = sel?.total ?? null;
  const replay = sel?.replay ?? null;
  const isToday = date === today;
  const href = isToday ? `/play/${run}` : `/play/${run}?date=${date}`;
  const label = locked ? `${need}-day streak` : isToday ? (official != null ? t.archive.mixViewResult : "Play today's daily") : official != null || replay != null ? t.archive.replay : t.archive.play;
  const ranked = players[`${run}|${date}`] ?? 0;
  const canPrev = month > since.slice(0, 7);
  const canNext = month < today.slice(0, 7);

  return (
    <section className="panel overflow-hidden p-5 sm:p-7" data-testid="game-archive" aria-label={`${runName(run)} archive`}>
      <div className="flex items-center gap-3">
        <GameIcon id={run} size={44} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-[26px] font-bold leading-none tracking-[-0.035em]">{runName(run)}</h2>
          <p className="mt-1 text-[13px] text-white/50 tnum">
            {stats.played} ranked in {monthLabel(month).split(" ")[0]}
            {stats.avg != null && <> · avg {fmt(stats.avg)}</>}
            {stats.open > 0 && <> · {stats.open} open</>}
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-5 md:mt-6 md:grid-cols-[minmax(0,1fr)_240px]">
        {/* The month: every day carries your score, so the whole history reads at a glance. */}
        <div>
          <div className="flex items-center gap-1">
            <h3 className="flex-1 font-display text-[18px] font-bold tracking-[-0.03em]" aria-live="polite">{monthLabel(month)}</h3>
            <button type="button" className="icon-btn !h-9 !w-9 hover:!bg-white/10 disabled:opacity-25" disabled={!canPrev} onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month">
              <ChevronLeft size={18} />
            </button>
            <button type="button" className="icon-btn !h-9 !w-9 hover:!bg-white/10 disabled:opacity-25" disabled={!canNext} onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month">
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="mt-3 grid grid-cols-7 gap-1" role="grid" aria-label={`${runName(run)} dailies in ${monthLabel(month)}`}>
            {WEEKDAYS.map((d, i) => (
              <span key={i} className="pb-0.5 text-center text-[11px] font-semibold uppercase tracking-[0.08em] text-white/35" aria-hidden>
                {d}
              </span>
            ))}
            {monthGrid(month).map((d, i) => {
              if (!d) return <span key={`e${i}`} />;
              const off = d > today || d < since;
              const s = off ? undefined : score(d);
              const on = d === date;
              const has = s?.total != null;
              const rep = !has && s?.replay != null;
              return (
                <button
                  key={d}
                  type="button"
                  data-date={d}
                  disabled={off}
                  aria-pressed={on}
                  aria-label={`${formatDateLong(d)}${d === today ? ", today" : ""}${off ? ", no daily" : has ? `, your score ${fmt(s!.total!)}` : rep ? `, replay ${fmt(s!.replay!)}` : ", open"}`}
                  onClick={() => onDate(d)}
                  className="relative flex aspect-square min-h-[42px] flex-col items-center justify-center rounded-[12px] transition-[background-color,transform] duration-150 active:scale-95 disabled:cursor-default sm:aspect-[1/0.9]"
                  style={{
                    background: on ? accent : has ? `${accent}2e` : off ? undefined : "rgba(255,255,255,0.05)",
                    color: on ? (run === "mix" ? "#111" : GAMES[run as GameId].ink) : off ? "rgba(255,255,255,0.2)" : "#fff",
                    boxShadow: d === today && !on ? "inset 0 0 0 1.5px rgba(255,255,255,0.7)" : undefined,
                  }}
                >
                  <span className={`font-display font-bold leading-none tnum ${has || rep ? "text-[12px] opacity-70" : "text-[15px]"}`}>{Number(d.slice(8))}</span>
                  {has ? (
                    <span className="mt-0.5 text-[13px] font-bold leading-none tnum sm:text-[14px]">{short(s!.total!)}</span>
                  ) : rep ? (
                    <span className="mt-0.5 inline-flex items-center gap-0.5 text-[11.5px] font-semibold leading-none opacity-80 tnum">
                      <RotateCcw size={9} aria-hidden />
                      {short(s!.replay!)}
                    </span>
                  ) : !off ? (
                    <span className="mt-1 h-1.5 w-1.5 rounded-full" style={{ background: on ? "currentColor" : accent }} aria-hidden />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* The chosen day: its score and one clear action. */}
        <div className="order-first flex flex-col rounded-[22px] bg-white/[0.05] p-4 md:order-none">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={date} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16 }} className="flex flex-1 flex-col">
              <div className="text-[12px] font-semibold uppercase tracking-[0.12em] text-white/45">
                {isToday ? "Today" : daysBetween(date, today) === 1 ? "Yesterday" : `${daysBetween(date, today)} days ago`}
              </div>
              <div className="mt-1 font-display text-[22px] font-bold leading-tight tracking-[-0.03em]">{formatDateLong(date)}</div>
              <div className="mt-1 text-[14px] text-white/55 md:mt-3">
                {official != null ? (
                  <span>
                    {t.archive.yourScore} <b className="font-display text-[22px] text-white tnum">{fmt(official)}</b>
                    <span className="text-white/40 tnum"> / {MAX_TOTAL}</span>
                  </span>
                ) : (
                  <span>{isToday ? t.archive.notPlayed : t.archive.noRankedScore}</span>
                )}
                {replay != null && (
                  <span className="mt-0.5 block">
                    {t.archive.replayScore} <b className="text-white tnum">{fmt(replay)}</b>
                  </span>
                )}
              </div>
              <div className="mt-auto pt-3 md:pt-4">
                <Link href={locked ? "/streak" : href} className="btn w-full justify-between" data-testid="game-archive-action">
                  <span className="inline-flex items-center gap-2">
                    {locked && <Lock size={15} />}
                    {label}
                  </span>
                  {isToday || official == null ? <ArrowRight size={18} /> : <RotateCcw size={17} />}
                </Link>
                <div className="mt-2 flex min-h-[28px] items-center justify-between gap-2 text-[13px] md:mt-3">
                  {ranked > 0 ? (
                    <Link href={`/leaderboard?run=${run}&view=daily&date=${date}`} className="inline-flex items-center gap-1.5 font-semibold text-white/80 hover:text-white">
                      <LeaderboardIcon size={15} /> {t.archive.ranked(ranked)}
                    </Link>
                  ) : (
                    <span className="text-white/40">{t.archive.noRanked}</span>
                  )}
                  {!isToday && <span className="rounded-full border border-white/25 px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-white/70">unranked</span>}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
          <div className="mt-3 hidden gap-1 border-t border-white/[0.08] pt-3 md:flex">
            <button type="button" className="btn btn-ghost btn-sm flex-1 !text-white/80 disabled:opacity-30" disabled={date <= since} onClick={() => onDate(addDays(date, -1))}>
              <ChevronLeft size={16} /> Day before
            </button>
            <button type="button" className="btn btn-ghost btn-sm flex-1 !text-white/80 disabled:opacity-30" disabled={date >= today} onClick={() => onDate(addDays(date, 1))}>
              Next <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
