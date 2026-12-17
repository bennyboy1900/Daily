// Turns filled Phosphor icons (MIT, https://phosphoricons.com) into solid outlines for
// the "difference" game: each icon is rasterised in Chromium, its holes are filled,
// tiny specks dropped, and every remaining part traced into a polygon. The game draws
// and measures those same polygons, so the stated percentages are exact for what is shown.
//
//   npm pack @phosphor-icons/core@2.1.1 && tar xzf phosphor-icons-core-2.1.1.tgz
//   node scripts/difference/trace.mjs package/assets/fill [--sheet out.html]
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { OBJECTS as CLASSIC } from "./objects.mjs";
import { SIZEUP } from "./sizeup.mjs";

const [dir, ...rest] = process.argv.slice(2);
const sizeup = rest.includes("--sizeup");
const sheet = rest.includes("--sheet") ? rest[rest.indexOf("--sheet") + 1] : null;
// --sizeup traces the v4 catalogue (one outline per icon) into sizeup.data.ts.
const OBJECTS = sizeup ? [...new Map(SIZEUP.filter((o) => o.icon !== "circle" && o.icon !== "box").map((o) => [o.icon, { id: o.icon, icon: o.icon }])).values()] : CLASSIC;
const N = 512;

const browser = await chromium.launch();
const page = await browser.newPage();
const out = {};
for (const o of OBJECTS) {
  const svg = readFileSync(join(dir, `${o.icon}-fill.svg`), "utf8").replace('fill="currentColor"', 'fill="#000"');
  const bits = await page.evaluate(async ({ svg, N }) => {
    const img = new Image();
    img.src = "data:image/svg+xml;base64," + btoa(svg);
    await img.decode();
    const c = document.createElement("canvas");
    c.width = c.height = N;
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0, N, N);
    const d = g.getImageData(0, 0, N, N).data;
    let s = "";
    for (let i = 3; i < d.length; i += 4) s += d[i] >= 128 ? "1" : "0";
    return s;
  }, { svg, N });
  out[o.id] = trace(bits);
}
await browser.close();

function trace(bits) {
  const W = N + 2; // one pixel border of background
  const m = new Uint8Array(W * W);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) m[(y + 1) * W + x + 1] = bits[y * N + x] === "1" ? 1 : 0;
  // Fill holes: everything not reachable from the border is inside.
  const outside = new Uint8Array(W * W);
  const st = [0];
  outside[0] = 1;
  while (st.length) {
    const p = st.pop(), x = p % W, y = (p / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= W) continue;
      const q = ny * W + nx;
      if (!outside[q] && !m[q]) { outside[q] = 1; st.push(q); }
    }
  }
  const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < W && !outside[y * W + x];
  // Components (4-connected); drop specks.
  const lab = new Int32Array(W * W).fill(-1);
  const comps = [];
  for (let p = 0; p < W * W; p++) {
    if (outside[p] || lab[p] >= 0) continue;
    const id = comps.length, pix = [p];
    lab[p] = id;
    for (let k = 0; k < pix.length; k++) {
      const x = pix[k] % W, y = (pix[k] / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const q = (y + dy) * W + x + dx;
        if (inside(x + dx, y + dy) && lab[q] < 0) { lab[q] = id; pix.push(q); }
      }
    }
    comps.push(pix.length);
  }
  const big = Math.max(...comps);
  const rings = [];
  comps.forEach((n, id) => {
    if (n < big * 0.015) return;
    rings.push(simplify(smooth(loop(id)), 0.9));
  });
  return normalise(rings);

  // Pixel-edge loop around component `id`, inside on the left (y down).
  function loop(id) {
    const own = (x, y) => x >= 0 && y >= 0 && x < W && y < W && lab[y * W + x] === id;
    const next = new Map();
    const key = (x, y) => y * (W + 1) + x;
    const add = (ax, ay, bx, by) => { const k = key(ax, ay); (next.get(k) ?? next.set(k, []).get(k)).push([bx, by]); };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      if (!own(x, y)) continue;
      if (!own(x, y - 1)) add(x + 1, y, x, y);
      if (!own(x, y + 1)) add(x, y + 1, x + 1, y + 1);
      if (!own(x - 1, y)) add(x, y, x, y + 1);
      if (!own(x + 1, y)) add(x + 1, y + 1, x + 1, y);
    }
    const [k0] = next.keys();
    let cx = k0 % (W + 1), cy = Math.floor(k0 / (W + 1)), px = cx, py = cy;
    const pts = [];
    do {
      const opts = next.get(key(cx, cy));
      let pick = 0;
      if (opts.length > 1) {
        // Saddle: turn towards our own pixel so diagonal neighbours stay separate.
        const dx = cx - px, dy = cy - py;
        pick = opts.findIndex(([nx, ny]) => (nx - cx) * dy - (ny - cy) * dx < 0);
        if (pick < 0) pick = 0;
      }
      const [nx, ny] = opts.splice(pick, 1)[0];
      if (!opts.length) next.delete(key(cx, cy));
      pts.push([cx, cy]);
      px = cx; py = cy; cx = nx; cy = ny;
    } while (next.has(key(cx, cy)));
    return pts;
  }
}

/** Edge midpoints turn pixel stairs into 45° steps. */
function smooth(p) {
  return p.map(([x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return [(x + a) / 2, (y + b) / 2]; });
}
function simplify(p, tol) {
  // Douglas–Peucker on a closed ring, split at the two farthest points.
  let far = 0, fd = -1;
  for (let i = 1; i < p.length; i++) { const d = (p[i][0] - p[0][0]) ** 2 + (p[i][1] - p[0][1]) ** 2; if (d > fd) { fd = d; far = i; } }
  const dp = (pts) => {
    if (pts.length < 3) return pts;
    const [a, b] = [pts[0], pts.at(-1)];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let mi = 0, md = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const d = Math.abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / L;
      if (d > md) { md = d; mi = i; }
    }
    return md <= tol ? [a, b] : [...dp(pts.slice(0, mi + 1)).slice(0, -1), ...dp(pts.slice(mi))];
  };
  return [...dp(p.slice(0, far + 1)).slice(0, -1), ...dp([...p.slice(far), p[0]]).slice(0, -1)];
}
/** Centre on the bounding box; the longer half-side becomes 1. */
function normalise(rings) {
  const all = rings.flat();
  const xs = all.map((q) => q[0]), ys = all.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, h = Math.max(x1 - x0, y1 - y0) / 2;
  return rings.map((r) => r.flatMap(([x, y]) => [Math.round(((x - cx) / h) * 1000) / 1000, Math.round(((y - cy) / h) * 1000) / 1000]));
}

const total = Object.values(out).flat().reduce((s, r) => s + r.length / 2, 0);
console.error(`${OBJECTS.length} objects, ${total} points`);
const ts = `// Generated by scripts/difference/trace.mjs from Phosphor Icons 2.1.1 (MIT, phosphoricons.com). Do not edit.
// Each ring is a flat [x0, y0, x1, y1, …] polygon in a −1…1 box; the game measures these exact polygons.
// group: mixed rounds pair objects of one group; size: typical real longest side in metres.
export const OBJECT_LIST: { id: string; group: string; size: number }[] = ${JSON.stringify(OBJECTS.map(({ id, group, size }) => ({ id, group, size })))};
export const OBJECT_RINGS: Record<string, number[][]> = ${JSON.stringify(out)};
`;
if (sizeup && !sheet) writeFileSync(new URL("../../src/games/difference/sizeup.data.ts", import.meta.url), `// Generated by scripts/difference/trace.mjs --sizeup from Phosphor Icons 2.1.1 (MIT, phosphoricons.com). Do not edit.
// Outline per icon: flat [x0, y0, x1, y1, …] rings in a −1…1 box (longer side spans −1…1).
export const SIZEUP_RINGS: Record<string, number[][]> = ${JSON.stringify(out)};
`);
if (sizeup && !sheet) writeFileSync(new URL("../../src/games/difference/sizeup.objects.ts", import.meta.url), `// Generated by scripts/difference/trace.mjs --sizeup from scripts/difference/sizeup.mjs. Do not edit.
// Real sizes, each checked against the cited article. Server side: the client gets a target's size only after answering.
import type { SizeupObject } from "./sizeup-types";
export const SIZEUP_OBJECTS: SizeupObject[] = ${JSON.stringify(SIZEUP.map((o) => ({ ...o, ar: o.ar === undefined ? undefined : Math.round(o.ar * 10000) / 10000 })), null, 1)};
`);
else if (!sheet) writeFileSync(new URL("../../src/games/difference/objects.data.ts", import.meta.url), ts);
else {
  const cells = OBJECTS.map((o) => `<figure><svg viewBox="-1.1 -1.1 2.2 2.2"><path fill="#C084FC" d="${out[o.id].map((r) => "M" + r.join(" ") + "Z").join("")}"/></svg><figcaption>${o.id}</figcaption></figure>`).join("");
  writeFileSync(sheet, `<body style="background:#111;color:#ccc;font:12px sans-serif;display:flex;flex-wrap:wrap;gap:6px">${cells}<style>figure{margin:0;width:110px;text-align:center}svg{width:100px;height:100px}</style></body>`);
}
