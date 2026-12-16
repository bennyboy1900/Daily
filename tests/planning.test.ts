/** Dailies are planned ahead and never run dry: once the pool is used up, the oldest content returns. */
import { describe, expect, it } from "vitest";
import { isContentGame } from "@/games/cores";
import { GAME_IDS } from "@/games/types";
import { addDays } from "@/lib/daily";
import { K } from "@/server/keys";
import { getManifest, planAhead } from "@/server/manifest";
import { MemoryStore } from "@/server/store";

const FROM = "2026-12-17";
const idOf = (ref: string) => ref.replace(/@\d+$/, "");

describe("planning ahead", () => {
  it("plans every content daily and the mix for the next weeks", async () => {
    const store = new MemoryStore();
    const res = await planAhead(store, FROM, 30);
    expect(res.filter((r) => !r.ok)).toEqual([]);
    const runs = new Set(res.map((r) => r.run));
    for (const g of GAME_IDS.filter(isContentGame)) expect(runs.has(g)).toBe(true);
    expect(runs.has("mix")).toBe(true);
    expect(new Set(res.map((r) => r.date)).size).toBe(30);
    // A second run leaves the plan untouched.
    const before = await store.get(K.manifest(addDays(FROM, 10), "when"));
    const again = await planAhead(store, FROM, 30);
    expect(again.every((r) => r.ok && !r.created)).toBe(true);
    expect(await store.get(K.manifest(addDays(FROM, 10), "when"))).toEqual(before);
  }, 120_000);

  it("never runs dry: after the pool is used up, the least recently used content returns", async () => {
    const store = new MemoryStore();
    const game = "slice";
    const lastUse = new Map<string, string>();
    let recycledGap = Infinity;
    const DAYS = 500;
    for (let i = 0; i < DAYS; i++) {
      const date = addDays(FROM, i);
      const m = await getManifest(store, date, game);
      expect(m.rounds).toHaveLength(5);
      const ids = m.refs.map(idOf);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) {
        const prev = lastUse.get(id);
        if (prev) recycledGap = Math.min(recycledGap, (Date.parse(date) - Date.parse(prev)) / 864e5);
        lastUse.set(id, date);
      }
    }
    // The pool is far smaller than 500 days × 5 rounds, so content did come back…
    expect(recycledGap).toBeLessThan(Infinity);
    // …but never within a week of its last use.
    expect(recycledGap).toBeGreaterThan(7);
  }, 120_000);
});
