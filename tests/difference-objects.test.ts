import { describe, expect, it } from "vitest";
import { createRng } from "@/lib/rng";
import { differenceCore, percentBigger, rings, shapeArea, unitArea, type DiffShape } from "@/games/difference/core";
import { OBJECT_LIST, OBJECT_RINGS } from "@/games/difference/objects.data";

const gen2 = (seed: string, level: "easy" | "normal" | "hard" = "normal", daily = true) =>
  differenceCore.generators[2]!(createRng(seed), { daily, level } as never);
const size = (id: string) => OBJECT_LIST.find((o) => o.id === id)?.size;
/** Reach of a drawn shape in field units (bounding circle around its centre). */
const reach = (d: DiffShape) => d.s * Math.max(...rings(d.kind).flat().map(([x, y]) => Math.hypot(x, y)));

describe("difference v2: real object outlines", () => {
  it("has many traced objects, each with a real area inside its unit box", () => {
    expect(OBJECT_LIST.length).toBeGreaterThanOrEqual(150);
    for (const o of OBJECT_LIST) {
      expect(OBJECT_RINGS[o.id], o.id).toBeTruthy();
      const a = unitArea(o.id);
      expect(a, o.id).toBeGreaterThan(0.2);
      expect(a, o.id).toBeLessThanOrEqual(4);
      for (const [x, y] of rings(o.id).flat()) expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThanOrEqual(1.0005);
    }
  });

  it("states the exact percentage of the drawn polygons", () => {
    for (let d = 0; d < 60; d++) {
      for (const c of gen2(`d${d}`)) {
        const [big, small] = shapeArea(c.a) >= shapeArea(c.b) ? [c.a, c.b] : [c.b, c.a];
        expect(c.pct).toBeCloseTo((shapeArea(big) / shapeArea(small) - 1) * 100, 0);
        expect(c.pct).toBeCloseTo(percentBigger(c.a, c.b), 0);
        expect(c.pct!).toBeGreaterThan(4);
      }
    }
  });

  it("keeps both outlines inside their half of the field", () => {
    for (let d = 0; d < 200; d++) {
      for (const c of gen2(`fit${d}`, "easy", false)) {
        for (const s of [c.a, c.b]) {
          expect(s.y - reach(s)).toBeGreaterThanOrEqual(0);
          expect(s.y + reach(s)).toBeLessThanOrEqual(640);
        }
        expect(c.a.x + reach(c.a)).toBeLessThanOrEqual(c.b.x - reach(c.b) + 1);
      }
    }
  });

  it("draws the thing that is bigger in real life bigger when two objects meet", () => {
    let mixed = 0, looksBig = 0;
    for (let d = 0; d < 200; d++) {
      for (const c of gen2(`mix${d}`)) {
        if (c.a.kind === c.b.kind) continue;
        mixed++;
        const [big, small] = shapeArea(c.a) >= shapeArea(c.b) ? [c.a, c.b] : [c.b, c.a];
        const g = (id: string) => OBJECT_LIST.find((o) => o.id === id)?.group;
        expect(g(big.kind)).toBe(g(small.kind));
        expect(size(big.kind)!).toBeGreaterThanOrEqual(size(small.kind)!);
        if (reach(big) >= reach(small)) looksBig++;
      }
    }
    expect(mixed).toBeGreaterThan(300);
    // …and it also looks bigger (its outline reaches further), not only by area.
    expect(looksBig / mixed).toBeGreaterThan(0.97);
  });

  it("uses a new outline every round and many objects across days", () => {
    const seen = new Set<string>();
    for (let d = 0; d < 100; d++) {
      const day = gen2(`var${d}`);
      const kinds = day.flatMap((c) => (c.a.kind === c.b.kind ? [c.a.kind] : [c.a.kind, c.b.kind]));
      expect(new Set(kinds).size).toBe(kinds.length);
      kinds.forEach((k) => seen.add(k));
    }
    expect(seen.size).toBeGreaterThan(120);
  });

  it("is the base of today's daily (the v3 variant deck draws its objects the same way)", () => {
    const v = differenceCore.generatorSchedule.filter((s) => s.since <= "2026-12-17").at(-1);
    expect(v?.version).toBe(3);
    const set = differenceCore.generators[3]!(createRng("objects"), { daily: true, level: "normal", asOf: "2026-12-17" } as never);
    expect(set.some((c) => !["circle", "square", "triangle", "hexagon", "star", "drop"].includes(c.a.kind))).toBe(true);
  });
});
