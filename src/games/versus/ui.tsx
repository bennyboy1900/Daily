"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { Flag } from "@/components/geo/Flag";
import { Aurora, DriftingOutline } from "@/components/geo/GeoBackdrop";
import { fmtRatio } from "@/components/geo/outline";
import { Question } from "@/components/knowledge/Question";
import { SubmitButton } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { Slider } from "@/components/ui/Slider";
import { formatValue } from "@/lib/format";
import { t } from "@/i18n";
import type { CountryCard } from "../geo/common";
import type { PlayProps, ResultProps } from "../ui-types";
import type { VersusAnswer, VersusChallenge, VersusDetail } from "./core";

/** A beam that tips towards the side the slider favours. */
function Beam({ lr, max, accent, a, b, marks }: { lr: number; max: number; accent: string; a: CountryCard; b: CountryCard; marks?: { lr: number; color: string }[] }) {
  const tilt = (x: number) => (-x / Math.log(max)) * 14;
  const side = (c: CountryCard, heavy: boolean, i: number) => (
    <div className="flex w-[42%] flex-col items-center gap-2">
      <motion.div initial={{ opacity: 0, scale: 0.4, rotate: i ? 12 : -12 }} animate={{ opacity: 1, scale: heavy ? 1.08 : 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.1 + i * 0.12 }}>
        <Flag cc={c.cc} size={46} />
      </motion.div>
      <div className={`text-center font-display text-[17px] font-bold leading-tight sm:text-[19px] ${heavy ? "" : "text-white/70"}`}>{c.name}</div>
    </div>
  );
  return (
    <div className="flex w-full flex-col items-center">
      <div className="flex w-full items-start justify-between">{side(a, lr > 0, 0)}{side(b, lr < 0, 1)}</div>
      <div className="relative mt-5 h-16 w-full">
        <motion.div className="absolute left-[6%] right-[6%] top-4 h-[6px] origin-center rounded-full" style={{ background: `linear-gradient(90deg, ${lr > 0 ? accent : "rgba(255,255,255,0.4)"}, ${lr < 0 ? accent : "rgba(255,255,255,0.4)"})` }} animate={{ rotate: tilt(lr) }} transition={{ type: "spring", stiffness: 220, damping: 22 }} />
        {marks?.map((m, i) => (
          <motion.div key={i} className="absolute left-[6%] right-[6%] top-4 h-[3px] origin-center rounded-full opacity-80" style={{ background: m.color }} initial={{ rotate: 0 }} animate={{ rotate: tilt(m.lr) }} transition={{ delay: 0.3, type: "spring", stiffness: 120, damping: 18 }} />
        ))}
        <div className="absolute left-1/2 top-5 h-0 w-0 -translate-x-1/2 border-x-[12px] border-b-[22px] border-x-transparent border-b-white/30" />
        <motion.div className="absolute left-1/2 top-[2px] h-7 w-7 -translate-x-1/2 rounded-full" style={{ background: accent, boxShadow: `0 0 18px ${accent}` }} animate={{ left: `${50 - 40 * Math.max(-1, Math.min(1, lr / Math.log(max)))}%`, y: 10 * Math.abs(Math.max(-1, Math.min(1, lr / Math.log(max)))), scale: [1, 1.15, 1] }} transition={{ left: { type: "spring", stiffness: 200, damping: 20 }, y: { type: "spring", stiffness: 200, damping: 20 }, scale: { duration: 2.4, repeat: Infinity } }} />
      </div>
    </div>
  );
}

/** Both countries' outlines, big and faint, one behind each half of the page. The favoured side glows. */
function Halves({ a, b, lr, max, accent }: { a: CountryCard; b: CountryCard; lr: number; max: number; accent: string }) {
  const reduce = useReducedMotion();
  const t = Math.max(-1, Math.min(1, lr / Math.log(max)));
  const half = (c: CountryCard, side: "l" | "r", w: number) => (
    <motion.div
      className="absolute top-[8%] h-[84%] w-[78%]"
      style={side === "l" ? { left: "-22%" } : { right: "-22%" }}
      initial={reduce ? false : { opacity: 0, x: side === "l" ? -40 : 40 }}
      animate={{ opacity: 0.55 + 0.45 * w, x: 0, scale: 0.94 + 0.1 * w }}
      transition={{ type: "spring", stiffness: 120, damping: 20 }}
    >
      <DriftingOutline cc={c.cc} accent={w > 0.5 ? accent : "#ffffff"} w={300} h={380} fill={0.07 + 0.08 * w} stroke={0.18 + 0.25 * w} delay={side === "l" ? 0 : 0.25} drift={side === "l" ? 1 : -1} className="h-full w-full" />
    </motion.div>
  );
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <Aurora accent={accent} />
      {half(a, "l", (1 + t) / 2)}
      {half(b, "r", (1 - t) / 2)}
      <div className="absolute inset-y-[12%] left-1/2 w-px bg-gradient-to-b from-transparent via-white/15 to-transparent" />
    </div>
  );
}

function verdict(lr: number, a: CountryCard, b: CountryCard) {
  const r = Math.exp(Math.abs(lr));
  if (r < 1.02) return "about equal";
  return `${lr > 0 ? a.name : b.name}: ${fmtRatio(r)}`;
}

export function Play({ challenge: c, accent, onSubmit, busy }: PlayProps<VersusChallenge, VersusAnswer>) {
  const m = Math.log(c.maxRatio);
  const [v, setV] = useState(0.5);
  // Left end: a is maxRatio times higher; right end: b is.
  const lr = (0.5 - v) * 2 * m;
  return (
    <div className="absolute inset-0 isolate flex flex-col px-5 pb-6 pt-16 game-surface sm:px-10 sm:pb-8">
      <Halves a={c.a} b={c.b} lr={lr} max={c.maxRatio} accent={accent} />
      <Question kicker={c.year ? `${c.year}` : undefined} text={`${c.label}: which is higher, and how many times?`} accent={accent} />
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <Beam lr={lr} max={c.maxRatio} accent={accent} a={c.a} b={c.b} />
      </div>
      <div className="mb-1 text-center font-display text-[22px] font-bold tnum">{verdict(lr, c.a, c.b)}</div>
      <Slider value={v} onChange={setV} label="Balance" valueText={verdict(lr, c.a, c.b)} track={`linear-gradient(90deg, ${accent}, rgba(255,255,255,0.12) 50%, ${accent})`} thickness={12} knob={34} />
      <div className="mt-1 flex justify-between text-[12px] font-semibold text-white/40"><span>{fmtRatio(c.maxRatio)} {c.a.name}</span><span>equal</span><span>{fmtRatio(c.maxRatio)} {c.b.name}</span></div>
      <div className="mt-3 flex justify-end">
        <SubmitButton onClick={() => onSubmit({ lr })} disabled={busy} label={t.play.submit} className="!h-16 !w-16" />
      </div>
    </div>
  );
}

export function Result({ outcome, accent }: ResultProps<VersusChallenge, VersusAnswer, VersusDetail>) {
  const c = outcome.challenge;
  const d = outcome.detail;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[14px] font-semibold uppercase tracking-[0.06em] text-white/45">{c.label}{c.year ? ` · ${c.year}` : ""}</p>
      <Beam lr={d.lr} max={c.maxRatio} accent="#fff" a={c.a} b={c.b} marks={[{ lr: outcome.answer.lr, color: accent }]} />
      <div className="grid grid-cols-2 gap-3 text-center">
        <div><div className="font-display text-[20px] font-bold tnum">{formatValue(d.va, c.unit)}</div><div className="text-[12px] text-white/45">{c.a.name}</div></div>
        <div><div className="font-display text-[20px] font-bold tnum">{formatValue(d.vb, c.unit)}</div><div className="text-[12px] text-white/45">{c.b.name}</div></div>
      </div>
      <StatRow stats={[{ label: "actual", value: verdict(d.lr, c.a, c.b).split(": ")[1] ?? "=", color: "#fff" }, { label: "your guess", value: verdict(outcome.answer.lr, c.a, c.b).split(": ")[1] ?? "=", color: accent }, { label: "side", value: d.rightSide ? "✓" : "✗" }]} />
    </div>
  );
}

export function Mini({ outcome }: ResultProps<VersusChallenge, VersusAnswer, VersusDetail>) {
  const c = outcome.challenge;
  return (
    <div className="absolute inset-0 flex items-center justify-center gap-2">
      <Flag cc={c.a.cc} size={22} /><span className="text-[11px] font-bold text-white/50">vs</span><Flag cc={c.b.cc} size={22} />
    </div>
  );
}
