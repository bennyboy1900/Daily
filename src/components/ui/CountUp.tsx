"use client";

import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

/** Counts a number up with a soft ease. Renders into a span without React re-renders. */
export function CountUp({ value, decimals = 2, duration = 0.9, delay = 0, className = "", from = 0 }: { value: number; decimals?: number; duration?: number; delay?: number; className?: string; from?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce) {
      el.textContent = value.toFixed(decimals);
      return;
    }
    const c = animate(from, value, {
      duration,
      delay,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        el.textContent = v.toFixed(decimals);
      },
    });
    return () => c.stop();
  }, [value, decimals, duration, delay, reduce, from]);
  return (
    <span ref={ref} className={`tnum ${className}`}>
      {from.toFixed(decimals)}
    </span>
  );
}
