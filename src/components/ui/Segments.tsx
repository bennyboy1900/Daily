"use client";

import { motion } from "motion/react";

/** Five round-progress segments that fill as rounds complete. */
export function Segments({ done, current, color = "#fff", total = 5 }: { done: number; current: number; color?: string; total?: number }) {
  return (
    <div className="flex items-center gap-1.5" style={{ color }} aria-label={`Round ${Math.min(current + 1, total)} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <div key={i} className="seg" style={{ width: i === current && done <= i ? 28 : 16, transition: "width 300ms var(--ease-out)" }}>
          <motion.i
            initial={false}
            animate={{ scaleX: i < done ? 1 : i === current ? 0.3 : 0, opacity: i < done ? 1 : 0.55 }}
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
          />
        </div>
      ))}
    </div>
  );
}
