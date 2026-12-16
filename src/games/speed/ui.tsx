"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { GetReady, Paused, SubmitButton } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { Histogram } from "@/components/ui/Histogram";
import { Slider } from "@/components/ui/Slider";
import { useMemorySequence } from "@/lib/hooks/useMemorySequence";
import { useRaf } from "@/lib/hooks/useRaf";
import { gameCopy, t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import { ratioHistogram } from "../dots/ui";
import { FIELD, pathPosition, SPEED_MAX, SPEED_MIN, type SpeedAnswer, type SpeedChallenge, type SpeedDetail } from "./core";

const toSpeed = (v: number) => Math.exp(Math.log(SPEED_MIN) + v * (Math.log(SPEED_MAX) - Math.log(SPEED_MIN)));

/** A ball on the logical 1000×1000 field. Moves by integrating speed, so speed changes never jump. */
function Ball({ c, speedRef, color, running }: { c: SpeedChallenge; speedRef: React.MutableRefObject<number>; color: string; running: boolean }) {
  const el = useRef<HTMLSpanElement>(null);
  const dist = useRef(0);
  useRaf((_t, dt) => {
    dist.current += (speedRef.current * Math.min(dt, 50)) / 1000;
    const p = pathPosition(c.path, c.angle, dist.current, c.size + 10);
    if (el.current) el.current.style.transform = `translate(${(p.x / FIELD) * 100}cqw, ${(p.y / FIELD) * 100}cqh) translate(-50%, -50%)`;
  }, running);
  const size = `${((c.size * 2) / FIELD) * 100}cqw`;
  return <span ref={el} className="absolute left-0 top-0 rounded-full" style={{ width: size, height: size, background: color, boxShadow: `0 0 26px ${color}88`, willChange: "transform" }} />;
}

function Track({ c }: { c: SpeedChallenge }) {
  if (c.path === "horizontal") return <span className="absolute inset-x-[4%] top-1/2 h-px bg-white/10" />;
  if (c.path === "vertical") return <span className="absolute inset-y-[4%] left-1/2 w-px bg-white/10" />;
  return null;
}

export function Play({ challenge, accent, onSubmit, busy }: PlayProps<SpeedChallenge, SpeedAnswer>) {
  const { phase, restart, countdown } = useMemorySequence({ showMs: challenge.showMs, readyMs: 900, gapMs: 450 });
  const [v, setV] = useState(0.5);
  const target = useRef(challenge.speed);
  const mine = useRef(toSpeed(0.5));
  mine.current = toSpeed(v);
  const input = phase === "input";
  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-8">
      <div className="mb-3 h-7 text-[14px] font-semibold text-white/55">{input ? gameCopy.speed.prompt : phase === "show" ? "watch" : " "}</div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center">
        <div className="relative aspect-square h-full max-h-full max-w-full overflow-hidden rounded-[26px] bg-white/[0.035]" style={{ containerType: "size" }}>
          <Track c={challenge} />
          {phase === "show" && <Ball c={challenge} speedRef={target} color={accent} running />}
          {input && <Ball c={challenge} speedRef={mine} color="#f4f4f0" running />}
          {phase === "ready" && <GetReady active={countdown} accent={accent} />}
        </div>
      </div>
      {phase === "paused" && <Paused onResume={restart} />}
      <motion.div className="mt-5 flex items-center gap-4" initial={false} animate={{ opacity: input ? 1 : 0.15 }} style={{ pointerEvents: input ? "auto" : "none" }}>
        <span className="text-[13px] font-semibold text-white/45">slow</span>
        <Slider value={v} onChange={setV} label="Speed" valueText="speed" track="linear-gradient(90deg, rgba(255,255,255,0.12), rgba(255,255,255,0.4))" thickness={12} knob={34} />
        <span className="text-[13px] font-semibold text-white/45">fast</span>
        <SubmitButton onClick={() => onSubmit({ speed: Math.round(mine.current * 10) / 10 })} disabled={!input || busy} label={t.play.submit} className="!h-16 !w-16 shrink-0" />
      </motion.div>
    </div>
  );
}

/** Two balls start together. The gap between them is the error, made visible. */
function Race({ target, mine, accent }: { target: number; mine: number; accent: string }) {
  const [key, setKey] = useState(0);
  const fast = Math.max(target, mine);
  const dur = 2.2;
  useEffect(() => {
    const id = window.setTimeout(() => setKey((k) => k + 1), (dur + 1.4) * 1000);
    return () => window.clearTimeout(id);
  }, [key]);
  return (
    <div className="flex flex-col gap-4 rounded-[22px] bg-white/[0.035] px-5 py-5">
      {[
        { label: "original", s: target, color: "#fff" },
        { label: t.play.you, s: mine, color: accent },
      ].map((l) => (
        <div key={l.label} className="relative">
          <div className="mb-1.5 text-[12px] font-semibold uppercase tracking-wider text-white/45">{l.label}</div>
          <div className="relative h-7">
            <span className="absolute inset-x-0 top-1/2 h-px bg-white/10" />
            <motion.span
              key={key}
              className="absolute top-0 h-7 w-7 rounded-full"
              style={{ background: l.color, boxShadow: `0 0 20px ${l.color}88` }}
              initial={{ left: "0%" }}
              animate={{ left: `calc(${(l.s / fast) * 100}% - ${(l.s / fast) * 28}px)` }}
              transition={{ duration: dur, ease: "linear", delay: 0.3 }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Result({ outcome, accent }: ResultProps<SpeedChallenge, SpeedAnswer, SpeedDetail>) {
  const r = outcome.detail.ratio;
  const pct = Math.round(Math.abs(r - 1) * 100);
  const avgAbs = outcome.community?.avg?.absPct;
  const buckets = outcome.community?.buckets ?? null;
  return (
    <div className="flex h-full flex-col justify-center gap-5">
      <Race target={outcome.challenge.speed} mine={outcome.answer.speed} accent={accent} />
      <StatRow
        stats={[
          { label: "you were", value: pct === 0 ? "exact" : `${pct}% ${r > 1 ? "too fast" : "too slow"}` },
          ...(avgAbs !== undefined ? [{ label: "avg deviation", value: `${Math.round(avgAbs * 100)}%` }] : []),
        ]}
      />
      {buckets && (
        <Histogram
          values={ratioHistogram(buckets)}
          accent="rgba(255,255,255,0.3)"
          markers={[{ at: 14.5, color: "#fff", label: "exact" }, { at: Math.log(r) / Math.log(1.06) + 14.5, color: accent, label: t.play.you }]}
          labels={["slower", "faster"]}
          height={56}
        />
      )}
    </div>
  );
}

export function Mini({ outcome, accent }: ResultProps<SpeedChallenge, SpeedAnswer, SpeedDetail>) {
  const fast = Math.max(outcome.challenge.speed, outcome.answer.speed);
  return (
    <div className="flex h-full w-full flex-col justify-center gap-3 px-3">
      {[{ s: outcome.challenge.speed, c: "#fff" }, { s: outcome.answer.speed, c: accent }].map((l, i) => (
        <div key={i} className="relative h-3">
          <span className="absolute inset-x-0 top-1/2 h-px bg-white/15" />
          <span className="absolute top-0 h-3 w-3 rounded-full" style={{ left: `calc(${(l.s / fast) * 100}% - 12px)`, background: l.c }} />
        </div>
      ))}
    </div>
  );
}
