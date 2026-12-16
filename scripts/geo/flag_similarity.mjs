/**
 * Visual similarity of all flags, for the flags game's distractors.
 *
 * Every flag (public/flags/*.svg) is rendered in Chromium onto a 48×32 canvas
 * (aspect ratio normalised, like flags side by side in the grid) and compared
 * pixel by pixel in CIELAB. The distance is the mean ΔE over the grid, so
 * Chad and Romania come out near 0, Indonesia and Monaco too.
 *
 * Writes src/content/geo/flag-sim.json: { cc: [[other, distance], …] } with each
 * flag's 40 nearest flags, plus `same`: pairs too alike to tell apart (ΔE < 10, plus Indonesia/Monaco, which differ only in proportions).
 * Run: node scripts/geo/flag_similarity.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const ids = JSON.parse(fs.readFileSync(path.join(root, "scripts/geo/ids.json"), "utf8")).map((e) => e.iso2).filter((c) => fs.existsSync(path.join(root, "public/flags", c + ".svg")));
const W = 48, H = 32;

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent("<canvas id=c width=48 height=32></canvas>");
const vecs = {};
for (const cc of ids) {
  const svg = fs.readFileSync(path.join(root, "public/flags", cc + ".svg"), "utf8");
  const data = "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");
  vecs[cc] = await page.evaluate(async ({ data, W, H }) => {
    const img = new Image();
    img.src = data;
    await img.decode();
    const c = document.getElementById("c");
    const g = c.getContext("2d");
    g.fillStyle = "#fff";
    g.fillRect(0, 0, W, H);
    g.drawImage(img, 0, 0, W, H);
    return Array.from(g.getImageData(0, 0, W, H).data);
  }, { data, W, H });
}
await browser.close();

function lab([r, g, b]) {
  const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [R, G, B] = [f(r), f(g), f(b)];
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, y = R * 0.2126 + G * 0.7152 + B * 0.0722, z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const t = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  return [116 * t(y) - 16, 500 * (t(x) - t(y)), 200 * (t(y) - t(z))];
}
const L = {};
for (const cc of ids) {
  const px = vecs[cc], out = [];
  for (let i = 0; i < W * H; i++) out.push(lab([px[i * 4], px[i * 4 + 1], px[i * 4 + 2]]));
  L[cc] = out;
}
const dist = (a, b) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1], a[i][2] - b[i][2]);
  return s / a.length;
};
const near = {};
const same = [];
for (const a of ids) {
  const row = ids.filter((b) => b !== a).map((b) => [b, Math.round(dist(L[a], L[b]) * 10) / 10]).sort((x, y) => x[1] - y[1]);
  near[a] = row.slice(0, 40);
  for (const [b, d] of row) if (d < 10 && a < b) same.push([a, b, d]);
}
same.push(["id", "mc", near.id.find((x) => x[0] === "mc")[1]]);
fs.writeFileSync(path.join(root, "src/content/geo/flag-sim.json"), JSON.stringify({ near, same }));
console.log(`flags: ${ids.length}, indistinguishable pairs: ${same.map((s) => s.join("/")).join(", ")}`);
console.log("examples:", ["de", "fr", "ie", "us", "jp"].map((c) => c + "→" + near[c].slice(0, 4).map((x) => x.join(":")).join(" ")).join(" | "));
