"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { Flag } from "@/components/geo/Flag";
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
  const side = (c: CountryCard, heavy: boolean) => (
    <div className="flex w-[42%] flex-col items-center gap-2">
      <Flag cc={c.cc} size={46} />
      <div className={`text-center font-display text-[17px] font-bold leading-tight sm:text-[19px] ${heavy ? "" : "text-white/70"}`}>{c.name}</div>
    </div>
  );
  return (
    <div className="flex w-full flex-col items-center">
      <div className="flex w-full items-start justify-between">{side(a, lr > 0)}{side(b, lr < 0)}</div>
      <div className="relative mt-5 h-16 w-full">
        <motion.div className="absolute left-[6%] right-[6%] top-4 h-[6px] origin-center rounded-full" style={{ background: `linear-gradient(90deg, ${lr > 0 ? accent : "rgba(255,255,255,0.4)"}, ${lr < 0 ? accent : "rgba(255,255,255,0.4)"})` }} animate={{ rotate: tilt(lr) }} transition={{ type: "spring", stiffness: 220, damping: 22 }} />
        {marks?.map((m, i) => (
          <motion.div key={i} className="absolute left-[6%] right-[6%] top-4 h-[3px] origin-center rounded-full opacity-80" style={{ background: m.color }} initial={{ rotate: 0 }} animate={{ rotate: tilt(m.lr) }} transition={{ delay: 0.3, type: "spring", stiffness: 120, damping: 18 }} />
        ))}
        <div className="absolute left-1/2 top-5 h-0 w-0 -translate-x-1/2 border-x-[12px] border-b-[22px] border-x-transparent border-b-white/30" />
      </div>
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
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-10 sm:pb-8">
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
