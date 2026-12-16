"use client";

import { useEffect, useRef } from "react";

/** Calls `fn(elapsedMs, dtMs)` every animation frame while `active`. Cleans up automatically. */
export function useRaf(fn: (t: number, dt: number) => void, active = true) {
  const cb = useRef(fn);
  cb.current = fn;
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const start = performance.now();
    let last = start;
    const loop = (now: number) => {
      cb.current(now - start, now - last);
      last = now;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [active]);
}
