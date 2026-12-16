"use client";

import { ArrowRight, CalendarDays, Shuffle, Trophy, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { Check } from "@/components/icons/Check";
import { GameIcon } from "@/components/icons/GameIcon";
import { LogoMark } from "@/components/icons/Logo";
import { useApp } from "@/components/providers/AppProviders";
import { ORDERED_GAMES } from "@/games/meta";
import { GAME_IDS, RUN_IDS, type RunId } from "@/games/types";
import { BRAND } from "@/lib/brand";
import { utcDate } from "@/lib/daily";
import { useCountdown } from "@/lib/hooks/useCountdown";
import { t } from "@/i18n";
import { WeekStrip } from "./WeekStrip";

function Row({ run, name, onNav }: { run: RunId; name: string; onNav: () => void }) {
  const { me } = useApp();
  const res = me?.results[run];
  return (
    <Link href={`/play/${run}`} onClick={onNav} className="group flex min-h-[56px] items-center gap-4 rounded-2xl px-2 transition-colors hover:bg-white/[0.05]">
      <GameIcon id={run} size={36} />
      <span className="font-display text-[26px] font-bold tracking-[-0.04em]">{name}</span>
      <span className="ml-auto flex items-center gap-2 text-[17px] font-semibold tnum">
        {res ? (
          <>
            <Check size={16} color="#4ADE80" />
            {res.total.toFixed(2)}
            <span className="text-white/35">/50</span>
          </>
        ) : (
          <ArrowRight size={22} className="text-white/40 transition-transform group-hover:translate-x-1 group-hover:text-white" />
        )}
      </span>
    </Link>
  );
}

/** Slide-in game list with week overview. Escape, outside click and focus trap supported. */
export function AllGamesDrawer() {
  const { drawerOpen, setDrawerOpen, me } = useApp();
  const router = useRouter();
  const countdown = useCountdown();
  const panel = useRef<HTMLDivElement>(null);
  const close = () => setDrawerOpen(false);
  const today = me?.today ?? utcDate();
  const doneToday = me ? Object.keys(me.results).length : 0;

  useEffect(() => {
    if (!drawerOpen) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const id = window.setTimeout(() => panel.current?.querySelector<HTMLElement>("button, a")?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
      if (e.key === "Tab" && panel.current) {
        const f = panel.current.querySelectorAll<HTMLElement>("a, button");
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(id);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
      prevFocus?.focus?.();
    };
  }, [drawerOpen, setDrawerOpen]);

  const randomGame = () => {
    const g = GAME_IDS[Math.floor(Math.random() * GAME_IDS.length)];
    close();
    router.push(`/play/${g}?mode=random`);
  };

  return (
    <AnimatePresence>
      {drawerOpen && (
        <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label={t.nav.allGames}>
          <motion.div className="absolute inset-0 bg-black/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} />
          <motion.div
            ref={panel}
            className="scroll-y absolute bottom-0 right-0 top-0 flex w-full flex-col bg-[#111] px-6 text-[#f4f4f0] sm:w-[440px] sm:rounded-l-[32px] sm:px-8"
            style={{ paddingTop: "max(24px, env(safe-area-inset-top))", paddingBottom: "max(24px, env(safe-area-inset-bottom))" }}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 40 }}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2">
                <LogoMark size={28} />
                <span className="font-display text-[28px] font-bold tracking-[-0.05em]">{BRAND.name}</span>
              </span>
              <button className="icon-btn hover:!bg-white/10" onClick={close} aria-label={t.nav.close}>
                <X size={26} />
              </button>
            </div>

            <motion.nav
              className="mt-6 flex flex-col"
              initial="hidden"
              animate="show"
              variants={{ show: { transition: { staggerChildren: 0.03, delayChildren: 0.08 } } }}
            >
              {ORDERED_GAMES.map((g) => (
                <motion.div key={g.id} variants={{ hidden: { opacity: 0, x: 24 }, show: { opacity: 1, x: 0 } }}>
                  <Row run={g.id} name={g.copy.name} onNav={close} />
                </motion.div>
              ))}
              <motion.div variants={{ hidden: { opacity: 0, x: 24 }, show: { opacity: 1, x: 0 } }} className="mt-2 border-t border-white/10 pt-2">
                <Row run="mix" name={t.sidebar.mix} onNav={close} />
              </motion.div>
            </motion.nav>

            <div className="mt-3 grid grid-cols-3 gap-2">
              <button onClick={randomGame} className="flex flex-col items-start gap-3 rounded-2xl bg-white/[0.06] p-3.5 text-left text-[14px] font-semibold transition-colors hover:bg-white/10">
                <Shuffle size={20} /> {t.sidebar.random}
              </button>
              <Link href="/leaderboard" onClick={close} className="flex flex-col items-start gap-3 rounded-2xl bg-white/[0.06] p-3.5 text-[14px] font-semibold transition-colors hover:bg-white/10">
                <Trophy size={20} /> {t.nav.leaderboards}
              </Link>
              <Link href="/archive" onClick={close} className="flex flex-col items-start gap-3 rounded-2xl bg-white/[0.06] p-3.5 text-[14px] font-semibold transition-colors hover:bg-white/10">
                <CalendarDays size={20} /> {t.nav.archive}
              </Link>
            </div>

            <div className="mt-auto pt-8">
              <div className="border-t border-white/10 pt-5">
                <div className="mb-3 flex items-baseline justify-between text-[14px] text-white/50">
                  <span>{t.sidebar.yourWeek}</span>
                  <span>
                    {t.sidebar.newGamesIn} <span className="font-semibold text-white tnum">{countdown}</span>
                  </span>
                </div>
                <WeekStrip today={today} active={me?.activeDays ?? []} />
                <div className="mt-4 flex justify-between text-[15px] font-semibold">
                  <span>{t.sidebar.daysInRow(me?.streak.current ?? 0)}</span>
                  <span className="text-white/50 tnum">{t.sidebar.today(doneToday, RUN_IDS.length)}</span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
