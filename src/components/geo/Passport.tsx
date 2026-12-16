"use client";

import { geoAzimuthalEqualArea, geoCentroid, geoPath } from "d3-geo";
import { motion, useReducedMotion } from "motion/react";
import type { RoundOutcome } from "@/lib/api-types";
import { formatDateShort } from "@/lib/daily";
import { KIND_LABEL, type CountryChallenge } from "@/games/country/types";
import { Flag } from "./Flag";
import { useShape } from "./useShape";

/** Short words that fit in a stamp. */
const STAMP: Record<string, string> = { pin: "find", capital: "capital", population: "people", neighbours: "borders", area: "size", trend: "trend", slice: "slice" };
const tone = (s: number) => (s >= 9 ? "#4ade80" : s >= 7 ? "#facc15" : s >= 4 ? "#fb923c" : "#f87171");
/** A stamp's tilt from its index: an integer hash, so server and client agree. */
const tilt = (i: number) => (((i * 7919 + 13) % 17) - 8) * 1.1;

/** The day's country as the page's motif: its own outline, centred and equal-area. */
function Motif({ cc, accent }: { cc: string; accent: string }) {
  const shape = useShape(cc);
  const W = 320, H = 150;
  if (!shape) return <div style={{ height: H }} />;
  const c = geoCentroid(shape);
  const proj = geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).fitExtent([[10, 8], [W - 10, H - 8]], shape);
  const d = geoPath(proj)(shape) ?? "";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto block h-[150px] w-full max-w-[360px]" aria-hidden>
      <motion.path d={d} fill={`${accent}2e`} stroke={accent} strokeWidth={1.4} strokeLinejoin="round" initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ duration: 1.1, ease: "easeInOut" }} />
    </svg>
  );
}

/**
 * The country game's final: a passport page with the country as its motif and one stamp
 * per round. A stamp opens that round's reveal (the recap below the page).
 */
export function Passport({ outcomes, date, accent, open, onOpen }: { outcomes: RoundOutcome[]; date: string; accent: string; open: number | null; onOpen: (i: number | null) => void }) {
  const reduce = useReducedMotion();
  const first = outcomes[0]?.challenge as CountryChallenge | undefined;
  if (!first) return null;
  return (
    <motion.div
      className="relative overflow-hidden rounded-[24px] p-5"
      style={{ background: "linear-gradient(160deg, #1f2a3a, #141b26)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.08)" }}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4 }}
    >
      <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.16em] text-white/40">
        <span>passport</span>
        <span>{formatDateShort(date)}</span>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <Flag cc={first.country.cc} size={36} rounded={5} />
        <div className="font-display text-[24px] font-bold leading-none tracking-[-0.03em]">{first.country.name}</div>
      </div>
      <div className="mt-2">
        <Motif cc={first.country.cc} accent={accent} />
      </div>
      <div className="mt-3 grid grid-cols-5 gap-2">
        {outcomes.slice(0, 5).map((o, i) => {
          const kind = (o.challenge as CountryChallenge).kind;
          const on = open === i;
          const col = tone(o.score);
          return (
            <motion.button
              key={i}
              type="button"
              onClick={() => onOpen(on ? null : i)}
              aria-expanded={on}
              aria-label={`Round ${i + 1}, ${KIND_LABEL[kind]}: ${o.score.toFixed(2)} points. Show details`}
              className="grid aspect-square place-items-center rounded-full text-center outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              style={{ border: `2.5px ${on ? "solid" : "dashed"} ${col}`, color: col, background: on ? `${col}1f` : "transparent" }}
              initial={reduce ? { opacity: 1, rotate: tilt(i) } : { opacity: 0, scale: 1.9, rotate: tilt(i) - 20 }}
              animate={{ opacity: 1, scale: 1, rotate: tilt(i) }}
              transition={{ delay: 0.9 + i * 0.12, type: "spring", stiffness: 420, damping: 20 }}
            >
              <span className="leading-none">
                <span className="block font-display text-[clamp(15px,4.4vw,20px)] font-bold tnum">{o.score.toFixed(1)}</span>
                <span className="mt-0.5 block text-[clamp(8px,2.2vw,10px)] font-bold uppercase tracking-[0.04em] opacity-80">{STAMP[kind] ?? kind}</span>
              </span>
            </motion.button>
          );
        })}
      </div>
    </motion.div>
  );
}
