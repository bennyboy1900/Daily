"use client";

import { useFixedPage } from "@/lib/useFixedPage";
import { ArrowRight, Pause, Play, Power } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/components/providers/AppProviders";
import { GameScreen, type LockInHooks } from "@/components/shell/GameScreen";
import type { CountryIntro } from "@/games/country/types";
import { GAMES } from "@/games/meta";
import type { GameId, RunMode } from "@/games/types";
import { api } from "@/lib/api";
import type { FinalSummary, LeaderboardResponse } from "@/lib/api-types";
import { formatClock, isDone, loadSession, lockInGames, newSession, nextOpen, saveSession, type LockInSession } from "@/lib/lockin";
import { Eyes } from "./Eyes";
import { LockInFinale } from "./LockInFinale";
import { useLockInWipe } from "./LockInWipe";

const Y = "var(--lock-yellow)";

/** The session clock: counts while this page is visible and not paused; saved every tick. */
function useClock(session: LockInSession | null, running: boolean) {
  const [ms, setMs] = useState(session?.elapsedMs ?? 0);
  const now = useRef(ms);
  const base = useRef<{ at: number; ms: number } | null>(null);
  const set = (v: number) => {
    now.current = v;
    setMs(v);
  };
  useEffect(() => {
    if (session) set(session.elapsedMs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.date]);
  useEffect(() => {
    if (!running) return;
    let id = 0;
    const start = () => {
      base.current = { at: performance.now(), ms: now.current };
      id = window.setInterval(() => base.current && set(base.current.ms + (performance.now() - base.current.at)), 250);
    };
    const stop = () => {
      window.clearInterval(id);
      if (base.current) set(base.current.ms + (performance.now() - base.current.at));
      base.current = null;
    };
    const onVis = () => (document.visibilityState === "visible" ? start() : stop());
    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      stop();
    };
  }, [running]);
  return ms;
}

/** The real daily board of a game: top 3 and your place. No invented ranks. */
function DailyBoard({ game, date, final }: { game: GameId; date: string; final: FinalSummary }) {
  const [lb, setLb] = useState<LeaderboardResponse | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    api.leaderboard(game, "daily", date).then((r) => live && setLb(r)).catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [game, date, final.total]);
  const top = lb?.entries.slice(0, 3) ?? [];
  const you = lb?.you && lb.you.rank > 3 ? lb.you : null;
  return (
    <div className="rounded-[22px] bg-[var(--lock-graphite)] p-4">
      <div className="flex items-baseline justify-between text-[12px] font-semibold uppercase tracking-[0.1em] text-white/40">
        <span>today&apos;s board</span>
        {lb && <span className="normal-case tracking-normal tnum">{lb.players} {lb.players === 1 ? "player" : "players"}</span>}
      </div>
      <div className="mt-3 flex min-h-[120px] flex-col gap-1">
        {!lb && !failed && Array.from({ length: 3 }, (_, i) => <div key={i} className="h-9 animate-pulse rounded-xl bg-white/[0.04]" />)}
        {failed && <p className="text-[14px] text-white/45">The board could not be loaded.</p>}
        {lb && top.length === 0 && <p className="text-[14px] text-white/45">No finished results yet.</p>}
        {top.map((e) => <Row key={e.rank} rank={e.rank} name={e.name} total={e.total} you={e.you} />)}
        {you && (
          <>
            <div className="px-3 text-white/25" aria-hidden>
              ⋯
            </div>
            <Row rank={you.rank} name={you.name} total={you.total} you />
          </>
        )}
      </div>
    </div>
  );
}

function Row({ rank, name, total, you }: { rank: number; name: string; total: number; you: boolean }) {
  return (
    <div className="flex h-9 items-center gap-3 rounded-xl px-3 text-[15px]" style={you ? { background: "rgba(255,255,255,0.07)" } : undefined}>
      <span className="w-6 font-display font-bold tnum" style={{ color: rank === 1 ? Y : "rgba(255,255,255,0.5)" }}>{rank}</span>
      <span className="min-w-0 flex-1 truncate font-semibold">{name}{you && <span className="ml-1.5 text-[12px] font-semibold text-white/45">you</span>}</span>
      <span className="font-display font-bold tnum">{total.toFixed(2)}</span>
    </div>
  );
}

export function LockInView({ today, countryIntro }: { today: string; countryIntro?: CountryIntro }) {
  const { me, refreshMe } = useApp();
  const router = useRouter();
  const wipe = useLockInWipe();
  const [session, setSession] = useState<LockInSession | null>(null);
  const [current, setCurrent] = useState<GameId | "done" | null>(null);
  const [phase, setPhase] = useState("intro");
  const [paused, setPaused] = useState(false);
  // The finale plays once, the first time the day's last game is done; the eyes leave the header for it.
  const headerEyes = useRef<HTMLSpanElement>(null);
  const [finale, setFinale] = useState<{ from: DOMRect | null; play: boolean } | null>(null);
  const [eyesAway, setEyesAway] = useState(false);
  const games = useMemo(() => lockInGames(me), [me]);
  // Lock In is one fixed screen throughout: games and the day's summary alike.
  useFixedPage();
  const date = me?.today ?? today;

  // Open (or start) today's session once the player is known; another day starts a new one.
  useEffect(() => {
    if (!me || session) return;
    const s = loadSession(me.today) ?? newSession(me.today);
    setSession(s);
    const first = nextOpen(me);
    setCurrent(first ?? "done");
  }, [me, session]);

  // The start view is on screen: lift the black wipe off it.
  const shown = useRef(false);
  useEffect(() => {
    if (current && !shown.current) {
      shown.current = true;
      const id = window.requestAnimationFrame(() => wipe.revealed());
      return () => window.cancelAnimationFrame(id);
    }
  }, [current, wipe]);

  const inRound = phase === "play" || phase === "countdown" || phase === "loading" || phase === "interstitial";
  const running = !!session && current !== "done" && !paused;
  const elapsed = useClock(session, running);

  const persist = useCallback((patch: Partial<LockInSession> = {}) => {
    setSession((s) => {
      if (!s) return s;
      const next = { ...s, elapsedMs: elapsed, current: current === "done" ? null : current, ...patch };
      saveSession(next);
      return next;
    });
  }, [elapsed, current]);

  // Save after every scored round and every few seconds of clock.
  const lastSave = useRef(0);
  useEffect(() => {
    if (!session) return;
    if (phase === "result" || phase === "final" || elapsed - lastSave.current > 5000) {
      lastSave.current = elapsed;
      persist();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, Math.floor(elapsed / 1000)]);

  useEffect(() => {
    if (current === "done" && session && !finale) {
      const play = !session.finished;
      setFinale({ from: headerEyes.current?.getBoundingClientRect() ?? null, play });
      if (play) setEyesAway(true);
    }
    if (current === "done" && session && !session.finished) persist({ finished: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current]);

  const exit = () => {
    persist();
    router.push("/");
  };

  const after = current && current !== "done" ? nextOpen(me, current) : null;
  const goNext = useCallback(() => {
    void refreshMe().then((m) => {
      const n = nextOpen(m ?? me, current === "done" ? null : current);
      setPhase("intro");
      setCurrent(n ?? "done");
    });
  }, [refreshMe, me, current]);

  const hooks: LockInHooks | undefined = useMemo(() => {
    if (!current || current === "done") return undefined;
    const label = after ? `Next: ${GAMES[after].copy.name}` : "See today's summary";
    return {
      onPhase: setPhase,
      next: { label, onClick: goNext },
      side: (final: FinalSummary, mode: RunMode) => (
        <div className="flex flex-col gap-3">
          <div>
            <div className="text-[12px] font-semibold uppercase tracking-[0.12em] text-white/40">{GAMES[current].copy.name}{mode !== "daily" ? " · practice" : ""}</div>
            <div className="font-display text-[26px] font-bold tracking-[-0.03em]">Daily leaderboard</div>
          </div>
          <DailyBoard game={current} date={date} final={final} />
          <button className="mt-1 inline-flex h-14 w-full items-center justify-between rounded-full px-6 text-[17px] font-bold text-[#111] transition-transform hover:translate-x-0.5" style={{ background: Y }} onClick={goNext} autoFocus>
            {label} <ArrowRight size={20} strokeWidth={2.6} />
          </button>
        </div>
      ),
    };
  }, [current, after, goNext, date]);

  const done = games.filter((g) => isDone(me, g)).length;
  const total = games.length;

  return (
    <div className="lockin-frame flex h-[100dvh] flex-col overflow-hidden text-white" style={{ background: "var(--lock-bg)", paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}>
      {/* Compact chrome so the game panel gets the same size as on a normal game page (Ben 18.12.):
          one header row with exit included, no footer; on wide screens it floats beside the panel. */}
      <header className="lockin-top mx-auto w-full max-w-[1240px] px-4 sm:px-8">
        <div className="flex h-14 items-center justify-between gap-3 sm:h-16">
          <div className="flex min-w-0 items-center gap-3">
            <span ref={headerEyes} className="inline-block" style={{ opacity: eyesAway ? 0 : 1, transition: eyesAway ? "none" : "opacity 0.4s ease" }}>
              <Eyes size={40} color={Y} />
            </span>
            <span className="flex flex-col leading-tight">
              <span className="font-display text-[17px] font-bold tracking-[0.16em] sm:text-[19px]">LOCK IN</span>
              <span className="text-[12.5px] font-semibold text-white/60 tnum" aria-live="polite">
                {me ? `${done} / ${total}` : ""}
                {me && <span> completed</span>}
              </span>
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              className="inline-flex items-center gap-2 rounded-full px-2.5 py-1 font-mono text-[15px] text-white/80 tnum transition-colors hover:bg-white/[0.06] disabled:cursor-default disabled:hover:bg-transparent"
              onClick={() => setPaused((p) => !p)}
              disabled={inRound && !paused}
              aria-label={paused ? `Session time ${formatClock(elapsed)}, paused. Resume` : `Session time ${formatClock(elapsed)}. Pause`}
              title={inRound ? "The clock can be paused between rounds" : paused ? "Resume" : "Pause"}
            >
              {!inRound && (paused ? <Play size={13} /> : <Pause size={13} />)}
              {formatClock(elapsed)}
            </button>
            {current !== "done" && (
              <button type="button" onClick={exit} className="grid h-9 w-9 place-items-center rounded-full border border-white/15 bg-[var(--lock-graphite)] text-white/75 transition-colors hover:text-white" aria-label="Save and exit Lock In" title="Save & exit">
                <Power size={17} />
              </button>
            )}
          </div>
        </div>
        <div className="lockin-progress h-[3px] w-full overflow-hidden rounded-full bg-[var(--lock-line)]" role="progressbar" aria-label="Today's games" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
          <motion.div className="h-full rounded-full" style={{ background: Y }} initial={false} animate={{ width: total ? `${(done / total) * 100}%` : "0%" }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} />
        </div>
      </header>

      <main className="lockin-main relative flex min-h-0 flex-1 flex-col pt-2 sm:pt-3">
        <AnimatePresence mode="wait" initial={false}>
          {current === "done" ? (
            finale && (
              <div key="summary" className="flex min-h-0 flex-1 flex-col">
                <LockInFinale games={games} date={date} elapsed={elapsed} from={finale.from} play={finale.play} onBack={() => router.push("/")} onSettled={() => setEyesAway(false)} />
              </div>
            )
          ) : current ? (
            <motion.div key={current} className="flex min-h-0 flex-1 flex-col" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}>
              <GameScreen run={current} initialMode="daily" date={date} today={date} mixGames={[]} countryIntro={current === "country" ? countryIntro : undefined} lockIn={hooks} />
            </motion.div>
          ) : null}
        </AnimatePresence>
        <AnimatePresence>
          {paused && (
            <motion.button
              className="absolute inset-0 z-30 grid place-items-center text-center"
              style={{ background: "rgba(11,11,12,0.92)" }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPaused(false)}
            >
              <span>
                <Eyes size={84} color="rgba(255,255,255,0.85)" className="mx-auto" />
                <span className="mt-4 block font-display text-[32px] font-bold tracking-[-0.04em]">paused</span>
                <span className="mt-1 block text-[15px] text-white/55">Tap to keep going</span>
              </span>
            </motion.button>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
