"use client";

import { motion } from "motion/react";
import { useEffect, useRef } from "react";
import { GameIcon } from "@/components/icons/GameIcon";
import { GAMES } from "@/games/meta";
import type { GameId } from "@/games/types";

/** Daily mix: a short, tappable title card before each new mechanic. */
export function Interstitial({ gameId, round, onDone }: { gameId: GameId; round: number; onDone: () => void }) {
  const meta = GAMES[gameId];
  // The timer starts once per card; a new onDone identity from a re-render must not restart it.
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const id = window.setTimeout(() => done.current(), 2600);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <button className="absolute inset-0 flex flex-col items-start justify-end overflow-hidden px-8 pb-12 text-left sm:px-12" onClick={onDone}>
      <motion.div className="absolute inset-0" style={{ background: `radial-gradient(80% 60% at 30% 80%, ${meta.accent}55, transparent 70%)` }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }} />
      <motion.div className="relative" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 220, damping: 24 }}>
        <div className="mb-5 flex items-center gap-3 text-[15px] font-semibold text-white/60">
          <GameIcon id={gameId} size={44} />
          round {round + 1} of 5
        </div>
        <div className="title-xl">{meta.copy.name}</div>
        <p className="mt-4 max-w-[30ch] text-[19px] leading-snug text-white/75">{meta.copy.mixHint}</p>
        <div className="mt-8 text-[14px] font-semibold text-white/40">tap to start</div>
      </motion.div>
    </button>
  );
}
