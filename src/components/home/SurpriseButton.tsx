"use client";

import { Shuffle } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { GameIcon } from "@/components/icons/GameIcon";
import { GAME_IDS, type GameId } from "@/games/types";
import { t } from "@/i18n";

/** Shuffles through game icons like a slot machine, then opens a random game in random mode. */
export function SurpriseButton() {
  const router = useRouter();
  const [spinning, setSpinning] = useState(false);
  const [shown, setShown] = useState<GameId>("color");
  const timer = useRef<number | null>(null);

  const go = () => {
    if (spinning) return;
    const target = GAME_IDS[Math.floor(Math.random() * GAME_IDS.length)] as GameId;
    router.prefetch(`/play/${target}?mode=random`);
    setSpinning(true);
    let i = 0;
    const steps = 9;
    const tick = () => {
      i++;
      setShown(i >= steps ? target : (GAME_IDS[(GAME_IDS.indexOf(shown) + i) % GAME_IDS.length] as GameId));
      if (i < steps) timer.current = window.setTimeout(tick, 40 + i * 14);
      else timer.current = window.setTimeout(() => router.push(`/play/${target}?mode=random`), 320);
    };
    tick();
  };

  return (
    <button className="btn btn-ghost btn-sm gap-2.5 pl-2.5" onClick={go} aria-label={t.home.surprise}>
      <span className="relative grid h-7 w-7 place-items-center overflow-hidden rounded-[9px]">
        <AnimatePresence mode="popLayout" initial={false}>
          {spinning ? (
            <motion.span key={shown} initial={{ y: 18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -18, opacity: 0 }} transition={{ duration: 0.09 }}>
              <GameIcon id={shown} size={28} />
            </motion.span>
          ) : (
            <motion.span key="icon" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
              <Shuffle size={18} />
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      {t.home.surprise}
    </button>
  );
}
