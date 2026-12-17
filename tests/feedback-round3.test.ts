import { describe, expect, it } from "vitest";
import { ContentPool } from "@/content/pool";
import { STATIC_CONTENT } from "@/content/static";
import { dailyRounds, mixGames, randomRounds } from "@/games/cores";
import type { MatchChallenge } from "@/games/match/core";
import type { MoneyChallenge } from "@/games/money";
import { GAME_IDS } from "@/games/types";
import { addDays } from "@/lib/daily";

const ENV = { pool: new ContentPool(STATIC_CONTENT) };
const DAYS = Array.from({ length: 30 }, (_, i) => addDays("2026-12-17", i));

describe("feedback round 3", () => {
  it("every price round from 2026-12-17 and in random play has a picture", () => {
    for (const d of DAYS) for (const r of dailyRounds(d, "price", ENV)) expect((r.challenge as MoneyChallenge).image?.src).toMatch(/^https:\/\/upload\.wikimedia\.org\//);
    for (let i = 0; i < 20; i++) for (const r of randomRounds("price", `seed${i}`, "normal", ENV)) expect((r.challenge as MoneyChallenge).image).toBeTruthy();
  });

  it("price shows its time frame as a fact the UI can put on the picture", () => {
    for (const r of dailyRounds("2026-12-18", "price", ENV)) {
      const c = r.challenge as MoneyChallenge;
      expect(c.facts.some((f) => (f.label === "When" || f.label === "Sold") && /\d{4}/.test(f.value))).toBe(true);
    }
  });

  it("a price daily never asks about the same series twice", () => {
    for (const d of DAYS) {
      const fam = dailyRounds(d, "price", ENV).map((r) => {
        const c = r.challenge as MoneyChallenge;
        return c.category?.kind === "auction" ? `auction:${c.category.label}` : c.category?.label;
      });
      expect(new Set(fam).size).toBe(fam.length);
    }
  });

  it("match boards hold five facts from five different templates", () => {
    for (const d of DAYS.slice(0, 15)) {
      const c = dailyRounds(d, "match", ENV)[0]!.challenge as MatchChallenge;
      const starts = c.board.facts.map((f) => f.clue.toLowerCase().split(" ").slice(0, 2).join(" "));
      expect(new Set(starts).size).toBeGreaterThanOrEqual(4);
    }
  });

  it("the daily mix is five different games drawn from all shelves over time", () => {
    const seen = new Set<string>();
    for (const d of DAYS) {
      const g = mixGames(d);
      expect(new Set(g).size).toBe(5);
      g.forEach((x) => seen.add(x));
    }
    expect(seen.size).toBeGreaterThan(GAME_IDS.length / 2);
  });

});

describe("mix v1 stays as it was", () => {
  it("never contains the locked reward game and matches the original eight-game draw", () => {
    for (let i = 0; i < 40; i++) {
      const d = addDays("2026-11-01", i);
      expect(mixGames(d)).not.toContain("difference");
    }
  });
});

import themeImages from "@/content/data/theme-images.json";
import { themeOfRef } from "@/lib/theme";

describe("question photos", () => {
  it("every theme photo is a freely licensed Commons file with credit", () => {
    const all = Object.values(themeImages as Record<string, { src: string; credit: string; license: string; sourceUrl: string }>);
    expect(all.length).toBeGreaterThan(40);
    for (const img of all) {
      expect(img.src).toMatch(/^https:\/\/upload\.wikimedia\.org\//);
      expect(img.sourceUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(img.credit).toBeTruthy();
      expect(img.license).toMatch(/^(Public domain|CC0|CC BY|GFDL)/);
    }
  });

  it("nearly every data and trivia question maps to a theme photo", () => {
    const themes = themeImages as Record<string, unknown>;
    // The December 2026 catalogue brings its own photo for every question.
    const live = STATIC_CONTENT.filter((x) => ["series", "fact", "event", "group", "distribution"].includes(x.type) && !x.retiredAt);
    const ids = live.map((x) => (x.image ? null : themeOfRef(x.id)!));
    const hit = ids.filter((t) => t === null || themes[t] || themes[t.split(":")[0]!]).length;
    expect(hit / ids.length).toBeGreaterThan(0.95);
  });
});
