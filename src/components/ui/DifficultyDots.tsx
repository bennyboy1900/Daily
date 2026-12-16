"use client";

import { motion, useReducedMotion, type TargetAndTransition } from "motion/react";
import type { Level } from "@/games/types";
import { t } from "@/i18n";

const LEVELS: Level[] = ["easy", "normal", "hard"];

/** Each level has its own temperament: easy settles calmly, normal bounces once, hard keeps a faint jitter. */
function motionFor(level: Level, on: boolean, reduce: boolean): TargetAndTransition {
  const size = on ? 1 : 0.62;
  if (reduce || !on) return { scale: size, x: 0, y: 0, transition: { duration: reduce ? 0 : 0.25 } };
  if (level === "easy") return { scale: [0.62, 1], x: 0, y: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } };
  if (level === "normal") return { scale: [0.62, 1.18, 0.94, 1], y: [0, -7, 0, -2, 0], x: 0, transition: { duration: 0.55, ease: "easeOut" } };
  return {
    scale: 1,
    x: [0, -0.9, 0.8, -0.6, 0.9, 0],
    y: [0, 0.6, -0.8, 0.7, -0.4, 0],
    transition: { duration: 0.42, repeat: Infinity, repeatDelay: 0.5, ease: "linear" },
  };
}

/**
 * Difficulty for random play: three dots with labels. Daily play has its own fixed ramp,
 * so this control only appears next to the random button.
 */
export function DifficultyDots({ level, onChange, accent }: { level: Level; onChange: (l: Level) => void; accent: string }) {
  const reduce = !!useReducedMotion();
  return (
    <div role="radiogroup" aria-label={t.intro.levelLabel} className="flex items-start gap-1">
      {LEVELS.map((l, i) => {
        const on = l === level;
        return (
          <button
            key={l}
            role="radio"
            aria-checked={on}
            onClick={() => onChange(l)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowUp") onChange(LEVELS[Math.min(2, i + 1)] as Level);
              if (e.key === "ArrowLeft" || e.key === "ArrowDown") onChange(LEVELS[Math.max(0, i - 1)] as Level);
            }}
            className="group flex min-h-[44px] min-w-[46px] flex-col items-center gap-1.5 rounded-xl px-1 pt-1.5 outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <span className="relative grid h-[18px] w-[18px] place-items-center">
              <span className="absolute inset-0 rounded-full border-2 transition-colors" style={{ borderColor: on ? accent : "rgba(255,255,255,0.35)" }} />
              <motion.span key={on ? `${l}-on` : l} className="h-[10px] w-[10px] rounded-full" style={{ background: on ? accent : "rgba(255,255,255,0.35)" }} initial={false} animate={motionFor(l, on, reduce)} />
            </span>
            <span className={`text-[12px] font-semibold transition-colors ${on ? "text-white" : "text-white/45 group-hover:text-white/75"}`}>{t.intro.levels[l]}</span>
          </button>
        );
      })}
    </div>
  );
}
