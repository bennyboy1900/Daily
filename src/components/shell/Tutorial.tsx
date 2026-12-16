"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { GAMES } from "@/games/meta";
import { PREVIEWS } from "@/games/previews";
import type { GameId } from "@/games/types";
import { t } from "@/i18n";

export const tutorialKey = (id: GameId) => `knack:tut:${id}`;

export function hasSeenTutorial(id: GameId): boolean {
  try {
    return localStorage.getItem(tutorialKey(id)) === "1";
  } catch {
    return true;
  }
}

export function markTutorialSeen(id: GameId) {
  try {
    localStorage.setItem(tutorialKey(id), "1");
  } catch {}
}

/**
 * How to play: one step at a time, each with its own live demo panel.
 * Swipe, use the arrow keys or the buttons; the last step starts the game.
 */
export function Tutorial({ id, onDone }: { id: GameId; onDone: () => void }) {
  const meta = GAMES[id];
  const steps = meta.copy.howTo;
  const panels = PREVIEWS[id](meta.accent);
  const [[step, dir], setStep] = useState<[number, number]>([0, 1]);
  const last = step === steps.length - 1;
  const go = (d: number) => setStep(([s]) => [Math.max(0, Math.min(steps.length - 1, s + d)), d]);
  const finish = () => {
    markTutorialSeen(id);
    onDone();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="absolute inset-0 flex flex-col px-7 pb-8 pt-16 sm:px-12">
      <div className="text-[13px] font-semibold uppercase tracking-[0.1em] text-white/45">{t.intro.howTo}</div>
      <motion.div
        className="relative mx-auto mt-3 w-full max-w-[380px] flex-1 touch-pan-y"
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.18}
        onDragEnd={(_e, info) => {
          if (info.offset.x < -50) go(1);
          else if (info.offset.x > 50) go(-1);
        }}
      >
        <div className="pointer-events-none absolute inset-[-6%] rounded-[40%] opacity-50 blur-3xl" style={{ background: `radial-gradient(closest-side, ${meta.accent}50, transparent)` }} aria-hidden />
        <div
          className="immersive pointer-events-none absolute inset-0 overflow-hidden"
          data-active="true"
          aria-hidden
          style={{ maskImage: "radial-gradient(115% 95% at 50% 50%, #000 60%, transparent 100%)", WebkitMaskImage: "radial-gradient(115% 95% at 50% 50%, #000 60%, transparent 100%)" }}
        >
          <AnimatePresence initial={false} custom={dir} mode="popLayout">
            <motion.div
              key={step}
              custom={dir}
              className="absolute inset-0"
              initial={{ x: dir * 60, opacity: 0, filter: "blur(6px)" }}
              animate={{ x: 0, opacity: 1, filter: "blur(0px)" }}
              exit={{ x: dir * -60, opacity: 0, filter: "blur(6px)" }}
              transition={{ type: "spring", stiffness: 260, damping: 30 }}
            >
              {panels[Math.min(step, panels.length - 1)]}
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.div>

      <div className="mt-6 min-h-[92px]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={step} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }} className="flex items-start gap-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full font-display text-[18px] font-bold" style={{ background: meta.accent, color: meta.ink }}>
              {step + 1}
            </span>
            <p className="pt-1.5 font-display text-[22px] font-semibold leading-snug tracking-[-0.02em]">{steps[step]}</p>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="mt-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-1.5" aria-label={`Step ${step + 1} of ${steps.length}`}>
          {steps.map((_, i) => (
            <motion.button key={i} type="button" onClick={() => setStep(([s]) => [i, i >= s ? 1 : -1])} className="h-2 rounded-full" animate={{ width: i === step ? 26 : 8, background: i === step ? meta.accent : "rgba(255,255,255,0.22)" }} aria-label={`Step ${i + 1}`} />
          ))}
        </div>
        <div className="flex items-center gap-2">
          {step > 0 ? (
            <button className="min-h-[44px] px-3 text-[15px] font-semibold text-white/55 hover:text-white" onClick={() => go(-1)}>
              Back
            </button>
          ) : (
            <button className="min-h-[44px] px-3 text-[15px] font-semibold text-white/55 hover:text-white" onClick={finish}>
              {t.intro.tutorialSkip}
            </button>
          )}
          <button className="btn" onClick={last ? finish : () => go(1)}>
            {last ? t.intro.tutorialGo : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
