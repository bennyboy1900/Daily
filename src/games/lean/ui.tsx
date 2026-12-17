"use client";

import { Check } from "lucide-react";
import { animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { ItemImage } from "@/components/knowledge/ItemImage";
import { Question } from "@/components/knowledge/Question";
import { SubmitButton } from "@/components/shell/Paused";
import { RecapSize } from "@/games/stage";
import { t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import type { LeanAnswer, LeanCard, LeanChallenge, LeanDetail } from "./core";

/**
 * The split: one value, the points on the RIGHT card (0–100). The handle sits closer to the
 * card you trust, so dragging toward an answer moves points onto it, 1:1 with the finger.
 */
const COINS = 10;
const SPRING = { stiffness: 520, damping: 42, mass: 0.7 };
const clamp = (v: number) => Math.min(100, Math.max(0, v));

function buzz() {
  try {
    navigator.vibrate?.(4);
  } catch {}
}

/** One answer card: photo, name. Grows a little and stays bright on the side you lean to. */
function Card({ card, i, share, onTap, state, fact, accent }: { card: LeanCard; i: 0 | 1; share: MotionValue<number>; onTap?: () => void; state?: "right" | "wrong"; fact?: string; accent: string }) {
  const reduce = useReducedMotion();
  // share: this card's points 0..100 (springed). 50 → neutral.
  const grow = useTransform(share, (s) => 1 + ((s - 50) / 50) * 0.16);
  const dim = useTransform(share, (s) => (state ? 1 : 0.62 + 0.38 * Math.min(1, s / 50)));
  const sat = useTransform(share, (s) => (state ? "none" : `saturate(${0.55 + 0.45 * Math.min(1, s / 50)})`));
  const lift = useTransform(share, (s) => (state ? 0 : -Math.max(0, s - 50) * 0.08));
  return (
    <motion.button
      type="button"
      onClick={onTap}
      disabled={!onTap}
      aria-label={onTap ? `Move 10 points to ${card.name}` : card.name}
      className="relative min-h-0 min-w-0 basis-0 overflow-hidden rounded-[24px] text-left game-surface"
      style={{ flexGrow: reduce ? 1 : grow, y: lift, background: "linear-gradient(160deg,#232327,#151517)" }}
      initial={state ? false : { opacity: 0, y: 14, rotate: i ? 1.4 : -1.4 }}
      animate={{
        opacity: state === "wrong" ? 0.55 : 1,
        rotate: 0,
        boxShadow: state === "right" ? `0 0 0 3px ${accent}, 0 22px 50px -24px ${accent}` : "0 0 0 1px rgba(255,255,255,0.08)",
      }}
      transition={{ type: "spring", stiffness: 300, damping: 26, delay: state ? 0.15 : i * 0.06 }}
      whileTap={onTap ? { scale: 0.975 } : undefined}
    >
      <motion.div className="absolute inset-0" style={{ opacity: dim, filter: sat }}>
        <ItemImage image={card.image} className="absolute inset-0" rounded={24} zoomable={!onTap} tapToZoom={false} zoomAt="right-2 top-2" />
      </motion.div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
      {state && fact && (
        <motion.span
          className="absolute left-2.5 top-2.5 max-w-[calc(100%-20px)] rounded-full px-2.5 py-1 text-[12.5px] font-bold leading-tight tnum sm:text-[13.5px]"
          style={state === "right" ? { background: accent, color: "#1a1206" } : { background: "rgba(0,0,0,0.6)", color: "rgba(255,255,255,0.85)" }}
          initial={{ opacity: 0, y: -6, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.35 + i * 0.08, type: "spring", stiffness: 380, damping: 24 }}
        >
          {fact}
        </motion.span>
      )}
      {state === "right" && (
        <motion.span
          className="absolute bottom-2.5 right-2.5 grid h-8 w-8 place-items-center rounded-full"
          style={{ background: accent, color: "#1a1206" }}
          initial={{ scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: 0.3, type: "spring", stiffness: 420, damping: 18 }}
          aria-label="right answer"
        >
          <Check size={18} strokeWidth={3} />
        </motion.span>
      )}
      <span className={`absolute bottom-0 left-0 p-3 font-display text-[clamp(17px,4.6vw,25px)] font-bold leading-[1.05] tracking-[-0.025em] drop-shadow sm:p-4 ${state === "right" ? "pr-12" : ""}`}>{card.name}</span>
    </motion.button>
  );
}

/** The two numbers under the cards. The leading one is a touch bigger. */
function Numbers({ right, accent, win }: { right: MotionValue<number>; accent: string; win?: 0 | 1 }) {
  const leftText = useTransform(right, (r) => String(Math.round(100 - r)));
  const rightText = useTransform(right, (r) => String(Math.round(r)));
  const ls = useTransform(right, (r) => 1 + Math.max(0, 50 - r) * 0.005);
  const rs = useTransform(right, (r) => 1 + Math.max(0, r - 50) * 0.005);
  const color = (i: 0 | 1) => (win === undefined ? "#fff" : win === i ? accent : "rgba(255,255,255,0.38)");
  return (
    <div className="flex items-baseline justify-between px-1" aria-hidden>
      <motion.span className="origin-left font-display text-[clamp(34px,9vw,46px)] font-bold leading-none tracking-[-0.05em] tnum" style={{ scale: ls, color: color(0) }}>{leftText}</motion.span>
      <motion.span className="origin-right font-display text-[clamp(34px,9vw,46px)] font-bold leading-none tracking-[-0.05em] tnum" style={{ scale: rs, color: color(1) }}>{rightText}</motion.span>
    </div>
  );
}

/** Ten coins, each worth ten points, gathered under the card they belong to. */
function Coins({ right, accent }: { right: MotionValue<number>; accent: string }) {
  const [onRight, setOnRight] = useState(() => Math.round(right.get() / 10));
  useEffect(() => right.on("change", (r) => setOnRight(Math.round(r / 10))), [right]);
  const reduce = useReducedMotion();
  return (
    <div className="relative h-[18px]" aria-hidden>
      {Array.from({ length: COINS }, (_, i) => {
        // Coins 0..k-1 on the left (packed from the left edge), the rest on the right.
        const leftCount = COINS - onRight;
        const isLeft = i < leftCount;
        const slot = isLeft ? i : COINS - 1 - (i - leftCount);
        const x = isLeft ? `calc(${slot} * 13px)` : `calc(100% - 16px - ${COINS - 1 - slot} * 13px)`;
        return (
          <motion.span
            key={i}
            className="absolute top-0 h-[16px] w-[16px] rounded-full"
            style={{ background: `radial-gradient(circle at 35% 30%, #fff8, transparent 60%), ${accent}`, boxShadow: "inset 0 0 0 1.5px rgba(0,0,0,0.22), 0 1px 2px rgba(0,0,0,0.35)" }}
            initial={false}
            animate={{ left: x }}
            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 24, delay: Math.abs(slot - 4.5) * 0.008 }}
          />
        );
      })}
    </div>
  );
}

/** Bipolar slider: the handle leans toward the answer you trust. */
function SplitSlider({ value, onChange, names, accent }: { value: number; onChange: (v: number) => void; names: [string, string]; accent: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState(false);
  const last = useRef(Math.round(value / 10));
  const KNOB = 34;
  const fromX = useCallback((x: number) => {
    const r = ref.current!.getBoundingClientRect();
    let v = clamp(((x - r.left - KNOB / 2) / Math.max(1, r.width - KNOB)) * 100);
    if (Math.abs(v - 50) < 1.4) v = 50; // a soft detent at even
    return v;
  }, []);
  const set = (v: number) => {
    const tens = Math.round(v / 10);
    if (tens !== last.current) {
      last.current = tens;
      buzz();
    }
    onChange(v);
  };
  const pos = `calc(${value / 100} * (100% - ${KNOB}px))`;
  const fillFrom = Math.min(value, 50), fillTo = Math.max(value, 50);
  const r = Math.round(value);
  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={`Split 100 points between ${names[0]} and ${names[1]}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={r}
      aria-valuetext={`${100 - r} on ${names[0]}, ${r} on ${names[1]}`}
      className="relative h-[52px] w-full cursor-grab touch-none game-surface active:cursor-grabbing"
      onPointerDown={(e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        setDrag(true);
        set(fromX(e.clientX));
      }}
      onPointerMove={(e) => drag && set(fromX(e.clientX))}
      onPointerUp={() => setDrag(false)}
      onPointerCancel={() => setDrag(false)}
      onLostPointerCapture={() => setDrag(false)}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 10 : 1;
        const k = e.key;
        if (k === "ArrowRight" || k === "ArrowUp") set(clamp(Math.round(value) + step));
        else if (k === "ArrowLeft" || k === "ArrowDown") set(clamp(Math.round(value) - step));
        else if (k === "Home") set(0);
        else if (k === "End") set(100);
        else return;
        e.preventDefault();
      }}
    >
      <div className="absolute inset-x-0 top-1/2 h-[12px] -translate-y-1/2 rounded-full bg-white/[0.1]">
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i} className="absolute top-1/2 w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" style={{ left: `calc(${KNOB / 2}px + ${(i + 1) / 10} * (100% - ${KNOB}px))`, height: i === 4 ? 20 : 6, opacity: i === 4 ? 0.5 : 0.18 }} />
        ))}
        <span
          className="absolute inset-y-0 rounded-full"
          style={{ left: `calc(${KNOB / 2}px + ${fillFrom / 100} * (100% - ${KNOB}px))`, width: `calc(${(fillTo - fillFrom) / 100} * (100% - ${KNOB}px))`, background: `linear-gradient(90deg, ${accent}, ${accent})`, opacity: 0.85 }}
        />
      </div>
      <motion.div
        className="absolute top-1/2 grid place-items-center rounded-full bg-white"
        style={{ left: pos, width: KNOB, height: KNOB, marginTop: -KNOB / 2, boxShadow: `0 6px 18px -6px rgba(0,0,0,0.6), 0 0 0 ${drag ? 6 : 0}px ${accent}40` }}
        animate={{ scale: drag ? 1.12 : 1 }}
        transition={{ type: "spring", stiffness: 500, damping: 28 }}
      >
        <span className="flex gap-[3px]" aria-hidden>
          <span className="h-3 w-[2px] rounded-full bg-black/35" />
          <span className="h-3 w-[2px] rounded-full bg-black/35" />
        </span>
      </motion.div>
    </div>
  );
}

/**
 * Play and reveal share one layout. Play fills the panel itself; the reveal sits inside the
 * stage result frame (same padding), whose score bar takes the slider's place.
 */
function Stage({ c, accent, right, children, onTap, win, facts }: { c: LeanChallenge; accent: string; right: MotionValue<number>; children: React.ReactNode; onTap?: (i: 0 | 1) => void; win?: 0 | 1; facts?: [string, string] }) {
  const leftShare = useTransform(right, (r) => 100 - r);
  const cap = useContext(RecapSize);
  return (
    <div className={win === undefined ? "absolute inset-0 flex flex-col px-5 pb-6 pt-16 sm:px-8 sm:pb-8" : "flex min-h-0 flex-1 flex-col"}>
      <Question kicker={c.topic} text={c.q} accent={accent} size="lg" still={win !== undefined} />
      <div className="mt-4 flex min-h-0 flex-1 gap-3" style={cap ? { maxHeight: cap } : undefined}>
        <Card card={c.cards[0]} i={0} share={leftShare} accent={accent} onTap={onTap ? () => onTap(0) : undefined} state={win === undefined ? undefined : win === 0 ? "right" : "wrong"} fact={facts?.[0]} />
        <Card card={c.cards[1]} i={1} share={right} accent={accent} onTap={onTap ? () => onTap(1) : undefined} state={win === undefined ? undefined : win === 1 ? "right" : "wrong"} fact={facts?.[1]} />
      </div>
      <div className="mt-3">
        <Numbers right={right} accent={accent} win={win} />
      </div>
      {children}
    </div>
  );
}

export function Play({ challenge: c, accent, onSubmit, busy }: PlayProps<LeanChallenge, LeanAnswer>) {
  const [value, setValue] = useState(50);
  const raw = useMotionValue(50);
  // Numbers follow the finger instantly; card sizes and coins ease after it.
  const soft = useSpring(raw, SPRING);
  const setBoth = (v: number) => {
    setValue(v);
    raw.set(v);
  };
  const nudge = (i: 0 | 1) => {
    const target = clamp(Math.round(value / 10) * 10 + (i === 1 ? 10 : -10));
    buzz();
    setValue(target);
    animate(raw, target, { type: "spring", stiffness: 420, damping: 34 });
  };
  const r = Math.round(value);
  return (
    <Stage c={c} accent={accent} right={soft} onTap={nudge}>
      <div className="mt-2">
        <Coins right={soft} accent={accent} />
      </div>
      <div className="mt-2 flex items-center gap-4">
        <SplitSlider value={value} onChange={setBoth} names={[c.cards[0].name, c.cards[1].name]} accent={accent} />
        <SubmitButton onClick={() => onSubmit({ a: 100 - r })} disabled={busy} label={t.play.submit} className="!h-16 !w-16 shrink-0" />
      </div>
    </Stage>
  );
}

/** "You put 28 on Elephant." plus the fact that settles it. */
export function Result({ outcome, accent }: ResultProps<LeanChallenge, LeanAnswer, LeanDetail>) {
  const c = outcome.challenge;
  const ans = c.answer!;
  const right = useMotionValue(100 - outcome.answer.a);
  const win = ans.correct;
  const cap = useContext(RecapSize);
  const lean = outcome.community?.buckets;
  const total = lean ? (lean["lean:0"] ?? 0) + (lean["lean:1"] ?? 0) + (lean.even ?? 0) : 0;
  const crowd = total > 0 ? Math.round((100 * (lean![`lean:${win}`] ?? 0)) / total) : null;
  return (
    <Stage c={c} accent={accent} right={right} win={win} facts={ans.facts}>
      <motion.div className="relative mt-3 rounded-2xl bg-white/[0.06] px-4 py-3" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45, duration: 0.4 }}>
        <p className="text-[14px] font-semibold leading-snug text-white/90 sm:text-[15px]">
          You put <span className="tnum" style={{ color: accent }}>{outcome.detail.points}</span> on {c.cards[win].name}.
          {crowd !== null && <span className="font-normal text-white/50"> {crowd}% of players leaned that way.</span>}
        </p>
        <p className={`mt-1 text-[13.5px] leading-snug text-white/65 sm:text-[14.5px] ${cap ? "" : "line-clamp-4"}`}>{ans.fact}</p>
      </motion.div>
    </Stage>
  );
}

/** Recap tile: both pictures, the split, the right side lit. */
export function Mini({ outcome, accent }: ResultProps<LeanChallenge, LeanAnswer, LeanDetail>) {
  const c = outcome.challenge;
  const win = c.answer!.correct;
  const split = [outcome.answer.a, 100 - outcome.answer.a];
  return (
    <div className="absolute inset-0 flex">
      {c.cards.map((card, i) => (
        <div key={i} className="relative flex-1 overflow-hidden" style={{ opacity: i === win ? 1 : 0.4 }}>
          <ItemImage image={card.image} className="absolute inset-0" rounded={0} />
          <span className="absolute inset-x-0 bottom-1 text-center font-display text-[15px] font-bold tnum drop-shadow" style={{ color: i === win ? accent : "#fff" }}>{split[i]}</span>
        </div>
      ))}
    </div>
  );
}

/** Recap row: "Cat vs Elephant · 72 / 28 · right: Elephant". */
export function Line({ outcome, accent }: ResultProps<LeanChallenge, LeanAnswer, LeanDetail>) {
  const c = outcome.challenge;
  const win = c.answer!.correct;
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <span className="relative flex h-12 w-[68px] shrink-0 overflow-hidden rounded-xl">
        {c.cards.map((card, i) => (
          <span key={i} className="relative flex-1" style={{ opacity: i === win ? 1 : 0.45 }}>
            <ItemImage image={card.image} className="absolute inset-0" rounded={0} />
          </span>
        ))}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold leading-tight">
          {c.cards[0].name} <span className="text-white/40">vs</span> {c.cards[1].name}
        </span>
        <span className="mt-0.5 block truncate text-[12.5px] text-white/55 tnum">
          {outcome.answer.a} / {100 - outcome.answer.a} · right: <b style={{ color: accent }}>{c.cards[win].name}</b>
        </span>
      </span>
    </span>
  );
}
