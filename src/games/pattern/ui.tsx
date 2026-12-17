"use client";

import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { StatRow } from "@/components/results/Stats";
import { t } from "@/i18n";
import { useSquare } from "@/lib/hooks/useSquare";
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

/** Square grid of square tiles. `size` is the measured side in px. */
export function Grid({ cols, rows = cols, colors, perm, fixed, selected, onTap, solved, size, gap = 6, intro = false, glow, markFixed = false }: { cols: number; rows?: number; colors: string[]; perm: number[]; fixed: number[]; selected?: number | null; onTap?: (pos: number) => void; solved?: boolean; size?: number; gap?: number; intro?: boolean; glow?: ReadonlySet<number>; markFixed?: boolean }) {
  const radius = Math.max(cols, rows) >= 7 ? "18%" : "22%";
  // Non-square grids keep square tiles: the long side gets `size`.
  const long = Math.max(cols, rows);
  const w = size !== undefined ? (size * cols) / long : "100%", h = size !== undefined ? (size * rows) / long : "100%";
  return (
    <div
      className="grid"
      style={{ width: w, height: h, gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`, gap }}
    >
      {perm.map((tile, pos) => {
        const isFixed = fixed.includes(pos);
        const sel = selected === pos;
        const x = pos % cols, y = Math.floor(pos / cols);
        return (
          <motion.button
            layout
            key={tile}
            type="button"
            onClick={onTap ? () => onTap(pos) : undefined}
            disabled={!onTap || isFixed}
            className="relative outline-none focus-visible:ring-2 focus-visible:ring-white"
            style={{ background: colors[tile], borderRadius: radius, zIndex: sel ? 2 : 1, cursor: onTap && !isFixed ? "pointer" : "default" }}
            initial={intro ? { opacity: 0, scale: 0.4 } : false}
            animate={{ opacity: 1, scale: sel ? 0.84 : 1, boxShadow: sel ? "0 0 0 3px #fff, 0 10px 24px rgba(0,0,0,0.5)" : "0 0 0 0px #fff" }}
            transition={{
              layout: { type: "spring", stiffness: 420, damping: 34 },
              scale: { type: "spring", stiffness: 500, damping: 26, delay: intro ? 0.025 * (x + y) : 0 },
              opacity: { duration: 0.2, delay: intro ? 0.025 * (x + y) : 0 },
            }}
            aria-label={isFixed ? "Fixed corner" : `Tile ${pos + 1}`}
          >
            {markFixed && isFixed && <span className="pointer-events-none absolute left-1/2 top-1/2 h-[16%] w-[16%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/25" />}
            {glow?.has(pos) && (
              <motion.span key={`g${tile}`} className="pointer-events-none absolute -inset-[3px] rounded-[26%]" initial={{ opacity: 1, scale: 0.9 }} animate={{ opacity: 0, scale: 1.25 }} transition={{ duration: 0.7 }} style={{ boxShadow: "0 0 0 3px #fff" }} />
            )}
            {solved && (
              <motion.span className="absolute inset-0" style={{ background: "#fff", borderRadius: radius }} initial={{ opacity: 0 }} animate={{ opacity: [0, 0.55, 0] }} transition={{ delay: 0.03 * (x + y), duration: 0.6 }} />
            )}
          </motion.button>
        );
      })}
    </div>
  );
}

/** One pip per swapped pair; pips fill as pairs are repaired. */
function Pips({ total, done, accent }: { total: number; done: number; accent: string }) {
  return (
    <div className="flex items-center gap-1.5" aria-label={`${done} of ${total} pairs fixed`}>
      {Array.from({ length: total }, (_, i) => (
        <motion.span
          key={i}
          className="h-2.5 rounded-full"
          initial={false}
          animate={{ width: i < done ? 22 : 10, background: i < done ? accent : "rgba(255,255,255,0.42)" }}
          transition={{ type: "spring", stiffness: 380, damping: 26 }}
        />
      ))}
    </div>
  );
}

export function Play({ challenge, accent, onSubmit, busy }: PlayProps<PatternChallenge, PatternAnswer>) {
  const identity = useMemo(() => challenge.start.map((_, i) => i), [challenge.start]);
  // Peek rounds open on the solved picture, then the swapped tiles fly to their wrong places.
  const [perm, setPerm] = useState(challenge.peekMs ? identity : challenge.start);
  const [peeking, setPeeking] = useState(!!challenge.peekMs);
  useEffect(() => {
    if (!challenge.peekMs) return;
    const id = window.setTimeout(() => {
      setPerm(challenge.start);
      setPeeking(false);
      t0.current = performance.now();
    }, challenge.peekMs);
    return () => window.clearTimeout(id);
  }, [challenge.peekMs, challenge.start]);
  const [selected, setSelected] = useState<number | null>(null);
  const [solved, setSolved] = useState(false);
  const [glow, setGlow] = useState<ReadonlySet<number>>(new Set());
  const [box, size] = useSquare(560);
  const moves = useRef<[number, number][]>([]);
  const t0 = useRef(performance.now());
  const pairs = useMemo(() => minSwaps(challenge.start), [challenge.start]);
  const left = useMemo(() => minSwaps(perm), [perm]);
  const elapsed = useElapsed(!solved && !peeking);

  const submit = () => onSubmit({ moves: moves.current, elapsedMs: Math.round(performance.now() - t0.current) });

  const tap = (pos: number) => {
    if (solved || busy || peeking || challenge.fixed.includes(pos)) return;
    if (selected === null) return setSelected(pos);
    if (selected === pos) return setSelected(null);
    const next = perm.slice();
    [next[selected], next[pos]] = [next[pos] as number, next[selected] as number];
    moves.current.push([selected, pos]);
    setPerm(next);
    setGlow(new Set([selected, pos].filter((p) => next[p] === p)));
    setSelected(null);
    if (next.every((tile, i) => tile === i)) {
      setSolved(true);
      const done = Math.round(performance.now() - t0.current);
      window.setTimeout(() => onSubmit({ moves: moves.current, elapsedMs: done }), 900);
    }
  };

  return (
    <div className="absolute inset-0 flex flex-col px-5 pb-6 pt-16 game-surface sm:px-8">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[13px] font-semibold text-white/70">{pairs === 1 ? "one pair is swapped" : `${pairs} pairs are swapped`}</div>
          <div className="mt-1.5">
            <Pips total={pairs} done={peeking ? 0 : Math.max(0, pairs - left)} accent={accent} />
          </div>
        </div>
        <div className="text-right">
          <div className="text-[13px] font-semibold text-white/60">time</div>
          <div className="font-display text-[22px] font-bold tracking-[-0.03em] tnum">{`${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`}</div>
        </div>
      </div>
      <div ref={box} className="flex min-h-0 flex-1 items-center justify-center">
        {size > 0 && <Grid cols={challenge.cols} rows={challenge.rows} colors={challenge.colors} perm={perm} fixed={challenge.fixed} selected={selected} onTap={tap} solved={solved} size={size} gap={Math.max(challenge.cols, challenge.rows) > 6 ? 5 : 7} intro glow={glow} markFixed />}
      </div>
      <div className="mt-4 flex min-h-11 items-center justify-center gap-3 text-center text-[14px] font-medium leading-snug text-white/65">
        {solved ? (
          <motion.span className="font-display text-[20px] font-bold tracking-tight text-white" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>restored.</motion.span>
        ) : moves.current.length > 0 ? (
          <button className="btn btn-on-dark-ghost btn-sm" onClick={submit} disabled={busy}>
            I&apos;m stuck, submit
          </button>
        ) : (
          <span>{peeking ? "remember the picture…" : `tap two tiles to swap them · ${HINT[challenge.variant ?? "classic"] ?? "marked tiles stay put"}`}</span>
        )}
      </div>
    </div>
  );
}

const HINT: Partial<Record<NonNullable<PatternChallenge["variant"]>, string>> = {
  cross: "the cross stays put",
  radial: "marked tiles stay put",
  classic: "marked corners stay put",
  pastel: "marked corners stay put",
  peek: "marked corners stay put",
  wide: "marked corners stay put",
  neighbours: "only neighbours slipped",
};

const fmt = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

export function Result({ outcome }: ResultProps<PatternChallenge, PatternAnswer, PatternDetail>) {
  const c = outcome.challenge;
  const d = outcome.detail;
  const avg = outcome.community?.avg;
  const identity = c.colors.map((_, i) => i);
  return (
    <div className="flex h-full flex-col gap-5">
      <ResultGrid c={c} identity={identity} />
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

function ResultGrid({ c, identity }: { c: PatternChallenge; identity: number[] }) {
  const [box, size] = useSquare(260);
  return (
    <div ref={box} className="flex min-h-[160px] flex-1 items-center justify-center">
      {size > 0 && <Grid cols={c.cols} rows={c.rows} colors={c.colors} perm={identity} fixed={c.fixed} solved gap={4} size={size} />}
    </div>
  );
}

export function Mini({ outcome }: ResultProps<PatternChallenge, PatternAnswer, PatternDetail>) {
  const c = outcome.challenge;
  return (
    <div className="grid aspect-square h-full max-w-full p-2" style={{ gridTemplateColumns: `repeat(${c.cols}, 1fr)`, gridTemplateRows: `repeat(${c.rows}, 1fr)`, gap: 2 }}>
      {c.colors.map((col, i) => (
        <span key={i} style={{ background: col, borderRadius: 3 }} />
      ))}
    </div>
  );
}
