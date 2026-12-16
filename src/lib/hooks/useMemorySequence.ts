"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type SeqPhase = "ready" | "show" | "gap" | "input" | "paused";

/**
 * ready → show (target visible) → gap → input.
 * If the tab is hidden before input opens, the sequence pauses and restarts from "ready",
 * so nobody loses a round to a notification.
 */
export function useMemorySequence({ showMs, readyMs = 800, gapMs = 0 }: { showMs: number; readyMs?: number; gapMs?: number }) {
  const [phase, setPhase] = useState<SeqPhase>("ready");
  const [runId, setRunId] = useState(0);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  useEffect(() => {
    if (phase === "paused") return;
    if (phase === "input") return;
    const timers: number[] = [];
    setPhase("ready");
    timers.push(window.setTimeout(() => setPhase("show"), readyMs));
    timers.push(window.setTimeout(() => setPhase(gapMs ? "gap" : "input"), readyMs + showMs));
    if (gapMs) timers.push(window.setTimeout(() => setPhase("input"), readyMs + showMs + gapMs));
    const onVis = () => {
      if (document.visibilityState === "hidden" && phaseRef.current !== "input") {
        timers.forEach(clearTimeout);
        setPhase("paused");
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      timers.forEach(clearTimeout);
      document.removeEventListener("visibilitychange", onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId, showMs, readyMs, gapMs]);

  const restart = useCallback(() => {
    setPhase("ready");
    setRunId((r) => r + 1);
  }, []);

  return { phase, restart };
}
