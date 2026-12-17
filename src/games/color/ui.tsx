"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { MemoryTimer } from "@/components/shell/Countdown";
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
const grad = (a: HSV, b: HSV) => `linear-gradient(in oklab 90deg, ${hsvCss(a)}, ${hsvCss(b)})`;
const NEUTRAL = "#7d7d7d";

/** What is on screen while the target is visible. */
function Target({ c }: { c: ColorChallenge }) {
  const v = c.variant ?? "classic";
  if (v === "gradient" && c.second) return <div className="absolute inset-0" style={{ background: grad(c.target, c.second) }} />;
  if (v === "patch" && c.surround)
    return (
      <div className="absolute inset-0 grid place-items-center" style={{ background: hsvCss(c.surround) }}>
        <motion.div className="aspect-square w-[38%] rounded-[22%]" style={{ background: hsvCss(c.target) }} initial={{ scale: 0.85 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 20 }} />
      </div>
    );
  if (v === "duo" && c.second) {
    const [l, r] = c.side === "left" ? [c.target, c.second] : [c.second, c.target];
    return (
      <div className="absolute inset-0 flex">
        <motion.div className="h-full flex-1" style={{ background: hsvCss(l) }} initial={{ x: "-8%" }} animate={{ x: 0 }} transition={{ type: "spring", stiffness: 200, damping: 24 }} />
        <motion.div className="h-full flex-1" style={{ background: hsvCss(r) }} initial={{ x: "8%" }} animate={{ x: 0 }} transition={{ type: "spring", stiffness: 200, damping: 24 }} />
      </div>
    );
  }
  if (v === "blend" && c.first && c.second) return <BlendPair a={c.first} b={c.second} />;
  return <div className="absolute inset-0" style={{ background: hsvCss(c.target) }} />;
}

/** Blend rounds: the two source colors as two halves with a gap where the mix will go. */
function BlendPair({ a, b, mid }: { a: HSV; b: HSV; mid?: string }) {
  return (
    <div className="absolute inset-0 flex flex-col">
      <motion.div className="flex-1" style={{ background: hsvCss(a) }} layout />
      <motion.div className="relative grid place-items-center overflow-hidden" initial={false} animate={{ flexGrow: mid ? 2.2 : 0.0001, minHeight: mid ? 0 : 4 }} transition={{ type: "spring", stiffness: 160, damping: 24 }} style={{ background: mid ?? "#000", flexBasis: 0 }}>
        {mid && <span className="rounded-full bg-black/30 px-3 py-1 text-[12px] font-semibold text-white backdrop-blur">your mix</span>}
      </motion.div>
      <motion.div className="flex-1" style={{ background: hsvCss(b) }} layout />
    </div>
  );
}

function Sliders({ hsv, set }: { hsv: HSV; set: (f: (c: HSV) => HSV) => void }) {
  const col = "h-full w-[54px] sm:w-[68px]";
  return (
    <div className="flex h-full">
      <Slider orientation="vertical" label="Hue" value={hsv.h / 360} onChange={(v) => set((c) => ({ ...c, h: v * 359.99 }))} track={hueStops(hsv.s, hsv.v)} fill knob={40} hitSlop={0} rounded={false} className={col} style={{ width: undefined }} />
      <Slider orientation="vertical" label="Saturation" value={hsv.s} onChange={(v) => set((c) => ({ ...c, s: v }))} track={`linear-gradient(to top, ${hsvCss({ ...hsv, s: 0 })}, ${hsvCss({ ...hsv, s: 1 })})`} fill knob={40} hitSlop={0} rounded={false} className={col} style={{ width: undefined }} />
      <Slider orientation="vertical" label="Brightness" value={hsv.v} onChange={(v) => set((c) => ({ ...c, v }))} track={`linear-gradient(to top, #000, ${hsvCss({ ...hsv, v: 1 })})`} fill knob={40} hitSlop={0} rounded={false} className={col} style={{ width: undefined }} />
    </div>
  );
}

function Tag({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <span className={`rounded-full bg-black/35 px-3 py-1.5 text-[13px] font-semibold text-white backdrop-blur-md ${className}`}>{children}</span>;
}

const SHOW_LINE: Record<NonNullable<ColorChallenge["variant"]>, string> = {
  classic: gameCopy.color.prompt,
  glimpse: "just a glimpse",
  gradient: "remember both ends",
  patch: "remember the small square",
  duo: "remember both colors",
  blend: "you will mix the color in between",
  lineup: "remember it · then find it",
};

export function Play({ challenge, onSubmit, busy }: PlayProps<ColorChallenge, ColorAnswer>) {
  const c = challenge;
  const variant = c.variant ?? "classic";
  const { phase, restart, countdown } = useMemorySequence({ showMs: c.showMs, readyMs: 700, gapMs: 350 });
  const [hsv, setHsv] = useState<HSV>(c.start);
  const [hsvB, setHsvB] = useState<HSV>(() => ({ ...c.start, h: (c.start.h + 150) % 360 }));
  const [end, setEnd] = useState<0 | 1>(0);
  const [pick, setPick] = useState<number | null>(null);
  const showing = phase === "show";
  const input = phase === "input";
  const editing = variant === "gradient" && end === 1 ? hsvB : hsv;
  const setEditing = variant === "gradient" && end === 1 ? setHsvB : setHsv;

  const submit = () => {
    if (variant === "lineup") return pick !== null && onSubmit({ ...c.options![pick]!, pick });
    onSubmit(variant === "gradient" ? { ...hsv, b: hsvB } : hsv);
  };

  return (
    <div className="absolute inset-0 game-surface">
      <motion.div className="absolute inset-0" initial={false} animate={{ opacity: showing ? 1 : 0 }} transition={{ duration: showing ? 0.18 : 0.3 }}>
        <Target c={c} />
      </motion.div>
      {showing && variant !== "classic" && (
        <div className="pointer-events-none absolute inset-x-0 bottom-8 flex justify-center" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
          <Tag>{SHOW_LINE[variant]}</Tag>
        </div>
      )}
      <MemoryTimer ms={c.showMs} running={showing} />
      {phase === "ready" && <GetReady active={countdown} accent="#fff" text={SHOW_LINE[variant]} />}
      {phase === "paused" && <Paused onResume={restart} />}

      {/* Reconstruction */}
      <motion.div className="absolute inset-0 flex" initial={{ opacity: 0 }} animate={{ opacity: input ? 1 : 0 }} transition={{ duration: 0.35 }} style={{ pointerEvents: input ? "auto" : "none" }}>
        {variant === "lineup" ? (
          <Lineup options={c.options ?? []} pick={pick} setPick={setPick} active={input} />
        ) : (
          <>
            <Sliders hsv={editing} set={setEditing} />
            <div className="relative flex-1 overflow-hidden">
              {variant === "gradient" ? (
                <GradientEditor a={hsv} b={hsvB} end={end} setEnd={setEnd} />
              ) : variant === "patch" ? (
                <div className="absolute inset-0 grid place-items-center" style={{ background: NEUTRAL }}>
                  <div className="aspect-square w-[52%] rounded-[22%] shadow-[0_20px_60px_-20px_rgba(0,0,0,0.6)]" style={{ background: hsvCss(hsv) }} />
                </div>
              ) : variant === "blend" && c.first && c.second ? (
                <BlendPair a={c.first} b={c.second} mid={hsvCss(hsv)} />
              ) : (
                <div className="absolute inset-0" style={{ background: hsvCss(hsv) }} />
              )}
              {variant === "duo" && input && <DuoAsk side={c.side ?? "left"} color={hsvCss(hsv)} />}
            </div>
          </>
        )}
        <div className="absolute bottom-6 right-6" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
          <SubmitButton onClick={submit} disabled={busy || !input || (variant === "lineup" && pick === null)} label={t.play.submit} />
        </div>
      </motion.div>
    </div>
  );
}

/** Two end tabs over your live gradient; the sliders edit the selected end. */
function GradientEditor({ a, b, end, setEnd }: { a: HSV; b: HSV; end: 0 | 1; setEnd: (e: 0 | 1) => void }) {
  return (
    <div className="absolute inset-0" style={{ background: grad(a, b) }}>
      <div className="absolute inset-x-3 top-16 flex justify-between gap-2">
        {([0, 1] as const).map((k) => (
          <button key={k} type="button" onClick={() => setEnd(k)} className="relative flex items-center gap-2 rounded-full bg-black/35 py-1.5 pl-1.5 pr-3 text-[13px] font-semibold text-white backdrop-blur-md outline-none focus-visible:ring-2 focus-visible:ring-white" aria-pressed={end === k}>
            <span className="h-6 w-6 rounded-full" style={{ background: hsvCss(k ? b : a), boxShadow: end === k ? "0 0 0 2px #fff" : "0 0 0 1px rgba(255,255,255,0.35)" }} />
            {k ? "right end" : "left end"}
            {end === k && <motion.span layoutId="grad-end" className="absolute inset-0 rounded-full ring-2 ring-white" transition={{ type: "spring", stiffness: 400, damping: 30 }} />}
          </button>
        ))}
      </div>
    </div>
  );
}

function DuoAsk({ side, color }: { side: "left" | "right"; color: string }) {
  // A clear card over the swatch: which half to rebuild, as a tiny map of the two colors.
  return (
    <motion.div className="pointer-events-none absolute inset-x-3 top-16 flex justify-center" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
      <div className="flex flex-col items-center gap-2 rounded-2xl bg-black/55 px-4 py-3 text-center backdrop-blur-md">
        <div className="flex h-10 w-[72px] overflow-hidden rounded-xl ring-1 ring-white/50">
          {(["left", "right"] as const).map((s) => (
            <span key={s} className="grid flex-1 place-items-center text-[16px] font-bold text-white" style={{ background: s === side ? color : "rgba(255,255,255,0.08)" }}>{s === side ? "?" : ""}</span>
          ))}
        </div>
        <span className="text-[15px] font-semibold leading-tight text-white">rebuild the {side} color</span>
      </div>
    </motion.div>
  );
}

function Lineup({ options, pick, setPick, active }: { options: HSV[]; pick: number | null; setPick: (i: number) => void; active: boolean }) {
  return (
    <div className="flex h-full w-full flex-col px-5 pb-28 pt-16">
      <div className="mb-3 text-[15px] font-semibold text-white/75">which one did you see?</div>
      <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-3 gap-2.5">
        {options.map((o, i) => (
          <motion.button
            key={i}
            type="button"
            onClick={() => setPick(i)}
            className="rounded-[18px] outline-none focus-visible:ring-2 focus-visible:ring-white"
            style={{ background: hsvCss(o) }}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={active ? { opacity: 1, scale: pick === i ? 0.92 : 1, boxShadow: pick === i ? "0 0 0 3px #fff" : "0 0 0 0px #fff" } : { opacity: 0, scale: 0.7 }}
            transition={{ delay: active && pick === null ? 0.04 * i : 0, type: "spring", stiffness: 420, damping: 26 }}
            aria-label={`Color ${i + 1}`}
            aria-pressed={pick === i}
          />
        ))}
      </div>
    </div>
  );
}

function Swatches({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex min-h-[150px] flex-1 overflow-hidden rounded-[22px]">
      {items.map((s, i) => (
        <motion.div key={s.label} className="relative flex-1" style={{ background: s.color }} initial={{ flexGrow: i === 0 ? 1 : 0.0001 }} animate={{ flexGrow: 1 }} transition={{ delay: 0.25 + i * 0.22, type: "spring", stiffness: 120, damping: 20 }}>
          <span className="absolute bottom-3 left-3 rounded-full bg-black/30 px-2.5 py-1 text-[12px] font-semibold text-white backdrop-blur">{s.label}</span>
        </motion.div>
      ))}
    </div>
  );
}

const word = (dE: number) => (dE < 2 ? "tiny" : dE < 6 ? "subtle" : dE < 14 ? "noticeable" : "big");

export function Result({ outcome }: ResultProps<ColorChallenge, ColorAnswer, ColorDetail>) {
  const c = outcome.challenge, a = outcome.answer, d = outcome.detail;
  const avg = outcome.community?.avg;
  if (c.variant === "gradient" && c.second) {
    return (
      <div className="flex h-full flex-col gap-4">
        <div className="flex min-h-[150px] flex-1 flex-col gap-2 overflow-hidden">
          {[{ label: "original", bg: grad(c.target, c.second) }, { label: t.play.you, bg: grad(a, a.b ?? a) }].map((r, i) => (
            <motion.div key={r.label} className="relative flex-1 rounded-[20px]" style={{ background: r.bg, transformOrigin: "left" }} initial={{ scaleX: 0.2, opacity: 0 }} animate={{ scaleX: 1, opacity: 1 }} transition={{ delay: 0.2 + i * 0.25, type: "spring", stiffness: 120, damping: 20 }}>
              <span className="absolute bottom-3 left-3 rounded-full bg-black/30 px-2.5 py-1 text-[12px] font-semibold text-white backdrop-blur">{r.label}</span>
            </motion.div>
          ))}
        </div>
        <StatRow stats={[{ label: "left end", value: word(d.dE) }, { label: "right end", value: word(d.dE2 ?? d.dE) }]} />
      </div>
    );
  }
  if (c.variant === "lineup" && c.options) {
    const right = c.options.findIndex((o) => o.h === c.target.h && o.s === c.target.s && o.v === c.target.v);
    return (
      <div className="flex h-full flex-col gap-4">
        <div className="mx-auto grid aspect-square h-full max-h-[260px] grid-cols-3 gap-2">
          {c.options.map((o, i) => (
            <motion.div key={i} className="relative grid place-items-center rounded-[14px]" style={{ background: hsvCss(o) }} initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: i === right || i === a.pick ? 1 : 0.35, scale: i === right ? 1.06 : 1 }} transition={{ delay: 0.15 + i * 0.03 }}>
              {i === right && <span className="rounded-full bg-black/35 px-2 py-0.5 text-[11px] font-semibold text-white">seen</span>}
              {i === a.pick && i !== right && <span className="rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-black">{t.play.you}</span>}
            </motion.div>
          ))}
        </div>
        <StatRow stats={[{ label: "difference", value: a.pick === right ? "spot on" : word(d.dE) }]} />
      </div>
    );
  }
  const swatches = [
    { label: c.variant === "blend" ? "the mix" : "original", color: hsvCss(c.target) },
    { label: t.play.you, color: hsvCss(a) },
    ...(avg ? [{ label: t.play.average, color: oklabCss({ L: avg.L ?? 0, a: avg.a ?? 0, b: avg.b ?? 0 }) }] : []),
  ];
  return (
    <div className="flex h-full flex-col gap-4">
      {c.variant === "blend" && c.first && c.second && (
        <div className="flex items-center gap-2 text-[12px] font-semibold text-white/50">
          <span className="h-4 w-8 rounded" style={{ background: hsvCss(c.first) }} />+<span className="h-4 w-8 rounded" style={{ background: hsvCss(c.second) }} /> = ?
        </div>
      )}
      <Swatches items={swatches} />
      <StatRow stats={[{ label: "difference", value: word(d.dE) }]} />
    </div>
  );
}

export function Mini({ outcome }: ResultProps<ColorChallenge, ColorAnswer, ColorDetail>) {
  const c = outcome.challenge, a = outcome.answer;
  if (c.variant === "gradient" && c.second)
    return (
      <div className="flex h-full w-full flex-col">
        <span className="flex-1" style={{ background: grad(c.target, c.second) }} />
        <span className="flex-1" style={{ background: grad(a, a.b ?? a) }} />
      </div>
    );
  return (
    <div className="flex h-full w-full">
      <span className="flex-1" style={{ background: hsvCss(c.target) }} />
      <span className="flex-1" style={{ background: hsvCss(a) }} />
    </div>
  );
}
