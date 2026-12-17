"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { GAME_UI } from "@/games/registry";
import type { GameId } from "@/games/types";

interface WipeApi {
  /** Starts Lock In from an element: black fills the screen from it, then the mode is revealed. */
  enter: (from: Element | null, next?: GameId | null) => void;
  /** Warm up the route and the first game while the pointer is on a trigger. */
  warm: (next?: GameId | null) => void;
  /** The Lock In page calls this once its start view is on screen. */
  revealed: () => void;
}

const Ctx = createContext<WipeApi | null>(null);
export const useLockInWipe = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useLockInWipe outside provider");
  return c;
};

type Stage = { x: number; y: number; r: number; phase: "cover" | "hold" | "reveal" } | null;

/**
 * The signature transition. A black disc grows from the eyes over the whole site; at full
 * cover the route changes underneath, and once the Lock In start view has rendered the black
 * lifts off it. Reduced motion: a short fade instead of the wipe.
 */
export function LockInWipeProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [stage, setStage] = useState<Stage>(null);
  const safety = useRef<number | null>(null);

  const warm = useCallback((next?: GameId | null) => {
    router.prefetch("/lockin");
    if (next) GAME_UI[next].preload();
  }, [router]);

  const enter = useCallback((from: Element | null, next?: GameId | null) => {
    warm(next);
    const b = from?.getBoundingClientRect();
    const x = b ? b.left + b.width / 2 : window.innerWidth / 2;
    const y = b ? b.top + b.height / 2 : window.innerHeight / 2;
    const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) + 4;
    setStage({ x, y, r, phase: "cover" });
  }, [warm]);

  const covered = useCallback(() => {
    setStage((s) => (s && s.phase === "cover" ? { ...s, phase: "hold" } : s));
    router.push("/lockin");
    // Never leave the screen black if the page fails to report back.
    safety.current = window.setTimeout(() => setStage((s) => (s ? { ...s, phase: "reveal" } : s)), 5000);
  }, [router]);

  const revealed = useCallback(() => {
    if (safety.current) window.clearTimeout(safety.current);
    setStage((s) => (s && s.phase === "hold" ? { ...s, phase: "reveal" } : s));
  }, []);

  useEffect(() => () => {
    if (safety.current) window.clearTimeout(safety.current);
  }, []);

  const api = useMemo(() => ({ enter, warm, revealed }), [enter, warm, revealed]);

  return (
    <Ctx.Provider value={api}>
      {children}
      <AnimatePresence>
        {stage && stage.phase !== "reveal" && (
          <motion.div
            key="lockin-wipe"
            aria-hidden
            className="pointer-events-auto fixed inset-0 z-[200]"
            style={{ background: "var(--lock-bg)" }}
            initial={reduce ? { opacity: 0 } : { clipPath: `circle(0px at ${stage.x}px ${stage.y}px)` }}
            animate={reduce ? { opacity: 1 } : { clipPath: `circle(${stage.r}px at ${stage.x}px ${stage.y}px)` }}
            exit={{ opacity: 0, transition: { duration: reduce ? 0.2 : 0.28, ease: "easeOut" } }}
            transition={reduce ? { duration: 0.15 } : { duration: 0.52, ease: [0.76, 0, 0.24, 1] }}
            onAnimationComplete={() => stage.phase === "cover" && covered()}
          />
        )}
      </AnimatePresence>
    </Ctx.Provider>
  );
}
