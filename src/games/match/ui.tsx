"use client";

import { Fit } from "@/components/ui/Fit";
import { PhotoThumb } from "@/components/knowledge/Lightbox";
import { Check, ChevronDown, X } from "lucide-react";
import { LayoutGroup, motion, useAnimationControls, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useSize } from "@/lib/hooks/useSize";
import { SubmitButton } from "@/components/shell/Paused";
import { RevealNote } from "@/components/knowledge/RevealNote";
import type { RoundOutcome } from "@/lib/api-types";
import type { PlayProps, ResultProps } from "../ui-types";
import { MATCH_STRIKES, type MatchAnswer, type MatchChallenge, type MatchDetail } from "./core";

const KIND_LABEL: Record<string, string> = { year: "year", percent: "%", people: "people", km: "km", m: "m" };

type Status = "open" | "locked" | "placed";

const chipFace = (accent: string, s: { locked?: boolean; active?: boolean }) => ({
  background: s.locked ? "#22c55e" : s.active ? accent : "linear-gradient(180deg, rgba(255,255,255,0.16), rgba(255,255,255,0.08))",
  color: s.locked || s.active ? "#07140b" : "#fff",
  boxShadow: s.active ? `0 0 0 3px ${accent}45, 0 14px 30px -12px ${accent}` : "inset 0 1px 0 rgba(255,255,255,0.14), 0 6px 14px -8px rgba(0,0,0,0.6)",
});
const CHIP = "relative inline-flex items-center justify-center gap-1 rounded-[14px] px-3 font-display font-bold tracking-[-0.02em] tnum";

/** A number in the bank: a real button. Picked up, it lifts and glows in the accent. */
function BankChip({ label, layoutId, accent, active, onClick, delay = 0 }: { label: string; layoutId: string; accent: string; active: boolean; onClick: () => void; delay?: number }) {
  return (
    <motion.button
      layout
      layoutId={layoutId}
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`${CHIP} h-12 w-full text-[17px] outline-none focus-visible:ring-2 focus-visible:ring-white/60`}
      style={chipFace(accent, { active })}
      initial={{ opacity: 0, y: 14, scale: 0.8 }}
      animate={{ opacity: 1, y: active ? -4 : 0, scale: 1 }}
      whileTap={{ scale: 0.94 }}
      transition={{ type: "spring", stiffness: 520, damping: 32, delay }}
    >
      {label}
    </motion.button>
  );
}

/** A number docked in a slot: no button of its own (the whole card is the control). */
function SlotChip({ label, layoutId, accent, status }: { label: string; layoutId: string; accent: string; status: Status }) {
  const locked = status === "locked";
  return (
    <motion.span layout layoutId={layoutId} className={`${CHIP} h-11 min-w-[78px] text-[16px]`} style={chipFace(accent, { locked })} transition={{ type: "spring", stiffness: 520, damping: 34 }}>
      {label}
      {locked && <Check size={14} strokeWidth={3} />}
    </motion.span>
  );
}

function FactRow({ i, clue, kind, photo, children, onTap, accent, target, armed, locked, shakeKey }: { i: number; clue: string; kind: string; photo?: string; children?: React.ReactNode; onTap: () => void; accent: string; target: boolean; armed: boolean; locked: boolean; shakeKey: number }) {
  const controls = useAnimationControls();
  const reduce = useReducedMotion();
  useEffect(() => {
    if (shakeKey === 0) return;
    void controls.start(reduce ? { opacity: [1, 0.5, 1] } : { x: [0, -9, 8, -6, 4, 0], backgroundColor: ["rgba(239,68,68,0.25)", "rgba(255,255,255,0.05)"] }, { duration: 0.5 });
  }, [shakeKey, controls, reduce]);
  const empty = !children;
  const unit = KIND_LABEL[kind] ?? kind;
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i, type: "spring", stiffness: 260, damping: 26 }}>
      <motion.div
        animate={controls}
        role="button"
        tabIndex={locked ? -1 : 0}
        aria-disabled={locked}
        aria-label={`Fact ${i + 1}: ${clue}. ${empty ? (armed ? "Place the number here" : "Empty") : locked ? "Correct, locked" : "Tap to take the number back"}`}
        data-testid="match-fact"
        data-empty={empty ? "true" : "false"}
        onClick={onTap}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onTap())}
        className="relative flex min-h-[62px] cursor-pointer items-center gap-3 rounded-[18px] py-2 pl-3 pr-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/40"
        style={{
          background: locked ? "rgba(34,197,94,0.10)" : target ? `${accent}22` : "rgba(255,255,255,0.05)",
          boxShadow: locked ? "inset 0 0 0 1.5px rgba(34,197,94,0.55)" : target ? `inset 0 0 0 1.5px ${accent}` : "inset 0 0 0 1px rgba(255,255,255,0.06)",
        }}
      >
        {photo ? <PhotoThumb src={photo} alt={clue} className="h-11 w-11" rounded={12} /> : <span className="w-4 shrink-0 font-display text-[13px] font-bold text-white/35 tnum">{i + 1}</span>}
        <p className="min-w-0 flex-1 text-[14px] font-medium leading-snug text-white/90 sm:text-[14.5px]">{clue}</p>
        {/* The slot: a socket the number snaps into. */}
        <motion.div
          className="grid h-11 min-w-[86px] shrink-0 place-items-center rounded-[14px]"
          style={{ background: empty ? "rgba(0,0,0,0.35)" : "transparent", boxShadow: empty ? `inset 0 0 0 1.5px ${armed ? accent : "rgba(255,255,255,0.12)"}` : undefined }}
          animate={empty && armed && !reduce ? { scale: [1, 1.04, 1] } : { scale: 1 }}
          transition={empty && armed ? { duration: 1.1, repeat: Infinity, ease: "easeInOut", delay: i * 0.08 } : { duration: 0.2 }}
        >
          {children ?? <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: armed ? accent : "rgba(255,255,255,0.35)" }}>{unit}</span>}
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
  const [root, size] = useSize<HTMLDivElement>();
  // Desktop: the bank stands beside the facts; phone: under them, sticky while scrolling.
  const wide = size.width >= 560;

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
      // flagged wrong: bounce the number back to the bank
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

  const hint = sel?.kind === "num" ? "now tap its fact" : sel?.kind === "fact" ? "now tap a number" : "pick a number";
  const bank = (
    <div data-testid="match-tray" className={wide ? "grid grid-cols-2 gap-2" : "grid grid-cols-4 gap-2"}>
      {numbers.map((n, i) =>
        placedNums.has(i) ? (
          <span key={i} className="h-12 rounded-[14px] border border-dashed border-white/10" aria-hidden />
        ) : (
          <BankChip key={i} delay={0.3 + i * 0.035} label={n.label} layoutId={`n${i}`} accent={accent} active={sel?.kind === "num" && sel.i === i} onClick={() => tapNumber(i)} />
        ),
      )}
    </div>
  );
  const status = (
    <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.08em] text-white/40">
      <span style={{ color: sel ? accent : undefined }}>{hint}</span>
      <span className="tnum">{done}/{facts.length}</span>
    </div>
  );
  const submit = <SubmitButton onClick={() => onSubmit({ assign })} disabled={!filled || busy || pending} className="shrink-0" />;

  return (
    <div ref={root} className="absolute inset-0 flex flex-col game-surface">
      <div className="px-4 pt-16 sm:px-7">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[20px] font-bold tracking-[-0.03em] sm:text-[22px]">Which number goes where?</h2>
            <p className="mt-0.5 text-[12px] text-white/45">{blind ? "Blind now: no more hints until you submit." : `Your first ${MATCH_STRIKES} mistakes are flagged, then you play blind. ${numbers.length - facts.length} numbers are decoys.`}</p>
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
      {size.width > 0 && (
        <LayoutGroup>
          {wide ? (
            <div className="mt-4 flex min-h-0 flex-1 gap-4 px-7 pb-7">
              <div className="relative min-h-0 flex-1">
                <Fit className="flex flex-col gap-2">
                {facts.map((f, i) => (
                  <FactRow key={i} i={i} clue={f.clue} kind={f.kind} photo={f.photo} accent={accent} target={sel?.kind === "fact" && sel.i === i} armed={sel?.kind === "num"} locked={locked.has(i)} onTap={() => tapFact(i)} shakeKey={shakes[i]!}>
                    {assign[i]! >= 0 ? <SlotChip label={numbers[assign[i]!]!.label} layoutId={`n${assign[i]}`} accent={accent} status={locked.has(i) ? "locked" : "placed"} /> : undefined}
                  </FactRow>
                ))}
                </Fit>
              </div>
              <aside className="flex w-[184px] shrink-0 flex-col gap-3">
                {status}
                {bank}
                <div className="mt-auto flex justify-end">{submit}</div>
              </aside>
            </div>
          ) : (
            <div className="mt-3 flex min-h-0 flex-1 flex-col">
              <div className="relative min-h-0 flex-1">
              <Fit className="flex flex-col justify-end gap-2 px-4">
                {facts.map((f, i) => (
                  <FactRow key={i} i={i} clue={f.clue} kind={f.kind} photo={f.photo} accent={accent} target={sel?.kind === "fact" && sel.i === i} armed={sel?.kind === "num"} locked={locked.has(i)} onTap={() => tapFact(i)} shakeKey={shakes[i]!}>
                    {assign[i]! >= 0 ? <SlotChip label={numbers[assign[i]!]!.label} layoutId={`n${assign[i]}`} accent={accent} status={locked.has(i) ? "locked" : "placed"} /> : undefined}
                  </FactRow>
                ))}
              </Fit>
              </div>
              {/* Bank right under the cards; the cards above scale down instead of scrolling. */}
              <div className="mt-2 shrink-0 px-4 pb-5 pt-1">
                {status}
                <div className="mt-2 flex items-end gap-3">
                  <div className="min-w-0 flex-1">{bank}</div>
                  {submit}
                </div>
              </div>
            </div>
          )}
        </LayoutGroup>
      )}
    </div>
  );
}

/**
 * Board reveal: the five cards stay where they were. Each slot shows your number next to
 * the right one (wrong ones struck through), the pair's points, and the source on demand.
 */
export function Result({ outcome, accent, siblings }: ResultProps<MatchChallenge, MatchAnswer, MatchDetail>) {
  const all = useMemo(() => (siblings?.length ? siblings : [outcome]) as RoundOutcome<MatchChallenge, MatchAnswer, MatchDetail>[], [siblings, outcome]);
  const board = outcome.challenge.board;
  const [open, setOpen] = useState<number | null>(all.length === 1 ? all[0]!.challenge.slot : null);
  const reduce = useReducedMotion();
  const right = all.filter((o) => o.detail.correct).length;
  return (
    <div className="relative min-h-0 flex-1">
      <Fit className="flex flex-col">
      {all.length > 1 && (
        <div className="mb-3">
          <h2 className="font-display text-[20px] font-bold tracking-[-0.03em] sm:text-[22px]">{right} of {all.length} pairs right</h2>
          <p className="mt-0.5 text-[12px] text-white/45">Tap a card for its source.</p>
        </div>
      )}
      <div className="flex flex-col gap-2">
        {all.map((o, k) => {
          const slot = o.challenge.slot;
          const d = o.detail;
          const fact = board.facts[slot]!;
          const rightLabel = board.numbers[d.answer]?.label ?? "?";
          const yours = d.picked >= 0 ? board.numbers[d.picked]?.label : null;
          const reveal = board.reveals?.[slot];
          const isOpen = open === slot;
          return (
            <div key={slot}>
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : slot)}
                aria-expanded={isOpen}
                className="flex min-h-[62px] w-full items-center gap-3 rounded-[18px] py-2 pl-3 pr-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                style={{ background: d.correct ? "rgba(34,197,94,0.10)" : "rgba(239,68,68,0.08)", boxShadow: d.correct ? "inset 0 0 0 1.5px rgba(34,197,94,0.5)" : "inset 0 0 0 1.5px rgba(239,68,68,0.45)" }}
              >
                <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${d.correct ? "bg-emerald-500" : "bg-red-500/85"}`} aria-label={d.correct ? "right" : "wrong"}>
                  {d.correct ? <Check size={12} strokeWidth={3} /> : <X size={12} strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-medium leading-snug text-white/90">{fact.clue}</span>
                  <span className="mt-0.5 block text-[11.5px] font-semibold text-white/40 tnum">
                    +{o.score.toFixed(1)}
                    {d.correct && d.misses > 0 ? ` · after ${d.misses} flagged miss${d.misses > 1 ? "es" : ""}` : ""}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-1.5">
                  {!d.correct && (
                    <span className={`${CHIP} order-first h-6 min-w-0 !rounded-[9px] !px-2 text-[12px] text-white/55 line-through decoration-red-400 decoration-2 sm:h-9 sm:min-w-[56px] sm:!rounded-[14px] sm:text-[13px]`} style={{ background: "rgba(255,255,255,0.06)" }} aria-label={`you: ${yours ?? "nothing"}`}>
                      {yours ?? "—"}
                    </span>
                  )}
                  <motion.span
                    className={`${CHIP} h-10 min-w-[68px] text-[15px] sm:h-11 sm:min-w-[78px] sm:text-[16px]`}
                    style={d.correct ? chipFace(accent, { locked: true }) : { background: "#fff", color: "#111" }}
                    initial={reduce ? false : { scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.25 + k * 0.08, type: "spring", stiffness: 420, damping: 26 }}
                    aria-label={`right: ${rightLabel}`}
                  >
                    {rightLabel}
                    {d.correct && <Check size={14} strokeWidth={3} />}
                  </motion.span>
                  {reveal && <ChevronDown size={14} className={`hidden text-white/35 transition-transform sm:block ${isOpen ? "rotate-180" : ""}`} />}
                </span>
              </button>
              {isOpen && reveal && <RevealNote reveal={reveal} delay={0} />}
            </div>
          );
        })}
      </div>
      </Fit>
    </div>
  );
}

/** Recap tile of one pair: the right number, yours struck through when wrong. */
export function Mini({ outcome, siblings }: ResultProps<MatchChallenge, MatchAnswer, MatchDetail>) {
  if (siblings?.length) {
    return (
      <div className="flex h-full items-center justify-center gap-1.5">
        {siblings.map((o, i) => (
          <span key={i} className={`h-3 w-3 rounded-full ${(o.detail as MatchDetail).correct ? "bg-emerald-400" : "bg-white/20"}`} />
        ))}
      </div>
    );
  }
  const d = outcome.detail;
  const b = outcome.challenge.board;
  return (
    <div className="absolute inset-0 grid place-items-center" style={{ background: d.correct ? "rgba(34,197,94,0.14)" : "rgba(239,68,68,0.10)" }}>
      <div className="text-center leading-tight">
        <div className="font-display text-[15px] font-bold tnum">{b.numbers[d.answer]?.label}</div>
        {!d.correct && <div className="text-[11px] text-white/45 line-through tnum">{d.picked >= 0 ? b.numbers[d.picked]?.label : "—"}</div>}
      </div>
    </div>
  );
}

/** Recap row of one pair for the final: the fact, the right number, yours if wrong. */
export function Line({ outcome }: ResultProps<MatchChallenge, MatchAnswer, MatchDetail>) {
  const d = outcome.detail;
  const b = outcome.challenge.board;
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${d.correct ? "bg-emerald-500" : "bg-red-500/85"}`}>{d.correct ? <Check size={13} strokeWidth={3} /> : <X size={13} strokeWidth={3} />}</span>
      <span className="min-w-0 flex-1 truncate text-[13.5px] text-white/85">{b.facts[outcome.challenge.slot]?.clue}</span>
      {!d.correct && <span className="shrink-0 text-[12px] text-white/40 line-through tnum">{d.picked >= 0 ? b.numbers[d.picked]?.label : "—"}</span>}
      <span className="shrink-0 font-display text-[15px] font-bold tnum">{b.numbers[d.answer]?.label}</span>
    </span>
  );
}
