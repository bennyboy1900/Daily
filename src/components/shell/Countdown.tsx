"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Modifier } from "@/games/modifiers";
import { isKnownModifier, markModifierKnown } from "@/lib/known-modifiers";

const WORDS = ["ready", "set", "go"] as const;
export const COUNTDOWN_MS = 1950;
/** With a twist to read, every beat takes longer. */
export const COUNTDOWN_SLOW_MS = 3000;

/**
 * Ready · set · go at the top of the panel. Nothing of the round is shown until "go",
 * so nobody is caught off guard, and the round can enter on a clean beat.
 *
 * A round type the player has never confirmed waits first: its name and what to do stay up
 * until "Got it" (or Enter / Space), then the count runs at normal pace. Known types count
 * down slowly on their own, with the chip and hint on screen.
 */
export function Countdown({ accent, onDone, label, modifier }: { accent: string; onDone?: () => void; label?: string; /** The round type: its name as a chip under the words, its hint in place of `label`; slows the count down. */ modifier?: Modifier | null }) {
  const [step, setStep] = useState(0);
  const [brief, setBrief] = useState(() => !!modifier && !isKnownModifier(modifier.key));
  const done = useRef(onDone);
  done.current = onDone;
  const confirmed = useRef(false);
  const slow = !!modifier && !confirmed.current;
  const confirm = () => {
    if (!modifier) return;
    markModifierKnown(modifier.key);
    confirmed.current = true;
    setBrief(false);
  };
  const confirmRef = useRef(confirm);
  confirmRef.current = confirm;
  useEffect(() => {
    if (!brief) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      confirmRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [brief]);
  useEffect(() => {
    if (brief) return;
    const k = slow ? COUNTDOWN_SLOW_MS / COUNTDOWN_MS : 1;
    const ids = [window.setTimeout(() => setStep(1), 650 * k), window.setTimeout(() => setStep(2), 1300 * k), window.setTimeout(() => done.current?.(), COUNTDOWN_MS * k)];
    return () => ids.forEach(clearTimeout);
  }, [slow, brief]);
  if (brief && modifier)
    return (
      <div className="absolute inset-x-0 top-14 bottom-0 z-20 flex flex-col items-center justify-center px-6 pb-16 text-center" aria-live="polite">
        <motion.span className="text-[13px] font-semibold uppercase tracking-[0.18em] text-white/55" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          new round type
        </motion.span>
        <motion.span
          className="mt-4 rounded-full px-5 py-2 text-[22px] font-bold sm:text-[26px]"
          style={{ color: accent, boxShadow: `inset 0 0 0 2px ${accent}`, background: `${accent}1f` }}
          initial={{ opacity: 0, y: 10, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 380, damping: 24 }}
        >
          {modifier.name}
        </motion.span>
        <motion.p className="mt-5 max-w-[24ch] text-balance font-display text-[clamp(22px,5.4vw,30px)] font-bold leading-[1.15] tracking-[-0.02em] text-white" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          {modifier.hint}
        </motion.p>
        <motion.button
          type="button"
          className="mt-8 inline-flex h-14 min-w-[180px] items-center justify-center rounded-full px-8 text-[17px] font-bold text-[#111] shadow-lg transition-transform hover:scale-[1.03] active:scale-[0.98]"
          style={{ background: accent }}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          onClick={confirm}
          autoFocus
        >
          Got it
        </motion.button>
      </div>
    );
  return (
    <div className="pointer-events-none absolute inset-x-0 top-14 z-20 flex flex-col items-center pt-6 sm:pt-10" aria-live="polite">
      <div className="mb-5 flex gap-2">
        {WORDS.map((w, i) => (
          <motion.span
            key={w}
            className="h-[6px] rounded-full"
            initial={{ width: 18, background: "rgba(255,255,255,0.16)" }}
            animate={{ width: i === step ? 42 : 18, background: i <= step ? (i === 2 ? accent : "#ffffff") : "rgba(255,255,255,0.16)" }}
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
          />
        ))}
      </div>
      <div className="relative h-[clamp(64px,16vw,96px)] w-full">
        <AnimatePresence initial={false}>
          <motion.span
            key={step}
            className="absolute inset-x-0 text-center font-display text-[clamp(56px,15vw,92px)] font-bold leading-none tracking-[-0.06em]"
            style={{ color: step === 2 ? accent : "#fff", textShadow: step === 2 ? `0 0 40px ${accent}88` : undefined }}
            initial={{ y: 26, opacity: 0, scale: 0.86, filter: "blur(6px)" }}
            animate={{ y: 0, opacity: 1, scale: step === 2 ? [0.86, 1.12, 1] : 1, filter: "blur(0px)" }}
            exit={{ y: -22, opacity: 0, scale: 1.08, filter: "blur(6px)" }}
            transition={{ type: "spring", stiffness: 380, damping: 26 }}
          >
            {WORDS[step]}
            {step < 2 ? "" : "!"}
          </motion.span>
        </AnimatePresence>
      </div>
      {modifier && (
        <motion.span
          className="mt-5 rounded-full px-4 py-1.5 text-[16px] font-semibold"
          style={{ color: accent, boxShadow: `inset 0 0 0 1.5px ${accent}`, background: `${accent}1f` }}
          initial={{ opacity: 0, y: 8, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.15, type: "spring", stiffness: 380, damping: 24 }}
        >
          {modifier.name}
        </motion.span>
      )}
      {(modifier?.hint ?? label) && (
        <motion.span className={`mt-4 max-w-[30ch] text-center font-medium ${modifier ? "text-[17px] text-white/80" : "text-[15px] text-white/55"}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>
          {modifier?.hint ?? label}
        </motion.span>
      )}
    </div>
  );
}

/**
 * "3.85 seconds to remember": a big countdown to the hundredth while something must be memorised.
 * Whole seconds in white, hundredths dimmed, updated every frame without re-rendering React.
 */
export function MemoryTimer({ ms, running, label = "seconds to remember", compact = false, className = "" }: { ms: number; running: boolean; label?: string; compact?: boolean; className?: string }) {
  const sec = useRef<HTMLSpanElement>(null);
  const hund = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!running) return;
    const t0 = performance.now();
    let raf = 0;
    const tick = () => {
      const left = Math.max(0, ms - (performance.now() - t0));
      const s = Math.floor(left / 1000);
      const h = Math.floor((left % 1000) / 10);
      if (sec.current) sec.current.textContent = String(s);
      if (hund.current) hund.current.textContent = String(h).padStart(2, "0");
      if (left > 0) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [ms, running]);
  const s0 = Math.floor(ms / 1000), h0 = Math.floor((ms % 1000) / 10);
  const size = compact ? "text-[34px] sm:text-[40px]" : "text-[clamp(52px,13vw,84px)]";
  return (
    <motion.div
      className={compact ? `pointer-events-none flex items-end gap-2 ${className}` : `pointer-events-none absolute right-5 top-14 z-20 flex flex-col items-end sm:right-8 ${className}`}
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: running ? 1 : 0, y: running ? 0 : -6 }}
      transition={{ duration: 0.2 }}
      aria-hidden
    >
      {compact && <span className="mb-1 text-[13px] font-semibold text-white/60">{label}</span>}
      <div className="flex items-baseline font-display font-bold leading-[0.9] tracking-[-0.05em] tnum drop-shadow-[0_2px_18px_rgba(0,0,0,0.35)]">
        <span ref={sec} className={`${size} text-white`}>{s0}</span>
        <span className={`${size} text-white/45`}>.</span>
        <span ref={hund} className={`${size} inline-block w-[1.15em] text-white/45`}>{String(h0).padStart(2, "0")}</span>
      </div>
      {!compact && <span className="mt-1 text-[14px] font-semibold text-white/80 drop-shadow">{label}</span>}
    </motion.div>
  );
}
