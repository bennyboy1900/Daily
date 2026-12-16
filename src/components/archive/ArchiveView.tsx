"use client";

import { CountryCollection } from "@/components/geo/CountryCollection";
import { ArrowRight, ChevronLeft, ChevronRight, Lock } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check } from "@/components/icons/Check";
import { GameIcon } from "@/components/icons/GameIcon";
import { PageHeader } from "@/components/nav/PageHeader";
import { RunPicker } from "@/components/nav/RunPicker";
import { useApp } from "@/components/providers/AppProviders";
import { CATEGORIES, GAMES, runAccent, runName, runSince } from "@/games/meta";
import type { GameId, RunId } from "@/games/types";
import { api } from "@/lib/api";
import type { ArchiveDayDetail, ArchiveOverview } from "@/lib/api-types";
import { addDays, daysBetween, formatDateLong, LAUNCH_DATE } from "@/lib/daily";
import { t } from "@/i18n";

type View = RunId | "all";
type Scores = { total: number | null; replay: number | null };

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MIX_GOLD = "#FFC93C";
/** Every run in the order of the home page: the mix, then each category. */
const ALL_RUNS: RunId[] = ["mix", ...CATEGORIES.flatMap((c) => c.games as RunId[])];

function monthGrid(month: string): (string | null)[] {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7;
  const cells = [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  while (cells.length % 7) cells.push(null);
  return cells;
}
const shiftMonth = (month: string, d: number) => {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + d, 1)).toISOString().slice(0, 7);
};
const monthLabel = (month: string) => new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const relDay = (date: string, today: string) => {
  const n = daysBetween(date, today);
  return n === 0 ? "Today" : n === 1 ? "Yesterday" : `${n} days ago`;
};
const playHref = (run: RunId, date: string, today: string) => (date === today ? `/play/${run}` : `/play/${run}?date=${date}`);
const runsOn = (date: string) => ALL_RUNS.filter((r) => runSince(r) <= date);
const played = (s?: Scores) => !!s && (s.total != null || s.replay != null);

/**
 * The archive: pick a day in the calendar (or step through days with the arrows,
 * the keyboard or a swipe) and every daily of that day is one tap away.
 * "All games" shows how much of each day you played; a single game shows its scores.
 */
export function ArchiveView({ initialRun, initialDate, today }: { initialRun: View; initialDate: string | null; today: string }) {
  const { me } = useApp();
  const [view, setView] = useState<View>(initialRun);
  const first = view === "all" ? LAUNCH_DATE : runSince(view);
  const clamp = useCallback((d: string) => (d > today ? today : d < first ? first : d), [today, first]);
  const [selected, setSelected] = useState(() => clamp(initialDate ?? today));
  const [month, setMonth] = useState(selected.slice(0, 7));
  const [all, setAll] = useState<ArchiveOverview["days"]>({});
  const [single, setSingle] = useState<Record<string, Scores>>({});
  const [detail, setDetail] = useState<ArchiveDayDetail | null>(null);
  const accent = view === "all" || view === "mix" ? MIX_GOLD : runAccent(view);
  const streak = me?.streak.longest ?? 0;

  // Keep the selection valid when switching to a game that started later.
  useEffect(() => setSelected((s) => clamp(s)), [clamp]);

  useEffect(() => {
    let live = true;
    if (view === "all") api.archiveAll(month).then((r) => live && setAll(r.days), () => {});
    else api.archive(view, month).then((r) => live && setSingle(Object.fromEntries(r.days.map((d) => [d.date, d]))), () => {});
    return () => {
      live = false;
    };
  }, [view, month]);

  useEffect(() => {
    // Plain history update: keeps the URL shareable without a navigation (and page transition).
    window.history.replaceState(null, "", `/archive?run=${view}&date=${selected}`);
  }, [view, selected]);

  useEffect(() => {
    setDetail(null);
    if (view === "all") return;
    let live = true;
    api.archiveDay(view, selected).then((d) => live && setDetail(d), () => {});
    return () => {
      live = false;
    };
  }, [view, selected]);

  const select = (d: string) => {
    const c = clamp(d);
    setSelected(c);
    setMonth(c.slice(0, 7));
  };
  const goMonth = (delta: number) => {
    const m = shiftMonth(month, delta);
    if (m < first.slice(0, 7) || m > today.slice(0, 7)) return;
    setMonth(m);
    // Land on the latest playable day of that month.
    const last = addDays(`${shiftMonth(m, 1)}-01`, -1);
    setSelected(clamp(last));
  };

  // Touch: swipe the calendar sideways to change the month.
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const onKey = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return;
    e.preventDefault();
    select(addDays(selected, step));
  };

  const cells = monthGrid(month);
  const canPrev = month > first.slice(0, 7);
  const canNext = month < today.slice(0, 7);
  const scoreOf = (date: string): Scores | undefined => (view === "all" ? undefined : single[date]);

  return (
    <div className="mx-auto w-full max-w-[760px]">
      <PageHeader title={t.archive.title} body={t.archive.body} />
      <div className="mt-6">
        <RunPicker<View> value={view} onChange={setView} withAll />
      </div>
      {view === "country" && <CountryCollection />}

      <div className="panel mt-5 p-4 sm:p-8">
        <div className="flex items-center gap-2">
          <button className="icon-btn hover:!bg-white/10 disabled:opacity-25" disabled={!canPrev} onClick={() => goMonth(-1)} aria-label="Previous month">
            <ChevronLeft size={22} />
          </button>
          <span className="flex-1 text-center font-display text-[24px] font-bold tracking-[-0.03em] sm:text-[26px]" aria-live="polite">
            {monthLabel(month)}
          </span>
          <button className="icon-btn hover:!bg-white/10 disabled:opacity-25" disabled={!canNext} onClick={() => goMonth(1)} aria-label="Next month">
            <ChevronRight size={22} />
          </button>
        </div>
        {selected !== today && (
          <div className="mt-2 flex justify-center">
            <button className="rounded-full bg-white/10 px-4 py-1.5 text-[13px] font-semibold hover:bg-white/15" onClick={() => select(today)}>
              Jump to today
            </button>
          </div>
        )}

        <div
          role="grid"
          aria-label={`Dailies in ${monthLabel(month)}`}
          tabIndex={0}
          onKeyDown={onKey}
          onPointerDown={(e) => e.pointerType !== "mouse" && (swipe.current = { x: e.clientX, y: e.clientY })}
          onPointerUp={(e) => {
            const s = swipe.current;
            swipe.current = null;
            if (!s) return;
            const dx = e.clientX - s.x, dy = e.clientY - s.y;
            if (Math.abs(dx) > 60 && Math.abs(dy) < 50) goMonth(dx < 0 ? 1 : -1);
          }}
          className="mt-5 grid touch-pan-y grid-cols-7 gap-1.5 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-white/40 sm:gap-2"
        >
          {WEEKDAYS.map((d) => (
            <span key={d} className="pb-1 text-center text-[11px] font-semibold uppercase tracking-[0.06em] text-white/35">
              {d}
            </span>
          ))}
          {cells.map((date, i) => {
            if (!date) return <span key={`e${i}`} />;
            const disabled = date > today || date < first;
            const sel = selected === date;
            const isToday = date === today;
            let fill = "rgba(255,255,255,0.05)";
            let badge: React.ReactNode = null;
            if (!disabled && view === "all") {
              const day = all[date] ?? {};
              const avail = runsOn(date);
              const done = avail.filter((r) => played(day[r])).length;
              if (done) {
                fill = `rgba(255,201,60,${(0.1 + 0.32 * (done / avail.length)).toFixed(2)})`;
                badge = (
                  <span className="mt-0.5 inline-flex items-center gap-0.5 text-[10px] font-bold sm:text-[11px]" style={{ color: sel ? "#111" : MIX_GOLD }}>
                    <Check size={9} color={sel ? "#111" : MIX_GOLD} />
                    {done}
                  </span>
                );
              }
            } else if (!disabled) {
              const s = scoreOf(date);
              const score = s?.total ?? s?.replay ?? null;
              if (score != null) {
                fill = `${accent}${s?.total != null ? (s.total >= 40 ? "40" : "26") : "14"}`;
                badge = (
                  <span className="mt-0.5 text-[10px] font-bold sm:text-[11px]" style={{ color: sel ? "#111" : s?.total != null ? accent : "rgba(255,255,255,0.55)" }}>
                    {score.toFixed(1)}
                  </span>
                );
              }
            }
            return (
              <button
                key={date}
                role="gridcell"
                tabIndex={-1}
                disabled={disabled}
                aria-selected={sel}
                aria-current={isToday ? "date" : undefined}
                aria-label={`${formatDateLong(date)}${isToday ? ", today" : ""}`}
                onClick={() => select(date)}
                className="relative flex aspect-square flex-col items-center justify-center rounded-xl text-[15px] font-semibold tnum transition-transform active:scale-95 disabled:cursor-default sm:rounded-2xl sm:text-[16px]"
                style={{
                  background: sel ? "#fff" : disabled ? "transparent" : fill,
                  color: sel ? "#111" : disabled ? "rgba(255,255,255,0.18)" : "#fff",
                  boxShadow: isToday && !sel ? `inset 0 0 0 2px ${accent}` : undefined,
                }}
              >
                {Number(date.slice(8))}
                {badge}
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[12px] text-white/45">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded" style={{ background: view === "all" ? "rgba(255,201,60,0.35)" : `${accent}40` }} />
            {view === "all" ? "played (darker = more games)" : "played"}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded" style={{ boxShadow: `inset 0 0 0 2px ${accent}` }} />
            today
          </span>
          <span className="hidden sm:inline">← → to step through days</span>
        </div>

        <DayPanel
          view={view}
          date={selected}
          today={today}
          first={first}
          accent={accent}
          streak={streak}
          scores={view === "all" ? all[selected] ?? {} : {}}
          detail={detail}
          onStep={(d) => select(addDays(selected, d))}
        />
      </div>
    </div>
  );
}

function DayPanel({ view, date, today, first, accent, streak, scores, detail, onStep }: {
  view: View;
  date: string;
  today: string;
  first: string;
  accent: string;
  streak: number;
  scores: Partial<Record<RunId, Scores>>;
  detail: ArchiveDayDetail | null;
  onStep: (d: number) => void;
}) {
  const runs = useMemo(() => runsOn(date), [date]);
  const open = runs.filter((r) => !lockedFor(r, streak));
  const done = open.filter((r) => played(scores[r])).length;
  return (
    <section className="mt-6 rounded-[22px] bg-white/[0.06] p-4 sm:p-5" aria-label="Selected day" data-testid="archive-day">
      <div className="flex items-center gap-2">
        <button className="icon-btn hover:!bg-white/10 disabled:opacity-25" disabled={date <= first} onClick={() => onStep(-1)} aria-label="Previous day">
          <ChevronLeft size={20} />
        </button>
        <div className="flex-1 text-center">
          <div className="text-[12px] font-semibold uppercase tracking-[0.08em] text-white/45">{relDay(date, today)}</div>
          <div className="font-display text-[20px] font-bold tracking-[-0.03em] sm:text-[22px]">{formatDateLong(date)}</div>
        </div>
        <button className="icon-btn hover:!bg-white/10 disabled:opacity-25" disabled={date >= today} onClick={() => onStep(1)} aria-label="Next day">
          <ChevronRight size={20} />
        </button>
      </div>

      {view === "all" ? (
        <>
          <div className="mt-4 flex items-center gap-3 px-1">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${(done / Math.max(1, open.length)) * 100}%`, background: MIX_GOLD }} />
            </div>
            <span className="text-[13px] font-semibold tnum text-white/60">
              {done} of {open.length} played
            </span>
          </div>
          <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
            {runs.map((run) => (
              <DayRow key={run} run={run} date={date} today={today} scores={scores[run]} streak={streak} />
            ))}
          </ul>
        </>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 px-1 sm:grid-cols-4">
            {[
              [t.archive.yourScore, detail?.total != null ? detail.total.toFixed(2) : t.archive.notPlayed],
              [t.archive.replayScore, detail?.replay != null ? detail.replay.toFixed(2) : "—"],
              [t.archive.average, detail?.avgTotal != null ? detail.avgTotal.toFixed(2) : "—"],
              [t.archive.rank, detail?.rank != null ? `#${detail.rank} of ${detail.players}` : detail ? `${detail.players} players` : "—"],
            ].map(([l, v]) => (
              <div key={l}>
                <div className="text-[12px] font-semibold uppercase tracking-[0.06em] text-white/45">{l}</div>
                <div className="mt-1 font-display text-[20px] font-bold tnum">{detail ? v : "…"}</div>
              </div>
            ))}
          </div>
          <SinglePlay run={view} date={date} today={today} detail={detail} accent={accent} streak={streak} />
        </>
      )}
    </section>
  );
}

function lockedFor(run: RunId, streak: number) {
  const need = run === "mix" ? undefined : GAMES[run as GameId].locked?.streak;
  return need && streak < need ? need : null;
}

function SinglePlay({ run, date, today, detail, accent, streak }: { run: RunId; date: string; today: string; detail: ArchiveDayDetail | null; accent: string; streak: number }) {
  const need = lockedFor(run, streak);
  if (need)
    return (
      <Link href="/streak" className="btn mt-5">
        <Lock size={17} /> {need}-day streak unlocks this game
      </Link>
    );
  return (
    <Link href={playHref(run, date, today)} className="btn mt-5" style={{ ["--accent" as string]: accent }}>
      {date === today ? t.archive.today : detail?.total != null || detail?.replay != null ? t.archive.replay : t.archive.play} <ArrowRight size={18} />
    </Link>
  );
}

function DayRow({ run, date, today, scores, streak }: { run: RunId; date: string; today: string; scores?: Scores; streak: number }) {
  const need = lockedFor(run, streak);
  const accent = run === "mix" ? MIX_GOLD : runAccent(run);
  const official = scores?.total ?? null, replay = scores?.replay ?? null;
  const href = need ? "/streak" : playHref(run, date, today);
  return (
    <li>
      <Link
        href={href}
        className="group flex min-h-[56px] items-center gap-3 rounded-2xl px-2.5 py-2 transition-colors hover:bg-white/[0.07]"
        aria-label={`${runName(run)}: ${need ? `locked, ${need}-day streak` : official != null ? `score ${official.toFixed(2)}, replay` : replay != null ? `replay ${replay.toFixed(2)}` : "play"}`}
      >
        <span className={need ? "opacity-40 grayscale" : ""}>
          <GameIcon id={run} size={38} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold">{runName(run)}</span>
          <span className="block text-[12px] text-white/45">
            {need ? `${need}-day streak to unlock` : official != null ? "played" : replay != null ? "replayed" : date === today ? "today's daily" : "not played yet"}
          </span>
        </span>
        {need ? (
          <span className="grid h-8 w-8 place-items-center rounded-full bg-white/10">
            <Lock size={14} />
          </span>
        ) : official != null || replay != null ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[13px] font-semibold tnum" style={{ color: official != null ? accent : undefined }}>
            <Check size={12} color={official != null ? accent : "rgba(255,255,255,0.6)"} />
            {(official ?? replay)!.toFixed(1)}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[13px] font-bold" style={{ background: accent, color: "#111" }}>
            Play <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
          </span>
        )}
      </Link>
    </li>
  );
}
