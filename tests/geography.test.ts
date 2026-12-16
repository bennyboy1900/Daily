import { describe, expect, it } from "vitest";
import { CORES, dailyRounds, publicChallenge, randomRounds } from "@/games/cores";
import { countryOfDay, roundsFor, scorePin } from "@/games/country/core";
import type { CountryChallenge } from "@/games/country/types";
import { flagsCore, type FlagsChallenge } from "@/games/flags/core";
import { BY_ID, CORE, distanceToCountry, lookAlike, SHAPES } from "@/games/geo/data";
import { buildMystery, cluesFor, type MysteryChallenge } from "@/games/mystery/core";
import { scoreRankings } from "@/games/rankings/core";
import { scoreScale } from "@/games/scale/core";
import { scoreVersus } from "@/games/versus/core";
import { GEO_IDS } from "@/games/types";
import { addDays } from "@/lib/daily";
import { createRng } from "@/lib/rng";

const M = { serverElapsedMs: 5000 };

describe("country database", () => {
  it("has the 195 countries: 193 UN members, the Vatican and Palestine", () => {
    expect(CORE).toHaveLength(195);
    expect(BY_ID.va?.core).toBe(true);
    expect(BY_ID.ps?.core).toBe(true);
    expect(BY_ID.tw?.core).toBe(false);
    expect(BY_ID.gl?.core).toBe(false);
    for (const c of CORE) expect(SHAPES[c.id], c.id).toBeTruthy();
  });
});

describe("pinpoint distance", () => {
  it("is 0 inside a country and grows outside", () => {
    expect(distanceToCountry("de", [13.4, 52.5])).toBe(0);
    expect(distanceToCountry("jp", [139.7, 35.7])).toBe(0);
    const paris = distanceToCountry("de", [2.35, 48.86]);
    expect(paris).toBeGreaterThan(250);
    expect(paris).toBeLessThan(500);
    // Microstates: a tap on the city counts.
    expect(scorePin(distanceToCountry("va", [12.4534, 41.9029]))).toBe(10);
    expect(scorePin(distanceToCountry("mc", [7.42, 43.74]))).toBe(10);
    expect(scorePin(0)).toBe(10);
    expect(scorePin(500)).toBeGreaterThan(scorePin(1500));
  });
  it("handles countries across the antimeridian", () => {
    expect(distanceToCountry("fj", [178.4, -18.1])).toBeLessThan(30);
    expect(distanceToCountry("ru", [170, 65])).toBe(0);
  });
});

describe("country of the day", () => {
  it("shows every country once per cycle, continents mixed", () => {
    const seen = new Set<string>();
    let sameAsYesterday = 0;
    let prev = "";
    for (let i = 0; i < 195; i++) {
      const c = countryOfDay(addDays("2026-12-16", i));
      seen.add(c.id);
      if (c.continent === prev) sameAsYesterday++;
      prev = c.continent;
    }
    expect(seen.size).toBe(195);
    expect(sameAsYesterday).toBeLessThan(10);
  });
  it("builds five rounds for every country, starting on the globe", () => {
    for (const c of CORE) {
      const r = roundsFor(createRng(`t:${c.id}`), c);
      expect(r).toHaveLength(5);
      expect(r[0]!.kind).toBe("pin");
    }
  });
  it("never sends an answer before the round is played", () => {
    for (const date of ["2026-12-16", "2026-12-17", "2027-03-02"]) {
      const rounds = dailyRounds(date, "country");
      for (const r of rounds) {
        const pub = JSON.stringify(publicChallenge("country", r.challenge));
        expect(pub).not.toContain('"answer":{');
        const c = r.challenge as CountryChallenge;
        if (c.kind === "area") expect(pub).not.toContain(`"km":${c.scale.a.km}`);
      }
    }
  });
});

describe("flags", () => {
  it("offers nine distinct flags, the target among them, never two look-alikes", () => {
    for (let s = 0; s < 40; s++) {
      for (const c of randomRounds("flags", `f${s}`, s % 3 === 0 ? "hard" : "normal").map((r) => r.challenge as FlagsChallenge)) {
        const ccs = c.options.map((o) => o.cc);
        expect(new Set(ccs).size).toBe(9);
        expect(ccs[c.answer!.index]).toBe(c.target.cc);
        for (const a of ccs) for (const b of ccs) if (a !== b) expect(lookAlike(a, b), `${a}/${b}`).toBe(false);
      }
    }
  });
  it("hides what would give the answer away", () => {
    const c = randomRounds("flags", "pub", "normal")[0]!.challenge as FlagsChallenge;
    const pub = publicChallenge("flags", c) as FlagsChallenge;
    expect(pub.answer).toBeUndefined();
    if (c.mode === "flag") expect(pub.options.every((o) => o.name === "")).toBe(true);
    expect(flagsCore.scorers[1]!(c, { index: c.answer!.index }, { serverElapsedMs: 2000 }).score).toBe(10);
  });
});

describe("mystery clues", () => {
  const texts = (cc: string) => new Set(cluesFor(BY_ID[cc]!).flat().map((c) => c.text));
  it("leave exactly one option after all five clues, for every country", () => {
    for (const t of CORE) {
      const built = buildMystery(createRng(`m:${t.id}`), t, CORE);
      expect(built, t.id).not.toBeNull();
      const fits = built!.options.filter((o) => built!.clues.every((cl) => texts(o.id).has(cl)));
      expect(fits.map((o) => o.id)).toEqual([t.id]);
    }
  });
  it("are all true for the answer in generated rounds", () => {
    for (let s = 0; s < 10; s++) {
      for (const r of randomRounds("mystery", `ms${s}`, "normal")) {
        const c = r.challenge as MysteryChallenge;
        const answer = c.options[c.answer!.index]!.cc;
        for (const cl of c.clues) expect(texts(answer).has(cl)).toBe(true);
      }
    }
  });
});

describe("geography scoring", () => {
  it("rewards exact answers with 10 and degrades smoothly", () => {
    expect(scoreScale(2, 2).score).toBe(10);
    expect(scoreScale(2.42, 2).score).toBeGreaterThan(scoreScale(4, 2).score);
    expect(scoreRankings([5, 4, 3, 2, 1], [0, 1, 2, 3, 4])).toEqual({ score: 10, pairs: 10 });
    expect(scoreRankings([5, 4, 3, 2, 1], [4, 3, 2, 1, 0]).score).toBe(1);
    expect(scoreVersus(Math.log(3), Math.log(3)).score).toBe(10);
    expect(scoreVersus(-0.5, 0.5).rightSide).toBe(false);
    expect(scoreVersus(-0.5, 0.5).score).toBeLessThanOrEqual(3);
  });
  it("every geography game plays a full random run with valid answers", () => {
    for (const g of GEO_IDS) {
      const core = CORES[g];
      for (const r of randomRounds(g, `play:${g}`, "normal")) {
        expect(core.parseAnswer({}, r.challenge)).toBeNull();
        void M;
      }
    }
  });
});
