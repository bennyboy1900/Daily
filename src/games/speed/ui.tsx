"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { GetReady, Paused, SubmitButton } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { Histogram } from "@/components/ui/Histogram";
import { Slider } from "@/components/ui/Slider";
import { useMemorySequence } from "@/lib/hooks/useMemorySequence";
import { useRaf } from "@/lib/hooks/useRaf";
import { gameCopy, t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import { ratioHistogram } from "../dots/ui";
import { FIELD, isLoop, loopTable, pathPosition, SPEED_MAX, SPEED_MIN, type SpeedAnswer, type SpeedChallenge, type SpeedDetail } from "./core";

const toSpeed = (v: number) => Math.exp(Math.log(SPEED_MIN) + v * (Math.log(SPEED_MAX) - Math.log(SPEED_MIN)));

type Track = { path: SpeedChallenge["path"]; angle: number; lane?: number };

/**
 * A ball on the logical 1000×1000 field. Moves by integrating speed, so speed changes never jump.
 * Each wall contact leaves a soft ripple in the ball's color.
 */
function Ball({ track, size, speedRef, color, running, startAt = 0, strobeMs }: { track: Track; size: number; speedRef: React.MutableRefObject<number>; color: string; running: boolean; startAt?: number; strobeMs?: number }) {
  const clock = useRef(0);
  const el = useRef<HTMLSpanElement>(null);
  const fx = useRef<HTMLDivElement>(null);
  const dist = useRef(startAt);
  const last = useRef<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const reduce = useReducedMotion();
  const margin = size + 10;
  const ripple = (x: number, y: number) => {
    const host = fx.current;
    if (!host || reduce) return;
    const r = document.createElement("span");
    const d = ((size * 2) / FIELD) * 100;
    r.style.cssText = `position:absolute;left:${(x / FIELD) * 100}cqw;top:${(y / FIELD) * 100}cqh;width:${d}cqw;height:${d}cqw;border-radius:9999px;background:radial-gradient(circle, ${color}66, ${color}00 70%);pointer-events:none;`;
    host.appendChild(r);
    const anim = r.animate(
      [
        { transform: "translate(-50%,-50%) scale(0.6)", opacity: 0.9 },
        { transform: "translate(-50%,-50%) scale(3.2)", opacity: 0 },
      ],
      { duration: 620, easing: "cubic-bezier(.2,.7,.3,1)" },
    );
    anim.onfinish = () => r.remove();
  };
  useRaf((_t, dt) => {
    dist.current += (speedRef.current * Math.min(dt, 50)) / 1000;
    clock.current += dt;
    const p = pathPosition(track.path, track.angle, dist.current, margin, track.lane);
    const prev = last.current;
    if (prev && !isLoop(track.path)) {
      const dx = p.x - prev.x, dy = p.y - prev.y;
      // A sign flip in either direction is a wall hit; place the ripple on that wall.
      if (prev.dx && dx && Math.sign(dx) !== Math.sign(prev.dx)) ripple(dx < 0 ? FIELD - margin + size : margin - size, p.y);
      if (track.path !== "wave" && prev.dy && dy && Math.sign(dy) !== Math.sign(prev.dy)) ripple(p.x, dy < 0 ? FIELD - margin + size : margin - size);
      last.current = { x: p.x, y: p.y, dx: dx || prev.dx, dy: dy || prev.dy };
    } else last.current = { x: p.x, y: p.y, dx: 0, dy: 0 };
    if (el.current) {
      el.current.style.transform = `translate(${(p.x / FIELD) * 100}cqw, ${(p.y / FIELD) * 100}cqh) translate(-50%, -50%)`;
      // Strobe: visible for a short flash at the start of every period.
      if (strobeMs) el.current.style.opacity = clock.current % strobeMs < 55 ? "1" : "0";
    }
  }, running);
  const d = `${((size * 2) / FIELD) * 100}cqw`;
  return (
    <>
      <div ref={fx} className="pointer-events-none absolute inset-0" />
      <span ref={el} className="absolute left-0 top-0 rounded-full" style={{ width: d, height: d, background: color, boxShadow: `0 0 26px ${color}88`, willChange: "transform" }} />
    </>
  );
}

function TrackLine({ track, margin = 40 }: { track: Track; margin?: number }) {
  const d = useMemo(() => {
    if (!isLoop(track.path)) return null;
    const { pts } = loopTable(track.path);
    return pts.filter((_, i) => i % 12 === 0).map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ") + "Z";
  }, [track.path]);
  if (d) return <svg viewBox={`0 0 ${FIELD} ${FIELD}`} className="absolute inset-0 h-full w-full"><path d={d} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="3" /></svg>;
  if (track.path === "wave") {
    const pts = Array.from({ length: 121 }, (_, i) => pathPosition("wave", 0, (i / 120) * (FIELD - 2 * margin), margin));
    return <svg viewBox={`0 0 ${FIELD} ${FIELD}`} className="absolute inset-0 h-full w-full"><path d={pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ")} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="3" /></svg>;
  }
  if (track.path === "horizontal") return <span className="absolute inset-x-[4%] h-px bg-white/10" style={{ top: `${((track.lane ?? FIELD / 2) / FIELD) * 100}%` }} />;
  if (track.path === "vertical") return <span className="absolute inset-y-[4%] left-1/2 w-px bg-white/10" />;
  return null;
}

const DUO = "#7DD3FC";
const PROMPT: Partial<Record<NonNullable<SpeedChallenge["variant"]> | SpeedChallenge["path"], string>> = {
  circle: "watch it circle",
  spiral: "watch the spiral",
  eight: "watch the figure eight",
  wave: "watch it snake",
  strobe: "it only shows in flashes",
  tunnel: "it passes behind the curtain",
  shrink: "the size will change · the speed counts",
  crowd: "watch the colored one",
};

export function Play({ challenge, accent, onSubmit, busy }: PlayProps<SpeedChallenge, SpeedAnswer>) {
  const { phase, restart, countdown } = useMemorySequence({ showMs: challenge.showMs, gapMs: 450 });
  const [v, setV] = useState(0.5);
  const [v2, setV2] = useState(0.5);
  const target = useRef(challenge.speed);
  const target2 = useRef(challenge.duo?.speed ?? 0);
  const mine = useRef(toSpeed(0.5));
  const mine2 = useRef(toSpeed(0.5));
  mine.current = toSpeed(v);
  mine2.current = toSpeed(v2);
  const input = phase === "input";
  const main: Track = { path: challenge.path, angle: challenge.angle, lane: challenge.lane };
  const duo = challenge.duo;
  const submit = () => onSubmit({ speed: Math.round(mine.current * 10) / 10, ...(duo ? { speed2: Math.round(mine2.current * 10) / 10 } : {}) });
  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-8">
      <div className="mb-3 h-7 text-[14px] font-semibold text-white/55">
        {input ? (duo ? "match both speeds" : gameCopy.speed.prompt) : phase === "show" ? (duo ? "two balls · remember both" : PROMPT[challenge.variant ?? challenge.path] ?? PROMPT[challenge.path] ?? "watch") : " "}
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center">
        <div className="relative aspect-square h-full max-h-full max-w-full overflow-hidden rounded-[26px] bg-white/[0.035]" style={{ containerType: "size" }}>
          <TrackLine track={main} margin={challenge.size + 10} />
          {duo && <TrackLine track={duo} />}
          {phase === "show" && <Ball track={main} size={challenge.showSize ?? challenge.size} speedRef={target} color={accent} running strobeMs={challenge.strobeMs} />}
          {phase === "show" && challenge.decoys?.map((d, i) => <DecoyBall key={i} ball={d} size={challenge.size} startAt={300 + i * 500} />)}
          {challenge.curtain && (
            <div
              className="pointer-events-none absolute inset-y-0 z-10 border-x border-white/10"
              style={{ left: `${(challenge.curtain[0] / FIELD) * 100}%`, width: `${((challenge.curtain[1] - challenge.curtain[0]) / FIELD) * 100}%`, background: "repeating-linear-gradient(90deg, #1b1b1f 0 10px, #232328 10px 20px)" }}
            />
          )}
          {phase === "show" && duo && <Ball track={duo} size={challenge.size} speedRef={target2} color={DUO} running startAt={400} />}
          {input && <Ball track={main} size={challenge.size} speedRef={mine} color={duo ? accent : "#f4f4f0"} running />}
          {input && duo && <Ball track={duo} size={challenge.size} speedRef={mine2} color={DUO} running startAt={400} />}
          {phase === "ready" && <GetReady active={countdown} accent={accent} />}
        </div>
      </div>
      {phase === "paused" && <Paused onResume={restart} />}
      <motion.div className="mt-5 flex items-center gap-4" initial={false} animate={{ opacity: input ? 1 : 0.15 }} style={{ pointerEvents: input ? "auto" : "none" }}>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          {[{ val: v, set: setV, color: duo ? accent : null, label: "Speed" }, ...(duo ? [{ val: v2, set: setV2, color: DUO, label: "Speed of the blue ball" }] : [])].map((sl) => (
            <div key={sl.label} className="flex items-center gap-3">
              {sl.color ? <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: sl.color }} /> : <span className="text-[13px] font-semibold text-white/45">slow</span>}
              <Slider value={sl.val} onChange={sl.set} label={sl.label} valueText="speed" track={`linear-gradient(90deg, rgba(255,255,255,0.12), ${sl.color ? `${sl.color}aa` : "rgba(255,255,255,0.4)"})`} thickness={duo ? 10 : 12} knob={duo ? 30 : 34} />
              {!sl.color && <span className="text-[13px] font-semibold text-white/45">fast</span>}
            </div>
          ))}
        </div>
        <SubmitButton onClick={submit} disabled={!input || busy} label={t.play.submit} className="!h-16 !w-16 shrink-0" />
      </motion.div>
    </div>
  );
}

function DecoyBall({ ball, size, startAt }: { ball: NonNullable<SpeedChallenge["decoys"]>[number]; size: number; startAt: number }) {
  const ref = useRef(ball.speed);
  return <Ball track={{ path: ball.path, angle: ball.angle, lane: ball.lane }} size={size} speedRef={ref} color="#8a8a90" running startAt={startAt} />;
}

/** Two balls start together. The gap between them is the error, made visible. */
function Race({ target, mine, accent, label = "original" }: { target: number; mine: number; accent: string; label?: string }) {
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
        { label, s: target, color: "#fff" },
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
      <Race target={outcome.challenge.speed} mine={outcome.answer.speed} accent={accent} label={outcome.challenge.duo ? "first ball" : "original"} />
      {outcome.challenge.duo && <Race target={outcome.challenge.duo.speed} mine={outcome.answer.speed2 ?? outcome.answer.speed} accent={DUO} label="blue ball" />}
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
