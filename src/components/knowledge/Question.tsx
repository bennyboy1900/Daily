"use client";

import { motion } from "motion/react";

/** Question block used at the top of knowledge rounds. */
export function Question({ kicker, text, accent, size = "md" }: { kicker?: string; text: string; accent: string; size?: "sm" | "md" | "lg" }) {
  const fs = size === "lg" ? "text-[clamp(22px,5.6vw,30px)]" : size === "sm" ? "text-[17px] sm:text-[19px]" : "text-[19px] sm:text-[23px]";
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}>
      {kicker && (
        <div className="mb-1.5 text-[12px] font-semibold uppercase tracking-[0.08em]" style={{ color: accent }}>
          {kicker}
        </div>
      )}
      <h2 className={`font-display font-semibold leading-[1.18] tracking-[-0.02em] text-white ${fs}`}>{text}</h2>
    </motion.div>
  );
}
