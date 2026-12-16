"use client";

import { useLayoutEffect, useRef, useState } from "react";

/**
 * Largest square that fits the element's box. Grids sized with this stay
 * square on every screen (CSS aspect-ratio loses against stretched grid rows).
 */
export function useSquare<T extends HTMLElement = HTMLDivElement>(max = Infinity) {
  const ref = useRef<T>(null);
  const [size, setSize] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setSize(Math.floor(Math.max(0, Math.min(r.width, r.height, max))));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [max]);
  return [ref, size] as const;
}
