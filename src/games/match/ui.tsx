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

function Chip({ label, layoutId, accent, active, status, onClick, disabled }: { label: string; layoutId: string; accent: string; active?: boolean; status?: Status; onClick?: () => void; disabled?: boolean }) {
  const locked = status === "locked";
  return (
    <motion.button
      layout
      layoutId={layoutId}
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="relative inline-flex h-11 min-w-[64px] items-center justify-center gap-1 rounded-xl px-3 font-display text-[16px] font-bold tracking-[-0.02em] tnum disabled:cursor-default"
      style={{
        background: locked ? "#22c55e" : active ? accent : "rgba(255,255,255,0.10)",
        color: locked || active ? "#07140b" : "#fff",
        boxShadow: active ? `0 0 0 3px ${accent}40, 0 10px 24px -10px ${accent}` : "inset 0 0 0 1px rgba(255,255,255,0.08)",
      }}
      whileTap={disabled ? undefined : { scale: 0.94 }}
      transition={{ type: "spring", stiffness: 520, damping: 34 }}
    >
      {label}
      {locked && <Check size={14} strokeWidth={3} />}
    </motion.button>
  );
}

function FactRow({ i, clue, kind, children, onTap, accent, target, shakeKey }: { i: number; clue: string; kind: string; children?: React.ReactNode; onTap: () => void; accent: string; target: boolean; shakeKey: number }) {
  const controls = useAnimationControls();
  const reduce = useReducedMotion();
  useEffect(() => {
    if (shakeKey === 0) return;
    void controls.start(reduce ? { opacity: [1, 0.5, 1] } : { x: [0, -9, 8, -6, 4, 0] }, { duration: 0.42 });
  }, [shakeKey, controls, reduce]);
  return (
    <motion.div
      animate={controls}
      role="button"
      tabIndex={0}
      onClick={onTap}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onTap()}
      className="flex min-h-[56px] cursor-pointer items-center gap-3 rounded-2xl px-3 py-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/40"
      style={{ background: target ? `${accent}1f` : "rgba(255,255,255,0.045)", boxShadow: target ? `inset 0 0 0 1.5px ${accent}80` : undefined }}
    >
      <span className="w-4 shrink-0 text-[12px] font-bold text-white/35 tnum">{i + 1}</span>
      <p className="min-w-0 flex-1 text-[14px] leading-snug text-white/90 sm:text-[15px]">{clue}</p>
      <div className="flex h-11 min-w-[76px] shrink-0 items-center justify-center rounded-xl border border-dashed border-white/15">
        {children ?? <span className="text-[11px] font-semibold uppercase tracking-wider text-white/25">{KIND_LABEL[kind] ?? kind}</span>}
      </div>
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
      window.setTimeout(() => setAssign((a) => a.map((x, i) => (i === fact && x === num ? -1 : x))), 360);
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
    <div className="scroll-y absolute inset-0 flex flex-col px-4 pb-5 pt-16 game-surface sm:px-7 sm:pb-7">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-[19px] font-semibold tracking-[-0.02em] sm:text-[21px]">Match each fact to its number</h2>
        <div className="flex shrink-0 items-center gap-1.5" aria-label={blind ? "No more hints" : `${MATCH_STRIKES - strikes} hints left`}>
          {Array.from({ length: MATCH_STRIKES }, (_, i) => (
            <motion.span key={i} className="grid h-6 w-6 place-items-center rounded-full" animate={{ background: i < strikes ? "#ef4444" : "rgba(255,255,255,0.10)", scale: i < strikes ? [1.3, 1] : 1 }} transition={{ duration: 0.3 }}>
              {i < strikes && <X size={13} strokeWidth={3} className="text-white" />}
            </motion.span>
          ))}
        </div>
      </div>
      <p className="mt-1 text-[12px] text-white/45">{blind ? "Blind from here: no more feedback until you submit." : "Your first two wrong placements are flagged. After that, you play blind."}</p>
      <LayoutGroup>
        <div className="mt-3 flex flex-col gap-2">
          {facts.map((f, i) => (
            <FactRow key={i} i={i} clue={f.clue} kind={f.kind} accent={accent} target={sel?.kind === "fact" && sel.i === i} onTap={() => tapFact(i)} shakeKey={shakes[i]!}>
              {assign[i]! >= 0 ? (
                <Chip label={numbers[assign[i]!]!.label} layoutId={`n${assign[i]}`} accent={accent} status={locked.has(i) ? "locked" : "placed"} onClick={() => tapFact(i)} disabled={locked.has(i)} />
              ) : undefined}
            </FactRow>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {numbers.map((n, i) => (placedNums.has(i) ? <span key={i} className="h-11 min-w-[64px] rounded-xl bg-white/[0.03]" aria-hidden /> : <Chip key={i} label={n.label} layoutId={`n${i}`} accent={accent} active={sel?.kind === "num" && sel.i === i} onClick={() => tapNumber(i)} />))}
        </div>
      </LayoutGroup>
      <div className="mt-auto flex items-center justify-between gap-4 pt-4">
        <span className="text-[12px] text-white/40">{numbers.length - facts.length} numbers are decoys.</span>
        <SubmitButton onClick={() => onSubmit({ assign })} disabled={!filled || busy || pending} />
      </div>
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
