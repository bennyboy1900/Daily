"use client";

import { motion } from "motion/react";

export interface Stat {
  label: string;
  value: React.ReactNode;
  color?: string;
}

/** Compact labelled numbers under result visualisations. */
export function StatRow({ stats, delay = 0.35 }: { stats: Stat[]; delay?: number }) {
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
      {stats.map((s, i) => (
        <motion.div key={s.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: delay + i * 0.06, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
          <div className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-white/45">
            {s.color && <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />}
            {s.label}
          </div>
          <div className="mt-1 font-display text-[24px] font-bold leading-none tracking-[-0.03em] tnum sm:text-[28px]">{s.value}</div>
        </motion.div>
      ))}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] font-medium text-white/55">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: i.dashed ? "transparent" : i.color, outline: i.dashed ? `1.5px dashed ${i.color}` : undefined, outlineOffset: -1.5 }} />
          {i.label}
        </span>
      ))}
    </div>
  );
}
