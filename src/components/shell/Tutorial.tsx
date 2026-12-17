"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Fit } from "@/components/ui/Fit";
import { useEffect, useRef, useState } from "react";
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
 * How to play: the game's main element on top, the three steps as a short timeline below.
 * The player walks through it with "Next" at the bottom; the picture and the highlighted
 * step advance together. After the last step the button turns into "Let's play".
 */
export function Tutorial({ id, onDone }: { id: GameId; onDone: () => void }) {
  const meta = GAMES[id];
  const steps = meta.copy.howTo;
  const panels = PREVIEWS[id](meta.accent);
  const reduce = useReducedMotion();
  const [step, setStep] = useState(0);
  const last = step >= steps.length - 1;
  const finish = () => {
    markTutorialSeen(id);
    onDone();
  };
  const advance = () => (last ? finish() : setStep((s) => Math.min(s + 1, steps.length - 1)));
  const advanceRef = useRef(advance);
  advanceRef.current = advance;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.repeat) return;
      // the focused button already handles Enter itself
      if ((e.target as HTMLElement | null)?.closest?.("button")) return;
      advanceRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const K = 0.72;
  return (
    <Fit className="flex flex-col px-7 pb-7 pt-14 sm:px-12">
      <div className="text-[12px] font-semibold uppercase tracking-[0.12em] text-white/45">{t.intro.howTo}</div>
      <h2 className="mt-1 font-display text-[34px] font-bold leading-none tracking-[-0.04em]">{meta.copy.name}</h2>

      <div className="relative mx-auto mt-6 shrink-0" style={{ width: 220 * K, height: 272 * K }} aria-hidden>
        <div className="pointer-events-none absolute inset-[-30%] rounded-full opacity-60 blur-3xl" style={{ background: `radial-gradient(closest-side, ${meta.accent}55, transparent)` }} />
        <div className="immersive absolute left-0 top-0 origin-top-left" data-active="true" style={{ transform: `scale(${K})`, width: 220, height: 272 }}>
          <AnimatePresence initial={false} mode="popLayout">
            <motion.div
              key={step}
              className="mini"
              style={{ width: 220, height: 272, left: 0, top: 0 }}
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: 40, rotate: 3 }}
              animate={{ opacity: 1, x: 0, rotate: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: -40, rotate: -3 }}
              transition={{ type: "spring", stiffness: 260, damping: 28 }}
            >
              {panels[Math.min(step, panels.length - 1)]}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <ol className="relative mx-auto mt-7 w-full max-w-[440px]">
        {steps.map((text, i) => {
          const on = i === step;
          const done = i < step;
          return (
            <li key={i} className="relative flex gap-4 pb-4 last:pb-0" aria-current={on ? "step" : undefined}>
              {i < steps.length - 1 && (
                <span className="absolute left-[15px] top-9 bottom-1 w-[2px] overflow-hidden rounded-full bg-white/10" aria-hidden>
                  <span className="block h-full w-full origin-top transition-transform duration-500" style={{ background: meta.accent, transform: `scaleY(${done ? 1 : 0})` }} />
                </span>
              )}
              <span
                className="relative grid h-8 w-8 shrink-0 place-items-center rounded-full font-display text-[15px] font-bold transition-all duration-300"
                style={{
                  background: on || done ? meta.accent : "rgba(255,255,255,0.1)",
                  color: on || done ? meta.ink : "rgba(255,255,255,0.55)",
                  boxShadow: on ? `0 0 0 5px ${meta.accent}33` : "none",
                }}
                aria-hidden
              >
                {done ? "✓" : i + 1}
              </span>
              <p
                className="pt-[5px] text-[16px] font-medium leading-snug transition-all duration-300"
                style={{ color: on ? "#fff" : done ? "rgba(255,255,255,0.6)" : "rgba(255,255,255,0.3)" }}
              >
                {text}
              </p>
            </li>
          );
        })}
      </ol>

      <div className="mx-auto mt-auto w-full max-w-[440px] pt-7">
        <div className="mb-4 flex justify-center gap-1.5" aria-hidden>
          {steps.map((_, i) => (
            <span key={i} className="h-1.5 rounded-full transition-all duration-300" style={{ width: i === step ? 22 : 6, background: i <= step ? meta.accent : "rgba(255,255,255,0.18)" }} />
          ))}
        </div>
        <button
          className="btn h-[54px] w-full justify-center text-[17px]"
          onClick={advance}
          autoFocus
          aria-label={last ? t.intro.tutorialGo : `${t.intro.tutorialNext} (${step + 1}/${steps.length})`}
        >
          {last ? t.intro.tutorialGo : t.intro.tutorialNext}
        </button>
        {last && <p className="mt-3 text-center text-[13px] text-white/40">5 rounds · up to 10 points each</p>}
      </div>
    </Fit>
  );
}
