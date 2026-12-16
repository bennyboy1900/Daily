import { describe, expect, it } from "vitest";
import { wikiThumb } from "@/lib/wiki-image";

describe("wikiThumb", () => {
  it("turns an original into a standard-width thumbnail no wider than the file", () => {
    expect(wikiThumb("https://upload.wikimedia.org/wikipedia/en/a/a1/Doctor_Strange_%282016_film%29_poster.jpg", 260)).toBe(
      "https://upload.wikimedia.org/wikipedia/en/thumb/a/a1/Doctor_Strange_%282016_film%29_poster.jpg/250px-Doctor_Strange_%282016_film%29_poster.jpg",
    );
    expect(wikiThumb("https://upload.wikimedia.org/wikipedia/commons/7/76/Const.jpg", 700)).toContain("/thumb/7/76/Const.jpg/500px-Const.jpg");
  });
  it("leaves thumbnails, other hosts and vector files alone", () => {
    const t = "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4d/Big_Mac.png/960px-Big_Mac.png";
    expect(wikiThumb(t, 2000)).toBe(t);
    expect(wikiThumb("/images/x.jpg", 300)).toBe("/images/x.jpg");
    const svg = "https://upload.wikimedia.org/wikipedia/commons/1/1a/Flag.svg";
    expect(wikiThumb(svg, 900)).toBe(svg);
  });
});
