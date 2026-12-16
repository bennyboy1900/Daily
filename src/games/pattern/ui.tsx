"use client";

import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { StatRow } from "@/components/results/Stats";
import { t } from "@/i18n";
import type { PlayProps, ResultProps } from "../ui-types";
import { minSwaps, type PatternAnswer, type PatternChallenge, type PatternDetail } from "./core";

function useElapsed(running: boolean) {
  const [s, setS] = useState(0);
  useEffect(() => {
    if (!running) return;
    const t0 = performance.now();
    const id = window.setInterval(() => setS(Math.floor((performance.now() - t0) / 1000)), 250);
    return () => window.clearInterval(id);
  }, [running]);
  return s;
}

export function Grid({ cols, colors, perm, fixed, selected, onTap, solved, gap = 6, dim = false }: { cols: number; colors: string[]; perm: number[]; fixed: number[]; selected?: number | null; onTap?: (pos: number) => void; solved?: boolean; gap?: number; dim?: boolean }) {
  return (
    <div className="grid h-full w-full" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap }}>
      {perm.map((tile, pos) => {
        const isFixed = fixed.includes(pos);
        const sel = selected === pos;
        return (
          <motion.button
            layout
            key={tile}
            type="button"
            onClick={onTap ? () => onTap(pos) : undefined}
            disabled={!onTap || isFixed}
            className="relative aspect-square outline-none focus-visible:ring-2 focus-visible:ring-white"
            style={{ background: colors[tile], borderRadius: "22%", zIndex: sel ? 2 : 1, cursor: onTap && !isFixed ? "pointer" : "default", opacity: dim ? 0.9 : 1 }}
            animate={{ scale: sel ? 0.86 : 1, boxShadow: sel ? "0 0 0 3px #fff, 0 10px 24px rgba(0,0,0,0.5)" : "0 0 0 0px #fff" }}
            transition={{ layout: { type: "spring", stiffness: 420, damping: 34 }, scale: { type: "spring", stiffness: 500, damping: 26 } }}
            aria-label={isFixed ? "Anchored tile" : `Tile ${pos + 1}`}
          >
            {isFixed && <span className="absolute left-1/2 top-1/2 h-[16%] w-[16%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/35" />}
            {solved && (
              <motion.span className="absolute inset-0 rounded-[22%]" initial={{ opacity: 0 }} animate={{ opacity: [0, 0.55, 0] }} transition={{ delay: 0.03 * ((pos % cols) + Math.floor(pos / cols)), duration: 0.6 }} style={{ background: "#fff" }} />
            )}
          </motion.button>
        );
      })}
    </div>
  );
}

export function Play({ challenge, onSubmit, busy }: PlayProps<PatternChallenge, PatternAnswer>) {
  const [perm, setPerm] = useState(challenge.start);
  const [selected, setSelected] = useState<number | null>(null);
  const [solved, setSolved] = useState(false);
  const moves = useRef<[number, number][]>([]);
  const t0 = useRef(performance.now());
  const pairs = useMemo(() => minSwaps(challenge.start), [challenge.start]);
  const elapsed = useElapsed(!solved);

  const submit = () => onSubmit({ moves: moves.current, elapsedMs: Math.round(performance.now() - t0.current) });

  const tap = (pos: number) => {
    if (solved || busy || challenge.fixed.includes(pos)) return;
    if (selected === null) return setSelected(pos);
    if (selected === pos) return setSelected(null);
    const next = perm.slice();
    [next[selected], next[pos]] = [next[pos] as number, next[selected] as number];
    moves.current.push([selected, pos]);
    setPerm(next);
    setSelected(null);
    if (next.every((tile, i) => tile === i)) {
      setSolved(true);
      const done = Math.round(performance.now() - t0.current);
      window.setTimeout(() => onSubmit({ moves: moves.current, elapsedMs: done }), 750);
    }
  };

  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-8">
      <div className="mb-4 flex items-end justify-between">
        <div>
          <div className="text-[13px] font-semibold uppercase tracking-[0.06em] text-white/45">out of place</div>
          <div className="font-display text-[22px] font-bold tracking-[-0.03em]">{pairs === 1 ? "1 pair" : `${pairs} swaps`}</div>
        </div>
        <div className="text-right">
          <div className="text-[13px] font-semibold uppercase tracking-[0.06em] text-white/45">time</div>
          <div className="font-display text-[22px] font-bold tracking-[-0.03em] tnum">{`${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`}</div>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <div className="aspect-square w-full max-w-[min(100%,520px)]" style={{ maxHeight: "100%" }}>
          <Grid cols={challenge.cols} colors={challenge.colors} perm={perm} fixed={challenge.fixed} selected={selected} onTap={tap} solved={solved} gap={challenge.cols > 6 ? 5 : 7} />
        </div>
      </div>
      <div className="mt-4 flex h-11 items-center justify-center">
        {!solved && moves.current.length > 0 && (
          <button className="btn btn-on-dark-ghost btn-sm" onClick={submit} disabled={busy}>
            I&apos;m stuck, submit
          </button>
        )}
        {solved && <span className="font-display text-[20px] font-bold tracking-tight">restored.</span>}
      </div>
    </div>
  );
}

const fmt = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

export function Result({ outcome }: ResultProps<PatternChallenge, PatternAnswer, PatternDetail>) {
  const c = outcome.challenge;
  const d = outcome.detail;
  const avg = outcome.community?.avg;
  const identity = c.colors.map((_, i) => i);
  return (
    <div className="flex h-full flex-col gap-5">
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <div className="aspect-square h-full max-h-[260px]">
          <Grid cols={c.cols} colors={c.colors} perm={identity} fixed={c.fixed} solved gap={4} />
        </div>
      </div>
      <StatRow
        stats={[
          { label: "your time", value: d.solved ? fmt(d.elapsedMs) : "unsolved" },
          ...(avg?.time !== undefined ? [{ label: "avg time", value: fmt(avg.time) }] : []),
          { label: "moves", value: `${d.moves}`, color: undefined },
          ...(avg?.moves !== undefined ? [{ label: "avg moves", value: avg.moves.toFixed(1) }] : [{ label: "minimum", value: `${d.minMoves}` }]),
        ]}
      />
    </div>
  );
}

export function Mini({ outcome }: ResultProps<PatternChallenge, PatternAnswer, PatternDetail>) {
  const c = outcome.challenge;
  return (
    <div className="grid h-full w-full p-2" style={{ gridTemplateColumns: `repeat(${c.cols}, 1fr)`, gap: 2 }}>
      {c.colors.map((col, i) => (
        <span key={i} style={{ background: col, borderRadius: 3 }} />
      ))}
    </div>
  );
}
