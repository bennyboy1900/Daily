"use client";

import { motion } from "motion/react";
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

/** First-visit demo: the mechanic plays itself while three short steps cycle. */
export function Tutorial({ id, onDone }: { id: GameId; onDone: () => void }) {
  const meta = GAMES[id];
  const [step, setStep] = useState(0);
  useEffect(() => {
    const iv = window.setInterval(() => setStep((s) => (s + 1) % meta.copy.howTo.length), 2400);
    return () => window.clearInterval(iv);
  }, [meta.copy.howTo.length]);
  const finish = () => {
    markTutorialSeen(id);
    onDone();
  };
  return (
    <div className="absolute inset-0 flex flex-col px-7 pb-8 pt-16 sm:px-12">
      <div className="pointer-events-none relative mx-auto aspect-[4/5] w-full max-w-[300px] flex-1" data-active="true" aria-hidden>
        <motion.div className="mini absolute inset-0 !rounded-[28px]" initial={{ scale: 0.92, rotate: -3, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 200, damping: 22 }}>
          {PREVIEWS[id](meta.accent)[0]}
        </motion.div>
      </div>
      <ol className="mt-6 flex flex-col gap-2">
        {meta.copy.howTo.map((s, i) => (
          <motion.li key={s} className="flex items-baseline gap-3 text-[17px]" animate={{ opacity: i === step ? 1 : 0.35 }} transition={{ duration: 0.3 }}>
            <span className="font-display font-bold tnum" style={{ color: meta.accent }}>{i + 1}</span>
            {s}
          </motion.li>
        ))}
      </ol>
      <div className="mt-6 flex items-center justify-between">
        <button className="min-h-[44px] text-[15px] font-semibold text-white/55 hover:text-white" onClick={finish}>
          {t.intro.tutorialSkip}
        </button>
        <button className="btn" onClick={finish}>
          {t.intro.tutorialGo}
        </button>
      </div>
    </div>
  );
}
