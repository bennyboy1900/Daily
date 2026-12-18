"use client";

import { Passport } from "@/components/geo/Passport";
import { Stats as WhereStats } from "@/games/where/stats";
import { Fit } from "@/components/ui/Fit";
import { ArrowRight, ChevronDown, ChevronLeft, ChevronRight, RotateCcw, Share2 } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { GAME_UI } from "@/games/registry";
import { GAME_IDS, type GameId } from "@/games/types";
import { LeaderboardIcon } from "@/components/icons/LeaderboardIcon";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CountUp } from "@/components/ui/CountUp";
import { FinalCrowd, isKnowledgeGame } from "@/components/knowledge/Crowd";
import { GAME_BUNDLE, GAMES, runName } from "@/games/meta";
import { ROUND_SCALE, STAGE_GAMES, bankView, roundScoreText } from "@/games/stage";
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


/** lean's final line: the bank it ended with, and what of it counts. */
function leanBankLine(outcomes: RoundOutcome[], total: number): string {
  const last = [...outcomes].reverse().map((o) => bankView(o.gameId, o.detail)).find(Boolean);
  if (!last) return `${Math.round(total * 10)} / 500 raw`;
  return last.bank > last.cap ? `bank ${last.bank} · ${last.cap} count` : `bank ${last.bank} / ${last.cap}`;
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
function Recap({ outcomes, run, date, layer }: { outcomes: RoundOutcome[]; run: RunId; date: string; layer: HTMLElement | null }) {
  const [open, setOpen] = useState<number | null>(null);
  const board = run !== "mix" && GAME_BUNDLE.has(run as GameId);
  const o = open === null ? null : outcomes[open];
  // Games whose rounds read better as a list (price, match) get rows; the rest the five pictures.
  const rows = outcomes.length > 0 && outcomes.every((x) => GAME_UI[x.gameId].Line);
  // A round's full reveal opens as a sheet over the panel, so the recap itself never grows or scrolls.
  const count = Math.min(outcomes.length, 5);
  // Direction of the last step through the rounds, so the page slides the right way.
  const [dir, setDir] = useState(0);
  const go = (to: number) => {
    if (to < 0 || to >= count || open === null) return;
    setDir(to > open ? 1 : -1);
    setOpen(to);
  };
  const sheet = (x: RoundOutcome, i: number) => {
    const R = x.forfeit ? null : GAME_UI[x.gameId].Result;
    // A game with its own recap page (lean) shows that instead of repeating the round's reveal.
    const D = x.forfeit ? null : GAME_UI[x.gameId].Detail;
    const stage = STAGE_GAMES.has(x.gameId);
    return (
      <motion.div
        key="sheet"
        role="dialog"
        aria-label={`${board ? "Pair" : "Round"} ${i + 1} details`}
        className="pointer-events-auto absolute inset-0 flex flex-col bg-[var(--panel)] px-5 pb-5 pt-16 sm:px-8 sm:pb-7"
        initial={{ opacity: 0, y: 28 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 28 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        {D ? (
          <div className="relative min-h-0 flex-1 overflow-hidden">
            <AnimatePresence initial={false} custom={dir}>
              <motion.div
                key={i}
                className="absolute inset-0 touch-pan-y"
                custom={dir}
                initial={{ opacity: 0, x: dir * 60 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: dir * -60, transition: { duration: 0.16 } }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.22}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -60 || info.velocity.x < -400) go(i + 1);
                  else if (info.offset.x > 60 || info.velocity.x > 400) go(i - 1);
                }}
              >
                <Fit className="flex flex-col">
                  <D outcome={x as never} accent={GAMES[x.gameId].accent} />
                </Fit>
              </motion.div>
            </AnimatePresence>
          </div>
        ) : (
          <>
            <div className="mb-3 flex items-baseline justify-between text-[13px] font-semibold text-white/60">
              <span>{board ? `Pair ${i + 1}` : `Round ${i + 1} · ${GAMES[x.gameId].copy.name}`}</span>
              {bankView(x.gameId, x.detail) ? (
                <span className="font-display text-[17px] font-bold text-white tnum">{bankView(x.gameId, x.detail)!.text}<span className="text-white/40"> → {bankView(x.gameId, x.detail)!.bank}</span></span>
              ) : (
                <span className="font-display text-[17px] font-bold text-white tnum">{roundScoreText(x.gameId, x.score, 2)}<span className="text-white/40">/{ROUND_SCALE[x.gameId]?.max ?? 10}</span></span>
              )}
            </div>
            <div className="relative flex min-h-0 flex-1 flex-col">
              {!R ? (
                <ForfeitTile big />
              ) : stage ? (
                <R outcome={x as never} siblings={board ? (outcomes as never) : undefined} accent={GAMES[x.gameId].accent} />
              ) : (
                <Fit className="flex flex-col">
                  <R outcome={x as never} siblings={board ? (outcomes as never) : undefined} accent={GAMES[x.gameId].accent} />
                </Fit>
              )}
            </div>
          </>
        )}
        <div className="mt-4 flex items-center gap-2">
          <button type="button" className="btn btn-on-dark-ghost btn-sm" onClick={() => setOpen(null)} autoFocus>
            <ChevronDown size={16} /> {D ? <><span className="sm:hidden">Results</span><span className="max-sm:hidden">Back to results</span></> : "Back to results"}
          </button>
          <span className="flex flex-1 items-center justify-center gap-1.5" aria-hidden={!D}>
            {D &&
              outcomes.slice(0, count).map((o, k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => go(k)}
                  aria-label={`Question ${k + 1}`}
                  aria-current={k === i}
                  className="h-2 rounded-full transition-all duration-300"
                  style={{ width: k === i ? 22 : 8, background: k === i ? GAMES[o.gameId].accent : "rgba(255,255,255,0.22)" }}
                />
              ))}
          </span>
          <button type="button" className="icon-btn !h-10 !w-10 bg-white/[0.06] disabled:opacity-30" disabled={i === 0} onClick={() => go(i - 1)} aria-label="Previous round"><ChevronLeft size={18} /></button>
          <button type="button" className="icon-btn !h-10 !w-10 bg-white/[0.06] disabled:opacity-30" disabled={i >= count - 1} onClick={() => go(i + 1)} aria-label="Next round"><ChevronRight size={18} /></button>
        </div>
      </motion.div>
    );
  };
  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      else if (e.key === "ArrowRight") go(open + 1);
      else if (e.key === "ArrowLeft") go(open - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, count]);
  const overlay = layer ? createPortal(<AnimatePresence>{o && sheet(o, open!)}</AnimatePresence>, layer) : null;
  return (
    <section className="mt-6" aria-label={board ? "Your five pairs" : "Your five rounds"}>
      {run !== "country" && <div className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-white/45">{board ? "five pairs" : "your rounds"}</div>}
      {run === "country" ? (
        // The country game keeps its passport (its stamps are the five pictures).
        <>
          <Passport outcomes={outcomes} date={date} accent={GAMES.country.accent} open={open} onOpen={setOpen} />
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
                  {(() => {
                    const b = bankView(x.gameId, x.detail);
                    if (b) return <span className="font-display text-[17px] font-bold tnum" style={{ color: b.delta > 0 ? "#4ade80" : b.delta < 0 ? "#f87171" : "rgba(255,255,255,.55)" }}>{b.text}</span>;
                    return <span className="font-display text-[17px] font-bold tnum" style={{ color: tone(x.score) }}>{roundScoreText(x.gameId, x.score)}{ROUND_SCALE[x.gameId] && <span className="ml-0.5 text-[12px] font-semibold text-white/40">pts</span>}</span>;
                  })()}
                  <ChevronDown size={14} className={`shrink-0 text-white/35 transition-transform ${on ? "rotate-180" : ""}`} />
                </motion.button>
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
                    <span className="font-display text-[15px] font-bold tnum" style={{ color: tone(bankView(x.gameId, x.detail)?.q ?? x.score) }}>{bankView(x.gameId, x.detail)?.text ?? roundScoreText(x.gameId, x.score)}</span>
                    <ChevronDown size={14} className={`text-white/35 transition-transform ${on ? "rotate-180" : ""}`} />
                  </span>
                </motion.button>
              );
            })}
          </div>
        </>
      )}
      {overlay}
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

export function FinalView({ run, mode, date, final, outcomes, onAgain, lockInNext, inline }: { run: RunId; mode: RunMode; date: string; final: FinalSummary; outcomes: RoundOutcome[]; onAgain: () => void; /** Lock In: the main button continues the mode (null: last game, go to the day's summary). */ lockInNext?: { label: string; onClick: () => void } | null; /** Lock In on phones: the board that sits beside the panel on bigger screens, shown inside it instead. */ inline?: React.ReactNode }) {
  const [copied, setCopied] = useState(false);
  const [layer, setLayer] = useState<HTMLDivElement | null>(null);
  const next = useNextDaily(run);
  // Games counted on their own scale also show the raw total (lean: 437 / 500).
  const raw = run !== "mix" && !!ROUND_SCALE[run as GameId];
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
    <>
    <Fit className="flex flex-col px-6 pb-8 pt-16 sm:px-10">
      <div className="text-[13px] font-semibold uppercase tracking-[0.08em] text-white/45">
        {mode === "daily" ? `${runName(run)} · ${formatDateShort(date)}` : mode === "archive" ? `${t.final.unranked} · ${formatDateShort(date)}` : t.final.practice}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="sr-only">{`Total ${final.total.toFixed(2)} out of 50`}</span>
        <span aria-hidden className="font-display text-[clamp(60px,14vw,88px)] font-bold leading-[0.88] tracking-[-0.06em]">
          <CountUp value={final.total} duration={1.2} decimals={raw ? 1 : 2} />
        </span>
        <span aria-hidden className="font-display text-[26px] font-bold text-white/35">/50</span>
        {raw && <span className="ml-2 text-[14px] font-semibold text-white/45 tnum">{run === "lean" ? leanBankLine(outcomes, final.total) : `${Math.round(final.total * 10)} / 500 raw`}</span>}
      </div>
      <motion.p className="mt-2 font-display text-[20px] font-semibold tracking-[-0.02em] text-white/75" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2 }}>
        {feedbackFor(final.total / 5, Math.round(final.total * 7))}
      </motion.p>

      <Recap outcomes={outcomes} run={run} date={date} layer={layer} />
      {run === "where" && <WhereStats outcomes={outcomes} />}
      {isKnowledgeGame(run) && <FinalCrowd final={final} outcomes={outcomes} accent={GAMES[run as GameId].accent} mode={mode} />}

      {inline && <div className="mt-5 md:hidden">{inline}</div>}
      {stats.length > 0 ? (
        <div className={`mt-5 grid-cols-2 gap-2 sm:grid-cols-3 ${inline ? "hidden md:grid" : "grid"}`}>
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
            <button className={`btn h-[54px] w-full justify-between px-5 text-[16px] ${inline ? "max-md:!hidden" : ""}`} onClick={lockInNext.onClick}>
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
    </Fit>
    <div ref={setLayer} className="pointer-events-none absolute inset-0 z-20" />
    </>
  );
}
