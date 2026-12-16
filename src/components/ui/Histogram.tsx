"use client";

import { motion } from "motion/react";

export interface HistMarker {
  /** Position in bucket units (may be fractional). */
  at: number;
  color: string;
  label: string;
  dashed?: boolean;
}

/** Minimal rounded-bar histogram with labelled markers. Bars grow one after another. */
export function Histogram({ values, markers = [], height = 92, accent = "#fff", labels }: { values: number[]; markers?: HistMarker[]; height?: number; accent?: string; labels?: [string, string] }) {
  const max = Math.max(1, ...values);
  const n = values.length;
  return (
    <div className="w-full">
      <div className="relative w-full" style={{ height: height + 22 }}>
        <div className="absolute inset-x-0 bottom-0 flex items-end gap-[3px]" style={{ height }}>
          {values.map((v, i) => (
            <motion.div
              key={i}
              className="flex-1 rounded-[4px]"
              style={{ background: accent, height: `${Math.max(v ? 6 : 2, (v / max) * 100)}%`, transformOrigin: "bottom", opacity: v ? 0.85 : 0.14 }}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ delay: 0.25 + i * 0.018, type: "spring", stiffness: 210, damping: 24 }}
            />
          ))}
        </div>
        {markers.map((m) => {
          const frac = Math.min(n, Math.max(0, m.at)) / n;
          const left = `${frac * 100}%`;
          // Labels stay inside the chart near the edges; the line stays exact.
          const shift = frac < 0.08 ? "-12%" : frac > 0.92 ? "-88%" : "-50%";
          return (
            <motion.div key={m.label} className="pointer-events-none absolute inset-0" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7, duration: 0.35 }}>
              <span className="absolute top-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ left, transform: `translateX(${shift})`, background: m.color, color: "#111" }}>
                {m.label}
              </span>
              <span className="absolute bottom-0 top-[22px] w-0" style={{ left, borderLeft: `2px ${m.dashed ? "dashed" : "solid"} ${m.color}`, transform: "translateX(-1px)" }} />
            </motion.div>
          );
        })}
      </div>
      {labels && (
        <div className="mt-1.5 flex justify-between text-[11px] text-white/40">
          <span>{labels[0]}</span>
          <span>{labels[1]}</span>
        </div>
      )}
    </div>
  );
}
