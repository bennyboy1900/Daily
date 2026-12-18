"use client";

import { CountryCollection } from "@/components/geo/CountryCollection";
import { ArrowRight, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Lock, RotateCcw, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GameGlyph } from "@/components/icons/GameGlyph";
import { GameIcon } from "@/components/icons/GameIcon";
import { LeaderboardIcon } from "@/components/icons/LeaderboardIcon";
import { GameRail, GameSwitch, type Pick } from "@/components/nav/GameSwitcher";
import { PageHeader } from "@/components/nav/PageHeader";
import { GameArchive } from "./GameArchive";
import { useApp } from "@/components/providers/AppProviders";
import { CATEGORIES, GAMES, runName, runSince } from "@/games/meta";
import type { GameId, RunId } from "@/games/types";
import { api } from "@/lib/api";
import type { ArchiveIssue, ArchiveOverview } from "@/lib/api-types";
import { addDays, daysBetween, LAUNCH_DATE } from "@/lib/daily";
import { MAX_TOTAL } from "@/lib/scoring";
import { t } from "@/i18n";
import { ArchiveCalendar, type DayProgress, ProgressMark, progressLabel } from "./ArchiveCalendar";

type View = RunId | "all";
type Scores = { total: number | null; replay: number | null };
type DayScores = Partial<Record<RunId, Scores>>;

const ALL_RUNS: RunId[] = ["mix", ...CATEGORIES.flatMap((c) => c.games as RunId[])];
const runsOn = (date: string) => (date < LAUNCH_DATE ? [] : ALL_RUNS.filter((r) => runSince(r) <= date));
const playHref = (run: RunId, date: string, today: string) => (date === today ? `/play/${run}` : `/play/${run}?date=${date}`);
const played = (s?: Scores) => !!s && (s.total != null || s.replay != null);
const lockNeed = (run: RunId, streak: number) => {
  const need = run === "mix" ? undefined : GAMES[run as GameId].locked?.streak;
  return need && streak < need ? need : null;
};
const relDay = (date: string, today: string) => {
  const n = daysBetween(date, today);
  return n === 0 ? "Today" : n === 1 ? "Yesterday" : `${n} days ago`;
};
const weekday = (date: string, style: "long" | "short" = "long") => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: style, timeZone: "UTC" });
const monthYear = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const editionNo = (date: string) => daysBetween(LAUNCH_DATE, date) + 1;
const fmt = (n: number) => n.toFixed(2);

/**
 * The archive is a collection of daily editions. The date is the navigation:
 * a month calendar (desktop) or a strip of neighbouring days (mobile) picks the edition,
 * the edition shows that day's Daily Mix, and every other game of the day follows in a calm list.
 */
export function ArchiveView({ initialRun, initialDate, today }: { initialRun: View; initialDate: string | null; today: string }) {
  const { me } = useApp();
  const clamp = useCallback((d: string) => (d > today ? today : d < LAUNCH_DATE ? LAUNCH_DATE : d), [today]);
  const [selected, setSelected] = useState(() => clamp(initialDate ?? today));
  const [dir, setDir] = useState(0);
  const [month, setMonth] = useState(selected.slice(0, 7));
  const [overview, setOverview] = useState<Record<string, ArchiveOverview["days"]>>({});
  const [issues, setIssues] = useState<Record<string, ArchiveIssue>>({});
  const [sheet, setSheet] = useState(false);
  const streak = me?.streak.longest ?? 0;
  // "all": the day's edition with every game; a game: that game's own calendar.
  const [pick, setPick] = useState<Pick>(initialRun);
  const focusRun = pick !== "all" ? pick : null;

  // The player's scores, per month: the calendar's month and the selected day's month.
  const months = useMemo(() => [...new Set([month, selected.slice(0, 7)])], [month, selected]);
  const meReady = !!me;
  useEffect(() => {
    if (!meReady) return;
    let live = true;
    for (const m of months) {
      if (overview[m]) continue;
      api.archiveAll(m).then((r) => live && setOverview((o) => ({ ...o, [m]: r.days })), () => {});
    }
    return () => {
      live = false;
    };
  }, [months, meReady]);

  // The edition itself: lineup and real player counts of the selected day (neighbours prefetched).
  useEffect(() => {
    let live = true;
    for (const d of [selected, addDays(selected, -1), addDays(selected, 1)]) {
      if (d > today || d < LAUNCH_DATE || issues[d]) continue;
      api.archiveIssue(d).then((r) => live && setIssues((x) => ({ ...x, [d]: r })), () => {});
    }
    return () => {
      live = false;
    };
  }, [selected, today]);

  // Keep the URL in step, so reload, back and shared links land on the same day.
  useEffect(() => {
    window.history.replaceState(window.history.state, "", `/archive?date=${selected}${focusRun ? `&run=${focusRun}` : ""}`);
  }, [selected, focusRun]);

  const choose = (r: Pick) => {
    setPick(r);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const select = (d: string) => {
    const c = clamp(d);
    if (c === selected) return;
    setDir(c > selected ? 1 : -1);
    setSelected(c);
    setMonth(c.slice(0, 7));
  };

  const scoresOn = useCallback((date: string): DayScores => {
    const day: DayScores = { ...(overview[date.slice(0, 7)]?.[date] ?? {}) };
    // Today's official results are also known from the profile before the month loads.
    if (date === today && me) for (const [r, rec] of Object.entries(me.results)) day[r as RunId] ??= { total: rec!.total, replay: null };
    return day;
  }, [overview, today, me]);

  const progress = useCallback((date: string): DayProgress => {
    const runs = runsOn(date).filter((r) => !lockNeed(r, streak));
    const day = scoresOn(date);
    const n = runs.filter((r) => played(day[r])).length;
    return n === 0 ? "none" : n >= runs.length ? "done" : "partial";
  }, [scoresOn, streak]);

  const issue = issues[selected] ?? null;
  const day = scoresOn(selected);

  const playedToday = new Set(Object.keys(me?.results ?? {}) as RunId[]);

  return (
    <div className="mx-auto w-full max-w-[1120px]">
      <div className="grid gap-x-10 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="lg:row-span-2 lg:pt-[52px]">
          <GameRail title="Browse by game" value={pick} onPick={choose} withAll marks={playedToday} />
        </div>
        <PageHeader title={t.archive.title} body={t.archive.body} />

        <div className="mt-6 min-w-0">
          {/* Narrow screens: the game switch stays pinned while the archive scrolls. */}
          <div className="sticky top-0 z-30 -mx-4 bg-[var(--page)] px-4 py-2 lg:hidden">
            <GameSwitch value={pick} onPick={choose} withAll marks={playedToday} />
          </div>
          <div className="mt-3 lg:mt-0">
              {pick === "all" ? (
                <>
                  <Edition
                    date={selected}
                    dir={dir}
                    today={today}
                    issue={issue}
                    scores={day.mix}
                    onStep={(d) => select(addDays(selected, d))}
                    onOpenCalendar={() => setSheet(true)}
                  />
                  <GameList date={selected} today={today} issue={issue} day={day} streak={streak} onBrowse={choose} strip={<DayStrip selected={selected} today={today} onSelect={select} progress={progress} />} />
                </>
              ) : (
                <>
                  <GameArchive run={pick} date={selected < runSince(pick) ? today : selected} today={today} onDate={select} />
                  {pick === "country" && <CountryCollection />}
                </>
              )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {sheet && (
          <MonthSheet onClose={() => setSheet(false)}>
            <ArchiveCalendar
              autoFocus
              month={month}
              setMonth={setMonth}
              selected={selected}
              onSelect={(d) => {
                select(d);
                setSheet(false);
              }}
              today={today}
              progress={progress}
            />
          </MonthSheet>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ───────────── The edition: date, mix strip, one clear action ───────────── */

function Edition({ date, dir, today, issue, scores, onStep, onOpenCalendar }: {
  date: string;
  dir: number;
  today: string;
  issue: ArchiveIssue | null;
  scores?: Scores;
  onStep: (d: number) => void;
  onOpenCalendar: () => void;
}) {
  const reduce = useReducedMotion();
  const isToday = date === today;
  const official = scores?.total ?? null;
  const replay = scores?.replay ?? null;
  const players = issue?.players.mix ?? 0;
  const action = isToday
    ? official != null
      ? { label: t.archive.mixViewResult, icon: <ArrowRight size={18} /> }
      : { label: t.archive.mixPlayToday, icon: <ArrowRight size={18} /> }
    : official != null || replay != null
      ? { label: t.archive.mixReplay, icon: <RotateCcw size={17} /> }
      : { label: t.archive.mixPlay, icon: <ArrowRight size={18} /> };
  const shift = reduce ? 0 : 28;

  return (
    <section className="panel p-5 sm:p-8" aria-label={`Daily edition, ${weekday(date)} ${date}`} data-testid="archive-edition">
      <div className="flex items-center gap-2">
        <span className="flex-1 text-[12px] font-semibold uppercase tracking-[0.12em] text-white/50">
          {t.archive.edition(editionNo(date))} · {relDay(date, today)}
        </span>
        <button type="button" className="icon-btn !h-10 !w-10 text-white/80 hover:!bg-white/10 disabled:opacity-25" disabled={date <= LAUNCH_DATE} onClick={() => onStep(-1)} aria-label="Previous day">
          <ChevronLeft size={20} />
        </button>
        <button type="button" className="icon-btn !h-10 !w-10 text-white/80 hover:!bg-white/10 disabled:opacity-25" disabled={date >= today} onClick={() => onStep(1)} aria-label="Next day">
          <ChevronRight size={20} />
        </button>
      </div>

      {/* The page turn: date and lineup slide in the direction of travel and cross-fade. Both layers share one grid cell, so nothing below moves. */}
      <div className="mt-2 grid overflow-hidden">
        <AnimatePresence initial={false} custom={dir}>
          <motion.div
            key={date}
            className="col-start-1 row-start-1 min-w-0"
            custom={dir}
            variants={{
              enter: (d: number) => ({ opacity: 0, x: d * shift }),
              center: { opacity: 1, x: 0 },
              exit: (d: number) => ({ opacity: 0, x: -d * shift }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            <button type="button" onClick={onOpenCalendar} className="group -ml-1 flex items-end gap-4 rounded-2xl px-1 text-left" aria-label={`${weekday(date)}, ${monthYear(date)} ${Number(date.slice(8))}. ${t.archive.pickDate}`}>
              <span className="font-display text-[96px] font-bold leading-[0.78] tracking-[-0.06em] tnum max-[359px]:text-[76px] sm:text-[132px]">{Number(date.slice(8))}</span>
              <span className="pb-1 sm:pb-2">
                <span className="block font-display text-[24px] font-bold leading-none tracking-[-0.035em] max-[359px]:text-[21px] sm:text-[30px]">{weekday(date)}</span>
                <span className="mt-1.5 flex items-center gap-1 whitespace-nowrap text-[15px] font-semibold text-white/55 max-[359px]:text-[13px]">
                  {monthYear(date)}
                  <ChevronDown size={16} className="transition-transform group-hover:translate-y-0.5" aria-hidden />
                </span>
              </span>
            </button>

            <MixStrip games={issue?.mix ?? null} />

            <div className="mt-4 flex min-h-[44px] flex-wrap items-center gap-x-5 gap-y-1 text-[14px]">
              <span className="inline-flex flex-wrap gap-x-3 text-white/55">
                {official != null ? (
                  <>
                    <span className="whitespace-nowrap">{t.archive.yourScore} <b className="font-display text-[17px] text-white tnum">{fmt(official)}</b>
                    <span className="text-white/40 tnum"> / {MAX_TOTAL}</span></span>
                  </>
                ) : (
                  isToday ? t.archive.notPlayed : t.archive.noRankedScore
                )}
                {replay != null && (
                  <span className="whitespace-nowrap">
                    {t.archive.replayScore} <b className="text-white tnum">{fmt(replay)}</b>
                  </span>
                )}
              </span>
              {issue && (players > 0 ? (
                <Link href={`/leaderboard?run=mix&view=daily&date=${date}`} className="inline-flex min-h-[36px] items-center gap-1.5 font-semibold text-white/80 underline-offset-4 hover:text-white hover:underline">
                  <LeaderboardIcon size={16} /> {t.archive.boardForDate}
                  <span className="font-normal text-white/45">· {t.archive.ranked(players)}</span>
                </Link>
              ) : (
                <span className="text-white/40">{t.archive.noRanked}</span>
              ))}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* The main action stays put; only its label cross-fades. */}
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/[0.08] pt-5">
        <Link href={playHref("mix", date, today)} className="btn min-w-[260px] justify-between max-[359px]:min-w-0 max-[359px]:w-full" data-testid="archive-mix-action">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={action.label} className="inline-flex items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
              {action.label}
            </motion.span>
          </AnimatePresence>
          {action.icon}
        </Link>
        {isToday ? (
          <span className="text-[13px] text-white/50">{t.archive.rankedToday}</span>
        ) : (
          <span className="inline-flex items-center gap-2 text-[13px] text-white/55">
            <span className="rounded-full border border-white/25 px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.1em] text-white/80">{t.archive.unranked}</span>
            <span className="hidden sm:inline">{t.archive.unrankedNote}</span>
          </span>
        )}
      </div>
    </section>
  );
}

/** The day's mix as one strip of its games' colours: a glyph and a name per segment. */
function MixStrip({ games }: { games: GameId[] | null }) {
  const slots = games ?? Array<null>(5).fill(null);
  return (
    <div className="mt-6">
      <div className="mb-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-white/45">daily mix · {slots.length} games</div>
      <ol className="flex h-[58px] gap-[3px] overflow-hidden rounded-[18px]" aria-label="Games in this Daily Mix">
        {slots.map((g, i) =>
          g ? (
            <li key={`${g}${i}`} className="flex min-w-0 flex-1 items-center gap-2 px-2.5 sm:px-3" style={{ background: GAMES[g].accent, color: GAMES[g].ink }} title={GAMES[g].copy.name}>
              <span className="shrink-0" style={{ ["--accent-ink" as string]: GAMES[g].ink }}>
                <GameGlyph id={g} size={20} />
              </span>
              <span className="hidden min-w-0 truncate text-[14px] font-bold tracking-[-0.01em] sm:block">{GAMES[g].copy.name}</span>
              <span className="sr-only sm:hidden">{GAMES[g].copy.name}</span>
            </li>
          ) : (
            <li key={i} className="flex-1 bg-white/[0.07]" aria-hidden />
          ),
        )}
      </ol>
    </div>
  );
}

/* ───────────── Mobile: neighbouring days ───────────── */

function DayStrip({ selected, today, onSelect, progress }: { selected: string; today: string; onSelect: (d: string) => void; progress: (d: string) => DayProgress }) {
  const box = useRef<HTMLDivElement>(null);
  // A fortnight around the selected day, never past today or before launch.
  const end = [addDays(selected, 10), today].sort()[0]!;
  const days: string[] = [];
  for (let d = end, i = 0; i < 21 && d >= LAUNCH_DATE; i++, d = addDays(d, -1)) days.unshift(d);
  useEffect(() => {
    const el = box.current?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!el || !box.current) return;
    const b = box.current;
    b.scrollTo({ left: el.offsetLeft - b.clientWidth / 2 + el.clientWidth / 2, behavior: "smooth" });
  }, [selected]);
  return (
    <nav aria-label="Nearby days" className="sticky top-[68px] z-20 -mx-4 bg-[var(--page)] px-4 py-1 lg:top-0 lg:mx-0 lg:px-0">
      <div ref={box} className="scroll-x -mx-4 flex gap-1 px-4 py-1 lg:mx-0 lg:px-0">
        {days.map((d) => {
          const sel = d === selected;
          const isToday = d === today;
          const p = progress(d);
          return (
            <button
              key={d}
              type="button"
              aria-current={sel ? "true" : undefined}
              aria-label={`${weekday(d)} ${Number(d.slice(8))}${isToday ? ", today" : ""}${progressLabel(p)}`}
              onClick={() => onSelect(d)}
              className="flex w-[46px] shrink-0 flex-col items-center gap-1 rounded-[16px] py-2 transition-colors duration-200"
              style={{ background: sel ? "var(--ink)" : undefined, color: sel ? "var(--page)" : "var(--ink)", boxShadow: isToday && !sel ? "inset 0 0 0 1.5px var(--ink)" : undefined }}
            >
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ opacity: sel ? 0.7 : 0.5 }}>
                {weekday(d, "short").slice(0, 2)}
              </span>
              <span className="font-display text-[18px] font-bold leading-none tnum">{Number(d.slice(8))}</span>
              <ProgressMark p={p} inverted={sel} />
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function MonthSheet({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={t.archive.pickDate}>
      <motion.button type="button" aria-label="Close" className="absolute inset-0 bg-black/40" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
      <motion.div
        className="relative w-full rounded-t-[28px] bg-[var(--page)] px-5 sm:max-w-[420px] sm:rounded-[28px] pb-[max(20px,env(safe-area-inset-bottom))] pt-4 text-[var(--ink)] shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.5)]"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="mb-2 flex justify-end">
          <button type="button" className="icon-btn !h-9 !w-9" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="mx-auto max-w-[360px]">{children}</div>
      </motion.div>
    </div>
  );
}

/* ───────────── Every other game of the day, grouped ───────────── */

function GameList({ date, today, issue, day, streak, strip, onBrowse }: { date: string; today: string; issue: ArchiveIssue | null; day: DayScores; streak: number; strip: React.ReactNode; onBrowse: (r: RunId) => void }) {
  const available = issue?.runs ?? runsOn(date);
  const groups = CATEGORIES.map((c) => ({ ...c, runs: c.games.filter((g) => available.includes(g)) as RunId[] })).filter((g) => g.runs.length);
  const open = groups.flatMap((g) => g.runs).filter((r) => !played(day[r]) && !lockNeed(r, streak)).length;
  return (
    <section className="mt-6" aria-labelledby="more-games">
      {/* The days stay pinned above the list: change the day and the list updates in place. */}
      {strip}
      <div className="mt-4 flex items-baseline justify-between px-1">
        <h2 id="more-games" className="font-display text-[22px] font-bold tracking-[-0.035em]">{t.archive.moreGames}</h2>
        <span className="text-[13px] font-semibold text-[var(--ink-2)] tnum">{t.archive.openCount(open)}</span>
      </div>
      {groups.map((g) => (
        <div key={g.id} className="mt-5">
          <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-3)]">{g.title}</h3>
          <ul className="mt-1.5 divide-y divide-[var(--line)] border-y border-[var(--line)]">
            {g.runs.map((r) => (
              <GameRow key={r} run={r} date={date} today={today} scores={day[r]} streak={streak} players={issue?.players[r] ?? 0} onBrowse={() => onBrowse(r)} />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

function GameRow({ run, date, today, scores, streak, players, onBrowse }: { run: RunId; date: string; today: string; scores?: Scores; streak: number; players: number; onBrowse: () => void }) {
  const need = lockNeed(run, streak);
  const official = scores?.total ?? null;
  const replay = scores?.replay ?? null;
  const isOpen = !need && official == null && replay == null;
  const accent = GAMES[run as GameId].accent;
  const label = need ? `${need}-day streak` : date === today ? (official != null ? "Result" : "Play") : official != null || replay != null ? "Replay" : "Play";
  return (
    <li data-run={run} className="relative flex items-center">
      <Link
        href={need ? "/streak" : playHref(run, date, today)}
        className="group flex min-h-[56px] min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-[var(--chip)]"
        aria-label={`${runName(run)}: ${need ? `locked, ${need}-day streak` : official != null ? `your score ${fmt(official)} of ${MAX_TOTAL}` : replay != null ? `replay ${fmt(replay)}` : "not played"}. ${label}${date !== today && !need ? ", unranked" : ""}`}
      >
        <span className={need ? "opacity-40 grayscale" : isOpen ? "" : "opacity-80"}>
          <GameIcon id={run} size={34} />
        </span>
        <span className="min-w-0 flex-1">
          <span className={`flex min-w-0 items-center gap-2 text-[16px] font-semibold ${isOpen ? "text-[var(--ink)]" : "text-[var(--ink-2)]"}`}>
            <span className="truncate">{runName(run)}</span>
            {isOpen && (
              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ink-3)]">
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: accent }} aria-hidden /> <span className="sr-only">{t.archive.open}</span>
              </span>
            )}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-0.5 sm:flex-row sm:items-center">
          <span className="text-right tnum sm:w-[96px]">
            {official != null ? (
              <span className="font-display text-[17px] font-bold text-[var(--ink)]">{fmt(official)}</span>
            ) : replay != null ? (
              <span className="inline-flex items-center gap-1 text-[14px] font-semibold text-[var(--ink-2)]" title={t.archive.replayScore}>
                <RotateCcw size={12} aria-hidden /> {fmt(replay)}
              </span>
            ) : (
              <span className="hidden text-[var(--ink-3)] sm:inline" aria-hidden>
                –
              </span>
            )}
          </span>
          <span className={`inline-flex shrink-0 items-center justify-end gap-1 font-semibold sm:min-w-[96px] sm:text-[14px] ${official != null || replay != null ? "text-[12px] sm:text-[14px]" : "text-[14px]"} ${isOpen ? "text-[var(--ink)]" : "text-[var(--ink-2)]"}`}>
            {need ? <Lock size={14} /> : null}
            <span className={need ? "text-[12px]" : ""}>{label}</span>
            {!need && <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />}
          </span>
        </span>
      </Link>
      <button type="button" onClick={onBrowse} className="icon-btn !h-10 !w-10 shrink-0 text-[var(--ink-3)] hover:text-[var(--ink)]" aria-label={`${runName(run)}: every day`} title="Every day of this game">
        <CalendarDays size={16} />
      </button>
      {players > 0 ? (
        <Link href={`/leaderboard?run=${run}&view=daily&date=${date}`} className="icon-btn !h-10 !w-10 shrink-0 text-[var(--ink-3)] hover:text-[var(--ink)]" aria-label={`${runName(run)}: ${t.archive.boardForDate} (${t.archive.ranked(players)})`} title={`${t.archive.boardForDate} · ${t.archive.ranked(players)}`}>
          <LeaderboardIcon size={16} />
        </Link>
      ) : (
        <span className="h-10 w-10 shrink-0" aria-hidden />
      )}
    </li>
  );
}

