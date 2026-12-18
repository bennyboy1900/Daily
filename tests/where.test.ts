import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/daily";
import { dailyRounds } from "@/games/cores";
import { distanceKm, scoreWhere, WHERE_ITEMS, type WhereChallenge } from "@/games/where/core";
import { GLOBE_HOME } from "@/games/geo/home";

const day = (date: string) => dailyRounds(date, "where").map((r) => r.challenge as WhereChallenge);

describe("where", () => {
  it("scores on a smooth distance curve", () => {
    expect(scoreWhere(0)).toBe(10);
    expect(scoreWhere(50)).toBeGreaterThan(9.5);
    expect(scoreWhere(200)).toBeGreaterThan(8.7);
    expect(scoreWhere(1000)).toBeGreaterThan(4.5);
    expect(scoreWhere(1000)).toBeLessThan(6.5);
    expect(scoreWhere(8000)).toBeLessThan(1.1);
    for (let km = 0; km < 15000; km += 250) expect(scoreWhere(km + 250)).toBeLessThanOrEqual(scoreWhere(km));
  });

  it("measures great-circle distances", () => {
    // Berlin → Munich is about 504 km.
    expect(distanceKm([13.405, 52.52], [11.582, 48.135])).toBeGreaterThan(495);
    expect(distanceKm([13.405, 52.52], [11.582, 48.135])).toBeLessThan(510);
  });

  it("has a clean pool", () => {
    expect(WHERE_ITEMS.length).toBeGreaterThanOrEqual(150);
    expect(new Set(WHERE_ITEMS.map((i) => i.id)).size).toBe(WHERE_ITEMS.length);
    for (const i of WHERE_ITEMS) {
      expect(i.q.length).toBeGreaterThan(10);
      expect(i.image, i.id).toBeTruthy();
      expect(i.source.url).toMatch(/^https:\/\/en\.wikipedia\.org\//);
    }
  });

  it("mixes categories, keeps answers apart and does not repeat for 25 days", () => {
    const seen = new Map<string, string>();
    let date = "2026-12-17";
    for (let k = 0; k < 60; k++, date = addDays(date, 1)) {
      const set = day(date);
      expect(set).toHaveLength(5);
      expect(new Set(set.map((c) => c.cat)).size).toBe(5);
      expect(set.filter((c) => c.cat === "internet" || c.cat === "gaming").length).toBeLessThanOrEqual(1);
      for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) expect(distanceKm(set[a]!.answer!.at, set[b]!.answer!.at)).toBeGreaterThanOrEqual(600);
      for (const c of set) {
        const last = seen.get(c.id);
        if (last) expect(addDays(last, 25) <= date).toBe(true);
        seen.set(c.id, date);
        // The globe always starts on the same neutral view, never turned towards the answer.
        expect(c.focus).toEqual(GLOBE_HOME);
      }
    }
  });
});
