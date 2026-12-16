"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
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
 * How to play, on one calm screen: the game's main element on top, then the three steps
 * as a short timeline. The highlighted step and the picture above it advance together,
 * so the flow of a round is clear at a glance. One button starts the game.
 */
export function Tutorial({ id, onDone }: { id: GameId; onDone: () => void }) {
  const meta = GAMES[id];
  const steps = meta.copy.howTo;
  const panels = PREVIEWS[id](meta.accent);
  const reduce = useReducedMotion();
  const [step, setStep] = useState(0);
  const finish = () => {
    markTutorialSeen(id);
    onDone();
  };
  useEffect(() => {
    if (reduce) return;
    const t = window.setInterval(() => setStep((s) => (s + 1) % steps.length), 2600);
    return () => window.clearInterval(t);
  }, [reduce, steps.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Enter" && finish();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const K = 0.72;
  return (
    <div className="scroll-y absolute inset-0 flex flex-col px-7 pb-7 pt-14 sm:px-12">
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
              initial={{ opacity: 0, y: 14, rotate: -2 }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              exit={{ opacity: 0, y: -10, rotate: 2 }}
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
          return (
            <li key={i} className="relative flex gap-4 pb-4 last:pb-0">
              {i < steps.length - 1 && <span className="absolute left-[15px] top-9 bottom-1 w-[2px] rounded-full bg-white/10" aria-hidden />}
              <button
                type="button"
                onClick={() => setStep(i)}
                className="relative grid h-8 w-8 shrink-0 place-items-center rounded-full font-display text-[15px] font-bold transition-colors duration-300"
                style={{ background: on ? meta.accent : "rgba(255,255,255,0.1)", color: on ? meta.ink : "rgba(255,255,255,0.7)" }}
                aria-label={`Step ${i + 1}`}
              >
                {i + 1}
              </button>
              <p className="pt-[5px] text-[16px] font-medium leading-snug transition-colors duration-300" style={{ color: on ? "#fff" : "rgba(255,255,255,0.5)" }}>
                {text}
              </p>
            </li>
          );
        })}
      </ol>

      <div className="mx-auto mt-auto w-full max-w-[440px] pt-7">
        <p className="mb-3 text-center text-[13px] text-white/40">5 rounds · up to 10 points each</p>
        <button className="btn h-[54px] w-full justify-center text-[17px]" onClick={finish} autoFocus>
          {t.intro.tutorialGo}
        </button>
      </div>
    </div>
  );
}
