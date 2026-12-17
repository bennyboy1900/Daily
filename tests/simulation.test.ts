/**
 * Local simulation of a school test group: 15 players play the official dailies of
 * every content game concurrently, with noisy but plausible answers built from the
 * true values. Runs only against an in-memory store inside the test process: it can
 * never touch a deployed database.
 */
import { describe, expect, it } from "vitest";
import { MIN_PLAYERS_DISTRIBUTION, MIN_PLAYERS_PERCENTILE } from "@/lib/api-types";
import type { GameId } from "@/games/types";
import { K } from "@/server/keys";
import { getManifest } from "@/server/manifest";
import { analytics } from "@/server/admin/data";
import { getRoundCommunity } from "@/server/community";
import { startRun, submitAnswer } from "@/server/runs";
import { MemoryStore } from "@/server/store";
import { createRng } from "@/lib/rng";

const PLAYERS = 15;
const DATE = "2026-12-16";
const T = Date.parse(`${DATE}T09:00:00Z`);
type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** A noisy guess from the full (server-side) challenge. */
function answerFor(game: GameId, c: Any, rng: ReturnType<typeof createRng>): unknown {
  const noise = (s: number) => 1 + (rng.next() - 0.5) * s;
  switch (game) {
    case "price":
      return { value: Math.min(c.max, Math.max(c.min, c.answer.value * noise(1.2))) };
    case "percent":
      return { value: Math.round(Math.min(100, Math.max(0, c.answer.value + (rng.next() - 0.5) * 30)) * 10) / 10 };
    case "when":
      return { year: Math.round(Math.min(c.max, Math.max(c.min, c.answer.year + (rng.next() - 0.5) * 30))) };
    case "higher": {
      const [a, b] = c.answer.values as [number, number];
      const pick = rng.next() < 0.75 ? (a >= b ? 0 : 1) : a >= b ? 1 : 0;
      return { pick, factor: Math.min(c.maxFactor, Math.max(1, (Math.max(a, b) / Math.max(1e-9, Math.min(a, b))) * noise(0.8))) };
    }
    case "lean": {
      const sure = rng.next() < 0.7;
      const w = Math.round(50 + rng.next() * 50);
      return { a: (c.answer.correct === 0) === sure ? w : 100 - w };
    }
    case "trend":
      return { ys: (c.answer.ys as number[]).map((y) => Math.min(c.yMax, Math.max(c.yMin, y * noise(0.4)))) };
    case "bars":
      if (c.mode === "shares") {
        const raw = (c.answer.values as number[]).map((v) => Math.max(0.1, v * noise(0.8)));
        const s = raw.reduce((x, y) => x + y, 0);
        const r = raw.map((v) => Math.round((1000 * v) / s) / 10);
        r[0] = Math.round((r[0]! + 100 - r.reduce((x, y) => x + y, 0)) * 10) / 10;
        return { values: r };
      }
      return { values: (c.answer.values as number[]).map((v, i) => (c.anchor?.index === i ? c.anchor.value : Math.min(c.axisMax, Math.max(0, v * noise(0.8))))) };
    case "slice": {
      const raw = (c.answer.shares as number[]).map((v) => Math.max(0.5, v * noise(0.8)));
      const s = raw.reduce((x, y) => x + y, 0);
      const r = raw.map((v) => Math.round((100 * v) / s));
      r[0] = r[0]! + 100 - r.reduce((x, y) => x + y, 0);
      return { shares: r };
    }
    case "match": {
      const sol = c.board.solution as number[];
      return { assign: sol.map((n, i) => (rng.next() < 0.8 || i === 0 ? n : -1)) };
    }
  }
  throw new Error(`no simulated answer for ${game}`);
}

const GAMES: GameId[] = ["price", "percent", "when", "higher", "trend", "bars", "slice", "match"];

describe("simulated test group", () => {
  it(`${PLAYERS} players play every content daily concurrently; stats stay consistent`, async () => {
    const store = new MemoryStore();
    const errors: string[] = [];
    for (const game of GAMES) {
      const rounds = (await getManifest(store, DATE, game)).rounds;
      await Promise.all(
        Array.from({ length: PLAYERS }, async (_, p) => {
          const pid = `sim${String(p).padStart(2, "0")}`;
          const rng = createRng(`${pid}:${game}`);
          try {
            const view = await startRun(store, { pid, run: game, mode: "daily", now: T + p * 1000 });
            // a refresh mid-run returns the same run
            const again = await startRun(store, { pid, run: game, mode: "daily", now: T + p * 1000 + 10 });
            expect(again.id).toBe(view.id);
            for (let r = view.current; r < 5; ) {
              const res = await submitAnswer(store, pid, view.id, r, answerFor(game, rounds[r]!.challenge as Any, rng), T + p * 1000 + r * 5000);
              // a double submit is answered from the stored result
              const dup = await submitAnswer(store, pid, view.id, r, answerFor(game, rounds[r]!.challenge as Any, rng), T + p * 1000 + r * 5000 + 1);
              expect(dup.outcome.score).toBe(res.outcome.score);
              r += res.outcomes?.length ?? 1;
            }
          } catch (e) {
            errors.push(`${game}/${pid}: ${(e as Error).message}`);
          }
        }),
      );
    }
    expect(errors).toEqual([]);

    for (const game of GAMES) {
      const final = await store.hgetall(K.finalStats(DATE, game));
      expect(Number(final.n), game).toBe(PLAYERS);
      expect(await store.zcard(K.leaderboard(DATE, game))).toBe(PLAYERS);
      const answers = await store.hgetall(K.answers(DATE, game, 0));
      expect(Object.keys(answers)).toHaveLength(PLAYERS);
      const m = await getManifest(store, DATE, game);
      const c = await getRoundCommunity(store, DATE, game, 0, 5, game, m.rounds[0]!.challenge);
      expect(c?.players).toBe(PLAYERS);
      expect(c?.avgScore).not.toBeNull();
      expect(PLAYERS >= MIN_PLAYERS_DISTRIBUTION).toBe(true);
      expect(c?.small).toBe(PLAYERS < MIN_PLAYERS_PERCENTILE);
    }
    const an = await analytics(store, DATE, DATE);
    expect(an.perDay[0]!.players).toBe(PLAYERS);
    expect(an.runs.find((r) => r.run === "percent")!.done).toBe(PLAYERS);
  }, 60_000);

  it("the next day starts fresh: new manifest, yesterday stays frozen", async () => {
    const store = new MemoryStore();
    const a = await getManifest(store, DATE, "percent", { publish: true });
    const b = await getManifest(store, "2026-12-17", "percent", { publish: true });
    expect(a.refs).not.toEqual(b.refs);
    expect(await getManifest(store, DATE, "percent")).toEqual(a);
  });
});
