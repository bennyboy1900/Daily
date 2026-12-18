"use client";

import { LayoutGrid, X } from "lucide-react";
import { AnimatePresence, motion, useIsPresent } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Logo } from "@/components/icons/Logo";
import { useApp } from "@/components/providers/AppProviders";
import { Segments } from "@/components/ui/Segments";
import { GAME_BUNDLE, GAMES, runAccent, runName } from "@/games/meta";
import { GAME_UI } from "@/games/registry";
import { modifierFor } from "@/games/modifiers";
import { STAGE_GAMES } from "@/games/stage";
import type { GameId, Level, RunId, RunMode } from "@/games/types";
import { api } from "@/lib/api";
import { useFixedPage } from "@/lib/useFixedPage";
import type { FinalSummary, RoundOutcome, RunView } from "@/lib/api-types";
import { formatDateShort } from "@/lib/daily";
import { t } from "@/i18n";
import { FinalView } from "./FinalView";
import { BackLink } from "@/components/nav/BackLink";
import { BACKDROP_GAMES, TopicBackdrop } from "@/components/knowledge/TopicBackdrop";
import { Countdown } from "./Countdown";
import { Interstitial } from "./Interstitial";
import { Intro } from "./Intro";
import type { CountryIntro } from "@/games/country/types";
import { SideBoard } from "@/components/leaderboard/SideBoard";
import { NextGames } from "./NextGames";
import { NameDialog } from "./NameDialog";
import { RoundResult } from "./RoundResult";
import { hasSeenTutorial, Tutorial } from "./Tutorial";

type Phase = "intro" | "tutorial" | "loading" | "interstitial" | "countdown" | "play" | "result" | "final" | "error";

interface Props {
  run: RunId;
  initialMode: RunMode;
  date: string;
  today: string;
  mixGames: GameId[];
  /** The country game's daily: its country and kinds of round (no answers). */
  countryIntro?: CountryIntro;
  /** Lock In: the mode's own frame replaces the top bar and the side column. */
  lockIn?: LockInHooks;
}

export interface LockInHooks {
  /** Rendered beside (or under) the panel once the run is finished. */
  side: (final: FinalSummary, mode: RunMode) => React.ReactNode;
  /** The final's main button: continue the Lock In instead of opening another page. */
  next: { label: string; onClick: () => void } | null;
  /** Tells the frame which phase the panel is in (the stopwatch and the side column follow it). */
  onPhase?: (phase: string) => void;
}

const panelMotion = {
  initial: { opacity: 0, scale: 0.985, filter: "blur(4px)" },
  // "none" after the fade: a lingering blur(0) filter rasterizes the panel and makes icons soft.
  animate: { opacity: 1, scale: 1, filter: "blur(0px)", transitionEnd: { filter: "none" } },
  // Short exit: phases cross-fade, so the old one must get out of the way quickly.
  exit: { opacity: 0, scale: 1.01, filter: "blur(4px)", transition: { duration: 0.14 } },
  transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const },
};

/**
 * One phase of the panel. Phases cross-fade (no "wait" mode), so the next phase never
 * depends on the old one finishing its exit animation. A leaving phase is inert at once:
 * no clicks, no focus and out of the accessibility tree.
 */
const plainMotion = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0, transition: { duration: 0.12 } },
  transition: { duration: 0.18 },
};

function Stage({ children, className = "absolute inset-0", plain = false }: { children: React.ReactNode; className?: string; /** Fade only: play and reveal share one layout. */ plain?: boolean }) {
  const present = useIsPresent();
  return (
    <motion.div
      className={className}
      {...(plain ? plainMotion : panelMotion)}
      inert={!present}
      aria-hidden={!present || undefined}
      style={{ pointerEvents: present ? undefined : "none", zIndex: present ? 1 : 0 }}
    >
      {children}
    </motion.div>
  );
}

/**
 * The panel has a minimum height so every game has room to play. On screens shorter than that
 * (small phones, short laptop windows) the whole panel scales down as one piece instead of
 * running off the screen: the page never scrolls. On phones it keeps the full width.
 */
function usePanelFit(body: React.RefObject<HTMLDivElement | null>, wrap: React.RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const b = body.current;
    const w = wrap.current;
    if (!b || !w) return;
    const fit = () => {
      w.style.transform = "";
      w.style.width = "";
      w.style.marginBottom = "";
      const cs = getComputedStyle(b);
      const availH = b.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const availW = b.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const h = w.offsetHeight;
      if (!availH || h <= availH + 0.5) return;
      const s = availH / h;
      if (w.offsetWidth >= availW - 1) w.style.width = `${availW / s}px`;
      w.style.transformOrigin = "top center";
      w.style.transform = `scale(${s})`;
      w.style.marginBottom = `${-h * (1 - s)}px`;
    };
    fit();
    const ro = new ResizeObserver(() => fit());
    ro.observe(b);
    return () => ro.disconnect();
  }, [body, wrap]);
}

function useMinWidth(px: number) {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${px}px)`);
    const update = () => setOn(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [px]);
  return on;
}

export function GameScreen({ run, initialMode, date, today, mixGames, countryIntro, lockIn }: Props) {
  const { me, refreshMe, setDrawerOpen } = useApp();
  useFixedPage(!lockIn);
  const [phase, setPhase] = useState<Phase>("intro");
  const [mode, setMode] = useState<RunMode>(initialMode);
  const [level, setLevel] = useState<Level>("normal");
  const [region, setRegionState] = useState<string | null>(null);
  // Read when the run starts: a chip sets it and starts in the same tap.
  const regionRef = useRef<string | null>(null);
  const setRegion = (r: string | null) => {
    regionRef.current = r;
    setRegionState(r);
  };
  const [view, setView] = useState<RunView | null>(null);
  const [round, setRound] = useState(0);
  const [challenge, setChallenge] = useState<unknown>(null);
  const [outcomes, setOutcomes] = useState<RoundOutcome[]>([]);
  const [final, setFinal] = useState<FinalSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [askName, setAskName] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pendingStart = useRef<RunMode | null>(null);
  const lastAnswer = useRef<unknown>(null);

  const games = view?.games ?? (run === "mix" ? mixGames : Array<GameId>(5).fill(run as GameId));
  const gameId = games[Math.min(round, 4)] as GameId;
  const accent = run === "mix" ? GAMES[gameId].accent : runAccent(run);
  const dailyRecord = me?.results[run] ?? null;

  // Random play started from "surprise me" skips the intro.
  useEffect(() => {
    if (initialMode === "random") start("random");
    else if (initialMode === "archive") setPhase("intro");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Warm up the game engines while the intro is visible.
  useEffect(() => {
    for (const g of new Set(games)) GAME_UI[g].preload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);

  /** Perception games start on a ready·set·go; knowledge games open straight away. */
  const afterIntro = useCallback((g: GameId): Phase => (GAMES[g].category === "basic" ? "countdown" : "play"), []);
  const beginRound = useCallback((r: number, gamesList: GameId[]) => {
    setRound(r);
    const g = gamesList[Math.min(r, 4)] as GameId;
    setPhase(run === "mix" ? "interstitial" : afterIntro(g));
  }, [run, afterIntro]);

  // Daily button: the accent fills the panel from the button, then the game appears.
  const panel = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  usePanelFit(bodyRef, wrapRef);
  // Phones show nothing beside the panel: Lock In's board moves inside the final screen there.
  const sideRoom = useMinWidth(768);
  const [fill, setFill] = useState<{ x: number; y: number; on: boolean } | null>(null);
  const play = (m: RunMode, origin?: { x: number; y: number }) => {
    const r = panel.current?.getBoundingClientRect();
    if (origin && r) {
      setFill({ x: origin.x - r.left, y: origin.y - r.top, on: true });
      window.setTimeout(() => void start(m), 420);
    } else void start(m);
  };
  useEffect(() => {
    if (!fill?.on || phase === "intro" || phase === "loading") return;
    const id = window.setTimeout(() => setFill((f) => (f ? { ...f, on: false } : f)), 120);
    return () => window.clearTimeout(id);
  }, [phase, fill?.on]);

  const start = async (m: RunMode) => {
    if (run !== "mix" && !hasSeenTutorial(run) && m !== "archive" && phase !== "tutorial" && !(m === "daily" && dailyRecord)) {
      pendingStart.current = m;
      setMode(m);
      setPhase("tutorial");
      return;
    }
    setMode(m);
    setPhase("loading");
    setError(null);
    try {
      const v = await api.start(run, m, { date: m === "archive" ? date : undefined, level, region: m === "random" && regionRef.current ? regionRef.current : undefined });
      setView(v);
      setOutcomes(v.results);
      if (v.current >= 5) {
        setFinal(v.final);
        setPhase("final");
        return;
      }
      setChallenge(v.challenge);
      if (v.forfeited !== undefined && v.results[v.forfeited]) {
        // The task of this round had been shown before a reload: it is lost, show that first.
        setRound(v.forfeited);
        setPhase("result");
        return;
      }
      beginRound(v.current, v.games);
    } catch {
      setError("start");
      setPhase("error");
    }
  };

  // Showing a perception task: from now on a reload loses this round instead of showing it again.
  useEffect(() => {
    if (phase !== "play" || !view || mode === "random" || GAMES[gameId].category !== "basic" || GAME_BUNDLE.has(gameId)) return;
    void api.seen(view.id, round).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, view?.id, round]);

  useEffect(() => lockIn?.onPhase?.(phase), [phase, lockIn]);

  const submit = async (answer: unknown) => {
    if (!view || busy) return;
    lastAnswer.current = answer;
    setBusy(true);
    try {
      const res = await api.answer(view.id, round, answer);
      setOutcomes((o) => [...o.slice(0, round), ...(res.outcomes?.length ? res.outcomes : [res.outcome])]);
      if (res.next) setChallenge(res.next.challenge);
      if (res.final) {
        setFinal(res.final);
        if (mode === "daily") void refreshMe();
      }
      setPhase("result");
    } catch {
      setError("answer");
      setPhase("error");
    } finally {
      setBusy(false);
    }
  };

  // A board game (match) answers several rounds at once: its result covers all of them.
  const span = (() => {
    const o = outcomes[round];
    if (!o) return 1;
    let n = 1;
    while (outcomes[round + n] && outcomes[round + n]!.gameId === o.gameId && GAME_BUNDLE.has(o.gameId)) n++;
    return GAME_BUNDLE.has(o.gameId) ? n : 1;
  })();

  const next = () => {
    if (round + span - 1 >= 4) {
      setPhase("final");
      if (final?.needsName && mode === "daily" && !me?.name) window.setTimeout(() => setAskName(true), 1600);
      return;
    }
    beginRound(round + span, games);
  };

  const retry = () => {
    if (error === "answer" && lastAnswer.current !== null) {
      setPhase("play");
      void submit(lastAnswer.current);
    } else void start(mode);
  };

  const leave = () => {
    setPhase("intro");
    setView(null);
    setOutcomes([]);
    setFinal(null);
    setRound(0);
  };

  const board = run !== "mix" && GAME_BUNDLE.has(run as GameId);
  const inRun = phase === "play" || phase === "result" || phase === "interstitial" || phase === "loading";
  const { Play } = GAME_UI[gameId];
  const modeTag = mode === "random" ? t.intro.random : mode === "archive" ? `archive · ${formatDateShort(date)}` : null;

  return (
    <div className={lockIn ? "flex min-h-0 flex-1 flex-col" : "flex h-[100dvh] flex-col overflow-hidden"} style={lockIn ? undefined : { paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}>
      {!lockIn && <header className="game-top mx-auto flex h-[64px] w-full max-w-[1240px] items-center justify-between px-4 sm:h-[84px] sm:px-8">
        <div className="flex items-center gap-1">
          <BackLink label="" className="!pr-1" />
          <Logo />
        </div>
        <button className="btn btn-ghost btn-sm gap-2" onClick={() => setDrawerOpen(true)}>
          <LayoutGrid size={17} /> {t.nav.allGames}
        </button>
      </header>}
      <div ref={bodyRef} className={`game-body mx-auto flex min-h-0 w-full max-w-[1240px] flex-1 flex-col items-center gap-10 px-2 pb-2 sm:px-8 sm:pb-6 ${lockIn ? "lockin-body" : ""}`} data-final={phase === "final" || undefined}>
        <div ref={wrapRef} className="panel-w shrink-0 xl:mt-0">
          <main
            ref={panel}
            className="panel panel-h"
            style={{ ["--accent" as string]: accent }}
            aria-label={`${runName(run)} game`}
          >
            {/* Top bar while playing */}
            <AnimatePresence>
              {(phase === "play" || phase === "countdown" || phase === "result" || phase === "final" || phase === "loading") && (
                <motion.div className="absolute inset-x-0 top-0 z-30 flex h-14 items-center justify-between px-4 sm:px-6" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <div className="flex items-center gap-3 rounded-full bg-black/35 px-3 py-1.5 backdrop-blur-md">
                    {board ? (
                      // Match is one board of five pairs, not five rounds.
                      <span className="text-[13px] font-semibold text-white/75" aria-label="One board, five pairs">5 pairs · one board</span>
                    ) : (
                      <>
                        <Segments done={outcomes.length} current={phase === "final" ? 5 : round} color={accent} />
                        <span className="text-[13px] font-semibold text-white/75 tnum" aria-hidden>{t.play.round(Math.min(round + 1, 5))}</span>
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {modeTag && <span className="rounded-full bg-black/35 px-3 py-1.5 text-[12px] font-semibold uppercase tracking-wider text-white/70 backdrop-blur-md">{modeTag}</span>}
                    <button className="grid h-10 w-10 place-items-center rounded-full bg-black/35 text-white/80 backdrop-blur-md transition-colors hover:bg-black/55 hover:text-white" onClick={leave} aria-label={t.play.leave}>
                      <X size={20} />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence initial={false}>
              {phase === "intro" && (
                <Stage key="intro" className="absolute inset-0">
                  <Intro lockIn={!!lockIn} run={run} mode={initialMode === "archive" ? "archive" : "daily"} date={date} today={today} level={level} setLevel={setLevel} dailyRecord={dailyRecord} mixGames={mixGames} countryIntro={countryIntro} region={region} setRegion={setRegion} onPlay={play} onHowTo={() => run !== "mix" && setPhase("tutorial")} />
                </Stage>
              )}
              {phase === "tutorial" && run !== "mix" && (
                <Stage key="tutorial" className="absolute inset-0">
                  <Tutorial
                    id={run}
                    onDone={() => {
                      const m = pendingStart.current;
                      pendingStart.current = null;
                      if (m) void start(m);
                      else setPhase("intro");
                    }}
                  />
                </Stage>
              )}
              {phase === "loading" && (
                <Stage key="loading" className="absolute inset-0 grid place-items-center">
                  <span className="h-10 w-10 animate-spin rounded-full border-2 border-white/15 border-t-white" />
                </Stage>
              )}
              {phase === "interstitial" && (
                <Stage key={`inter-${round}`} className="absolute inset-0">
                  <Interstitial gameId={gameId} round={round} onDone={() => setPhase(afterIntro(gameId))} />
                </Stage>
              )}
              {phase === "countdown" && (
                <Stage key={`count-${view?.id}-${round}`} className="absolute inset-0">
                  <Countdown accent={accent} label={GAMES[gameId].copy.prompt} modifier={modifierFor(gameId, challenge)} onDone={() => setPhase("play")} />
                </Stage>
              )}
              {phase === "play" && (
                <Stage key={`play-${view?.id}-${round}`} className="absolute inset-0" plain={STAGE_GAMES.has(gameId)}>
                  {BACKDROP_GAMES.has(gameId) && <TopicBackdrop challenge={challenge} />}
                  <Play challenge={challenge as never} round={round} accent={accent} level={level} busy={busy} onSubmit={(a: unknown) => void submit(a)} run={run} previous={outcomes.slice(0, round)} check={view ? (f, n) => api.check(view.id, f, n).catch(() => null) : undefined} guess={view ? (cc) => api.guess(view.id, cc).catch(() => null) : undefined} />
                </Stage>
              )}
              {phase === "result" && outcomes[round] && (
                <Stage key={`result-${round}`} className="absolute inset-0" plain={STAGE_GAMES.has(gameId)}>
                  <RoundResult outcome={outcomes[round] as RoundOutcome} siblings={span > 1 ? outcomes.slice(round, round + span) : undefined} accent={accent} mode={mode} last={round + span - 1 >= 4} onNext={next} />
                </Stage>
              )}
              {phase === "final" && final && (
                <Stage key="final" className="absolute inset-0">
                  <FinalView run={run} mode={mode} date={view?.date ?? date} final={final} outcomes={outcomes} onAgain={() => void start(mode)} lockInNext={lockIn ? lockIn.next : undefined} inline={lockIn && !sideRoom ? lockIn.side(final, mode) : undefined} />
                </Stage>
              )}
              {phase === "error" && (
                <Stage key="error" className="absolute inset-0 grid place-items-center p-8 text-center">
                  <button className="btn" onClick={retry}>
                    {t.play.errorRetry}
                  </button>
                </Stage>
              )}
            </AnimatePresence>
            <AnimatePresence>
              {fill && (
                <motion.div
                  key="fill"
                  className="pointer-events-none absolute inset-0 z-40"
                  style={{ background: `radial-gradient(circle at ${fill.x}px ${fill.y}px, ${accent}, ${GAMES[gameId]?.glow ?? accent} 70%)` }}
                  initial={{ clipPath: `circle(0px at ${fill.x}px ${fill.y}px)`, opacity: 1 }}
                  animate={fill.on ? { clipPath: `circle(150% at ${fill.x}px ${fill.y}px)`, opacity: 1 } : { opacity: 0 }}
                  exit={{ opacity: 0 }}
                  transition={fill.on ? { duration: 0.55, ease: [0.65, 0, 0.35, 1] } : { duration: 0.45, ease: "easeOut" }}
                  onAnimationComplete={() => !fill.on && setFill(null)}
                />
              )}
            </AnimatePresence>
            <NameDialog open={askName} onClose={() => setAskName(false)} />
          </main>
        </div>
        <AnimatePresence>
          {phase === "final" && (lockIn ? final && sideRoom && (
            <motion.div className="lockin-side w-full max-w-[620px]" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
              {lockIn.side(final, mode)}
            </motion.div>
          ) : (
            <motion.div className="final-side w-full max-w-[620px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <NextGames current={run} />
              {final && <SideBoard run={run} date={view?.date ?? date} today={today} total={final.total} />}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
