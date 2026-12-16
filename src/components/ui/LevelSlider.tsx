"use client";

import { motion } from "motion/react";
import type { Level } from "@/games/types";
import { t } from "@/i18n";

const LEVELS: Level[] = ["easy", "normal", "hard"];
const HEAT: Record<Level, string> = { easy: "#7CF2A0", normal: "#FFD166", hard: "#FF4D5E" };

/**
 * The pill slider: tap or drag to cycle easy → normal → hard. The knob has a temperament:
 * easy breathes slowly, normal pulses, hard trembles and throws sparks.
 */
export function LevelSlider({ level, onChange }: { level: Level; onChange: (l: Level) => void }) {
  const i = LEVELS.indexOf(level);
  const heat = HEAT[level];
  const knob =
    level === "easy"
      ? { scale: [1, 1.06, 1], x: 0, transition: { duration: 2.6, repeat: Infinity, ease: "easeInOut" as const } }
      : level === "normal"
      ? { scale: [1, 1.14, 1], x: 0, transition: { duration: 1.1, repeat: Infinity, ease: "easeInOut" as const } }
      : { scale: [1, 1.08, 0.97, 1.1, 1], x: [0, -1.2, 1.1, -0.8, 0], transition: { duration: 0.34, repeat: Infinity, ease: "linear" as const } };
  return (
    <div className="flex flex-col items-start gap-2">
      <button
        className="group flex min-h-[44px] items-center gap-3 rounded-full pr-1 text-[15px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-white/40 sm:text-[17px]"
        onClick={() => onChange(LEVELS[(i + 1) % 3] as Level)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowUp") (e.preventDefault(), onChange(LEVELS[Math.min(2, i + 1)] as Level));
          if (e.key === "ArrowLeft" || e.key === "ArrowDown") (e.preventDefault(), onChange(LEVELS[Math.max(0, i - 1)] as Level));
        }}
        role="slider"
        aria-valuemin={0}
        aria-valuemax={2}
        aria-valuenow={i}
        aria-valuetext={t.intro.levels[level]}
        aria-label={t.intro.levelLabel}
      >
        <span className="relative flex h-[32px] w-[72px] items-center rounded-full border-2 px-[3px] transition-colors duration-300" style={{ borderColor: `${heat}aa`, boxShadow: level === "hard" ? `0 0 18px -4px ${heat}` : "none" }}>
          {/* Track fill grows with the level. */}
          <motion.span className="absolute inset-y-[3px] left-[3px] rounded-full" style={{ background: `linear-gradient(90deg, ${HEAT.easy}33, ${heat}66)` }} animate={{ width: 22 + i * 21 }} transition={{ type: "spring", stiffness: 420, damping: 32 }} />
          {[0, 1, 2].map((k) => (
            <span key={k} className="z-0 flex flex-1 justify-center">
              <span className="h-1 w-1 rounded-full bg-white/50" />
            </span>
          ))}
          <motion.span className="absolute top-[3px] h-[22px] w-[22px]" animate={{ left: 3 + i * 21 }} transition={{ type: "spring", stiffness: 520, damping: 30 }}>
            <motion.span key={level} className="absolute inset-0 rounded-full bg-white" style={{ boxShadow: `0 0 0 2px ${heat}, 0 0 14px ${heat}` }} animate={knob} />
            {level === "hard" &&
              [0, 1, 2, 3].map((s) => (
                <motion.span
                  key={s}
                  className="absolute left-1/2 top-1/2 h-[4px] w-[4px] rounded-full"
                  style={{ background: s % 2 ? "#FFB347" : heat }}
                  initial={{ x: -2, y: -2, opacity: 0 }}
                  animate={{ x: [-2, -2 + (s - 1.5) * 9], y: [-2, -16 - (s % 2) * 6], opacity: [0, 1, 0], scale: [1, 0.4] }}
                  transition={{ duration: 0.7, repeat: Infinity, delay: s * 0.17, ease: "easeOut" }}
                />
              ))}
          </motion.span>
        </span>
        <motion.span key={level} initial={{ y: 6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 500, damping: 30 }} style={{ color: level === "normal" ? undefined : heat }}>
          {t.intro.levels[level]}
        </motion.span>
      </button>
    </div>
  );
}
