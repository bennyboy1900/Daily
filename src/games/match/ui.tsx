"use client";

import { Check, X } from "lucide-react";
import { LayoutGroup, motion, useAnimationControls, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { SubmitButton } from "@/components/shell/Paused";
import { RevealNote } from "@/components/knowledge/RevealNote";
import type { RoundOutcome } from "@/lib/api-types";
import type { PlayProps, ResultProps } from "../ui-types";
import { MATCH_STRIKES, type MatchAnswer, type MatchChallenge, type MatchDetail } from "./core";

const KIND_LABEL: Record<string, string> = { year: "year", percent: "%", people: "people", km: "km", m: "m" };

type Status = "open" | "locked" | "placed";

function Chip({ label, layoutId, accent, active, status, onClick, disabled, big = false, delay = 0 }: { label: string; layoutId: string; accent: string; active?: boolean; status?: Status; onClick?: () => void; disabled?: boolean; big?: boolean; delay?: number }) {
  const locked = status === "locked";
  return (
    <motion.button
      layout
      layoutId={layoutId}
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`relative inline-flex items-center justify-center gap-1 rounded-[14px] px-3.5 font-display font-bold tracking-[-0.02em] tnum disabled:cursor-default ${big ? "h-12 min-w-[78px] text-[17px]" : "h-10 min-w-[70px] text-[15px]"}`}
      style={{
        background: locked ? "#22c55e" : active ? accent : "linear-gradient(180deg, rgba(255,255,255,0.16), rgba(255,255,255,0.08))",
        color: locked || active ? "#07140b" : "#fff",
        boxShadow: active ? `0 0 0 3px ${accent}45, 0 14px 30px -12px ${accent}` : "inset 0 1px 0 rgba(255,255,255,0.14), 0 6px 14px -8px rgba(0,0,0,0.6)",
      }}
      initial={big ? { opacity: 0, y: 14, scale: 0.8 } : false}
      animate={{ opacity: 1, y: active ? -5 : 0, scale: 1 }}
      whileTap={disabled ? undefined : { scale: 0.94 }}
      transition={{ type: "spring", stiffness: 520, damping: 32, delay }}
    >
      {label}
      {locked && <Check size={14} strokeWidth={3} />}
    </motion.button>
  );
}

function FactRow({ i, clue, kind, children, onTap, accent, target, armed, locked, shakeKey }: { i: number; clue: string; kind: string; children?: React.ReactNode; onTap: () => void; accent: string; target: boolean; armed: boolean; locked: boolean; shakeKey: number }) {
  const controls = useAnimationControls();
  const reduce = useReducedMotion();
  useEffect(() => {
    if (shakeKey === 0) return;
    void controls.start(reduce ? { opacity: [1, 0.5, 1] } : { x: [0, -9, 8, -6, 4, 0], backgroundColor: ["rgba(239,68,68,0.25)", "rgba(255,255,255,0.05)"] }, { duration: 0.5 });
  }, [shakeKey, controls, reduce]);
  const empty = !children;
  return (
    <motion.div
      initial={{ opacity: 0, y: 18, filter: "blur(6px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ delay: 0.06 * i, type: "spring", stiffness: 260, damping: 26 }}
    >
      <motion.div
        animate={controls}
        role="button"
        tabIndex={0}
        data-testid="match-fact"
        data-empty={empty ? "true" : "false"}
        onClick={onTap}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onTap()}
        className="relative flex min-h-[64px] cursor-pointer items-center gap-3 overflow-hidden rounded-[20px] py-2.5 pl-2.5 pr-2.5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/40"
        style={{
          background: locked ? "rgba(34,197,94,0.12)" : target ? `${accent}22` : "rgba(255,255,255,0.05)",
          boxShadow: locked ? "inset 0 0 0 1.5px rgba(34,197,94,0.6)" : target ? `inset 0 0 0 1.5px ${accent}90` : "inset 0 0 0 1px rgba(255,255,255,0.06)",
        }}
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] font-display text-[15px] font-bold" style={{ background: `${accent}26`, color: accent }}>{i + 1}</span>
        <p className="min-w-0 flex-1 text-[14px] font-medium leading-snug text-white/90 sm:text-[15px]">{clue}</p>
        <motion.div
          className="grid h-12 min-w-[86px] shrink-0 place-items-center rounded-[14px]"
          style={{ background: empty ? "rgba(0,0,0,0.25)" : "transparent", boxShadow: empty ? `inset 0 0 0 1.5px ${armed ? `${accent}aa` : "rgba(255,255,255,0.12)"}` : undefined }}
          animate={empty && armed && !reduce ? { scale: [1, 1.04, 1] } : { scale: 1 }}
          transition={empty && armed ? { duration: 1.1, repeat: Infinity, ease: "easeInOut", delay: i * 0.08 } : { duration: 0.2 }}
        >
          {children ?? <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: armed ? accent : "rgba(255,255,255,0.3)" }}>{KIND_LABEL[kind] ?? kind}</span>}
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

export function Play({ challenge: c, accent, onSubmit, busy, check }: PlayProps<MatchChallenge, MatchAnswer>) {
  const { facts, numbers } = c.board;
  const [assign, setAssign] = useState<number[]>(() => facts.map(() => -1));
  const [locked, setLocked] = useState<Set<number>>(new Set());
  const [sel, setSel] = useState<{ kind: "num" | "fact"; i: number } | null>(null);
  const [strikes, setStrikes] = useState(0);
  const [blind, setBlind] = useState(!check);
  const [pending, setPending] = useState(false);
  const [shakes, setShakes] = useState<number[]>(() => facts.map(() => 0));

  const placedNums = new Set(assign.filter((x) => x >= 0));
  const filled = assign.every((x) => x >= 0);
  const done = assign.filter((x) => x >= 0).length;

  const place = async (fact: number, num: number) => {
    setSel(null);
    if (locked.has(fact)) return;
    const next = assign.map((x, i) => (i === fact ? num : x === num ? -1 : x));
    setAssign(next);
    if (blind || !check) return;
    setPending(true);
    const res = await check(fact, num);
    setPending(false);
    if (!res || res.correct === null) {
      setBlind(true);
      if (res) setStrikes(res.strikes);
      return;
    }
    setStrikes(res.strikes);
    if (res.correct) setLocked((s) => new Set(s).add(fact));
    else {
      setShakes((s) => s.map((v, i) => (i === fact ? v + 1 : v)));
      // flagged wrong: bounce the number back to the tray
      window.setTimeout(() => setAssign((a) => a.map((x, i) => (i === fact && x === num ? -1 : x))), 380);
    }
    if (res.blind) setBlind(true);
  };

  const tapNumber = (n: number) => {
    if (pending || busy) return;
    if (sel?.kind === "fact") return void place(sel.i, n);
    setSel(sel?.kind === "num" && sel.i === n ? null : { kind: "num", i: n });
  };
  const tapFact = (f: number) => {
    if (pending || busy || locked.has(f)) return;
    if (sel?.kind === "num") return void place(f, sel.i);
    if (assign[f]! >= 0) {
      // tap a placed number to take it back
      setAssign((a) => a.map((x, i) => (i === f ? -1 : x)));
      return;
    }
    setSel(sel?.kind === "fact" && sel.i === f ? null : { kind: "fact", i: f });
  };

  return (
    <div className="absolute inset-0 flex flex-col game-surface">
      <div className="px-4 pt-16 sm:px-7">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[20px] font-bold tracking-[-0.03em] sm:text-[22px]">Which number goes where?</h2>
            <p className="mt-0.5 text-[12px] text-white/45">{blind ? "Blind now: no more hints until you submit." : "Your first two mistakes are flagged, then you play blind."}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5" aria-label={blind ? "No more hints" : `${MATCH_STRIKES - strikes} hints left`}>
            {Array.from({ length: MATCH_STRIKES }, (_, i) => (
              <motion.span key={i} className="grid h-7 w-7 place-items-center rounded-full" animate={{ background: i < strikes ? "#ef4444" : "rgba(255,255,255,0.10)", scale: i < strikes ? [1.3, 1] : 1 }} transition={{ duration: 0.3 }}>
                {i < strikes && <X size={14} strokeWidth={3} className="text-white" />}
              </motion.span>
            ))}
          </div>
        </div>
      </div>
      <LayoutGroup>
        <div className="scroll-y mt-3 flex min-h-0 flex-1 flex-col gap-2 px-4 pb-3 sm:px-7">
          {facts.map((f, i) => (
            <FactRow key={i} i={i} clue={f.clue} kind={f.kind} accent={accent} target={sel?.kind === "fact" && sel.i === i} armed={sel?.kind === "num"} locked={locked.has(i)} onTap={() => tapFact(i)} shakeKey={shakes[i]!}>
              {assign[i]! >= 0 ? (
                <Chip label={numbers[assign[i]!]!.label} layoutId={`n${assign[i]}`} accent={accent} status={locked.has(i) ? "locked" : "placed"} onClick={() => tapFact(i)} disabled={locked.has(i)} />
              ) : undefined}
            </FactRow>
          ))}
        </div>
        {/* Number dock */}
        <div className="border-t border-white/[0.06] bg-black/25 px-4 pb-5 pt-3 backdrop-blur-xl sm:px-7 sm:pb-7">
          <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.08em] text-white/40">
            <span>{sel?.kind === "num" ? "now tap a fact" : "tap a number"}</span>
            <span className="tnum">{done}/{facts.length} placed · {numbers.length - facts.length} decoys</span>
          </div>
          <div className="flex items-end gap-3">
            <div className="flex min-w-0 flex-1 flex-wrap gap-2" data-testid="match-tray">
              {numbers.map((n, i) =>
                placedNums.has(i) ? (
                  <span key={i} className="h-12 min-w-[78px] rounded-[14px] border border-dashed border-white/10" aria-hidden />
                ) : (
                  <Chip key={i} big delay={0.35 + i * 0.04} label={n.label} layoutId={`n${i}`} accent={accent} active={sel?.kind === "num" && sel.i === i} onClick={() => tapNumber(i)} />
                ),
              )}
            </div>
            <SubmitButton onClick={() => onSubmit({ assign })} disabled={!filled || busy || pending} className="shrink-0" />
          </div>
        </div>
      </LayoutGroup>
    </div>
  );
}

/** Whole board reveal: every fact with your number, the right number and its source. */
export function Result({ outcome, accent, siblings }: ResultProps<MatchChallenge, MatchAnswer, MatchDetail>) {
  const all = useMemo(() => (siblings?.length ? siblings : [outcome]) as RoundOutcome<MatchChallenge, MatchAnswer, MatchDetail>[], [siblings, outcome]);
  const board = outcome.challenge.board;
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="flex flex-col gap-2">
      {all.map((o, k) => {
        const slot = o.challenge.slot;
        const d = o.detail;
        const fact = board.facts[slot]!;
        const right = board.numbers[d.answer]?.label ?? "?";
        const yours = d.picked >= 0 ? board.numbers[d.picked]?.label : "—";
        const reveal = board.reveals?.[slot];
        return (
          <motion.div key={slot} className="rounded-2xl bg-white/[0.05] px-3 py-2.5" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + k * 0.09 }}>
            <button type="button" className="flex w-full items-center gap-3 text-left" onClick={() => setOpen(open === slot ? null : slot)}>
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${d.correct ? "bg-emerald-500" : "bg-red-500/80"}`}>
                {d.correct ? <Check size={13} strokeWidth={3} /> : <X size={13} strokeWidth={3} />}
              </span>
              <span className="min-w-0 flex-1 text-[13px] leading-snug text-white/85">{fact.clue}</span>
              <span className="shrink-0 text-right">
                <span className="block font-display text-[16px] font-bold tnum" style={{ color: d.correct ? undefined : accent }}>{right}</span>
                {!d.correct && <span className="block text-[11px] text-white/40 line-through tnum">{yours}</span>}
              </span>
              <span className="w-9 shrink-0 text-right text-[12px] font-semibold text-white/50 tnum">{o.score.toFixed(1)}</span>
            </button>
            {open === slot && reveal && <RevealNote reveal={reveal} delay={0} />}
          </motion.div>
        );
      })}
      {all.length > 1 && <p className="mt-1 text-[11px] text-white/35">Tap a fact for its source.</p>}
    </div>
  );
}

export function Mini({ outcome, siblings }: ResultProps<MatchChallenge, MatchAnswer, MatchDetail>) {
  const all = siblings?.length ? siblings : [outcome];
  return (
    <div className="flex h-full items-center justify-center gap-1.5">
      {all.map((o, i) => (
        <span key={i} className={`h-3 w-3 rounded-full ${(o.detail as MatchDetail).correct ? "bg-emerald-400" : "bg-white/20"}`} />
      ))}
    </div>
  );
}
