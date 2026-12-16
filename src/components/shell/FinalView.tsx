"use client";

import { Share2 } from "lucide-react";
import { LeaderboardIcon } from "@/components/icons/LeaderboardIcon";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { GameIcon } from "@/components/icons/GameIcon";
import { CountUp } from "@/components/ui/CountUp";
import { GAMES, runName } from "@/games/meta";
import { GAME_UI } from "@/games/registry";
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

/** A short line naming what a round was about, from whatever the challenge carries. */
function roundTitle(o: RoundOutcome | undefined): string | null {
  const c = o?.challenge as Record<string, unknown> | undefined;
  if (!c) return null;
  for (const k of ["title", "label", "question"]) if (typeof c[k] === "string" && (c[k] as string).length) return c[k] as string;
  const board = c.board as { facts?: { clue: string }[] } | undefined;
  const slot = c.slot as number | undefined;
  if (board?.facts && typeof slot === "number") return board.facts[slot]?.clue ?? null;
  return null;
}

const tone = (s: number) => (s >= 9 ? "#4ADE80" : s >= 7 ? "#FACC15" : s >= 4 ? "#FB923C" : "#F87171");

/** Round by round: a thumbnail, what it was, and how it went. Best and toughest are marked. */
function Recap({ outcomes, scores, run }: { outcomes: RoundOutcome[]; scores: number[]; run: RunId }) {
  const best = scores.indexOf(Math.max(...scores));
  const worst = scores.indexOf(Math.min(...scores));
  return (
    <div className="mt-7 flex flex-col divide-y divide-white/[0.06] overflow-hidden rounded-[22px] bg-white/[0.04]">
      {scores.map((s, i) => {
        const o = outcomes[i];
        const g = o?.gameId ?? (run === "mix" ? "color" : run);
        const title = roundTitle(o) ?? `${GAMES[g].copy.name} · round ${i + 1}`;
        const img = (o?.challenge as { image?: { src: string } } | undefined)?.image;
        const { Mini } = GAME_UI[g];
        return (
          <motion.div key={i} className="flex items-center gap-3 px-3 py-2.5" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 + i * 0.07 }}>
            <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-[12px] bg-white/[0.06]">
              {img ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={img.src} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
              ) : o ? (
                <Mini outcome={o as never} accent={GAMES[g].accent} />
              ) : null}
              {run === "mix" && (
                <span className="absolute bottom-0.5 right-0.5">
                  <GameIcon id={g} size={16} />
                </span>
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14.5px] font-medium text-white/90">{title}</span>
              {i === best && scores.length > 1 ? (
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#4ADE80]/80">best round</span>
              ) : i === worst ? (
                <span className="text-[11px] font-bold uppercase tracking-wider text-white/35">toughest</span>
              ) : (
                <span className="text-[11px] font-semibold uppercase tracking-wider text-white/30">round {i + 1}</span>
              )}
            </span>
            <span className="shrink-0 font-display text-[19px] font-bold tnum" style={{ color: tone(s) }}>{s.toFixed(2)}</span>
          </motion.div>
        );
      })}
    </div>
  );
}

export function FinalView({ run, mode, date, final, outcomes, onAgain }: { run: RunId; mode: RunMode; date: string; final: FinalSummary; outcomes: RoundOutcome[]; onAgain: () => void }) {
  const [copied, setCopied] = useState(false);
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
        <span className="font-display text-[clamp(76px,19vw,120px)] font-bold leading-[0.88] tracking-[-0.06em]">
          <CountUp value={final.total} duration={1.4} />
        </span>
        <span className="font-display text-[30px] font-bold text-white/35">/50</span>
      </div>
      <motion.p className="mt-2 font-display text-[20px] font-semibold tracking-[-0.02em] text-white/75" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2 }}>
        {feedbackFor(final.total / 5, Math.round(final.total * 7))}
      </motion.p>

      <Recap outcomes={outcomes} scores={final.scores} run={run} />

      {stats.length > 0 ? (
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {stats.map((s, i) => (
            <Stat key={s.label} i={i} {...s} />
          ))}
        </div>
      ) : (
        mode === "daily" && <p className="mt-5 text-[14px] text-white/50">{t.play.beFirst}</p>
      )}

      <div className="mt-6 flex flex-wrap gap-2.5">
        <button className="btn" onClick={share}>
          <Share2 size={18} /> {copied ? t.final.copied : t.final.share}
        </button>
        {mode !== "random" && (
          <Link className="btn btn-on-dark-ghost" href={`/leaderboard?run=${run}&date=${date}`}>
            <LeaderboardIcon size={18} /> {t.final.leaderboard}
          </Link>
        )}
        {mode !== "daily" && (
          <button className="btn btn-on-dark-ghost" onClick={onAgain}>
            {t.final.again}
          </button>
        )}
        <Link className="btn btn-on-dark-ghost" href="/">
          {t.final.back}
        </Link>
      </div>

    </div>
  );
}
