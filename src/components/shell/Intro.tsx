"use client";

import { ArrowRight, CalendarDays, Lock, Shuffle } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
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
 * Frameless preview: the demo floats on a soft glow and fades out at the edges.
 * It re-renders per level, and a line under it says what the level changes.
 */
function IntroPreview({ run, accent, level }: { run: GameId; accent: string; level: Level }) {
  const levels = GAMES[run].copy.levels;
  return (
    <div className="relative mx-auto my-4 flex w-full max-w-[400px] flex-1 flex-col">
      <div className="pointer-events-none relative min-h-[170px] flex-1" data-active="true" aria-hidden>
        <div className="absolute inset-[-8%] rounded-[40%] opacity-50 blur-3xl" style={{ background: `radial-gradient(closest-side, ${accent}55, transparent)` }} />
        <div
          className="immersive absolute inset-0 overflow-hidden"
          style={{ maskImage: "radial-gradient(115% 95% at 50% 50%, #000 58%, transparent 100%)", WebkitMaskImage: "radial-gradient(115% 95% at 50% 50%, #000 58%, transparent 100%)" }}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={level} className="absolute inset-0" initial={{ opacity: 0, scale: 0.96, filter: "blur(4px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, scale: 1.03, filter: "blur(4px)" }} transition={{ duration: 0.35 }}>
              {PREVIEWS[run](accent, level)[0]}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      {levels && (
        <div className="mt-2 flex h-7 items-center justify-center gap-2 text-[13px] font-semibold">
          <motion.span className="rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-black" animate={{ background: HEAT[level] }}>
            {level}
          </motion.span>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={level} className="text-white/65" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }}>
              {levels[level]}
            </motion.span>
          </AnimatePresence>
        </div>
      )}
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
  onPlay: (mode: RunMode, origin?: { x: number; y: number }) => void;
  onHowTo: () => void;
}

export function Intro({ run, mode, date, today, level, setLevel, dailyRecord, mixGames, onPlay, onHowTo }: IntroProps) {
  const countdown = useCountdown();
  const isMix = run === "mix";
  const meta = isMix ? null : GAMES[run];
  const accent = meta?.accent ?? "#f5f5f0";
  const glow = meta?.glow ?? "#3DA9FC";
  const title = isMix ? t.home.mixTitle : meta!.copy.name;
  const { me } = useApp();
  const locked = !!meta?.locked && (me?.streak.longest ?? 0) < meta.locked.streak;

  return (
    <div className="scroll-y absolute inset-0 flex flex-col px-7 pb-7 pt-8 sm:px-12 sm:pb-10 sm:pt-12">
      <div className="flex items-start justify-between gap-4">
        <motion.h1 className="title-xl" layoutId={`title-${run}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 260, damping: 28 }}>
          {title}
        </motion.h1>
        <Link href={`/leaderboard?run=${run}`} className="icon-btn mt-2 shrink-0 text-white/70 hover:!bg-white/10 hover:text-white" aria-label={t.intro.leaderboard} title={t.intro.leaderboard}>
          <LeaderboardIcon size={28} />
        </Link>
      </div>

      {isMix ? (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px] font-semibold">
            <span>{formatDateLong(date)}</span>
            {mode === "daily" && <span className="text-white/50 tnum">{t.overview.nextDaily} {countdown}</span>}
          </div>
          <p className="mt-5 max-w-[34ch] text-[18px] leading-[1.45] text-white/60">{t.home.mixBody} Same for everyone on Earth. One shot.</p>
          <div className="mt-7 grid grid-cols-5 gap-2">
            {mixGames.map((g, i) => (
              <motion.div key={g} className="flex aspect-[3/4] flex-col items-center justify-center gap-2 rounded-2xl" style={{ background: `${GAMES[g].accent}1f` }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.05 }}>
                <GameIcon id={g} size={36} />
                <span className="text-[12px] font-semibold text-white/80">{GAMES[g].copy.name}</span>
              </motion.div>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="mt-5 max-w-[30ch] font-display text-[21px] font-semibold leading-snug tracking-[-0.02em]">{meta!.copy.question}</p>
          <p className="mt-2 max-w-[38ch] text-[17px] leading-[1.45] text-white/55">{meta!.copy.intro}</p>
          <IntroPreview run={run as GameId} accent={accent} level={level} />
        </>
      )}

      <div className="mt-auto pt-6">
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
              <Link href={`/archive?run=${run}`} className="inline-flex items-center gap-1.5 hover:text-white">
                {t.intro.archive} <ArrowRight size={16} />
              </Link>
            </div>
            <div className="flex items-end justify-between gap-4">
              <div className="flex items-end gap-3 sm:gap-6">
                <div className="flex flex-col items-center gap-2">
                  <button className="round-btn !h-[64px] !w-[64px] sm:!h-[76px] sm:!w-[76px]" onClick={() => onPlay("random")} aria-label={t.intro.random}>
                    <Shuffle size={26} strokeWidth={1.9} />
                  </button>
                  <span className="text-[14px] font-semibold text-white/70">{t.intro.random}</span>
                </div>
                <div className="mb-6 sm:mb-7">
                  <LevelSlider level={level} onChange={setLevel} />
                </div>
              </div>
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
    </div>
  );
}
