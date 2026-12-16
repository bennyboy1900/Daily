"use client";

import { ChevronLeft, ChevronRight, Flame, Lock, Trophy } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { GameIcon } from "@/components/icons/GameIcon";
import { BackLink } from "@/components/nav/BackLink";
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
    <div className="pb-10">
      <BackLink />
      <h1 className="title-xl mt-2">your streak</h1>
      <p className="mt-2 max-w-[52ch] text-[16px] text-[var(--ink-2)]">Play at least one daily a day. Your best streak unlocks color palettes and a bonus game.</p>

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

          <h2 className="title-md mt-12">rewards</h2>
          {next && (
            <div className="mt-3">
              <div className="flex justify-between text-[13px] font-semibold text-[var(--ink-2)]">
                <span>next: {next.name}</span>
                <span className="tnum">{stats.longest} / {next.streak} days</span>
              </div>
              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[var(--chip)]">
                <motion.div className="h-full rounded-full" style={{ background: `linear-gradient(90deg, ${next.swatch[0]}, ${next.swatch[1]})` }} initial={{ width: 0 }} animate={{ width: `${(100 * stats.longest) / next.streak}%` }} transition={{ delay: 0.3, type: "spring", stiffness: 80, damping: 20 }} />
              </div>
            </div>
          )}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {REWARDS.map((r, i) => {
              const open = stats.longest >= r.streak;
              const active = r.kind === "theme" && palette === r.id;
              return (
                <motion.div
                  key={r.id}
                  className="relative overflow-hidden rounded-[24px] bg-[var(--card)] p-5 text-[var(--on-card)]"
                  style={{ boxShadow: active ? `0 0 0 2px ${r.swatch[0]}` : undefined }}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 + i * 0.05 }}
                >
                  <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full opacity-40 blur-2xl" style={{ background: r.swatch[0], filter: open ? undefined : "grayscale(1)" }} />
                  <div className="relative flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[12px] font-semibold uppercase tracking-[0.08em] text-white/45">{r.streak}-day streak · {r.kind === "game" ? "bonus game" : "palette"}</div>
                      <div className="mt-1 font-display text-[24px] font-bold tracking-[-0.03em]">{r.name}</div>
                      <div className="mt-0.5 text-[14px] text-white/55">{r.line}</div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      {r.swatch.map((c) => (
                        <span key={c} className="h-5 w-5 rounded-full ring-1 ring-white/10" style={{ background: c, filter: open ? undefined : "grayscale(1) brightness(0.6)" }} />
                      ))}
                    </div>
                  </div>
                  <div className="relative mt-4">
                    {!open ? (
                      <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-white/40">
                        <Lock size={14} /> {r.streak - stats.longest} more {r.streak - stats.longest === 1 ? "day" : "days"}
                      </span>
                    ) : r.kind === "game" ? (
                      <Link href={`/play/${r.id}`} className="btn btn-sm">Play {r.name}</Link>
                    ) : (
                      <button className="btn btn-sm" onClick={() => applyPalette(active ? "classic" : (r.id as ThemeId))}>
                        {active ? "Back to classic" : "Use palette"}
                      </button>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
          <p className="mt-4 text-[12px] text-[var(--ink-3)]">Palettes: {THEMES.map((x) => x.name).join(", ")}. They only change colors on this device.</p>
        </>
      )}
    </div>
  );
}
