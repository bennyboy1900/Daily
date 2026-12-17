import { beforeEach, describe, expect, it } from "vitest";
import { ContentPool } from "@/content/pool";
import { STATIC_CONTENT } from "@/content/static";
import { csvToItems, parseCsv, validateItem } from "@/content/validate";
import { CORES, dailyRounds, isContentGame, mixGames, mixRounds, randomRounds, roundRefs } from "@/games/cores";
import { scoreMatch, type MatchChallenge } from "@/games/match/core";
import { scoreMoney } from "@/games/money";
import { scorePercent } from "@/games/percent/core";
import { GAME_IDS, type GameId } from "@/games/types";
import { addDays } from "@/lib/daily";
import { hashPassword, verifyPassword } from "@/server/admin/auth";
import { K } from "@/server/keys";
import { getManifest, recompose } from "@/server/manifest";
import { deletePlayerData } from "@/server/privacy";
import { checkPlacement, startRun, submitAnswer } from "@/server/runs";
import { MemoryStore } from "@/server/store";

const POOL = new ContentPool(STATIC_CONTENT);
const ENV = { pool: POOL };
const CONTENT = GAME_IDS.filter(isContentGame);
const T = Date.parse("2026-12-16T10:00:00Z");

let store: MemoryStore;
beforeEach(() => {
  store = new MemoryStore();
});

/** Fields that reveal the answer must never reach the client. */
const SECRET = ["answer", "solution", "reveals", "value", "values", "actual", "points"];
function leaks(x: unknown, path = ""): string[] {
  if (!x || typeof x !== "object") return [];
  const out: string[] = [];
  for (const [k, v] of Object.entries(x)) {
    if (SECRET.includes(k) && v !== undefined && !(k === "value" && v === 0)) out.push(`${path}${k}`);
    out.push(...leaks(v, `${path}${k}.`));
  }
  return out;
}

describe("content games", () => {
  it.each(CONTENT)("%s: 30 days of dailies, five rounds, deterministic", (id) => {
    for (let i = 0; i < 30; i++) {
      const d = addDays("2026-12-16", i);
      const a = dailyRounds(d, id, ENV);
      expect(a).toHaveLength(5);
      expect(JSON.stringify(dailyRounds(d, id, ENV))).toBe(JSON.stringify(a));
    }
  });

  it.each(CONTENT)("%s: public challenge hides the answer", (id) => {
    const rounds = randomRounds(id as GameId, "leak-test", "normal", ENV);
    for (const r of rounds) {
      const pub = CORES[id as GameId].publicChallenge?.(r.challenge) ?? r.challenge;
      // trend shows the visible part of the series; points beyond the cut must be gone
      const found = leaks(pub).filter((p) => !(id === "trend" && p === "points") && !(id === "bars" && p === "anchor.value") && !/^facts\.\d+\.value$/.test(p));
      expect(found, `${id} leaks ${found.join(",")}`).toEqual([]);
    }
  });

  it.each(CONTENT)("%s: random play works at every level", (id) => {
    for (const level of ["easy", "normal", "hard"] as const) expect(randomRounds(id as GameId, `lvl-${level}`, level, ENV)).toHaveLength(5);
  });

  it("only uses items added before the daily's date", () => {
    const late = new ContentPool(STATIC_CONTENT.map((x) => ({ ...x, addedAt: "2027-01-01" })));
    expect(() => dailyRounds("2026-12-20", "percent", { pool: late })).toThrow();
  });

  it("mix v2 spans categories, excludes match and differs from the regular dailies", () => {
    for (let i = 1; i < 30; i++) {
      const d = addDays("2026-12-16", i);
      const g = mixGames(d);
      expect(new Set(g).size).toBe(5);
      expect(g).not.toContain("match");
    }
    const d = "2026-12-20";
    // As in the manifest builder: the mix avoids content of the same day's regular dailies.
    const sameDay = new Set(mixGames(d).flatMap((g) => roundRefs(dailyRounds(d, g, ENV)).map((ref) => ref.replace(/@\d+$/, ""))));
    for (const r of mixRounds(d, { ...ENV, exclude: sameDay })) {
      const regular = dailyRounds(d, r.gameId, ENV)[r.slot]?.challenge;
      expect(JSON.stringify(r.challenge)).not.toBe(JSON.stringify(regular));
    }
  });
});

describe("scoring", () => {
  it("money: exact is 10, a factor of two is mediocre, symmetric in log space", () => {
    expect(scoreMoney(1000, 1000)).toBe(10);
    expect(scoreMoney(1000, 2000)).toBeCloseTo(scoreMoney(1000, 500), 6);
    expect(scoreMoney(1000, 2000)).toBeLessThan(6);
    expect(scoreMoney(1000, 100_000)).toBeLessThan(1.5);
  });
  it("percent: decreasing with distance", () => {
    expect(scorePercent(40, 40)).toBe(10);
    expect(scorePercent(40, 45)).toBeGreaterThan(scorePercent(40, 55));
  });
  it("match: misses reduce the score of a correct fact", () => {
    expect(scoreMatch(true, 0)).toBe(10);
    expect(scoreMatch(true, 1)).toBe(7.5);
    expect(scoreMatch(true, 2)).toBe(5);
    expect(scoreMatch(false, 0)).toBe(1);
  });
});

describe("manifests", () => {
  it("are created once and stay frozen when content changes", async () => {
    const a = await getManifest(store, "2026-12-16", "percent", { publish: true, now: T });
    await store.incr(K.contentRev());
    const b = await getManifest(store, "2026-12-16", "percent");
    expect(b).toEqual(a);
  });
  it("parallel first access yields one manifest", async () => {
    const all = await Promise.all(Array.from({ length: 8 }, () => getManifest(store, "2026-12-18", "when")));
    expect(new Set(all.map((m) => JSON.stringify(m.rounds))).size).toBe(1);
  });
  it("recompose: only future, unpublished days", async () => {
    await expect(recompose(store, "2026-12-16", "percent", "2026-12-16")).rejects.toThrow();
    const first = await getManifest(store, "2026-12-20", "percent");
    const again = await recompose(store, "2026-12-20", "percent", "2026-12-16");
    expect(again.salt).toBe(1);
    expect(JSON.stringify(again.rounds)).not.toBe(JSON.stringify(first.rounds));
    await getManifest(store, "2026-12-21", "percent", { publish: true });
    await expect(recompose(store, "2026-12-21", "percent", "2026-12-16")).rejects.toThrow("already published");
  });
  it("cooldown keeps consecutive dailies from repeating items", async () => {
    const seen = new Set<string>();
    for (let i = 0; i < 10; i++) {
      const m = await getManifest(store, addDays("2026-12-16", i), "percent");
      for (const r of m.refs) {
        const id = r.replace(/@\d+$/, "");
        expect(seen.has(id)).toBe(false);
        seen.add(id);
      }
    }
  });
});

describe("official content runs", () => {
  it("store raw answers with content version and community stats; random does not", async () => {
    const v = await startRun(store, { pid: "p1", run: "percent", mode: "daily", now: T });
    await submitAnswer(store, "p1", v.id, 0, { value: 42 }, T + 1000);
    const raw = await store.hgetall(K.answers("2026-12-16", "percent", 0));
    const rec = JSON.parse(raw.p1!) as { a: unknown; s: number; g: string; cv: string[] };
    expect(rec.g).toBe("percent");
    expect(rec.cv[0]).toMatch(/@\d+$/);
    const r = await startRun(store, { pid: "p2", run: "percent", mode: "random", now: T });
    await submitAnswer(store, "p2", r.id, 0, { value: 10 }, T + 1000);
    expect(Object.keys(await store.hgetall(K.answers("2026-12-16", "percent", 0)))).toEqual(["p1"]);
  });

  it("match: two flagged strikes, then blind; one answer scores the whole board", async () => {
    const v = await startRun(store, { pid: "m1", run: "match", mode: "daily", now: T });
    const full = (await getManifest(store, "2026-12-16", "match")).rounds[0]!.challenge as MatchChallenge;
    const sol = full.board.solution!;
    const wrong = (f: number) => [...Array(full.board.numbers.length).keys()].find((n) => n !== sol[f] && !sol.includes(n))!;
    expect((await checkPlacement(store, "m1", v.id, 0, sol[0]!)).correct).toBe(true);
    expect((await checkPlacement(store, "m1", v.id, 1, wrong(1))).strikes).toBe(1);
    const second = await checkPlacement(store, "m1", v.id, 2, wrong(2));
    expect(second.blind).toBe(true);
    const blind = await checkPlacement(store, "m1", v.id, 3, sol[3]!);
    expect(blind.correct).toBeNull();
    const res = await submitAnswer(store, "m1", v.id, 0, { assign: sol }, T + 5000);
    expect(res.outcomes).toHaveLength(5);
    const scores = res.outcomes!.map((o) => o.score);
    expect(scores).toEqual([10, 7.5, 7.5, 10, 10]);
    expect(res.final?.total).toBeCloseTo(45, 6);
  });
});

describe("validation", () => {
  const base = { id: "fact:x", v: 1, type: "fact", games: ["match"], topic: "everyday", difficulty: 2, addedAt: "2026-12-16", question: "Q?", value: 3, unit: "m", precision: 1, scale: "linear" };
  it("approved items need a complete source", () => {
    expect(validateItem({ ...base, status: "approved" }).item).toBeNull();
    expect(validateItem({ ...base, status: "pending" }).item).not.toBeNull();
    expect(validateItem({ ...base, status: "approved", source: { name: "S", url: "https://x.org", license: "CC0", retrieved: "2026-12-16" } }).item).not.toBeNull();
  });
  it("rejects games a type cannot feed", () => {
    expect(validateItem({ ...base, status: "pending", games: ["trend"] }).errors.join()).toMatch(/can only feed/);
  });
  it("parses CSV with quotes", () => {
    const rows = parseCsv('id,type,games,question,value\n"fact:a",fact,match|percent,"Say ""hi"", ok",4\n');
    expect(rows[0]!.question).toBe('Say "hi", ok');
    const items = csvToItems(rows, "2026-12-16") as { games: string[]; value: number }[];
    expect(items[0]!.games).toEqual(["match", "percent"]);
    expect(items[0]!.value).toBe(4);
  });
  it("every shipped item passes validation", () => {
    const bad = STATIC_CONTENT.map((x) => [x.id, validateItem(x).errors] as const).filter(([, e]) => e.length);
    expect(bad.slice(0, 5)).toEqual([]);
  });
  it("shipped images are Wikimedia files with a licence and credit on /sources", () => {
    // Ben, 2026-12-16: the site is private and image rights are cleared, so any licence is
    // fine (film posters, covers). Each image still names its licence and source.
    const withImg = STATIC_CONTENT.filter((x) => x.image);
    expect(withImg.length).toBeGreaterThan(40);
    for (const x of withImg) {
      const img = x.image!;
      expect(img.license).toBeTruthy();
      expect(img.credit).toBeTruthy();
      expect(img.src).toMatch(/^https:\/\/upload\.wikimedia\.org\//);
      expect(img.sourceUrl).toMatch(/^https:\/\/(commons|en)\.wikimedia?\.org\/wiki\/File:|^https:\/\/en\.wikipedia\.org\/wiki\/File:/);
      expect(["object", "reference", "illustration"]).toContain(img.kind);
    }
  });
  it("content added after launch only enters dailies from its addedAt day", () => {
    const later = STATIC_CONTENT.filter((x) => x.addedAt > "2026-12-16");
    expect(later.length).toBeGreaterThan(500);
    const launchDay = POOL.eligible("price", { asOf: "2026-12-16" });
    expect(launchDay.every((x) => x.addedAt <= "2026-12-16")).toBe(true);
  });
  it("retired games are remapped: auction lots feed price, range/order/pyramid are gone", () => {
    expect(validateItem({ ...base, status: "pending", games: ["range", "match"] }).item?.games).toEqual(["match"]);
    const lot = STATIC_CONTENT.find((x) => x.type === "auction")!;
    expect(new ContentPool([{ ...lot, games: ["auction" as GameId] }]).eligible("price")).toHaveLength(1);
  });
  it("price v2 mixes one to three auction lots per run; v1 days stay price-only", () => {
    const before = dailyRounds("2026-12-16", "price", ENV).map((r) => r.challenge as { category?: unknown; ref: string });
    expect(before.every((c) => c.category === undefined && c.ref.startsWith("price:"))).toBe(true);
    for (let i = 1; i < 15; i++) {
      const cs = dailyRounds(addDays("2026-12-16", i), "price", ENV).map((r) => r.challenge as { category?: { kind: string } });
      const lots = cs.filter((c) => c.category?.kind === "auction").length;
      expect(lots).toBeGreaterThanOrEqual(1);
      expect(lots).toBeLessThanOrEqual(3);
    }
  });
  it("auction questions only claim a buyer's premium when the source says so", () => {
    const lots = STATIC_CONTENT.filter((x) => x.type === "auction");
    const reported = lots.find((x) => x.type === "auction" && x.priceKind === "reported")!;
    const premium = lots.find((x) => x.type === "auction" && x.priceKind === "premium")!;
    expect(reported.source.note).toMatch(/does not say whether/);
    expect(premium.source.note).toMatch(/buyer's premium/);
  });
});

describe("admin password", () => {
  it("scrypt hash verifies only the right password", async () => {
    const h = await hashPassword("correct horse battery", 2 ** 14);
    expect(await verifyPassword("correct horse battery", h)).toBe(true);
    expect(await verifyPassword("wrong", h)).toBe(false);
    expect(await verifyPassword("x", "plain")).toBe(false);
  });
});

describe("privacy", () => {
  it("deletes a player's results, answers and leaderboard entries", async () => {
    const v = await startRun(store, { pid: "gone", run: "percent", mode: "daily", now: T });
    for (let r = 0; r < 5; r++) await submitAnswer(store, "gone", v.id, r, { value: 50 }, T + r * 1000);
    expect(await store.zcard(K.leaderboard("2026-12-16", "percent"))).toBe(1);
    await deletePlayerData(store, "gone");
    expect(await store.zcard(K.leaderboard("2026-12-16", "percent"))).toBe(0);
    expect(await store.hgetall(K.answers("2026-12-16", "percent", 0))).toEqual({});
    expect(await store.hgetall(K.player("gone"))).toEqual({});
    expect(await store.hget(K.anFirstSeen(), "gone")).toBeNull();
  });
});

describe("namespaces", () => {
  it("keeps preview and production keys apart", async () => {
    const mod = await import("@/server/keys");
    expect(mod.KEY_PREFIX).toBe("k1");
  });
});
