"use client";

import { ArrowRight, CalendarDays, Landmark, Lock, MapPin, Network, PieChart, Scaling, Shuffle, TrendingUp, Users, type LucideIcon } from "lucide-react";
import { Fit } from "@/components/ui/Fit";
import { useApp } from "@/components/providers/AppProviders";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useId, useMemo, useState } from "react";
import { PreviewStack } from "@/components/home/PreviewStack";
import { useSize } from "@/lib/hooks/useSize";
import { Flag } from "@/components/geo/Flag";
import { KIND_LABEL, type CountryIntro, type CountryKind } from "@/games/country/types";
import { CONTINENTS } from "@/games/geo/continents";
import { Check } from "@/components/icons/Check";
import { GameIcon } from "@/components/icons/GameIcon";
import { LeaderboardIcon } from "@/components/icons/LeaderboardIcon";
import { LevelSlider } from "@/components/ui/LevelSlider";
import { GAMES } from "@/games/meta";
import { PREVIEWS } from "@/games/previews";
import type { GameId, Level, RunId, RunMode } from "@/games/types";
import type { DailyRecord } from "@/lib/api-types";
import { formatDateLong } from "@/lib/daily";
import { useCountdown } from "@/lib/hooks/useCountdown";
import { t } from "@/i18n";

export function DailyButton({ accent, glow, done, onClick, label }: { accent: string; glow: string; done: boolean; onClick: (e: React.MouseEvent<HTMLButtonElement>) => void; label: string }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <span className="daily-ring" style={{ ["--ring-a" as string]: accent, ["--ring-b" as string]: glow, ["--ring-c" as string]: "#8fb3ff", padding: done ? 0 : 6 }}>
        <button className="round-btn !h-[72px] !w-[72px] sm:!h-[92px] sm:!w-[92px]" onClick={onClick} aria-label={label}>
          {done ? <Check size={30} color="#111" /> : <CalendarDays size={30} strokeWidth={1.8} />}
        </button>
      </span>
      <span className="whitespace-nowrap text-[13px] font-semibold text-white/70 sm:text-[14px]">{label}</span>
    </div>
  );
}

const HEAT = { easy: "#7CF2A0", normal: "#FFD166", hard: "#FF4D5E" } as const;

/**
 * Full-bleed preview: the demo fills the whole panel behind the text and fades out
 * towards the title and the buttons, so the intro reads as one clean surface.
 * It re-renders per level.
 */
function IntroBackdrop({ run, accent, level }: { run: GameId; accent: string; level: Level }) {
  // Edge to edge across the panel, fading into the text above and the buttons below.
  const fade = "linear-gradient(to bottom, transparent 0%, #000 22%, #000 74%, transparent 100%)";
  const [box, size] = useSize<HTMLDivElement>();
  // Fit the 220 × 272 preview art into the view, a little larger than the card.
  const scale = size.height ? Math.max(0.9, Math.min(1.7, size.height / 272, size.width / 240)) : 1;
  return (
    <div className="intro-art pointer-events-none relative -mx-7 min-h-[230px] flex-1 sm:-mx-12" aria-hidden data-active="true">
      <div className="absolute inset-x-[5%] inset-y-[10%] opacity-45 blur-3xl" style={{ background: `radial-gradient(closest-side, ${accent}50, transparent)` }} />
      <div ref={box} className="immersive absolute inset-0" style={{ maskImage: fade, WebkitMaskImage: fade, "--pv-scale": scale } as React.CSSProperties}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={level} className="absolute inset-0" initial={{ opacity: 0, scale: 0.97, filter: "blur(4px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, scale: 1.03, filter: "blur(4px)" }} transition={{ duration: 0.4 }}>
            {PREVIEWS[run](accent, level)[0]}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/** What the chosen level changes, under the preview. */
function LevelLine({ run, level }: { run: GameId; level: Level }) {
  const levels = GAMES[run].copy.levels;
  if (!levels) return null;
  return (
    <div className="flex h-7 items-center justify-center gap-2 text-[13px] font-semibold">
      <motion.span className="rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-black" animate={{ background: HEAT[level] }}>
        {level}
      </motion.span>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={level} className="rounded-full bg-black/35 px-2 py-0.5 text-white/75 backdrop-blur-sm" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }}>
          {levels[level]}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}

/** Today's mix: the first three games as a dealing card stack, edge to edge between text and buttons. */
function MixBackdrop({ games }: { games: GameId[] }) {
  const [shift, setShift] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setShift((s) => s + 1), 2600);
    return () => window.clearInterval(id);
  }, []);
  const panels = useMemo(() => games.slice(0, 3).map((g) => PREVIEWS[g](GAMES[g].accent)[0]), [games]);
  const fade = "linear-gradient(to bottom, transparent 0%, #000 18%, #000 78%, transparent 100%)";
  return (
    <div className="intro-art pointer-events-none relative -mx-7 min-h-[200px] flex-1 overflow-hidden sm:-mx-12" aria-hidden>
      <div className="absolute inset-x-0 inset-y-[10%] opacity-40 blur-3xl" style={{ background: "radial-gradient(40% 50% at 70% 50%, #FF5470 0%, transparent 70%), radial-gradient(40% 50% at 30% 50%, #3DA9FC 0%, transparent 70%)" }} />
      <div className="absolute inset-0 flex items-center justify-center" style={{ maskImage: fade, WebkitMaskImage: fade }}>
        <div className="origin-center translate-x-[-8%] scale-[0.72] sm:scale-[0.85]">
          <PreviewStack panels={panels} shift={shift} active={false} />
        </div>
      </div>
    </div>
  );
}

const KIND_ICON: Record<CountryKind, LucideIcon> = { pin: MapPin, capital: Landmark, population: Users, neighbours: Network, area: Scaling, trend: TrendingUp, slice: PieChart };

/**
 * The country game's intro: today's country as a glowing outline over contour rings,
 * its flag and name, and the five rounds as a track below. Never an answer.
 */
function CountryOfDay({ intro, accent }: { intro: CountryIntro; accent: string }) {
  const reduce = useReducedMotion();
  const fillId = `cod${useId().replace(/:/g, "")}`;
  const o = intro.outline;
  const pad = o ? Math.max(o.w, o.h) * 0.06 : 0;
  return (
    <div className="intro-orbit-wrap relative -mx-7 mt-4 flex min-h-[200px] flex-1 flex-col items-center sm:-mx-12">
      {/* stage: soft light, contour rings, a few fixed specks */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="absolute left-1/2 top-[38%] h-[80cqh] w-[80cqh] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-70 blur-3xl" style={{ background: `radial-gradient(closest-side, ${accent}48, transparent)` }} />
        <motion.svg viewBox="0 0 200 200" className="absolute left-1/2 top-[38%] h-[92cqh] w-[92cqh] -translate-x-1/2 -translate-y-1/2" animate={reduce ? {} : { rotate: 360 }} transition={{ duration: 120, repeat: Infinity, ease: "linear" }}>
          {[34, 52, 70, 88].map((r, i) => (
            <circle key={r} cx="100" cy="100" r={r} fill="none" stroke={i === 0 ? accent : "#fff"} strokeOpacity={i === 0 ? 0.3 : 0.14 - i * 0.025} strokeWidth=".6" strokeDasharray={i % 2 ? "1.5 4" : undefined} />
          ))}
          {Array.from({ length: 14 }, (_, i) => {
            const h = (k: number) => (((i + 1) * 2654435761 + k * 40503) >>> 0) % 1000 / 1000;
            return <circle key={i} cx={Math.round(h(1) * 200)} cy={Math.round(h(7) * 200)} r={0.5 + (i % 3) * 0.3} fill="#fff" opacity={0.12 + (i % 4) * 0.06} />;
          })}
        </motion.svg>
      </div>

      {/* the country */}
      <div className="relative flex min-h-0 w-full flex-1 items-center justify-center px-7 sm:px-12">
        {o ? (
          <motion.svg viewBox={`${o.x - pad} ${o.y - pad} ${o.w + 2 * pad} ${o.h + 2 * pad}`} className="h-full max-h-[230px] w-full max-w-[300px]" initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.15, type: "spring", stiffness: 170, damping: 18 }}>
            <defs>
              <linearGradient id={fillId} x1="0" y1="0" x2="0.4" y2="1">
                <stop offset="0%" stopColor="#fff" stopOpacity=".55" />
                <stop offset="35%" stopColor={accent} stopOpacity=".95" />
                <stop offset="100%" stopColor={accent} stopOpacity=".7" />
              </linearGradient>
            </defs>
            <path d={o.d} fill={`url(#${fillId})`} stroke={accent} strokeWidth={Math.max(o.w, o.h) / 160} strokeLinejoin="round" style={{ filter: `drop-shadow(0 0 ${Math.max(o.w, o.h) / 26}px ${accent}99)` }} />
          </motion.svg>
        ) : (
          <Flag cc={intro.cc} size={72} rounded={8} />
        )}
      </div>

      <motion.div className="relative mt-2 flex flex-col items-center" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
        <span className="intro-orbit-label text-[10.5px] font-bold uppercase tracking-[0.16em]" style={{ color: accent }}>today&apos;s country</span>
        <span className="mt-1 flex items-center gap-2">
          <Flag cc={intro.cc} size={20} rounded={3} />
          <span className="font-display text-[24px] font-bold leading-none tracking-[-0.03em]">{intro.name}</span>
        </span>
      </motion.div>

      {/* the five rounds, in order */}
      <div className="relative mt-4 w-full max-w-[360px] px-7 sm:px-0">
        <ol className="relative grid grid-cols-5">
          <li className="absolute left-[10%] right-[10%] top-[15px] h-px bg-white/15" aria-hidden />
          {intro.kinds.map((k, i) => {
            const Icon = KIND_ICON[k];
            const first = i === 0;
            return (
              <motion.li key={i} className="flex flex-col items-center gap-1.5" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.06, type: "spring", stiffness: 260, damping: 22 }}>
                <span className="grid h-[30px] w-[30px] place-items-center rounded-full" style={first ? { background: accent, color: "#062b26", boxShadow: `0 0 18px -4px ${accent}` } : { background: "#0b1416", color: accent, boxShadow: `inset 0 0 0 1px ${accent}55` }}>
                  <Icon size={15} strokeWidth={2.3} />
                </span>
                <span className="whitespace-nowrap text-[11px] font-semibold leading-none text-white/60">{KIND_LABEL[k]}</span>
              </motion.li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

export interface IntroProps {
  run: RunId;
  mode: RunMode;
  date: string;
  today: string;
  level: Level;
  setLevel: (l: Level) => void;
  dailyRecord: DailyRecord | null;
  mixGames: GameId[];
  countryIntro?: CountryIntro;
  /** Geography games: random rounds from one continent. */
  region?: string | null;
  setRegion?: (r: string | null) => void;
  onPlay: (mode: RunMode, origin?: { x: number; y: number }) => void;
  onHowTo: () => void;
  /** Lock In: only today's daily (no practice, no archive link that would leave the mode). */
  lockIn?: boolean;
}

export function Intro({ run, mode, date, today, level, setLevel, dailyRecord, mixGames, countryIntro, region, setRegion, onPlay, onHowTo, lockIn = false }: IntroProps) {
  const countdown = useCountdown();
  const isMix = run === "mix";
  const meta = isMix ? null : GAMES[run];
  // Geography random rounds can be limited to a continent; "where" travels the whole world.
  const regional = meta?.category === "geography" && run !== "where";
  const accent = meta?.accent ?? "#f5f5f0";
  const glow = meta?.glow ?? "#3DA9FC";
  const title = isMix ? t.home.mixTitle : meta!.copy.name;
  const { me } = useApp();
  // Geography: the first tap on random opens the continent choice, a continent starts the run.
  const [regionOpen, setRegionOpen] = useState(false);
  const locked = !!meta?.locked && (me?.streak.longest ?? 0) < meta.locked.streak;

  return (
    <Fit className="intro-fit flex flex-col px-7 pb-7 pt-8 sm:px-12 sm:pb-10 sm:pt-12">
      <div className="relative flex items-start justify-between gap-4">
        <motion.h1 className="title-xl" layoutId={`title-${run}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 260, damping: 28 }}>
          {title}
        </motion.h1>
        {!lockIn && (
          <Link href={`/leaderboard?run=${run}`} className="icon-btn mt-2 shrink-0 text-white/70 hover:!bg-white/10 hover:text-white" aria-label={t.intro.leaderboard} title={t.intro.leaderboard}>
            <LeaderboardIcon size={28} />
          </Link>
        )}
      </div>

      {isMix ? (
        <>
          <div className="relative mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px] font-semibold">
            <span>{formatDateLong(date)}</span>
            {mode === "daily" && <span className="text-white/50 tnum">{t.overview.nextDaily} {countdown}</span>}
          </div>
          <p className="intro-body relative mt-5 max-w-[34ch] text-[18px] leading-[1.45] text-white/60">{t.home.mixBody} Same for everyone on Earth. One shot.</p>
          <div className="intro-chips relative mt-5 flex flex-wrap gap-1.5">
            {mixGames.map((g, i) => (
              <motion.span key={g} className="inline-flex items-center gap-1.5 rounded-full bg-black/30 py-1 pl-1 pr-3 text-[13px] font-semibold text-white/85 backdrop-blur-sm" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.05 }}>
                <GameIcon id={g} size={24} />
                {GAMES[g].copy.name}
              </motion.span>
            ))}
          </div>
          <MixBackdrop games={mixGames} />
        </>
      ) : (
        <>
          <p className="intro-q relative mt-5 max-w-[30ch] font-display text-[21px] font-semibold leading-snug tracking-[-0.02em]">{meta!.copy.question}</p>
          <p className="intro-body relative mt-2 max-w-[38ch] text-[17px] leading-[1.45] text-white/55">{meta!.copy.intro}</p>
          {countryIntro ? (
            <CountryOfDay intro={countryIntro} accent={accent} />
          ) : (
            <>
              <IntroBackdrop run={run as GameId} accent={accent} level={level} />
              <div className="relative">
                <LevelLine run={run as GameId} level={level} />
              </div>
            </>
          )}
        </>
      )}

      <div className="relative mt-auto pt-6">
        {locked ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3 text-[15px] font-semibold text-white/70">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-white/10"><Lock size={18} /></span>
              A reward for loyal players: reach a {meta!.locked!.streak}-day streak to play.
            </div>
            <Link className="btn h-[56px] text-[17px]" href="/streak">
              See your streak <ArrowRight size={18} />
            </Link>
          </div>
        ) : mode === "archive" ? (
          <div className="flex flex-col gap-5">
            <div>
              <div className="text-[15px] font-semibold">{t.intro.archiveReplay(formatDateLong(date))}</div>
              <div className="text-[14px] text-white/50">{t.intro.archiveNote}</div>
            </div>
            <button className="btn h-[60px] text-[18px]" onClick={() => onPlay("archive")}>
              {t.intro.playArchive} <ArrowRight size={18} />
            </button>
          </div>
        ) : (
          <>
            <div className="mb-5 flex items-center justify-between text-[15px] font-semibold text-white/55">
              {!isMix ? (
                <button className="hover:text-white" onClick={onHowTo}>
                  {t.intro.howTo}
                </button>
              ) : (
                <span />
              )}
              {!lockIn && (
                <Link href={`/archive?run=${run}`} className="inline-flex items-center gap-1.5 hover:text-white">
                  {t.intro.archive} <ArrowRight size={16} />
                </Link>
              )}
            </div>
            <AnimatePresence initial={false}>
              {regionOpen && setRegion && (
                <motion.div key="regions" className="overflow-hidden" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}>
                  <div className="pb-4">
                    <div className="mb-1.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-white/40">random from</div>
                    <div className="scroll-x -mx-1 flex gap-1.5 px-1">
                      {[null, ...CONTINENTS].map((c, i) => (
                        <motion.button
                          key={c ?? "all"}
                          onClick={() => {
                            setRegion(c);
                            onPlay("random");
                          }}
                          className="shrink-0 rounded-full px-3.5 py-2 text-[13.5px] font-semibold transition-colors hover:brightness-110"
                          style={region === c ? { background: accent, color: meta!.ink } : { background: "rgba(255,255,255,0.09)", color: "rgba(255,255,255,0.8)" }}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.03 * i }}
                        >
                          {c ?? "Everywhere"}
                        </motion.button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            <div className="flex items-end justify-between gap-4">
              {lockIn ? <span /> : <div className="flex items-end gap-3 sm:gap-6">
                <div className="flex flex-col items-center gap-2">
                  <button className="round-btn !h-[64px] !w-[64px] sm:!h-[76px] sm:!w-[76px]" onClick={() => (regional && setRegion && !regionOpen ? setRegionOpen(true) : onPlay("random"))} aria-label={t.intro.random} aria-expanded={regional ? regionOpen : undefined}>
                    <Shuffle size={26} strokeWidth={1.9} />
                  </button>
                  <span className="text-[14px] font-semibold text-white/70">{t.intro.random}</span>
                </div>
                <div className="mb-6 sm:mb-7">
                  <LevelSlider level={level} onChange={setLevel} />
                </div>
              </div>}
              <DailyButton
                accent={accent === "#f5f5f0" ? "#FF5470" : accent}
                glow={glow}
                done={!!dailyRecord}
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  onPlay("daily", dailyRecord ? undefined : { x: r.left + r.width / 2, y: r.top + r.height / 2 });
                }}
                label={dailyRecord ? `${dailyRecord.total.toFixed(2)} / 50` : t.intro.daily}
              />
            </div>
          </>
        )}
      </div>
    </Fit>
  );
}
