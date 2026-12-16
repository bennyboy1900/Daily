"use client";

import { ArrowRight, Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { GameIcon } from "@/components/icons/GameIcon";
import { PageHeader } from "@/components/nav/PageHeader";
import { useApp } from "@/components/providers/AppProviders";
import { CATEGORIES, GAMES, runName, runSince } from "@/games/meta";
import type { GameId, RunId } from "@/games/types";
import { api } from "@/lib/api";
import type { LeaderboardEntry, LeaderboardResponse } from "@/lib/api-types";
import { addDays, formatDateLong } from "@/lib/daily";
import { MAX_TOTAL } from "@/lib/scoring";
import { t } from "@/i18n";

type View = "daily" | "alltime";
const PAGE = 20;

/** Metal by rank, never by position: shared ranks share a metal. */
const METALS: Record<number, { face: string; edge: string; ink: string; name: string }> = {
  1: { face: "linear-gradient(150deg, #FFE48A 0%, #FFC93C 45%, #E0A100 100%)", edge: "#FFE9A8", ink: "#3A2900", name: "Gold" },
  2: { face: "linear-gradient(150deg, #F4F6F9 0%, #C9CED6 50%, #98A1AD 100%)", edge: "#F7F8FA", ink: "#23272E", name: "Silver" },
  3: { face: "linear-gradient(150deg, #F6C08F 0%, #E39B5B 50%, #B06A34 100%)", edge: "#F8D0AC", ink: "#3A1C06", name: "Bronze" },
};

const keyOf = (run: RunId, view: View, date: string) => `${run}|${view}|${view === "daily" ? date : "-"}`;
const fmt = (n: number) => n.toFixed(2);
const shortDate = (date: string, today: string) => (date === today ? `Today, ${formatDateLong(date).split(", ")[1]}` : formatDateLong(date));

export function LeaderboardView({ initialRun, initialDate, initialView, today }: { initialRun: RunId; initialDate: string; initialView: View; today: string }) {
  const { me } = useApp();
  const [run, setRun] = useState<RunId>(initialRun);
  const [date, setDate] = useState(() => (initialDate < runSince(initialRun) ? runSince(initialRun) : initialDate));
  const [view, setView] = useState<View>(initialView);
  const [state, setState] = useState<{ key: string; data: LeaderboardResponse | null; error: boolean } | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [attempt, setAttempt] = useState(0);
  const key = keyOf(run, view, date);

  useEffect(() => {
    let live = true;
    setLimit(PAGE);
    api.leaderboard(run, view, date).then(
      (d) => live && setState({ key, data: d, error: false }),
      () => live && setState({ key, data: null, error: true }),
    );
    window.history.replaceState(window.history.state, "", `/leaderboard?run=${run}&view=${view}${view === "daily" ? `&date=${date}` : ""}`);
    return () => {
      live = false;
    };
  }, [run, view, date, key, attempt]);

  const changeRun = (r: RunId) => {
    setRun(r);
    if (date < runSince(r)) setDate(runSince(r));
  };

  // Only ever show the board that belongs to the current filters.
  const current = state?.key === key ? state : null;
  const data = current?.data ?? null;
  const loading = !current;

  // Hold the board's height while the next one loads, so the page never jumps.
  const body = useRef<HTMLDivElement>(null);
  const [hold, setHold] = useState(0);
  useLayoutEffect(() => {
    if (loading) return;
    const el = body.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHold(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [loading]);

  const lockNeed = run === "mix" ? undefined : GAMES[run as GameId].locked?.streak;
  const locked = !!lockNeed && (me?.streak.longest ?? 0) < lockNeed;
  const canPlay = view === "daily" && date === today && !locked && !!data && !data.you && !me?.results[run];
  const headerPlay = canPlay && !!data?.entries.length;

  return (
    <div className="mx-auto w-full max-w-[860px]">
      <PageHeader title={t.leaderboard.title} body={t.leaderboard.body} />

      {/* Compact bar: which competition, which day. */}
      <div className="mt-6 flex flex-wrap items-center gap-2 sm:gap-3">
        <CompetitionPicker value={run} onChange={changeRun} />
        <div className="flex rounded-full bg-[var(--chip)] p-1" role="group" aria-label="Table">
          {(["daily", "alltime"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className="relative min-h-[40px] rounded-full px-4 text-[14px] font-semibold">
              {view === v && <motion.span layoutId="lbview" className="absolute inset-0 rounded-full bg-[var(--ink)]" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <span className="relative transition-colors" style={{ color: view === v ? "var(--page)" : "var(--ink-2)" }}>
                {v === "daily" ? t.leaderboard.daily : t.leaderboard.allTime}
              </span>
            </button>
          ))}
        </div>
        {view === "daily" && (
          <div className="flex items-center sm:ml-auto">
            <button type="button" className="icon-btn !h-10 !w-10 disabled:opacity-25" disabled={date <= runSince(run)} onClick={() => setDate(addDays(date, -1))} aria-label="Previous day">
              <ChevronLeft size={19} />
            </button>
            <span className="min-w-[178px] text-center text-[15px] font-semibold tnum" aria-live="polite">
              {shortDate(date, today)}
            </span>
            <button type="button" className="icon-btn !h-10 !w-10 disabled:opacity-25" disabled={date >= today} onClick={() => setDate(addDays(date, 1))} aria-label="Next day">
              <ChevronRight size={19} />
            </button>
          </div>
        )}
      </div>

      <section className="panel mt-4 px-4 pb-4 pt-5 sm:px-8 sm:pb-7 sm:pt-7" aria-label={`${runName(run)} ${view === "daily" ? shortDate(date, today) : t.leaderboard.allTime}`} aria-busy={loading}>
        <div className="flex min-h-[40px] flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-white/55">
          <span className="font-display text-[18px] font-bold tracking-[-0.02em] text-white">{runName(run)}</span>
          <span className="tnum">{data ? t.leaderboard.players(data.players) : loading ? " " : ""}</span>
          {data?.avgTotal != null && <span className="tnum">{t.leaderboard.average(fmt(data.avgTotal))}</span>}
          {headerPlay && (
            <Link href={`/play/${run}`} className="btn btn-sm ml-auto">
              {t.leaderboard.playDaily} <ArrowRight size={16} />
            </Link>
          )}
        </div>
        {view === "alltime" && data?.minDailies && <p className="mt-1 text-[13px] text-white/40">{t.leaderboard.allTimeNote(data.minDailies)}</p>}

        <div style={{ minHeight: loading ? hold : undefined }}>
          {loading ? (
            <Skeleton />
          ) : current?.error ? (
            <div ref={body} className="grid min-h-[160px] place-items-center text-center">
              <div>
                <p className="text-[15px] text-white/60">The leaderboard didn&apos;t load.</p>
                <button type="button" className="btn btn-on-dark-ghost btn-sm mt-3" onClick={() => setAttempt((a) => a + 1)}>
                  Try again
                </button>
              </div>
            </div>
          ) : (
            <div ref={body}>
              <Board key={key} data={data!} limit={limit} setLimit={setLimit} canPlay={canPlay} run={run} view={view} />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

/* ───────────── The board: round stage on top, plain table below ───────────── */

let stageIntroPlayed = false;

function Board({ data, limit, setLimit, canPlay, run, view }: { data: LeaderboardResponse; limit: number; setLimit: (fn: (l: number) => number) => void; canPlay: boolean; run: RunId; view: View }) {
  const entries = data.entries;
  // The intro plays once per visit; later filter changes keep the layout calm.
  const [intro] = useState(() => !stageIntroPlayed);
  useEffect(() => {
    stageIntroPlayed = true;
  }, []);
  const shared = useCallback((e: LeaderboardEntry) => entries.filter((x) => x.rank === e.rank).length > 1, [entries]);

  if (!entries.length)
    return (
      <div className="flex min-h-[132px] flex-col items-center justify-center gap-3 py-6 text-center">
        <p className="text-[15px] text-white/55">{view === "alltime" ? t.leaderboard.emptyAllTime : t.leaderboard.empty}</p>
        {canPlay && (
          <Link href={`/play/${run}`} className="btn btn-sm">
            {t.leaderboard.playDaily} <ArrowRight size={16} />
          </Link>
        )}
      </div>
    );

  const top = entries.slice(0, Math.min(3, entries.length));
  const rest = entries.slice(top.length);
  const shown = rest.slice(0, limit);
  const you = data.you ?? entries.find((e) => e.you) ?? null;
  const youIndex = entries.findIndex((e) => e.you);
  const youVisible = youIndex >= 0 && youIndex < top.length + shown.length;

  const jump = () => {
    if (youIndex < 0) return;
    setLimit((l) => Math.max(l, youIndex - top.length + 1));
    requestAnimationFrame(() => {
      const row = document.querySelector<HTMLElement>('[data-you="true"]');
      row?.scrollIntoView({ block: "center", behavior: "smooth" });
      row?.focus({ preventScroll: true });
    });
  };

  return (
    <>
      <Stage top={top} intro={intro} shared={shared} />
      {rest.length > 0 && (
        <div className="mt-6">
          <div className="grid grid-cols-[44px_minmax(0,1fr)_auto] gap-3 border-b border-white/[0.08] px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/40 sm:grid-cols-[56px_minmax(0,1fr)_auto]">
            <span className="text-right">{t.leaderboard.rankCol}</span>
            <span>{t.leaderboard.playerCol}</span>
            <span className="text-right">{t.leaderboard.scoreCol(MAX_TOTAL)}</span>
          </div>
          <ol className="mt-1" aria-label="Other places">
            {shown.map((e) => (
              <Row key={`${e.rank}-${e.name}`} e={e} shared={shared(e)} />
            ))}
          </ol>
          {rest.length > limit && (
            <button type="button" className="mt-2 min-h-[44px] w-full rounded-xl bg-white/[0.05] text-[14px] font-semibold text-white/70 transition-colors hover:bg-white/[0.09]" onClick={() => setLimit((l) => l + PAGE)}>
              Show more · {rest.length - limit} left
            </button>
          )}
        </div>
      )}
      {you && !youVisible && (
        <div className="sticky bottom-3 z-10 mt-4 flex min-h-[52px] items-center gap-3 rounded-2xl bg-[#1c1c1e] px-3 shadow-[0_12px_30px_-10px_rgba(0,0,0,0.8)] ring-1 ring-white/10">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">{t.leaderboard.yourPlace}</span>
          <span className="font-display text-[18px] font-bold tnum">#{you.rank}</span>
          <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-white/80" title={you.name}>
            {you.name}
          </span>
          <span className="font-display text-[17px] font-bold tnum">{fmt(you.total)}</span>
          {youIndex >= 0 && (
            <button type="button" className="btn btn-on-dark-ghost btn-sm !min-h-[36px] !px-3" onClick={jump}>
              {t.leaderboard.jump}
            </button>
          )}
        </div>
      )}
    </>
  );
}

function Row({ e, shared }: { e: LeaderboardEntry; shared: boolean }) {
  return (
    <li
      data-you={e.you || undefined}
      tabIndex={e.you ? -1 : undefined}
      className={`grid min-h-[44px] grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-3 outline-none sm:grid-cols-[56px_minmax(0,1fr)_auto] ${e.you ? "bg-white/[0.08] ring-1 ring-inset ring-white/15" : ""}`}
    >
      <span className="text-right font-display text-[16px] font-bold text-white/55 tnum">
        {shared && <span aria-hidden>=</span>}
        {e.rank}
        {shared && <span className="sr-only"> ({t.leaderboard.shared})</span>}
      </span>
      <span className="flex min-w-0 items-center gap-2">
        <span className="truncate text-[15px] font-semibold" title={e.name}>
          {e.name}
        </span>
        {e.you && <span className="shrink-0 rounded-full bg-white px-2 py-px text-[10px] font-bold uppercase tracking-[0.1em] text-black">{t.leaderboard.you}</span>}
      </span>
      <span className="text-right font-display text-[16px] font-bold tracking-[-0.01em] tnum">{fmt(e.total)}</span>
    </li>
  );
}

function Skeleton() {
  return (
    <div className="flex flex-col gap-2 pt-6" aria-hidden>
      <div className="shimmer mx-auto h-[150px] w-full max-w-[520px] rounded-[24px]" />
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="shimmer h-[44px] rounded-xl" />
      ))}
    </div>
  );
}

/* ───────────── The round stage ───────────── */

/**
 * A fine circular arc frames the medallions: gold higher and larger in the middle,
 * silver left, bronze right. The arc is a frame, not a scale. With two players there
 * are two medallions, with one a compact winner's medallion.
 */
function Stage({ top, intro, shared }: { top: LeaderboardEntry[]; intro: boolean; shared: (e: LeaderboardEntry) => boolean }) {
  const reduce = useReducedMotion();
  const animate = intro && !reduce;
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number; base: number } | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    // The arc ends level with the lowest medallion's centre, so it frames the medallions and never crosses names or scores.
    const measure = () => {
      // Layout offsets, not client rects: they ignore the medallions' entrance transform.
      const centres = [...el.querySelectorAll<HTMLElement>("[data-medal]")].map((m) => {
        let y = m.offsetHeight / 2;
        for (let n: HTMLElement | null = m; n && n !== el; n = n.offsetParent as HTMLElement | null) y += n.offsetTop;
        return y;
      });
      setSize({ w: el.clientWidth, h: el.clientHeight, base: centres.length ? Math.max(...centres) : el.clientHeight - 8 });
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (top.length === 1) {
    const e = top[0]!;
    return (
      <ol className="mt-4 flex items-center justify-center gap-4 px-4 py-4" aria-label="Winner">
        <li className="flex min-w-0 items-center gap-4">
          <Medal e={e} size={68} delay={0.15} animate={animate} shared={shared(e)} />
          <PlaceText e={e} align="left" big />
        </li>
      </ol>
    );
  }

  // Positions on the stage: [left, centre, right] → silver, gold, bronze.
  const slots = top.length === 2 ? [top[1]!, top[0]!] : [top[1]!, top[0]!, top[2]!];
  const centre = 1;
  const arc = size ? arcPath(size.w, size.base) : null;
  // Narrow phones (≤ 360 px): smaller medallions so three fit side by side.
  const compact = !!size && size.w < 330;
  return (
    <div ref={box} className={`relative mx-auto mt-4 h-[244px] w-full sm:h-[300px] ${top.length === 2 ? "max-w-[440px]" : "max-w-[600px]"}`}>
      <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
        {arc && (
          <motion.path
            d={arc}
            fill="none"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth={1}
            initial={animate ? { pathLength: 0, opacity: 0 } : false}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.7, ease: [0.65, 0, 0.35, 1] }}
          />
        )}
      </svg>
      <ol className={`absolute bottom-0 grid items-end ${compact ? "inset-x-[3%]" : "inset-x-[8%] sm:inset-x-[11%]"}`} style={{ gridTemplateColumns: `repeat(${slots.length}, minmax(0, 1fr))` }} aria-label="Podium">
        {slots.map((e, i) => {
          const isCentre = i === centre;
          // Order of appearance: silver, bronze, then gold sets the last accent.
          const delay = isCentre ? 0.55 : i === 0 ? 0.3 : 0.4;
          return (
            <li key={`${e.rank}-${e.name}`} className={`flex min-w-0 flex-col items-center px-1 ${isCentre ? "pb-[38px] sm:pb-[60px]" : "pb-1"}`} value={e.rank}>
              <Medal e={e} size={e.rank === 1 ? (compact ? 70 : 92) : compact ? 52 : 68} delay={delay} animate={animate} shared={shared(e)} />
              <PlaceText e={e} align="center" big={isCentre} compact={compact} />
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** A circle segment from edge to edge at height yb, with its apex near the top edge. */
function arcPath(w: number, yb: number) {
  const pad = 2;
  const a = w / 2 - pad;
  const s = yb - 6;
  const r = (a * a + s * s) / (2 * s);
  return `M ${pad} ${yb} A ${r} ${r} 0 0 1 ${w - pad} ${yb}`;
}

function Medal({ e, size, delay, animate, shared }: { e: LeaderboardEntry; size: number; delay: number; animate: boolean; shared: boolean }) {
  const m = METALS[e.rank];
  return (
    <motion.span
      data-medal
      className="relative grid shrink-0 place-items-center rounded-full font-display font-bold tnum"
      style={{
        width: size,
        height: size,
        background: m?.face ?? "rgba(255,255,255,0.12)",
        color: m?.ink ?? "#fff",
        fontSize: size * 0.4,
        boxShadow: `inset 0 0 0 ${Math.max(2, size * 0.045)}px ${m?.edge ?? "rgba(255,255,255,0.2)"}55, 0 10px 24px -10px rgba(0,0,0,0.9)${e.you ? ", 0 0 0 3px #050505, 0 0 0 5px #fff" : ""}`,
      }}
      initial={animate ? { opacity: 0, scale: 0.6, y: 10 } : false}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ delay, type: "spring", stiffness: 320, damping: 22 }}
      aria-hidden
    >
      <span className="absolute inset-[14%] rounded-full" style={{ boxShadow: `inset 0 0 0 1px ${m?.ink ?? "#fff"}26` }} />
      {shared ? `=${e.rank}` : e.rank}
    </motion.span>
  );
}

function PlaceText({ e, align, big, compact = false }: { e: LeaderboardEntry; align: "center" | "left"; big: boolean; compact?: boolean }) {
  const metal = METALS[e.rank]?.name;
  return (
    <span className={`mt-2.5 flex min-w-0 max-w-full flex-col ${align === "center" ? "items-center text-center" : "items-start text-left"}`}>
      <span className="sr-only">
        {metal ? `${metal}, ` : ""}rank {e.rank}:
      </span>
      <span className={`flex max-w-full items-center gap-1.5 font-semibold ${big ? (compact ? "text-[14px]" : "text-[16px]") : compact ? "text-[13px] text-white/85" : "text-[14px] text-white/85"}`}>
        <span className="truncate" title={e.name}>
          {e.name}
        </span>
        {e.you && <span className="shrink-0 rounded-full bg-white px-1.5 py-px text-[10px] font-bold uppercase tracking-[0.1em] text-black">{t.leaderboard.you}</span>}
      </span>
      <span className="mt-0.5 whitespace-nowrap tnum">
        <b className={`font-display tracking-[-0.02em] ${compact ? (big ? "text-[19px]" : "text-[15px]") : big ? "text-[24px]" : "text-[19px]"}`}>{fmt(e.total)}</b>
        <span className={`${compact ? "text-[10px]" : "text-[12px]"} text-white/40`}> / {MAX_TOTAL}</span>
      </span>
    </span>
  );
}

/* ───────────── Competition picker: grouped, a sheet on phones ───────────── */

function CompetitionPicker({ value, onChange }: { value: RunId; onChange: (r: RunId) => void }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const groups: { label: string; runs: RunId[] }[] = [{ label: "Daily Mix", runs: ["mix"] }, ...CATEGORIES.filter((c) => c.games.length).map((c) => ({ label: c.title, runs: c.games as RunId[] }))];

  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  }, []);
  useEffect(() => {
    if (!open) return;
    list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
    const onDown = (e: PointerEvent) => {
      if (!list.current?.contains(e.target as Node) && !trigger.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, close]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const opts = [...(list.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])];
    const i = opts.indexOf(document.activeElement as HTMLElement);
    const next = e.key === "Home" ? 0 : e.key === "End" ? opts.length - 1 : Math.min(opts.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1)));
    opts[next]?.focus();
  };

  return (
    <div className="relative">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${t.leaderboard.competition}: ${runName(value)}`}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-[48px] items-center gap-2.5 rounded-full bg-[var(--chip)] py-1.5 pl-1.5 pr-4 text-[16px] font-semibold transition-colors hover:bg-[var(--chip-hover)]"
      >
        <GameIcon id={value} size={34} />
        <span>{runName(value)}</span>
        <ChevronDown size={17} className={`text-[var(--ink-2)] transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence>
        {open && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-black/40 sm:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} aria-hidden />
            <motion.div
              ref={list}
              role="listbox"
              aria-label={t.leaderboard.competition}
              onKeyDown={onKey}
              className="scroll-y fixed inset-x-0 bottom-0 z-50 max-h-[72dvh] rounded-t-[28px] bg-[var(--page)] px-3 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 text-[var(--ink)] shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.5)] sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-0 sm:top-[calc(100%+8px)] sm:max-h-[440px] sm:w-[300px] sm:rounded-[22px] sm:pb-3 sm:shadow-[0_24px_60px_-20px_rgba(0,0,0,0.45)] sm:ring-1 sm:ring-[var(--line)]"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              {groups.map((g) => (
                <Fragment key={g.label}>
                  <div role="presentation" className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-3)] first:pt-1">
                    {g.label}
                  </div>
                  {g.runs.map((r) => (
                    <button
                      key={r}
                      type="button"
                      role="option"
                      aria-selected={r === value}
                      tabIndex={-1}
                      onClick={() => {
                        onChange(r);
                        close();
                      }}
                      className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-2 text-left text-[15px] font-semibold outline-none hover:bg-[var(--chip)] focus-visible:bg-[var(--chip-hover)]"
                    >
                      <GameIcon id={r} size={28} />
                      <span className="flex-1">{runName(r)}</span>
                      {r === value && <Check size={16} />}
                    </button>
                  ))}
                </Fragment>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
