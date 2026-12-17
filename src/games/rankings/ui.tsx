"use client";

import { MiniNumber } from "@/components/ui/Mini";

import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { motion, Reorder, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { Flag } from "@/components/geo/Flag";
import { Aurora, DriftingOutline, SpinningGlobe } from "@/components/geo/GeoBackdrop";
import { Question } from "@/components/knowledge/Question";
import { SubmitButton } from "@/components/shell/Paused";
import { StatRow } from "@/components/results/Stats";
import { formatValue } from "@/lib/format";
import { t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import type { RankingsAnswer, RankingsChallenge, RankingsDetail } from "./core";

export function Play({ challenge: c, accent, onSubmit, busy }: PlayProps<RankingsChallenge, RankingsAnswer>) {
  const [order, setOrder] = useState(() => c.items.map((_, i) => i));
  const [sel, setSel] = useState<number | null>(null);
  // Tap one, then tap where it goes: the two swap.
  const tap = (idx: number) => {
    if (sel === null) return setSel(idx);
    if (sel !== idx) {
      const next = [...order];
      const a = next.indexOf(sel), b = next.indexOf(idx);
      [next[a], next[b]] = [next[b]!, next[a]!];
      setOrder(next);
    }
    setSel(null);
  };
  return (
    <div className="absolute inset-0 isolate flex flex-col px-5 pb-6 pt-16 game-surface sm:px-10 sm:pb-8">
      <Aurora accent={accent} />
      <SpinningGlobe accent={accent} corner="tr" size={360} opacity={0.12} />
      <Question kicker={c.year ? `${c.year}` : undefined} text={`${c.label}: sort from highest to lowest.`} accent={accent} />
      <div className="flex min-h-0 flex-1 flex-col justify-center py-2">
        <div className="mb-1.5 flex items-center gap-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-white/40"><ArrowUp size={13} /> highest</div>
        <Reorder.Group axis="y" values={order} onReorder={setOrder} className="flex flex-col gap-2">
          {order.map((idx, pos) => {
            const it = c.items[idx]!;
            return (
              <Reorder.Item
                key={idx}
                value={idx}
                onClick={() => tap(idx)}
                className="flex cursor-grab items-center gap-3 rounded-2xl bg-white/[0.06] px-3 py-2 active:cursor-grabbing [@media(min-height:720px)]:py-2.5"
                style={sel === idx ? { boxShadow: `0 0 0 2px ${accent}`, background: `${accent}22` } : undefined}
                whileDrag={{ scale: 1.03, boxShadow: "0 12px 30px -10px rgba(0,0,0,0.6)" }}
              >
                <span className="w-5 text-center font-display text-[17px] font-bold text-white/45 tnum">{pos + 1}</span>
                <Flag cc={it.cc} size={26} rounded={4} />
                <span className="flex-1 text-[16px] font-semibold">{it.name}</span>
                <DriftingOutline cc={it.cc} accent={accent} w={60} h={40} fill={0.25} stroke={0.6} delay={0.1 + pos * 0.08} drift={0} className="h-8 w-12 shrink-0" />
                <GripVertical size={18} className="text-white/35" />
              </Reorder.Item>
            );
          })}
        </Reorder.Group>
        <div className="mt-1.5 flex items-center gap-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-white/40"><ArrowDown size={13} /> lowest</div>
      </div>
      {/* The hint shares the row with Submit, so the list keeps its room on short phones. */}
      <div className="flex items-center justify-between gap-3">
        <p className="text-[12px] text-white/35">Drag, or tap two countries to swap them.</p>
        <SubmitButton onClick={() => onSubmit({ order })} disabled={busy} label={t.play.submit} className="!h-16 !w-16" />
      </div>
    </div>
  );
}

export function Result({ outcome, accent }: ResultProps<RankingsChallenge, RankingsAnswer, RankingsDetail>) {
  const c = outcome.challenge;
  const d = outcome.detail;
  const reduce = useReducedMotion();
  // Start in the player's order, then glide into the true order.
  const [shown, setShown] = useState(reduce ? d.correctOrder : outcome.answer.order);
  useEffect(() => {
    if (reduce) return;
    const id = window.setTimeout(() => setShown(d.correctOrder), 700);
    return () => clearTimeout(id);
  }, [d.correctOrder, reduce]);
  const settled = shown === d.correctOrder;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[14px] font-semibold uppercase tracking-[0.06em] text-white/45">{c.label}{c.year ? ` · ${c.year}` : ""}</p>
      <div className="flex flex-col gap-1.5">
        {shown.map((idx, pos) => {
          const mine = outcome.answer.order.indexOf(idx);
          const right = d.correctOrder.indexOf(idx) === mine;
          return (
            <motion.div layout key={idx} transition={{ type: "spring", stiffness: 260, damping: 28 }} className="flex items-center gap-3 rounded-xl bg-white/[0.04] px-3 py-2">
              <span className="w-5 text-center font-display text-[16px] font-bold text-white/45 tnum">{pos + 1}</span>
              <Flag cc={c.items[idx]!.cc} size={20} rounded={3} />
              <span className="flex-1 truncate text-[15px] font-semibold">{c.items[idx]!.name}</span>
              <motion.span className="text-right" initial={{ opacity: 0 }} animate={{ opacity: settled ? 1 : 0 }} transition={{ delay: 0.3 + pos * 0.08 }}>
                <span className="block font-display text-[15px] font-bold tnum">{formatValue(d.values[idx]!, c.unit)}</span>
                <span className="block text-[11px] text-white/40">#{d.ranks[idx]} of {d.of}</span>
              </motion.span>
              <span className="w-12 text-right text-[11px] font-semibold" style={{ color: right ? "#4ade80" : accent }}>{right ? "✓" : `you ${mine + 1}`}</span>
            </motion.div>
          );
        })}
      </div>
      <p className="text-[12px] text-white/40">Rank among the {d.of} countries and territories with data{c.year ? ` for ${c.year}` : ""}.</p>
      <StatRow stats={[{ label: "pairs right", value: `${d.pairs}/10`, color: accent }]} />
    </div>
  );
}

export function Mini({ outcome, accent }: ResultProps<RankingsChallenge, RankingsAnswer, RankingsDetail>) {
  return (
    <MiniNumber value={`${outcome.detail.pairs}/10`} color={accent} sub="pairs right" />
  );
}
