"use client";

import { Check, ChevronLeft, ChevronRight, Flame, Lock, Trophy } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { GameIcon } from "@/components/icons/GameIcon";
import { PageHeader } from "@/components/nav/PageHeader";
import { PassportBook } from "@/components/geo/PassportBook";
import { runName } from "@/games/meta";
import { api } from "@/lib/api";
import { addDays, formatDateShort } from "@/lib/daily";
import { REWARDS, THEMES, type ThemeId } from "@/lib/rewards";
import type { StreakStats } from "@/lib/api-types";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

function usePalette() {
  const [palette, setPalette] = useState<ThemeId>("classic");
  useEffect(() => setPalette((document.documentElement.dataset.palette as ThemeId) ?? "classic"), []);
  const apply = (id: ThemeId) => {
    if (id === "classic") delete document.documentElement.dataset.palette;
    else document.documentElement.dataset.palette = id;
    try {
      localStorage.setItem("knack:palette", id);
    } catch {}
    setPalette(id);
  };
  return [palette, apply] as const;
}

/** Month grid: played days glow, consecutive days join into a chain, today has a ring. */
function Calendar({ stats }: { stats: StreakStats }) {
  const [offset, setOffset] = useState(0);
  const [y0, m0] = stats.today.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y0, m0 - 1 + offset, 1));
  const year = d.getUTCFullYear(), month = d.getUTCMonth();
  const first = `${year}-${String(month + 1).padStart(2, "0")}-01`;
  const lead = (d.getUTCDay() + 6) % 7;
  const len = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const played = new Set(stats.days);
  const earliest = stats.days[0];
  const canBack = earliest ? first > earliest.slice(0, 8) + "01" : false;
  return (
    <div className="rounded-[28px] bg-[var(--card)] p-5 text-[var(--on-card)] sm:p-7">
      <div className="mb-5 flex items-center justify-between">
        <div className="font-display text-[22px] font-bold tracking-[-0.03em]">
          {MONTHS[month]} <span className="text-white/40">{year}</span>
        </div>
        <div className="flex gap-1">
          <button className="icon-btn !h-10 !w-10 text-white/70 hover:!bg-white/10 disabled:opacity-25" onClick={() => setOffset((o) => o - 1)} disabled={!canBack} aria-label="Previous month">
            <ChevronLeft size={20} />
          </button>
          <button className="icon-btn !h-10 !w-10 text-white/70 hover:!bg-white/10 disabled:opacity-25" onClick={() => setOffset((o) => o + 1)} disabled={offset >= 0} aria-label="Next month">
            <ChevronRight size={20} />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-y-2 text-center text-[11px] font-semibold uppercase tracking-wider text-white/35">
        {WEEKDAYS.map((w, i) => (
          <span key={i}>{w}</span>
        ))}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={first} className="mt-2 grid grid-cols-7 gap-y-1.5" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }}>
          {Array.from({ length: lead }, (_, i) => (
            <span key={`l${i}`} />
          ))}
          {Array.from({ length: len }, (_, i) => {
            const date = addDays(first, i);
            const on = played.has(date);
            const prev = played.has(addDays(date, -1)) && (i + lead) % 7 !== 0;
            const next = played.has(addDays(date, 1)) && (i + lead) % 7 !== 6;
            const count = stats.perDay[date] ?? 0;
            const today = date === stats.today;
            const future = date > stats.today;
            return (
              <div key={date} className="relative flex h-11 items-center justify-center" title={on ? `${formatDateShort(date)} · ${count} ${count === 1 ? "daily" : "dailies"}` : formatDateShort(date)}>
                {on && prev && <span className="absolute left-0 right-1/2 top-1/2 h-8 -translate-y-1/2 bg-[#FF8A3D]/25" />}
                {on && next && <span className="absolute left-1/2 right-0 top-1/2 h-8 -translate-y-1/2 bg-[#FF8A3D]/25" />}
                <motion.span
                  className="relative grid h-9 w-9 place-items-center rounded-full text-[14px] font-semibold tnum"
                  style={{
                    background: on ? `rgba(255,138,61,${0.45 + Math.min(1, count / 5) * 0.55})` : "transparent",
                    color: on ? "#1d0a00" : future ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.6)",
                    boxShadow: today ? "0 0 0 2px #fff" : undefined,
                  }}
                  initial={on ? { scale: 0.4, opacity: 0 } : false}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.01 * i, type: "spring", stiffness: 400, damping: 24 }}
                >
                  {i + 1}
                </motion.span>
              </div>
            );
          })}
        </motion.div>
      </AnimatePresence>
      <div className="mt-4 flex items-center gap-3 text-[12px] text-white/45">
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-[#FF8A3D]/50" /> played</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-[#FF8A3D]" /> many dailies</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full ring-2 ring-white" /> today</span>
      </div>
    </div>
  );
}

function Tile({ label, value, sub, i, icon }: { label: string; value: React.ReactNode; sub?: React.ReactNode; i: number; icon?: React.ReactNode }) {
  return (
    <motion.div className="rounded-[22px] bg-[var(--card)] px-4 py-4 text-[var(--on-card)]" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i }}>
      <div className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-white/45">
        {icon}
        {label}
      </div>
      <div className="mt-1.5 font-display text-[28px] font-bold leading-none tracking-[-0.03em] tnum">{value}</div>
      {sub && <div className="mt-1.5 truncate text-[12px] text-white/45">{sub}</div>}
    </motion.div>
  );
}

export function StreakView() {
  const [stats, setStats] = useState<StreakStats | null>(null);
  const [failed, setFailed] = useState(false);
  const [palette, applyPalette] = usePalette();
  useEffect(() => {
    api.streak().then(setStats, () => setFailed(true));
  }, []);
  const next = useMemo(() => (stats ? REWARDS.find((r) => stats.longest < r.streak) ?? null : null), [stats]);

  return (
    <div className="mx-auto w-full max-w-[760px] pb-10">
      <PageHeader title="streak" body="Play at least one daily a day. Your best streak unlocks color palettes and a bonus game." />

      {failed && <p className="mt-8 text-[var(--ink-2)]">Couldn&apos;t load your streak. Try again in a moment.</p>}
      {!stats && !failed && <div className="mt-8 h-[420px] animate-pulse rounded-[28px] bg-[var(--chip)]" />}

      {stats && (
        <>
          <div className="mt-7 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Tile i={0} label="current" value={stats.current} sub={stats.current === 1 ? "day" : "days"} icon={<Flame size={13} className="text-[#FF8A3D]" />} />
            <Tile i={1} label="best" value={stats.longest} sub={stats.longest === 1 ? "day" : "days"} icon={<Trophy size={13} className="text-[#FACC15]" />} />
            <Tile i={2} label="dailies" value={stats.dailiesPlayed} sub={`on ${stats.days.length} days`} />
            <Tile i={3} label="average" value={stats.avgTotal !== null ? stats.avgTotal.toFixed(1) : "–"} sub="out of 50" />
          </div>
          {(stats.best || stats.favorite) && (
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {stats.best && (
                <Tile i={4} label="best daily" value={stats.best.total.toFixed(2)} sub={`${runName(stats.best.run)} · ${formatDateShort(stats.best.date)}`} />
              )}
              {stats.favorite && (
                <Link href={`/play/${stats.favorite.run}`} className="block">
                  <Tile i={5} label="most played" value={<span className="inline-flex items-center gap-2"><GameIcon id={stats.favorite.run} size={30} />{runName(stats.favorite.run)}</span>} sub={`${stats.favorite.count} dailies`} />
                </Link>
              )}
            </div>
          )}

          <div className="mt-6">
            <Calendar stats={stats} />
          </div>

          <h2 className="title-md mt-12">passport</h2>
          <p className="mt-1 text-[14px] text-[var(--ink-2)]">Every country daily you finish leaves a stamp. Tap to open.</p>
          <div className="mt-5">
            <PassportBook />
          </div>

          <h2 className="title-md mt-12">rewards</h2>
          <p className="mt-1 text-[14px] text-[var(--ink-2)]">
            {next ? <>Your best streak is <b className="text-[var(--ink)]">{stats.longest} {stats.longest === 1 ? "day" : "days"}</b>. {next.streak - stats.longest} more for {next.name}.</> : <>All rewards unlocked. Impressive.</>}
          </p>
          <RewardPath longest={stats.longest} palette={palette} applyPalette={applyPalette} />
          <p className="mt-4 text-[12px] text-[var(--ink-3)]">Palettes: {THEMES.map((x) => x.name).join(", ")}. They only change colors on this device.</p>
        </>
      )}
    </div>
  );
}

/** Each stop on the path is evenly spaced; the fill moves between stops in proportion to the days. */
function pathProgress(longest: number): number {
  const stops = [0, ...REWARDS.map((r) => r.streak)];
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1] as number, b = stops[i] as number;
    if (longest < b) return (i - 1 + (longest - a) / (b - a)) / (stops.length - 1);
  }
  return 1;
}

/** The rewards as one path: a rail that fills with your best streak, a stop per reward. */
function RewardPath({ longest, palette, applyPalette }: { longest: number; palette: ThemeId; applyPalette: (id: ThemeId) => void }) {
  const progress = pathProgress(longest);
  const n = REWARDS.length;
  // The rail runs exactly from the centre of the first stop to the centre of the last.
  const box = useRef<HTMLDivElement>(null);
  const [rail, setRail] = useState<{ top: number; height: number } | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const nodes = el.querySelectorAll<HTMLElement>("[data-stop]");
      const first = nodes[0], last = nodes[nodes.length - 1];
      if (!first || !last) return;
      const top = first.offsetTop + first.offsetHeight / 2;
      setRail({ top, height: last.offsetTop + last.offsetHeight / 2 - top });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="relative mt-6">
      <div className="absolute left-[18px] w-[4px] rounded-full bg-[var(--chip)]" style={{ top: rail?.top ?? 0, height: rail?.height ?? 0 }} aria-hidden>
        <motion.div
          className="w-full rounded-full"
          style={{ background: "linear-gradient(180deg, #FF7A45, #C084FC 30%, #38BDF8 55%, #34D399 78%, #FACC15)" }}
          initial={{ height: 0 }}
          animate={{ height: `${progress * 100}%` }}
          transition={{ delay: 0.3, type: "spring", stiffness: 60, damping: 18 }}
        />
      </div>
      <ol className="relative grid gap-3">
        <li className="flex items-center gap-4">
          <span data-stop className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--ink)] text-[var(--page)]">
            <Flame size={18} />
          </span>
          <span className="text-[14px] font-semibold text-[var(--ink-2)]">Day 1 · your first daily</span>
        </li>
        {REWARDS.map((r, i) => {
          const open = longest >= r.streak;
          const isNext = !open && (i === 0 || longest >= (REWARDS[i - 1]?.streak ?? 0));
          const active = r.kind === "theme" && palette === r.id;
          return (
            <motion.li key={r.id} className="flex items-center gap-4" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + i * 0.07 }}>
              <span
                data-stop
                className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full font-display text-[13px] font-bold tnum"
                style={{
                  background: open ? `linear-gradient(135deg, ${r.swatch[0]}, ${r.swatch[1]})` : "var(--page)",
                  color: open ? r.swatch[2] : "var(--ink-2)",
                  boxShadow: open ? `0 0 18px -2px ${r.swatch[0]}` : `inset 0 0 0 2px ${isNext ? r.swatch[0] : "var(--line)"}`,
                }}
              >
                {open ? <Check size={18} /> : r.streak}
                {isNext && <span className="absolute inset-[-5px] animate-ping rounded-full opacity-30" style={{ boxShadow: `0 0 0 2px ${r.swatch[0]}` }} />}
              </span>
              <div
                className="relative flex flex-1 items-center gap-4 overflow-hidden rounded-[22px] bg-[var(--card)] px-5 py-4 text-[var(--on-card)]"
                style={{ boxShadow: active ? `0 0 0 2px ${r.swatch[0]}` : undefined, opacity: open || isNext ? 1 : 0.78 }}
              >
                {(open || isNext) && <div className="absolute -right-8 -top-10 h-28 w-28 rounded-full opacity-35 blur-2xl" style={{ background: r.swatch[0] }} />}
                <div className="relative min-w-0 flex-1">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-white/45">
                    Day {r.streak} · {r.kind === "game" ? "bonus game" : "palette"}
                  </div>
                  <div className="mt-0.5 font-display text-[21px] font-bold tracking-[-0.03em]">{r.name}</div>
                  <div className="text-[13px] text-white/55">{r.line}</div>
                </div>
                <div className="relative shrink-0">
                  {!open ? (
                    <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-white/45">
                      <Lock size={14} /> {r.streak - longest} {r.streak - longest === 1 ? "day" : "days"}
                    </span>
                  ) : r.kind === "game" ? (
                    <Link href={`/play/${r.id}`} className="btn btn-sm">Play</Link>
                  ) : (
                    <button className="btn btn-sm" onClick={() => applyPalette(active ? "classic" : (r.id as ThemeId))}>
                      {active ? "Classic" : "Use"}
                    </button>
                  )}
                </div>
              </div>
            </motion.li>
          );
        })}
      </ol>
      <span className="sr-only">{`${n} rewards`}</span>
    </div>
  );
}
