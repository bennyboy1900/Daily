"use client";

import { motion } from "motion/react";
import { formatNumber } from "@/lib/format";
import type { WhereChallenge, WhereDetail } from "./core";

/** "428 km", "12,040 km"; under 1 km reads as a bullseye. */
export const kmText = (km: number) => (km < 1 ? "< 1 km" : `${formatNumber(Math.round(km))} km`);

/** Totals under the recap: how far off in all, the closest guess and the best round. */
export function Stats({ outcomes }: { outcomes: { score: number; forfeit?: boolean; challenge: unknown; detail: unknown }[] }) {
  const rows = outcomes.filter((o) => !o.forfeit).map((o) => ({ score: o.score, km: (o.detail as WhereDetail).km, label: (o.challenge as WhereChallenge).label }));
  if (rows.length === 0) return null;
  const total = rows.reduce((a, r) => a + r.km, 0);
  const closest = rows.reduce((a, r) => (r.km < a.km ? r : a));
  const best = rows.reduce((a, r) => (r.score > a.score ? r : a));
  const tiles = [
    { label: "total distance", value: kmText(total) },
    { label: "closest", value: kmText(closest.km), sub: closest.label },
    { label: "best guess", value: `${best.score.toFixed(1)}/10`, sub: best.label },
  ];
  return (
    <div className="mt-3 grid grid-cols-3 gap-2">
      {tiles.map((s, i) => (
        <motion.div key={s.label} className="min-w-0 rounded-2xl bg-white/[0.06] px-3 py-2.5" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 + i * 0.07 }}>
          <div className="truncate text-[11px] font-semibold uppercase tracking-[0.06em] text-white/45">{s.label}</div>
          <div className="mt-1 truncate font-display text-[19px] font-bold leading-none tracking-[-0.03em] tnum">{s.value}</div>
          {s.sub && <div className="mt-1 truncate text-[11.5px] text-white/45">{s.sub}</div>}
        </motion.div>
      ))}
    </div>
  );
}
