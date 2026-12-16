"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { GetReady, Paused, SubmitButton } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { Slider } from "@/components/ui/Slider";
import { hsvCss, oklabCss, type HSV } from "@/lib/color";
import { useMemorySequence } from "@/lib/hooks/useMemorySequence";
import { t, gameCopy } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import type { ColorAnswer, ColorChallenge, ColorDetail } from "./core";

const hueStops = (s: number, v: number) =>
  `linear-gradient(to top, ${Array.from({ length: 13 }, (_, i) => hsvCss({ h: i * 30, s, v })).join(",")})`;

export function Play({ challenge, onSubmit, busy }: PlayProps<ColorChallenge, ColorAnswer>) {
  const { phase, restart } = useMemorySequence({ showMs: challenge.showMs, readyMs: 700, gapMs: 350 });
  const [hsv, setHsv] = useState<HSV>(challenge.start);
  const current = hsvCss(hsv);
  const showing = phase === "show";
  const input = phase === "input";

  return (
    <div className="absolute inset-0 game-surface">
      {/* Target color */}
      <motion.div className="absolute inset-0" style={{ background: hsvCss(challenge.target) }} initial={false} animate={{ opacity: showing ? 1 : 0 }} transition={{ duration: showing ? 0.18 : 0.3 }} />
      {showing && (
        <motion.span initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="absolute inset-x-0 bottom-10 text-center text-[15px] font-semibold text-black/45 mix-blend-luminosity">
          {gameCopy.color.prompt}
        </motion.span>
      )}
      {phase === "ready" && <GetReady accent="#fff" text={gameCopy.color.prompt} />}
      {phase === "paused" && <Paused onResume={restart} />}

      {/* Reconstruction */}
      <motion.div className="absolute inset-0 flex" initial={{ opacity: 0 }} animate={{ opacity: input ? 1 : 0 }} transition={{ duration: 0.35 }} style={{ pointerEvents: input ? "auto" : "none" }}>
        <div className="flex h-full">
          <Slider
            orientation="vertical" label="Hue" value={hsv.h / 360} onChange={(v) => setHsv((c) => ({ ...c, h: v * 359.99 }))}
            track={hueStops(hsv.s, hsv.v)} fill knob={40} hitSlop={0} rounded={false} className="h-full w-[54px] sm:w-[68px]" style={{ width: undefined }}
          />
          <Slider
            orientation="vertical" label="Saturation" value={hsv.s} onChange={(v) => setHsv((c) => ({ ...c, s: v }))}
            track={`linear-gradient(to top, ${hsvCss({ ...hsv, s: 0 })}, ${hsvCss({ ...hsv, s: 1 })})`} fill knob={40} hitSlop={0} rounded={false} className="h-full w-[54px] sm:w-[68px]" style={{ width: undefined }}
          />
          <Slider
            orientation="vertical" label="Brightness" value={hsv.v} onChange={(v) => setHsv((c) => ({ ...c, v }))}
            track={`linear-gradient(to top, #000, ${hsvCss({ ...hsv, v: 1 })})`} fill knob={40} hitSlop={0} rounded={false} className="h-full w-[54px] sm:w-[68px]" style={{ width: undefined }}
          />
        </div>
        <div className="relative flex-1" style={{ background: current }}>
          <div className="absolute bottom-6 right-6" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
            <SubmitButton onClick={() => onSubmit(hsv)} disabled={busy || !input} label={t.play.submit} />
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export function Result({ outcome }: ResultProps<ColorChallenge, ColorAnswer, ColorDetail>) {
  const avg = outcome.community?.avg;
  const swatches = [
    { label: "original", color: hsvCss(outcome.challenge.target) },
    { label: t.play.you, color: hsvCss(outcome.answer) },
    ...(avg ? [{ label: t.play.average, color: oklabCss({ L: avg.L ?? 0, a: avg.a ?? 0, b: avg.b ?? 0 }) }] : []),
  ];
  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex min-h-[180px] flex-1 overflow-hidden rounded-[22px]">
        {swatches.map((s, i) => (
          <motion.div
            key={s.label}
            className="relative flex-1"
            style={{ background: s.color }}
            initial={{ flexGrow: i === 0 ? 1 : 0.0001 }}
            animate={{ flexGrow: 1 }}
            transition={{ delay: 0.25 + i * 0.22, type: "spring", stiffness: 120, damping: 20 }}
          >
            <span className="absolute bottom-3 left-3 rounded-full bg-black/30 px-2.5 py-1 text-[12px] font-semibold text-white backdrop-blur">{s.label}</span>
          </motion.div>
        ))}
      </div>
      <StatRow stats={[{ label: "difference", value: outcome.detail.dE < 2 ? "tiny" : outcome.detail.dE < 6 ? "subtle" : outcome.detail.dE < 14 ? "noticeable" : "big" }]} />
    </div>
  );
}

export function Mini({ outcome }: ResultProps<ColorChallenge, ColorAnswer, ColorDetail>) {
  return (
    <div className="flex h-full w-full">
      <span className="flex-1" style={{ background: hsvCss(outcome.challenge.target) }} />
      <span className="flex-1" style={{ background: hsvCss(outcome.answer) }} />
    </div>
  );
}
