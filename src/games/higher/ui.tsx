"use client";

import { Flag } from "@/components/geo/Flag";
import { motion } from "motion/react";
import { useState } from "react";
import { ItemImage } from "@/components/knowledge/ItemImage";
import { Question } from "@/components/knowledge/Question";
import { SubmitButton } from "@/components/shell/Paused";
import { Slider } from "@/components/ui/Slider";
import { formatValue } from "@/lib/format";
import { t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import type { HigherAnswer, HigherChallenge, HigherDetail } from "./core";

const factorAt = (max: number, p: number) => Math.round(max ** p * 100) / 100;
const fmtFactor = (f: number) => (f >= 10 ? `${Math.round(f)}×` : `${f.toFixed(f < 2 ? 2 : 1)}×`);

function Card({ name, image, cc, selected, onClick, accent, i, children }: { name: string; image?: HigherChallenge["cards"][number]["image"]; cc?: string; selected: boolean | null; onClick?: () => void; accent: string; i: number; children?: React.ReactNode }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className="relative flex h-[clamp(100px,15vh,150px)] w-full shrink-0 flex-col sm:w-auto sm:flex-1 justify-end overflow-hidden rounded-[24px] p-4 text-left"
      style={{ background: `linear-gradient(160deg, ${i ? "#26262a" : "#1f1f23"}, #151517)` }}
      initial={{ opacity: 0, y: 16, rotate: i ? 1.2 : -1.2 }}
      animate={{
        opacity: 1,
        y: 0,
        rotate: 0,
        scale: selected ? 1.02 : selected === false ? 0.97 : 1,
        boxShadow: selected ? `0 0 0 3px ${accent}, 0 20px 50px -20px ${accent}` : "0 0 0 1px rgba(255,255,255,0.08)",
      }}
      transition={{ type: "spring", stiffness: 320, damping: 24, delay: i * 0.06 }}
      whileTap={onClick ? { scale: 0.97 } : undefined}
      aria-pressed={!!selected}
    >
      {image && <ItemImage image={image} className="absolute inset-0" rounded={24} zoomable tapToZoom={false} />}
      {!image && cc && (
        <span className="pointer-events-none absolute left-4 top-4" aria-hidden>
          <Flag cc={cc} size={44} rounded={7} />
        </span>
      )}
      <span className="relative font-display text-[clamp(20px,5vw,28px)] font-bold leading-[1.05] tracking-[-0.03em] drop-shadow">{name}</span>
      {children}
    </motion.button>
  );
}

export function Play({ challenge: c, accent, onSubmit, busy }: PlayProps<HigherChallenge, HigherAnswer>) {
  const [pick, setPick] = useState<0 | 1 | null>(null);
  const [p, setP] = useState(0.3);
  const factor = factorAt(c.maxFactor, p);
  return (
    <div className="absolute inset-0 flex flex-col px-6 pb-6 pt-16 game-surface sm:px-10 sm:pb-8">
      <Question kicker={c.title} text={c.property} accent={accent} />
      {/* Cards only as tall as they need to be; cards and slider sit together in the free space. */}
      <div className="flex min-h-0 flex-1 flex-col justify-center py-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        {c.cards.map((card, i) => (
          <Card key={i} i={i} name={card.name} image={card.image} cc={card.cc} accent={accent} selected={pick === null ? null : pick === i} onClick={() => setPick(i as 0 | 1)} />
        ))}
      </div>
      <motion.div className="mt-6" initial={false} animate={{ opacity: pick === null ? 0.25 : 1 }} style={{ pointerEvents: pick === null ? "none" : "auto" }}>
        <div className="mb-1 flex items-baseline justify-between text-[14px] text-white/55">
          <span>{pick === null ? "Pick a card first" : <>How many times higher is <b className="text-white">{c.cards[pick]?.name}</b>?</>}</span>
          <span className="font-display text-[28px] font-bold tracking-[-0.03em] text-white tnum">{fmtFactor(factor)}</span>
        </div>
        <div className="flex items-center gap-4">
          <Slider value={p} onChange={setP} label="How many times higher" valueText={fmtFactor(factor)} track={`linear-gradient(90deg, ${accent}33, ${accent})`} thickness={10} knob={32} />
          <SubmitButton onClick={() => pick !== null && onSubmit({ pick, factor: Math.max(1, factor) })} disabled={busy || pick === null} label={t.play.submit} className="!h-16 !w-16 shrink-0" />
        </div>
      </motion.div>
      </div>
    </div>
  );
}

export function Result({ outcome, accent }: ResultProps<HigherChallenge, HigherAnswer, HigherDetail>) {
  const c = outcome.challenge;
  const values = c.answer!.values;
  const max = Math.max(...values);
  const hi = values[0] >= values[1] ? 0 : 1;
  const picks = outcome.community?.buckets;
  const total = picks ? (picks["pick:0"] ?? 0) + (picks["pick:1"] ?? 0) : 0;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[15px] text-white/70">{c.property}</p>
      <div className="flex h-[180px] items-end gap-4">
        {c.cards.map((card, i) => (
          <div key={i} className="flex h-full flex-1 flex-col justify-end">
            <motion.div className="mb-2 font-display text-[20px] font-bold leading-none tracking-[-0.02em] tnum" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 + i * 0.15 }}>
              {formatValue(values[i] as number, c.unit)}
            </motion.div>
            <motion.div
              className="rounded-t-[14px]"
              style={{ background: i === hi ? accent : "rgba(255,255,255,0.28)", height: `${Math.max(3, (100 * (values[i] as number)) / max)}%`, transformOrigin: "bottom", outline: outcome.answer.pick === i ? "3px solid white" : undefined, outlineOffset: 3 }}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ delay: 0.2 + i * 0.15, type: "spring", stiffness: 140, damping: 20 }}
            />
            <div className="mt-2 text-[14px] font-semibold leading-tight">
              {card.cc && <Flag cc={card.cc} size={15} rounded={3} shadow={false} className="mr-1.5 align-[-2px]" />}
              {card.name}
              {outcome.answer.pick === i && <span className="block text-[12px] font-medium text-white/50">your pick</span>}
            </div>
            {total > 0 && <div className="text-[12px] text-white/45">{Math.round((100 * (picks![`pick:${i}`] ?? 0)) / total)}% picked this</div>}
          </div>
        ))}
      </div>
      <p className="text-[14px] text-white/60">
        {c.cards[hi]?.name} is <b className="text-white">{fmtFactor(outcome.detail.actualFactor)}</b> higher. You said {fmtFactor(outcome.answer.factor)}
        {outcome.detail.correct ? "." : ", for the other one."}
      </p>
    </div>
  );
}

export function Mini({ outcome, accent }: ResultProps<HigherChallenge, HigherAnswer, HigherDetail>) {
  const v = outcome.challenge.answer!.values;
  const m = Math.max(...v);
  return (
    <div className="absolute inset-3 flex items-end gap-2">
      {v.map((x, i) => (
        <div key={i} className="flex-1 rounded-t-md" style={{ height: `${(100 * x) / m}%`, background: x === m ? accent : "rgba(255,255,255,.3)" }} />
      ))}
    </div>
  );
}
