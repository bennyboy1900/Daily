"use client";

import { ArrowRight, Clock, Crown, Flame, Trophy } from "lucide-react";
import { animate, AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { GameIcon } from "@/components/icons/GameIcon";
import { useApp } from "@/components/providers/AppProviders";
import { CountUp } from "@/components/ui/CountUp";
import { GAMES } from "@/games/meta";
import type { GameId } from "@/games/types";
import { api } from "@/lib/api";
import { formatClock } from "@/lib/lockin";
import { MAX_TOTAL } from "@/lib/scoring";

const Y = "var(--lock-yellow)";
const BG = "#0b0b0c";
const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * The finale stages: the header eyes fly out (fly), blink and look around (look), the screen
 * floods yellow and the title slams in (slam), then everything folds into the day's summary
 * (stats). Reduced motion or an already seen finale starts at "stats".
 */
type Stage = "fly" | "look" | "slam" | "stats";

type Look = { x: number; y: number };

/**
 * The Lock In eyes, alive: they blink, squint and look around. Same drawing as <Eyes>.
 * `look` moves both pupils (viewBox units, about ±8), `lid` closes them (1 open, 0 shut).
 */
function LiveEyes({ white, pupil, look, lid }: { white: string; pupil: string; look: Look; lid: number }) {
  return (
    <svg viewBox="0 0 100 50" className="block h-auto w-full overflow-visible" aria-hidden focusable="false">
      <motion.g style={{ transformOrigin: "50px 30px", transformBox: "view-box" }} animate={{ scaleY: lid }} transition={{ duration: lid < 0.5 ? 0.07 : 0.12, ease: "easeOut" }}>
        <motion.path d="M3 6 L46 22 C47 38 38 47 25 47 C11 47 3 38 3 24 Z" animate={{ fill: white }} transition={{ duration: 0.18 }} />
        <motion.path d="M97 6 L54 22 C53 38 62 47 75 47 C89 47 97 38 97 24 Z" animate={{ fill: white }} transition={{ duration: 0.18 }} />
        <motion.g animate={{ x: look.x, y: look.y, fill: pupil }} transition={{ type: "spring", stiffness: 520, damping: 30, fill: { duration: 0.18 } }}>
          <circle cx="31" cy="33" r="7.5" />
          <circle cx="69" cy="33" r="7.5" />
        </motion.g>
      </motion.g>
    </svg>
  );
}

/** Keeps pupils inside the drawn eye: a little room sideways, less up than down. */
const clampLook = (x: number, y: number): Look => ({ x: Math.max(-6, Math.min(6, x)), y: Math.max(-6, Math.min(6, y)) });

type Rank = { rank: number; players: number } | null;

/** The day in numbers, from today's official results and the real daily boards. */
function useDayStats(games: GameId[], date: string) {
  const { me } = useApp();
  const [ranks, setRanks] = useState<Partial<Record<GameId, Rank>>>({});
  useEffect(() => {
    let live = true;
    for (const g of games) {
      if (!me?.results[g]) continue;
      api
        .leaderboard(g, "daily", date)
        .then((r) => live && setRanks((x) => ({ ...x, [g]: r.you ? { rank: r.you.rank, players: r.players } : null })))
        .catch(() => {});
    }
    return () => {
      live = false;
    };
  }, [games, date, me]);

  return useMemo(() => {
    const played = games.filter((g) => me?.results[g]);
    const sum = played.reduce((a, g) => a + me!.results[g]!.total, 0);
    const best = played.reduce<GameId | null>((b, g) => (!b || me!.results[g]!.total > me!.results[b]!.total ? g : b), null);
    const rounds = played.flatMap((g) => me!.results[g]!.scores);
    const aces = rounds.filter((s) => s >= 9.5).length;
    let top: { game: GameId; rank: number; players: number } | null = null;
    for (const g of played) {
      const r = ranks[g];
      if (r && (!top || r.rank < top.rank || (r.rank === top.rank && r.players > top.players))) top = { game: g, ...r };
    }
    const podiums = played.filter((g) => (ranks[g]?.rank ?? 99) <= 3).length;
    const totals = Object.fromEntries(played.map((g) => [g, me!.results[g]!.total])) as Partial<Record<GameId, number>>;
    return { played, totals, sum, max: played.length * MAX_TOTAL, avg: played.length ? sum / played.length : 0, best, aces, rounds: rounds.length, top, podiums, ranks, streak: me?.streak.current ?? 0 };
  }, [games, me, ranks]);
}

/** A burst of shards out of the eyes when the title lands. Pure decoration. */
function Burst() {
  const shards = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => {
        const a = (i / 22) * Math.PI * 2 + (i % 3) * 0.17;
        const d = 180 + ((i * 53) % 220);
        return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.8, r: (a * 180) / Math.PI, w: 6 + ((i * 7) % 14), dark: i % 4 === 0 };
      }),
    [],
  );
  return (
    <div className="pointer-events-none absolute left-1/2 top-1/2" aria-hidden>
      {[0, 1, 2].map((i) => (
        <motion.span
          key={`ring${i}`}
          className="absolute left-0 top-0 rounded-full"
          style={{ width: 160, height: 160, marginLeft: -80, marginTop: -80, border: `${6 - i * 1.5}px solid ${BG}` }}
          initial={{ scale: 0.2, opacity: 0.9 }}
          animate={{ scale: 6 + i * 2, opacity: 0 }}
          transition={{ duration: 0.9 + i * 0.15, delay: i * 0.08, ease: [0.16, 1, 0.3, 1] }}
        />
      ))}
      {shards.map((s, i) => (
        <motion.span
          key={i}
          className="absolute left-0 top-0 rounded-full"
          style={{ width: s.w, height: 4, marginLeft: -s.w / 2, marginTop: -2, background: s.dark ? "#fff" : BG, rotate: s.r }}
          initial={{ x: 0, y: 0, opacity: 1, scaleX: 0.4 }}
          animate={{ x: s.x, y: s.y, opacity: 0, scaleX: 1.6 }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
        />
      ))}
    </div>
  );
}

function Tile({ i, icon, label, children, sub }: { i: number; icon: React.ReactNode; label: string; children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <motion.div
      className="flex min-w-0 flex-col justify-between rounded-[18px] bg-[var(--lock-graphite)] px-3.5 py-2.5 sm:rounded-[20px] sm:px-4 sm:py-3.5"
      initial={{ opacity: 0, y: -60, scale: 0.6 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 260, damping: 22, delay: 0.08 + i * 0.09 }}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45 sm:text-[12px]">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-0.5 truncate font-display text-[22px] font-bold leading-tight tracking-[-0.03em] sm:mt-1 sm:text-[30px]">{children}</div>
      {sub && <div className="truncate text-[12px] [@media(max-height:620px)]:hidden text-white/50 tnum sm:text-[13px]">{sub}</div>}
    </motion.div>
  );
}

/**
 * After the last game of the day: the eyes leave the header, take over the screen, flood it
 * yellow, and fold everything into the day's summary. Everything fits one screen; tap to skip.
 */
export function LockInFinale({ games, date, elapsed, from, play, onBack, onSettled }: {
  games: GameId[];
  date: string;
  elapsed: number;
  /** Where the header eyes sit, for the flight out of the navigation. */
  from: DOMRect | null;
  /** Play the whole show (first time the day is finished) or open straight on the summary. */
  play: boolean;
  onBack: () => void;
  /** The eyes are parked in the summary: the header may show its own again. */
  onSettled: () => void;
}) {
  const reduce = useReducedMotion();
  const full = play && !reduce;
  const [stage, setStage] = useState<Stage>(full ? "fly" : "stats");
  const [look, setLook] = useState<Look>({ x: 0, y: 0 });
  const [lid, setLid] = useState(1);
  const eyesRef = useRef<HTMLDivElement>(null);
  const flyRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const stats = useDayStats(games, date);
  const at = (ms: number, f: () => void) => timers.current.push(window.setTimeout(f, ms));
  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  // The flight: start exactly on the header eyes, land big in the middle.
  useLayoutEffect(() => {
    if (!full) {
      onSettled();
      return;
    }
    const el = flyRef.current;
    if (el && from) {
      const b = el.getBoundingClientRect();
      const s = from.width / b.width;
      const dx = from.left + from.width / 2 - (b.left + b.width / 2);
      const dy = from.top + from.height / 2 - (b.top + b.height / 2);
      animate(el, { x: [dx, 0], y: [dy, 0], scale: [s, 1], rotate: [0, -8, 0] }, { duration: 0.75, ease: [0.65, 0, 0.2, 1] });
    }
    at(780, () => setStage("look"));
    at(820, () => setLid(0.05));
    at(900, () => setLid(1));
    at(1040, () => setLook({ x: -6, y: 2 }));
    at(1260, () => setLook({ x: 6, y: 2 }));
    at(1470, () => setLook({ x: 0, y: -3 }));
    at(1560, () => setLid(0.05));
    at(1630, () => {
      setLid(0.72);
      setLook({ x: 0, y: 5 });
      setStage("slam");
    });
    at(2950, () => {
      setLid(1);
      setLook({ x: 0, y: 0 });
      setStage("stats");
    });
    return clear;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Parked: glance over the tiles once, then follow the pointer, and blink now and then.
  useEffect(() => {
    if (stage !== "stats") return;
    onSettled();
    if (reduce) return;
    const seq: Look[] = [{ x: -6, y: 6 }, { x: -2, y: 6 }, { x: 2, y: 6 }, { x: 6, y: 6 }, { x: 0, y: 6 }, { x: 0, y: 0 }];
    seq.forEach((l, i) => at(250 + i * 230, () => setLook(l)));
    let follow = false;
    at(250 + seq.length * 230, () => (follow = true));
    const onMove = (e: PointerEvent) => {
      const el = eyesRef.current;
      if (!follow || !el) return;
      const b = el.getBoundingClientRect();
      const dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height / 2);
      const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, d / 260);
      setLook(clampLook((dx / d) * 6 * k, (dy / d) * 6 * k));
    };
    window.addEventListener("pointermove", onMove);
    const blink = window.setInterval(() => {
      setLid(0.05);
      window.setTimeout(() => setLid(1), 110);
    }, 4200);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.clearInterval(blink);
      clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const skip = () => {
    if (stage === "stats") return;
    clear();
    setLid(1);
    setLook({ x: 0, y: 0 });
    setStage("stats");
  };

  const poke = () => {
    setLid(0.05);
    window.setTimeout(() => setLid(1), 120);
  };

  const big = stage !== "stats";
  const slam = stage === "slam";
  const s = stats;
  const pct = s.max ? Math.round((s.sum / s.max) * 100) : 0;

  return (
    <motion.div
      className="relative flex h-full min-h-0 flex-col"
      initial={{ opacity: full ? 1 : 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      onPointerDown={big ? skip : undefined}
      aria-busy={big}
    >
      {/* The yellow flood: grows out of the eyes, covers the whole screen, then is sucked back in. */}
      <AnimatePresence>
        {slam && (
          <motion.div
            key="flood"
            className="fixed inset-0 z-[60] overflow-hidden"
            style={{ background: Y }}
            initial={{ clipPath: "circle(0% at 50% 42%)" }}
            animate={{ clipPath: "circle(150% at 50% 42%)" }}
            exit={{ clipPath: "circle(0% at 50% 42%)", transition: { duration: 0.42, ease: [0.7, 0, 0.84, 0] } }}
            transition={{ duration: 0.5, ease: [0.76, 0, 0.24, 1] }}
            aria-hidden
          >
            <div className="absolute left-0 top-[42%] h-0 w-full">
              <Burst />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Eyes and title. Centre of the screen during the show, a compact header once parked. */}
      <motion.div
        layout
        className={`relative z-[70] flex flex-col items-center px-4 text-center ${big ? "flex-1 justify-center pb-[12vh]" : "flex-none pt-1 sm:pt-2"}`}
        transition={{ layout: { duration: 0.6, ease: EASE } }}
        animate={slam ? { x: [0, -14, 12, -8, 6, -3, 0], y: [0, 6, -5, 3, -2, 0, 0] } : { x: 0, y: 0 }}
        style={{ pointerEvents: big ? "none" : "auto" }}
      >
        <motion.div layout ref={eyesRef} className={big ? "w-[min(68vw,420px)]" : "w-[52px] sm:w-[84px]"} transition={{ layout: { duration: 0.6, ease: EASE } }}>
          <div ref={flyRef}>
            <motion.button
              type="button"
              className="block w-full rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
              onClick={poke}
              tabIndex={big ? -1 : 0}
              aria-label="Blink"
              animate={slam ? { scale: [1, 1.22, 1.08] } : { scale: 1 }}
              transition={{ duration: 0.5, ease: EASE }}
            >
              <LiveEyes white={slam ? BG : Y} pupil={slam ? Y : BG} look={look} lid={lid} />
            </motion.button>
          </div>
        </motion.div>
        <AnimatePresence>
          {stage !== "fly" && stage !== "look" && (
            <motion.div layout key="title" className="flex flex-col items-center" transition={{ layout: { duration: 0.6, ease: EASE } }}>
              <motion.h1
                layout="position"
                className={`font-display font-bold leading-[0.9] tracking-[-0.05em] ${big ? "mt-6 text-[clamp(56px,15vw,150px)]" : "mt-1.5 text-[clamp(28px,5vw,44px)] sm:mt-2"}`}
                style={{ color: slam ? "#111" : "#fff" }}
                initial={{ scale: 2.6, opacity: 0, filter: "blur(12px)" }}
                animate={{ scale: 1, opacity: 1, filter: "blur(0px)" }}
                transition={{ type: "spring", stiffness: 420, damping: 24, delay: 0.12 }}
              >
                locked in.
              </motion.h1>
              {!big && (
                <motion.p className="mt-1 text-[14px] text-white/55 sm:text-[15px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }}>
                  {s.played.length} of {games.length} games done{s.streak > 1 ? ` · ${s.streak}-day streak` : ""}
                </motion.p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {big && (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-[70] text-center text-[13px] font-semibold" style={{ color: slam ? "rgba(17,17,17,0.5)" : "rgba(255,255,255,0.35)" }}>
          tap to skip
        </div>
      )}

      {/* The day in numbers. Sized to fit the screen; nothing scrolls. */}
      {!big && (
        <div className="mx-auto flex min-h-0 w-full max-w-[860px] flex-1 flex-col gap-2.5 px-4 pb-4 pt-4 sm:gap-3 sm:px-8 sm:pb-6 sm:pt-5">
          <div className="grid shrink-0 grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            <Tile i={0} icon={<Trophy size={13} />} label="points" sub={`${pct}% of ${s.max} · ⌀ ${s.avg.toFixed(1)}`}>
              <CountUp value={s.sum} decimals={1} duration={1.4} delay={0.3} />
            </Tile>
            <Tile i={1} icon={<Clock size={13} />} label="time" sub={s.played.length ? `${formatClock(elapsed / s.played.length)} per game` : undefined}>
              <span className="tnum">{formatClock(elapsed)}</span>
            </Tile>
            <Tile i={2} icon={<Flame size={13} />} label="best game" sub={s.best ? `${s.totals[s.best]!.toFixed(2)} / ${MAX_TOTAL}` : undefined}>
              {s.best ? GAMES[s.best].copy.name : "–"}
            </Tile>
            <Tile i={3} icon={<Crown size={13} />} label="best place" sub={s.top ? `${GAMES[s.top.game].copy.name} · of ${s.top.players}` : `${s.aces} of ${s.rounds} rounds ≥ 9.5`}>
              {s.top ? <span className="tnum">#{s.top.rank}</span> : <span className="tnum">{s.aces}<span className="text-white/45"> aces</span></span>}
            </Tile>
          </div>

          <GameGrid games={games} s={s} />

          <motion.button
            className="inline-flex h-13 shrink-0 items-center justify-between self-stretch rounded-full px-6 py-3.5 text-[17px] font-bold text-[#111] transition-transform hover:translate-x-0.5 sm:self-center sm:gap-10"
            style={{ background: Y }}
            onClick={onBack}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.8, ease: EASE }}
          >
            Back to knack <ArrowRight size={20} strokeWidth={2.6} />
          </motion.button>
        </div>
      )}
    </motion.div>
  );
}


/**
 * Every game of the day with its score, sized so the whole grid fits the space it is given:
 * the column count is picked from the measured box, never a scrollbar. Wide screens show names.
 */
function GameGrid({ games, s }: { games: GameId[]; s: ReturnType<typeof useDayStats> }) {
  const box = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ cols: number; icon: number; wide: boolean } | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth - 16, h = el.clientHeight - 16;
      const wide = w >= 560;
      // Cell at scale 1: wide = icon 30 + name/score beside it; compact = icon above score.
      const base = wide ? { w: 150, h: 54 } : { w: 66, h: 60 };
      let best = { cols: 1, k: 0 };
      for (let cols = 2; cols <= games.length; cols++) {
        const rows = Math.ceil(games.length / cols);
        const k = Math.min(w / cols / base.w, (h - (rows - 1) * 6) / rows / base.h);
        if (k > best.k) best = { cols, k };
      }
      setFit({ cols: best.cols, icon: Math.round(Math.max(18, Math.min(40, 30 * Math.min(best.k, 1.3)))), wide });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [games.length]);
  return (
    <div ref={box} className="flex min-h-0 flex-1 flex-col justify-center overflow-hidden">
      {fit && (
        <motion.div
          className="grid gap-1.5 rounded-[22px] bg-[var(--lock-graphite)] p-2 sm:p-3"
          style={{ gridTemplateColumns: `repeat(${fit.cols}, minmax(0, 1fr))` }}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.45, ease: EASE }}
          aria-label="Today's games"
          role="list"
        >
          {games.map((g, i) => {
            const r = s.totals[g] ?? null;
            const k = s.ranks[g];
            return (
              <motion.div
                key={g}
                role="listitem"
                className={`flex min-w-0 items-center rounded-[14px] ${fit.wide ? "flex-row gap-2 px-2 py-1.5" : "flex-col gap-0.5 px-0.5 py-1"}`}
                style={g === s.best ? { background: "rgba(238,242,107,0.12)", boxShadow: "inset 0 0 0 1px rgba(238,242,107,0.35)" } : undefined}
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: r === null ? 0.4 : 1, scale: 1 }}
                transition={{ type: "spring", stiffness: 380, damping: 24, delay: 0.55 + i * 0.03 }}
                title={`${GAMES[g].copy.name}${r === null ? ": skipped" : `: ${r.toFixed(2)}${k ? `, #${k.rank} of ${k.players}` : ""}`}`}
              >
                <GameIcon id={g} size={fit.icon} className="shrink-0" />
                <div className={`min-w-0 ${fit.wide ? "text-left" : "text-center"}`}>
                  {fit.wide && <div className="truncate text-[12px] font-semibold text-white/55">{GAMES[g].copy.name}</div>}
                  <div className="whitespace-nowrap font-display text-[13px] font-bold leading-tight tnum sm:text-[15px]">
                    {r === null ? "–" : r.toFixed(1)}
                    {k && k.rank <= 3 && (fit.wide || fit.cols <= 6) && <span className="ml-0.5 text-[10px] sm:ml-1 sm:text-[11px]" style={{ color: Y }}>#{k.rank}</span>}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      )}
    </div>
  );
}
