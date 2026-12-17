"use client";

import { Passport } from "@/components/geo/Passport";
import { ArrowRight, ChevronDown, RotateCcw, Share2 } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { GAME_UI } from "@/games/registry";
import { GAME_IDS, type GameId } from "@/games/types";
import { LeaderboardIcon } from "@/components/icons/LeaderboardIcon";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { CountUp } from "@/components/ui/CountUp";
import { FinalCrowd, isKnowledgeGame } from "@/components/knowledge/Crowd";
import { GAME_BUNDLE, GAMES, runName } from "@/games/meta";
import { RecapSize } from "@/games/stage";
import type { RunId, RunMode } from "@/games/types";
import type { FinalSummary, RoundOutcome } from "@/lib/api-types";
import { BRAND } from "@/lib/brand";
import { formatDateShort } from "@/lib/daily";
import { feedbackFor } from "@/lib/feedback";
import { t } from "@/i18n";

const square = (s: number) => (s >= 9 ? "🟩" : s >= 7 ? "🟨" : s >= 4 ? "🟧" : "🟥");

export function shareText(run: RunId, date: string, mode: RunMode, final: FinalSummary): string {
  const head = `${BRAND.name} · ${runName(run)} · ${mode === "random" ? "random" : formatDateShort(date)}`;
  return `${head}\n${final.total.toFixed(2)} / 50\n${final.scores.map(square).join("")}\n${typeof window !== "undefined" ? window.location.origin : BRAND.url}/play/${run}`;
}

function Stat({ label, value, sub, i }: { label: string; value: React.ReactNode; sub?: string; i: number }) {
  return (
    <motion.div className="rounded-2xl bg-white/[0.06] px-4 py-3" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 + i * 0.07 }}>
      <div className="text-[12px] font-semibold uppercase tracking-[0.06em] text-white/45">{label}</div>
      <div className="mt-1 font-display text-[24px] font-bold leading-none tracking-[-0.03em] tnum">{value}</div>
      {sub && <div className="mt-1 text-[12px] text-white/45">{sub}</div>}
    </motion.div>
  );
}


const tone = (s: number) => (s >= 9 ? "#4ade80" : s >= 7 ? "#facc15" : s >= 4 ? "#fb923c" : "#f87171");

/** Shown instead of a round's own picture when that round was lost to a reload. */
export function ForfeitTile({ big = false }: { big?: boolean }) {
  return (
    <span className={`absolute inset-0 grid place-items-center text-center ${big ? "p-6" : "p-1"}`}>
      <span>
        <RotateCcw size={big ? 28 : 18} className="mx-auto text-white/35" />
        {big ? (
          <span className="mt-2 block max-w-[30ch] text-[14px] leading-snug text-white/55">The page was reloaded after this task was shown, so it counts as 0.</span>
        ) : (
          <span className="mt-1 block text-[11px] font-semibold uppercase tracking-wider text-white/35">reloaded</span>
        )}
      </span>
    </span>
  );
}

/**
 * Look back at the run, the same in every game: five small pictures of the rounds (the game's
 * own mini reveal), each with its points. Tapping one opens that round's full reveal underneath.
 */
function Recap({ outcomes, run, date }: { outcomes: RoundOutcome[]; run: RunId; date: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const board = run !== "mix" && GAME_BUNDLE.has(run as GameId);
  const o = open === null ? null : outcomes[open];
  // Games whose rounds read better as a list (price, match) get rows; the rest the five pictures.
  const rows = outcomes.length > 0 && outcomes.every((x) => GAME_UI[x.gameId].Line);
  const details = (x: RoundOutcome, i: number) => {
    const R = x.forfeit ? null : GAME_UI[x.gameId].Result;
    return (
      <motion.div key={`d${i}`} className="overflow-hidden rounded-2xl bg-white/[0.04]" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
        <div className="relative flex min-h-[320px] flex-col p-4">
          <div className="mb-2 flex items-baseline justify-between text-[13px] font-semibold text-white/60">
            <span>{board ? `Pair ${i + 1}` : `Round ${i + 1} · ${GAMES[x.gameId].copy.name}`}</span>
            <span className="font-display text-[17px] font-bold text-white tnum">{x.score.toFixed(2)}<span className="text-white/40">/10</span></span>
          </div>
          <div className="relative flex min-h-0 flex-1 flex-col">
            {R ? (
              <RecapSize.Provider value={200}>
                <R outcome={x as never} siblings={board ? (outcomes as never) : undefined} accent={GAMES[x.gameId].accent} />
              </RecapSize.Provider>
            ) : (
              <ForfeitTile big />
            )}
          </div>
        </div>
      </motion.div>
    );
  };
  return (
    <section className="mt-6" aria-label={board ? "Your five pairs" : "Your five rounds"}>
      {run !== "country" && <div className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-white/45">{board ? "five pairs" : "your rounds"}</div>}
      {run === "country" ? (
        // The country game keeps its passport (its stamps are the five pictures).
        <>
          <Passport outcomes={outcomes} date={date} accent={GAMES.country.accent} open={open} onOpen={setOpen} />
          <AnimatePresence initial={false}>{o && <div key={open} className="mt-3">{details(o, open!)}</div>}</AnimatePresence>
        </>
      ) : rows ? (
        // A list opens like an accordion: a round's details right under its own row.
        <div className="flex flex-col gap-1.5">
          {outcomes.slice(0, 5).map((x, i) => {
            const Line = GAME_UI[x.gameId].Line!;
            const on = open === i;
            return (
              <div key={i} className="flex flex-col gap-1.5">
                <motion.button
                  type="button"
                  onClick={() => setOpen(on ? null : i)}
                  aria-expanded={on}
                  aria-label={`${board ? "Pair" : "Round"} ${i + 1}, ${GAMES[x.gameId].copy.name}: ${x.score.toFixed(2)} points. Show details`}
                  className="flex items-center gap-3 rounded-2xl bg-white/[0.04] p-2 pr-3 text-left transition-colors hover:bg-white/[0.07]"
                  style={{ boxShadow: on ? `inset 0 0 0 2px ${GAMES[x.gameId].accent}` : undefined }}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 + i * 0.06 }}
                >
                  {x.forfeit ? <span className="relative h-12 w-12 shrink-0"><ForfeitTile /></span> : <Line outcome={x as never} accent={GAMES[x.gameId].accent} />}
                  <span className="font-display text-[17px] font-bold tnum" style={{ color: tone(x.score) }}>{x.score.toFixed(1)}</span>
                  <ChevronDown size={14} className={`shrink-0 text-white/35 transition-transform ${on ? "rotate-180" : ""}`} />
                </motion.button>
                <AnimatePresence initial={false}>{on && details(x, i)}</AnimatePresence>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-5 gap-2">
            {outcomes.slice(0, 5).map((x, i) => {
              const { Mini } = GAME_UI[x.gameId];
              const on = open === i;
              return (
                <motion.button
                  key={i}
                  type="button"
                  onClick={() => setOpen(on ? null : i)}
                  aria-expanded={on}
                  aria-label={`${board ? "Pair" : "Round"} ${i + 1}, ${GAMES[x.gameId].copy.name}: ${x.score.toFixed(2)} points. Show details`}
                  className="group flex flex-col items-stretch gap-1.5 text-left"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 + i * 0.07 }}
                >
                  <span className="relative block aspect-square overflow-hidden rounded-2xl bg-white/[0.05] transition-shadow" style={{ boxShadow: on ? `inset 0 0 0 2px ${GAMES[x.gameId].accent}` : "inset 0 0 0 1px rgba(255,255,255,0.06)" }}>
                    {x.forfeit ? <ForfeitTile /> : <Mini outcome={x as never} accent={GAMES[x.gameId].accent} />}
                  </span>
                  <span className="flex items-center justify-between px-0.5">
                    <span className="font-display text-[15px] font-bold tnum" style={{ color: tone(x.score) }}>{x.score.toFixed(1)}</span>
                    <ChevronDown size={14} className={`text-white/35 transition-transform ${on ? "rotate-180" : ""}`} />
                  </span>
                </motion.button>
              );
            })}
          </div>
          {/* The five pictures are one row, so the opened round sits directly under that row. */}
          <AnimatePresence initial={false} mode="popLayout">
            {o && <div key={open} className="mt-3">{details(o, open!)}</div>}
          </AnimatePresence>
        </>
      )}
    </section>
  );
}

/** The one main next step: the next daily still open today, else all games. */
function useNextDaily(current: RunId): GameId | null {
  const { me } = useApp();
  const longest = me?.streak.longest ?? 0;
  const open = (GAME_IDS as readonly GameId[]).filter((g) => g !== current && !me?.results[g] && (!GAMES[g].locked || longest >= GAMES[g].locked!.streak));
  return open[0] ?? null;
}

export function FinalView({ run, mode, date, final, outcomes, onAgain, lockInNext }: { run: RunId; mode: RunMode; date: string; final: FinalSummary; outcomes: RoundOutcome[]; onAgain: () => void; /** Lock In: the main button continues the mode (null: last game, go to the day's summary). */ lockInNext?: { label: string; onClick: () => void } | null }) {
  const [copied, setCopied] = useState(false);
  const next = useNextDaily(run);
  const share = async () => {
    const text = shareText(run, date, mode, final);
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      }
    } catch {}
  };
  const stats: { label: string; value: React.ReactNode; sub?: string }[] = [];
  if (final.avgTotal !== null) stats.push({ label: t.final.average, value: final.avgTotal.toFixed(2) });
  if (final.rank !== null && final.players) stats.push({ label: t.final.rank, value: `#${final.rank}`, sub: t.final.of(final.players) });
  if (final.betterThan !== null && final.betterThan > 0) stats.push({ label: t.final.betterThan, value: `${final.betterThan}%` });
  if (final.personalBest !== null) stats.push({ label: final.isPersonalBest ? t.final.newBest : t.final.best, value: final.personalBest.toFixed(2) });
  if (final.streak) stats.push({ label: t.final.streak, value: t.final.days(final.streak.current), sub: final.streak.extendedToday ? "+1 today" : undefined });
  if (final.officialTotal !== null) stats.push({ label: "official", value: final.officialTotal.toFixed(2) });

  return (
    <div className="scroll-y absolute inset-0 px-6 pb-8 pt-16 sm:px-10">
      <div className="text-[13px] font-semibold uppercase tracking-[0.08em] text-white/45">
        {mode === "daily" ? `${runName(run)} · ${formatDateShort(date)}` : mode === "archive" ? `${t.final.unranked} · ${formatDateShort(date)}` : t.final.practice}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="sr-only">{`Total ${final.total.toFixed(2)} out of 50`}</span>
        <span aria-hidden className="font-display text-[clamp(60px,14vw,88px)] font-bold leading-[0.88] tracking-[-0.06em]">
          <CountUp value={final.total} duration={1.2} />
        </span>
        <span aria-hidden className="font-display text-[26px] font-bold text-white/35">/50</span>
      </div>
      <motion.p className="mt-2 font-display text-[20px] font-semibold tracking-[-0.02em] text-white/75" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2 }}>
        {feedbackFor(final.total / 5, Math.round(final.total * 7))}
      </motion.p>

      <Recap outcomes={outcomes} run={run} date={date} />
      {isKnowledgeGame(run) && <FinalCrowd final={final} outcomes={outcomes} accent={GAMES[run as GameId].accent} mode={mode} />}

      {stats.length > 0 ? (
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {stats.map((s, i) => (
            <Stat key={s.label} i={i} {...s} />
          ))}
        </div>
      ) : (
        mode === "daily" && <p className="mt-5 text-[14px] text-white/50">{t.play.beFirst}</p>
      )}

      <div className="mt-6 flex flex-col gap-3">
        {lockInNext !== undefined ? (
          lockInNext && (
            <button className="btn h-[54px] w-full justify-between px-5 text-[16px]" onClick={lockInNext.onClick}>
              <span>{lockInNext.label}</span>
              <ArrowRight size={20} />
            </button>
          )
        ) : next ? (
          <Link className="btn h-[54px] w-full justify-between px-5 text-[16px]" href={`/play/${next}`}>
            <span>
              Continue with <b>{GAMES[next].copy.name}</b>
            </span>
            <ArrowRight size={20} />
          </Link>
        ) : (
          <Link className="btn h-[54px] w-full justify-between px-5 text-[16px]" href="/">
            <span>{t.final.back}</span>
            <ArrowRight size={20} />
          </Link>
        )}
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-on-dark-ghost btn-sm" onClick={share}>
            <Share2 size={16} /> {copied ? t.final.copied : t.final.share}
          </button>
          {mode !== "random" && lockInNext === undefined && (
            <Link className="btn btn-on-dark-ghost btn-sm" href={`/leaderboard?run=${run}&date=${date}`}>
              <LeaderboardIcon size={16} /> {t.final.leaderboard}
            </Link>
          )}
          {mode !== "daily" && (
            <button className="btn btn-on-dark-ghost btn-sm" onClick={onAgain}>
              {t.final.again}
            </button>
          )}
          {next && lockInNext === undefined && (
            <Link className="btn btn-on-dark-ghost btn-sm" href="/">
              {t.final.back}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
