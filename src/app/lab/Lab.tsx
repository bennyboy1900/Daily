"use client";

import { useEffect, useMemo, useState } from "react";
import { Countdown } from "@/components/shell/Countdown";
import { RoundResult } from "@/components/shell/RoundResult";
import { modifierFor } from "@/games/modifiers";
import { colorCore } from "@/games/color/core";
import { differenceCore } from "@/games/difference/core";
import { dotsCore } from "@/games/dots/core";
import { flashCore } from "@/games/flash/core";
import { GAMES } from "@/games/meta";
import { patternCore } from "@/games/pattern/core";
import { ratioCore } from "@/games/ratio/core";
import { GAME_UI } from "@/games/registry";
import { speedCore } from "@/games/speed/core";
import { spotCore } from "@/games/spot/core";
import { timeCore } from "@/games/time/core";
import { BASIC_IDS, type AnyGameCore, type GameId, type Level } from "@/games/types";
import { VARIANTS } from "@/games/variants";
import type { RoundOutcome } from "@/lib/api-types";
import { createRng } from "@/lib/rng";

const CORES: Partial<Record<GameId, AnyGameCore>> = { color: colorCore, time: timeCore, pattern: patternCore, dots: dotsCore, flash: flashCore, spot: spotCore, speed: speedCore, ratio: ratioCore, difference: differenceCore };
const last = (o: Record<number, unknown>) => Math.max(...Object.keys(o).map(Number));

/** Reads ?game=&variant=&seed=&level= and plays five rounds locally (no server, no scores saved). */
export function Lab() {
  const [q, setQ] = useState<URLSearchParams | null>(null);
  useEffect(() => setQ(new URLSearchParams(window.location.search)), []);
  const game = (q?.get("game") ?? "dots") as GameId;
  const variant = q?.get("variant") ?? undefined;
  const seed = q?.get("seed") ?? "lab";
  const level = (q?.get("level") ?? "normal") as Level;
  const daily = q?.get("date") ?? undefined;
  const core = CORES[game];
  const rounds = useMemo(() => {
    if (!core || !q) return [];
    return core.generators[last(core.generators)]!(createRng(`${seed}:${game}:${variant}`), { level, daily: !!daily, asOf: daily, variant });
  }, [core, q, seed, game, variant, level, daily]);
  const [round, setRound] = useState(0);
  const [outcome, setOutcome] = useState<RoundOutcome | null>(null);
  const [history, setHistory] = useState<RoundOutcome[]>([]);
  const [counting, setCounting] = useState(true);
  if (!q) return null;
  if (!core) return <p className="p-8">unknown game</p>;
  const accent = GAMES[game].accent;
  const challenge = rounds[round];
  const { Play } = GAME_UI[game];
  const submit = (answer: unknown) => {
    const parsed = core.parseAnswer(answer, challenge);
    if (!parsed) return alert("answer rejected by parseAnswer");
    const r = core.scorers[last(core.scorers)]!(challenge, parsed, { serverElapsedMs: 60_000, run: game, previous: history });
    const o: RoundOutcome = { round, gameId: game, challenge, answer: parsed, score: r.score, detail: r.detail, community: null };
    setOutcome(o);
    setHistory((h) => (round === 0 ? [o] : [...h, o]));
  };
  return (
    <div className="flex min-h-[100dvh] flex-col items-center gap-4 p-4">
      <nav className="flex max-w-[900px] flex-wrap gap-1.5 text-[12px]">
        {BASIC_IDS.map((g) => (
          <span key={g} className="flex flex-wrap gap-1">
            <a className={`rounded-full px-2 py-0.5 ${g === game ? "bg-white text-black" : "bg-white/10"}`} href={`/lab?game=${g}`}>{g}</a>
            {g === game && (VARIANTS[g] ?? []).map((v) => <a key={v} className={`rounded-full px-2 py-0.5 ${v === variant ? "bg-white/70 text-black" : "bg-white/5 text-white/70"}`} href={`/lab?game=${g}&variant=${v}&seed=${seed}`}>{v}</a>)}
          </span>
        ))}
      </nav>
      <div className="text-[12px] text-white/50" data-testid="lab-round">round {round + 1} · {(challenge as { variant?: string })?.variant ?? ""}</div>
      <div className="panel-w">
        <main className="panel panel-h" style={{ ["--accent" as string]: accent }}>
          {outcome ? (
            <div className="absolute inset-0">
              <RoundResult outcome={outcome} accent={accent} mode="random" last={round === 4} onNext={() => { setOutcome(null); setCounting(true); setRound((r) => (r + 1) % rounds.length); }} />
            </div>
          ) : counting && challenge !== undefined ? (
            <Countdown key={`c${round}`} accent={accent} label={GAMES[game].copy.prompt} modifier={modifierFor(game, challenge)} onDone={() => setCounting(false)} />
          ) : (
            challenge !== undefined && <Play key={`${round}-${seed}`} challenge={(core.publicChallenge?.(challenge) ?? challenge) as never} round={round} accent={accent} level={level} busy={false} onSubmit={submit} run={game} previous={round === 0 ? [] : history} />
          )}
        </main>
      </div>
    </div>
  );
}
