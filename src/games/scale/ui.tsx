"use client";

import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Flag } from "@/components/geo/Flag";
import { Aurora, SpinningGlobe } from "@/components/geo/GeoBackdrop";
import { fmtRatio, pathArea } from "@/components/geo/outline";
import { Question } from "@/components/knowledge/Question";
import { SubmitButton } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { Slider } from "@/components/ui/Slider";
import { formatNumber } from "@/lib/format";
import { t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import type { ScaleAnswer, ScaleChallenge, ScaleDetail, ScaleShape } from "./core";

const W = 360, H = 260, PAD = 14;

/**
 * Both outlines in one frame. `ratio` is area(b)/area(a); `overlay` slides b onto a.
 * The frame always fits the larger one, so neither ever leaves the stage.
 */
function Stage({ a, b, ratio, accent, overlay = 0, ghost }: { a: ScaleShape; b: ScaleShape; ratio: number; accent: string; overlay?: number; ghost?: number }) {
  const areaA = useMemo(() => pathArea(a.d), [a.d]);
  const areaB = useMemo(() => pathArea(b.d), [b.d]);
  // Units of b per unit of a, so that drawn areas compare as `ratio`.
  const kb = (r: number) => Math.sqrt((r * areaA) / Math.max(1, areaB));
  const k = kb(ratio);
  const kg = ghost ? kb(ghost) : 0;
  const bw = b.w * Math.max(k, kg), bh = b.h * Math.max(k, kg);
  // Side by side: total width a.w + gap + bw; overlaid: the max of the two.
  const gap = 60 * (1 - overlay);
  const totalW = (1 - overlay) * (a.w + gap + bw) + overlay * Math.max(a.w, bw);
  const totalH = Math.max(a.h, bh);
  const s = Math.min((W - 2 * PAD) / totalW, (H - 2 * PAD - 18) / totalH);
  const cy = (H - 18) / 2;
  const ax = W / 2 - (totalW * s) / 2 + (a.w * s) / 2 * (1 - overlay) + overlay * ((totalW * s) / 2);
  const bx = W / 2 + (totalW * s) / 2 - (bw * s) / 2 * (1 - overlay) - overlay * ((totalW * s) / 2);
  const place = (sh: ScaleShape, cx: number, scale: number) => `translate(${cx} ${cy}) scale(${scale}) translate(${-(sh.x + sh.w / 2)} ${-(sh.y + sh.h / 2)})`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" aria-hidden>
      <path d={a.d} transform={place(a, ax, s)} fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.75)" strokeWidth={1.4} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      {ghost ? <path d={b.d} transform={place(b, bx, s * kg)} fill="none" stroke={accent} strokeOpacity={0.7} strokeDasharray="4 4" strokeWidth={1.4} vectorEffect="non-scaling-stroke" /> : null}
      <path d={b.d} transform={place(b, bx, s * k)} fill={accent} fillOpacity={0.55} stroke={accent} strokeWidth={1.6} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      {overlay < 0.5 && (
        <>
          <text x={ax} y={H - 4} textAnchor="middle" fontSize={13} fontWeight={600} fill="rgba(255,255,255,0.7)">{a.name}</text>
          <text x={bx} y={H - 4} textAnchor="middle" fontSize={13} fontWeight={700} fill={accent}>{b.name}</text>
        </>
      )}
    </svg>
  );
}

const toT = (r: number, c: ScaleChallenge) => Math.log(r / c.min) / Math.log(c.max / c.min);
const fromT = (v: number, c: ScaleChallenge) => c.min * (c.max / c.min) ** v;

export function Play({ challenge: c, accent, onSubmit, busy }: PlayProps<ScaleChallenge, ScaleAnswer>) {
  const [v, setV] = useState(0.5);
  const ratio = fromT(v, c);
  return (
    <div className="absolute inset-0 isolate flex flex-col px-5 pb-6 pt-16 game-surface sm:px-10 sm:pb-8">
      <Aurora accent={accent} />
      <SpinningGlobe accent={accent} corner="bl" size={400} opacity={0.13} />
      <Question kicker="true size" text={`Resize ${c.b.name} to its true size next to ${c.a.name}.`} accent={accent} />
      <div className="flex min-h-0 flex-1 items-center justify-center py-2">
        <div className="aspect-[36/26] w-full max-w-[520px]">
          <Stage a={c.a} b={c.b} ratio={ratio} accent={accent} />
        </div>
      </div>
      <div className="mb-1 flex items-center justify-between text-[13px] font-semibold text-white/55">
        <span className="flex items-center gap-1.5"><Flag cc={c.b.cc} size={14} rounded={2} shadow={false} />{c.b.name} is</span>
        <span className="font-display text-[20px] font-bold text-white tnum">{ratio >= 1 ? `${fmtRatio(ratio)} as big` : `${fmtRatio(1 / ratio)} smaller`}</span>
      </div>
      <Slider value={v} onChange={setV} label={`Size of ${c.b.name}`} valueText={fmtRatio(ratio)} track={`linear-gradient(90deg, rgba(255,255,255,0.12), ${accent})`} thickness={12} knob={34} />
      {(c.a.note || c.b.note) && <p className="mt-2 text-[12px] text-white/40">Outlines show each country&apos;s main territory.</p>}
      <div className="mt-3 flex justify-end">
        <SubmitButton onClick={() => onSubmit({ ratio })} disabled={busy} label={t.play.submit} className="!h-16 !w-16" />
      </div>
    </div>
  );
}

export function Result({ outcome, accent }: ResultProps<ScaleChallenge, ScaleAnswer, ScaleDetail>) {
  const c = outcome.challenge;
  const d = outcome.detail;
  const reduce = useReducedMotion();
  const r = useMotionValue(outcome.answer.ratio);
  const o = useMotionValue(0);
  const [state, setState] = useState({ ratio: outcome.answer.ratio, overlay: 0 });
  useMotionValueEvent(r, "change", (x) => setState((s) => ({ ...s, ratio: x })));
  useMotionValueEvent(o, "change", (x) => setState((s) => ({ ...s, overlay: x })));
  useEffect(() => {
    if (reduce) {
      setState({ ratio: d.ratio, overlay: 1 });
      return;
    }
    const a1 = animate(r, d.ratio, { duration: 1.1, delay: 0.3, ease: [0.22, 1, 0.36, 1] });
    const a2 = animate(o, 1, { duration: 0.9, delay: 1.6, ease: [0.65, 0, 0.35, 1] });
    return () => {
      a1.stop();
      a2.stop();
    };
  }, [d.ratio, r, o, reduce]);
  const off = Math.round((d.linear - 1) * 100);
  return (
    <div className="flex flex-col gap-4">
      <div className="aspect-[36/26] w-full rounded-2xl bg-white/[0.03]">
        <Stage a={c.a} b={c.b} ratio={state.ratio} overlay={state.overlay} accent={accent} ghost={state.overlay > 0.2 ? outcome.answer.ratio : undefined} />
      </div>
      <p className="text-[14px] text-white/60">
        {c.b.name}: {formatNumber(d.areaB)} km² · {c.a.name}: {formatNumber(d.areaA)} km²{c.a.note || c.b.note ? " (main territory)" : ""}
      </p>
      <StatRow
        stats={[
          { label: "actual", value: fmtRatio(d.ratio), color: accent },
          { label: "your guess", value: fmtRatio(outcome.answer.ratio) },
          { label: "size off", value: off === 0 ? "✓" : `${off > 0 ? "+" : "−"}${Math.abs(off)}%` },
        ]}
      />
    </div>
  );
}

export function Mini({ outcome, accent }: ResultProps<ScaleChallenge, ScaleAnswer, ScaleDetail>) {
  const c = outcome.challenge;
  return (
    <motion.div className="absolute inset-2">
      <Stage a={c.a} b={c.b} ratio={outcome.detail.ratio} overlay={1} accent={accent} />
    </motion.div>
  );
}
