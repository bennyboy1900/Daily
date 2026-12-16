"use client";

import { ArrowRight, CalendarDays, Shuffle, Trophy } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { Check } from "@/components/icons/Check";
import { GameIcon } from "@/components/icons/GameIcon";
import { GAMES } from "@/games/meta";
import { PREVIEWS } from "@/games/previews";
import type { GameId, Level, RunId, RunMode } from "@/games/types";
import type { DailyRecord } from "@/lib/api-types";
import { formatDateLong } from "@/lib/daily";
import { useCountdown } from "@/lib/hooks/useCountdown";
import { t } from "@/i18n";

const LEVELS: Level[] = ["easy", "normal", "hard"];

function LevelToggle({ level, onChange }: { level: Level; onChange: (l: Level) => void }) {
  const i = LEVELS.indexOf(level);
  return (
    <button
      className="flex min-h-[44px] items-center gap-2 rounded-full pr-1 text-[15px] font-semibold sm:gap-3 sm:text-[17px]"
      onClick={() => onChange(LEVELS[(i + 1) % 3] as Level)}
      aria-label={`${t.intro.levelLabel}: ${t.intro.levels[level]}`}
    >
      <span className="relative flex h-[30px] w-[62px] items-center rounded-full border-2 border-white/60 px-[3px]">
        {[0, 1, 2].map((k) => (
          <span key={k} className="z-0 flex flex-1 justify-center">
            <span className="h-1 w-1 rounded-full bg-white/50" />
          </span>
        ))}
        <motion.span className="absolute top-[3px] h-5 w-5 rounded-full bg-white" animate={{ left: 3 + i * 18.5 }} transition={{ type: "spring", stiffness: 500, damping: 30 }} />
      </span>
      {t.intro.levels[level]}
    </button>
  );
}

export function DailyButton({ accent, glow, done, onClick, label }: { accent: string; glow: string; done: boolean; onClick: () => void; label: string }) {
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

export interface IntroProps {
  run: RunId;
  mode: RunMode;
  date: string;
  today: string;
  level: Level;
  setLevel: (l: Level) => void;
  dailyRecord: DailyRecord | null;
  mixGames: GameId[];
  onPlay: (mode: RunMode) => void;
  onHowTo: () => void;
}

export function Intro({ run, mode, date, today, level, setLevel, dailyRecord, mixGames, onPlay, onHowTo }: IntroProps) {
  const countdown = useCountdown();
  const isMix = run === "mix";
  const meta = isMix ? null : GAMES[run];
  const accent = meta?.accent ?? "#f5f5f0";
  const glow = meta?.glow ?? "#3DA9FC";
  const title = isMix ? t.home.mixTitle : meta!.copy.name;

  return (
    <div className="scroll-y absolute inset-0 flex flex-col px-7 pb-7 pt-8 sm:px-12 sm:pb-10 sm:pt-12">
      <div className="flex items-start justify-between gap-4">
        <motion.h1 className="title-xl" layoutId={`title-${run}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 260, damping: 28 }}>
          {title}
        </motion.h1>
        <Link href={`/leaderboard?run=${run}`} className="icon-btn mt-2 shrink-0 text-white/55 hover:!bg-white/10 hover:text-white" aria-label={t.intro.leaderboard} title={t.intro.leaderboard}>
          <Trophy size={26} strokeWidth={1.7} />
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
          <div className="pointer-events-none relative mx-auto my-5 min-h-[150px] w-full max-w-[300px] flex-1" data-active="true" aria-hidden>
            <div className="mini absolute inset-0 !rounded-[26px]" style={{ background: "#141414" }}>
              {PREVIEWS[run as GameId](accent)[0]}
            </div>
          </div>
        </>
      )}

      <div className="mt-auto pt-6">
        {mode === "archive" ? (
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
                  <LevelToggle level={level} onChange={setLevel} />
                </div>
              </div>
              <DailyButton
                accent={accent === "#f5f5f0" ? "#FF5470" : accent}
                glow={glow}
                done={!!dailyRecord}
                onClick={() => onPlay("daily")}
                label={dailyRecord ? `${dailyRecord.total.toFixed(2)} / 50` : t.intro.daily}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
