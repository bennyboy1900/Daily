"use client";

import { geoAzimuthalEqualArea, geoCentroid, geoPath } from "d3-geo";
import { motion, useReducedMotion } from "motion/react";
import type { RoundOutcome } from "@/lib/api-types";
import { formatDateShort } from "@/lib/daily";
import { KIND_LABEL, type CountryChallenge } from "@/games/country/types";
import { Flag } from "./Flag";
import { INKS, Paper, Stamp } from "./stamps";
import { useShape } from "./useShape";

/** Short words that fit in a stamp. */
const STAMP: Record<string, string> = { pin: "find", capital: "capital", population: "people", neighbours: "borders", area: "size", trend: "trend", slice: "slice" };

/** The day's country as a faint printed motif on the page: its own outline, centred and equal-area. */
function Motif({ cc }: { cc: string }) {
  const reduce = useReducedMotion();
  const shape = useShape(cc);
  const W = 320, H = 150;
  if (!shape) return <div style={{ height: H }} />;
  const c = geoCentroid(shape);
  const proj = geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).fitExtent([[10, 8], [W - 10, H - 8]], shape);
  const d = geoPath(proj)(shape) ?? "";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto block h-[150px] w-full max-w-[360px]" aria-hidden>
      <motion.path d={d} fill="#2b4a7a" fillOpacity={0.07} stroke="#2b4a7a" strokeOpacity={0.45} strokeWidth={1} strokeDasharray="2 2.5" strokeLinejoin="round" initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ delay: reduce ? 0 : 0.9, duration: 1.1, ease: "easeInOut" }} />
    </svg>
  );
}

/**
 * The country game's final: a passport page with the country as its motif, the day's entry
 * stamp and one stamp per round. A stamp opens that round's reveal (the recap below the page).
 */
export function Passport({ outcomes, date, open, onOpen }: { outcomes: RoundOutcome[]; date: string; accent: string; open: number | null; onOpen: (i: number | null) => void }) {
  const reduce = useReducedMotion();
  const first = outcomes[0]?.challenge as CountryChallenge | undefined;
  if (!first) return null;
  const total = outcomes.reduce((s, o) => s + o.score, 0);
  return (
    <motion.div className="relative rounded-[18px] shadow-[0_20px_40px_-20px_rgba(0,0,0,0.7)]" style={{ perspective: 1600 }} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.35 }}>
      <div className="overflow-hidden rounded-[18px]">
      <Paper seed={`final-${first.country.cc}`} className="px-5 pb-4 pl-8 pt-4" label="stamps · visas">
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.2em] text-[#2b4a7a]/75">
          <span>passport · entry</span>
          <span className="tnum">{formatDateShort(date)}</span>
        </div>
        <div className="mt-2 flex items-center gap-2.5">
          <Flag cc={first.country.cc} size={30} rounded={3} />
          <div className="font-display text-[24px] font-bold leading-none tracking-[-0.02em] text-[#1b2c44]">{first.country.name}</div>
        </div>
        <div className="relative">
          <Motif cc={first.country.cc} />
          <motion.div className="absolute -top-3 right-0 w-[42%] max-w-[170px]" initial={reduce ? false : { opacity: 0, scale: 1.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.35, type: "spring", stiffness: 520, damping: 20 }}>
            <Stamp title={first.country.name} score={total.toFixed(1)} outOf="50" sub={formatDateShort(date)} seed={`${first.country.cc}${date}`} shape="round" size={200} className="h-auto w-full" />
          </motion.div>
        </div>
        <div className="mt-1 grid grid-cols-5 gap-1.5">
          {outcomes.slice(0, 5).map((o, i) => {
            const kind = (o.challenge as CountryChallenge).kind;
            const on = open === i;
            return (
              <motion.button
                key={i}
                type="button"
                onClick={() => onOpen(on ? null : i)}
                aria-expanded={on}
                aria-label={`Round ${i + 1}, ${KIND_LABEL[kind]}: ${o.score.toFixed(2)} points. Show details`}
                className="relative grid aspect-square place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#1d3f8f]/60"
                style={{ background: on ? "rgba(29,63,143,0.1)" : "transparent" }}
                initial={reduce ? { opacity: 1 } : { opacity: 0, scale: 1.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 1.6 + i * 0.12, type: "spring", stiffness: 520, damping: 20 }}
              >
                <Stamp title={STAMP[kind] ?? kind} score={o.score.toFixed(1)} outOf="10" sub={`round ${i + 1}`} seed={`${first.country.cc}${date}${i}`} shape="round" compact ink={INKS[i % INKS.length]} size={200} className="h-auto w-full" />
              </motion.button>
            );
          })}
        </div>
      </Paper>
      </div>
      {/* The cover swings open on its spine, then the stamps come down. */}
      {!reduce && (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[18px]"
          style={{ transformOrigin: "left center", background: "radial-gradient(120% 90% at 30% 20%, #7a2236 0%, #5a1626 60%, #45101d 100%)", boxShadow: "inset 8px 0 12px -8px rgba(0,0,0,0.6)" }}
          initial={{ rotateY: 0, opacity: 1 }}
          animate={{ rotateY: -150, opacity: [1, 1, 0] }}
          transition={{ delay: 0.55, duration: 0.9, ease: [0.65, 0.05, 0.36, 1], opacity: { delay: 0.55, duration: 0.9, times: [0, 0.6, 1] } }}
        >
          <div className="grid h-full place-items-center font-display text-[20px] font-bold uppercase tracking-[0.22em]" style={{ color: "#e3c676" }}>passport</div>
        </motion.div>
      )}
    </motion.div>
  );
}
