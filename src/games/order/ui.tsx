"use client";

import { Check, GripVertical, X } from "lucide-react";
import { flagOf } from "@/lib/format";
import { motion, Reorder, useDragControls } from "motion/react";
import { useEffect, useState } from "react";
import { Question } from "@/components/knowledge/Question";
import { SubmitButton } from "@/components/shell/Paused";
import { formatValue } from "@/lib/format";
import { t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import type { OrderAnswer, OrderChallenge, OrderDetail } from "./core";

function Row({ id, name, rank, accent, selected, onTap }: { id: number; name: string; rank: number; accent: string; selected: boolean; onTap: () => void }) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={id}
      dragListener={false}
      dragControls={controls}
      className="relative flex min-h-[56px] items-center gap-3 rounded-[18px] px-3 sm:min-h-[62px]"
      style={{ background: selected ? `${accent}30` : "rgba(255,255,255,0.06)", boxShadow: selected ? `inset 0 0 0 2px ${accent}` : undefined }}
      whileDrag={{ scale: 1.04, boxShadow: "0 18px 40px -12px rgba(0,0,0,.65)", background: "rgba(60,60,64,0.98)", zIndex: 5 }}
      transition={{ type: "spring", stiffness: 520, damping: 40 }}
    >
      <span className="w-6 text-center font-display text-[18px] font-bold text-white/35 tnum">{rank}</span>
      <button type="button" className="flex-1 py-3 text-left font-display text-[18px] font-semibold tracking-[-0.01em] sm:text-[20px]" onClick={onTap}>
        {name}
      </button>
      <span
        className="grid h-11 w-11 shrink-0 cursor-grab touch-none place-items-center rounded-xl text-white/45 active:cursor-grabbing"
        onPointerDown={(e) => controls.start(e)}
        aria-label={`Drag ${name}`}
      >
        <GripVertical size={20} />
      </span>
    </Reorder.Item>
  );
}

export function Play({ challenge: c, accent, onSubmit, busy }: PlayProps<OrderChallenge, OrderAnswer>) {
  const [order, setOrder] = useState<number[]>(() => c.items.map((_, i) => i));
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setOrder(c.items.map((_, i) => i)), [c]);
  // Tap one card, then another: they swap. A simple alternative to dragging.
  const tap = (id: number) => {
    if (sel === null) return setSel(id);
    if (sel === id) return setSel(null);
    setOrder((o) => {
      const a = o.indexOf(sel), b = o.indexOf(id);
      const n = [...o];
      n[a] = id;
      n[b] = sel;
      return n;
    });
    setSel(null);
  };
  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-10 sm:pb-8">
      <Question kicker={c.title} text={`Highest first: which ${c.property}?`} accent={accent} size="sm" />
      <div className="mt-1 flex items-center justify-between text-[12px] font-semibold uppercase tracking-[0.08em] text-white/35">
        <span>▲ highest</span>
        <span>drag, or tap two to swap</span>
      </div>
      <Reorder.Group axis="y" values={order} onReorder={setOrder} className="mt-2 flex min-h-0 flex-1 flex-col gap-2 overflow-visible">
        {order.map((id, rank) => (
          <Row key={id} id={id} name={c.items[id]?.name ?? ""} rank={rank + 1} accent={accent} selected={sel === id} onTap={() => tap(id)} />
        ))}
      </Reorder.Group>
      <div className="mt-3 flex items-center justify-between">
        <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-white/35">▼ lowest</span>
        <SubmitButton onClick={() => onSubmit({ order })} disabled={busy} label={t.play.submit} className="!h-16 !w-16" />
      </div>
    </div>
  );
}

export function Result({ outcome, accent }: ResultProps<OrderChallenge, OrderAnswer, OrderDetail>) {
  const c = outcome.challenge;
  const values = c.answer!.values;
  const truth = outcome.detail.truth;
  const [shown, setShown] = useState<number[]>(outcome.answer.order);
  useEffect(() => {
    const id = window.setTimeout(() => setShown(truth), 650);
    return () => window.clearTimeout(id);
  }, [truth]);
  const max = Math.max(...values);
  const posSums = outcome.community?.avg;
  return (
    <div className="flex flex-col gap-2">
      <div className="mb-1 text-[14px] text-white/60">
        <b className="text-white">{outcome.detail.pairs}/10</b> pairs in the right order
      </div>
      {shown.map((id) => {
        const myPos = outcome.answer.order.indexOf(id);
        const truePos = truth.indexOf(id);
        const ok = myPos === truePos;
        const avgPos = posSums?.[`pos:${id}`];
        return (
          <motion.div key={id} layout transition={{ type: "spring", stiffness: 300, damping: 30 }} className="relative overflow-hidden rounded-[16px] bg-white/[0.06] px-3 py-2.5">
            <motion.div className="absolute inset-y-0 left-0 rounded-[16px]" style={{ background: `${accent}2e`, width: `${(100 * (values[id] as number)) / max}%` }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.9, duration: 0.6 }} />
            <div className="relative flex items-center gap-3">
              <span className="w-5 text-center font-display font-bold text-white/40 tnum">{truePos + 1}</span>
              <span className="flex-1 truncate font-semibold">{c.items[id]?.cc && <span className="mr-2" aria-hidden>{flagOf(c.items[id]?.cc)}</span>}{c.items[id]?.name}</span>
              <span className="font-display text-[15px] font-bold tnum">{formatValue(values[id] as number, c.unit)}</span>
              <span className={`grid h-6 w-6 place-items-center rounded-full ${ok ? "bg-white text-black" : "bg-white/10 text-white/60"}`} title={ok ? "right spot" : `you had it at #${myPos + 1}`}>
                {ok ? <Check size={14} strokeWidth={3} /> : <X size={14} />}
              </span>
            </div>
            {avgPos !== undefined && <div className="relative mt-0.5 pl-8 text-[11px] text-white/40">players placed it at #{(avgPos + 1).toFixed(1)} on average</div>}
          </motion.div>
        );
      })}
      {outcome.community?.avg?.perfect !== undefined && (
        <p className="mt-1 text-[13px] text-white/45">{Math.round((outcome.community.avg.perfect ?? 0) * 100)}% of players got the order exactly right.</p>
      )}
    </div>
  );
}

export function Mini({ outcome, accent }: ResultProps<OrderChallenge, OrderAnswer, OrderDetail>) {
  return (
    <div className="absolute inset-3 flex flex-col justify-center gap-1.5">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="h-2.5 rounded-full" style={{ width: `${100 - i * 16}%`, background: i < outcome.detail.pairs / 2 ? accent : "rgba(255,255,255,.25)" }} />
      ))}
    </div>
  );
}
