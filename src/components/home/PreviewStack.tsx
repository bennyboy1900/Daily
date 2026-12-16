"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

/** Slot transforms, front → back. Panels are 220 × 272 at scale 1. */
const SLOTS = [
  { x: 0, y: 34, rotate: -5, scale: 1, z: 3, brightness: 1 },
  { x: 92, y: 4, rotate: 4, scale: 0.95, z: 2, brightness: 0.82 },
  { x: 176, y: -18, rotate: 11, scale: 0.9, z: 1, brightness: 0.64 },
];
const ACTIVE_SLOTS = [
  { x: 6, y: 18, rotate: -2, scale: 1.02, z: 3, brightness: 1 },
  { x: 104, y: -6, rotate: 6, scale: 0.95, z: 2, brightness: 0.8 },
  { x: 196, y: -26, rotate: 13, scale: 0.9, z: 1, brightness: 0.6 },
];

/**
 * Three overlapping mini game panels. Each activation sends the front card to the back
 * and pulls the next one forward with a spring, so the stack visibly "deals" itself.
 */
export function PreviewStack({ panels, shift, active, scale = 1, width = 220, height = 272 }: { panels: ReactNode[]; shift: number; active: boolean; scale?: number; width?: number; height?: number }) {
  const reduce = useReducedMotion();
  const slots = active ? ACTIVE_SLOTS : SLOTS;
  return (
    <div className="relative" style={{ width: (width + 200) * scale, height: height * scale }}>
      {panels.map((p, i) => {
        const slotIndex = (i - (shift % 3) + 3) % 3;
        const s = slots[slotIndex] as (typeof SLOTS)[number];
        return (
          <motion.div
            key={i}
            className="mini"
            style={{ width, height, transformOrigin: "50% 100%", left: 0, top: 0, zIndex: s.z }}
            initial={false}
            animate={{
              x: s.x * scale,
              y: s.y * scale,
              rotate: s.rotate,
              scale: s.scale * scale,
              filter: `brightness(${s.brightness})`,
            }}
            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 210, damping: 24, mass: 0.9 }}
          >
            {p}
          </motion.div>
        );
      })}
    </div>
  );
}
