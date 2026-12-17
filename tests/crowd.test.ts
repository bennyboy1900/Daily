import { describe, expect, it } from "vitest";
import { readCommunity } from "@/server/community";

describe("crowd score bands", () => {
  it("folds the 0.25-wide score buckets into ten 1-point bands", () => {
    const h: Record<string, string> = { n: "6", score: "36", "sh:0": "1", "sh:3": "1", "sh:20": "2", "sh:39": "1", "sh:36": "1" };
    const c = readCommunity(h, 9.5)!;
    expect(c.scores).toEqual([2, 0, 0, 0, 0, 2, 0, 0, 0, 2]);
  });
  it("hides the bands until enough players answered", () => {
    expect(readCommunity({ n: "3", score: "15", "sh:20": "3" }, 5)!.scores).toBeNull();
  });
});
