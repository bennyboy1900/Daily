/**
 * Country geometry for the geography games, from Natural Earth (public domain) via
 * the world-atlas package (1:10m admin-0 countries, 1:50m/1:110m land).
 *
 * Writes
 *   src/content/geo/shapes.json   per country: mapped area, centroid, bounding box,
 *                                 simplified polygons (lon/lat, for scoring and highlights)
 *                                 and an equal-area outline (SVG path in km) for silhouettes
 *   public/geo/land-110m.json     land for the globe while it moves
 *   public/geo/land-50m.json      land for the globe at rest
 *
 * Areas are computed on the sphere (R = 6371.0088 km) from the very same 1:10m polygons,
 * so every comparison uses one consistent definition: the mapped land area of
 * Natural Earth, inland water bodies excluded where Natural Earth cuts them out.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { geoArea, geoBounds, geoCentroid, geoAzimuthalEqualArea, geoPath, geoDistance } from "d3-geo";
import { feature } from "topojson-client";

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const R = 6371.0088;
const ids = JSON.parse(fs.readFileSync(path.join(root, "scripts/geo/ids.json"), "utf8"));

const topo = require("world-atlas/countries-10m.json");
const fc = feature(topo, topo.objects.countries);
const byNum = new Map();
// Some numeric codes appear twice (Australia and the Ashmore and Cartier Islands share 036): keep the larger.
for (const f of fc.features) if (f.id && (!byNum.has(f.id) || geoArea(f) > geoArea(byNum.get(f.id)))) byNum.set(f.id, f);

/** Polygons of a (Multi)Polygon feature as arrays of rings. */
const polys = (g) => (g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []);
const polyFeature = (p) => ({ type: "Feature", geometry: { type: "Polygon", coordinates: p } });

/** Douglas–Peucker in a local equirectangular km frame. */
function simplifyRing(ring, tolKm) {
  if (ring.length <= 8) return ring;
  const lat0 = (ring.reduce((s, p) => s + p[1], 0) / ring.length) * Math.PI / 180;
  const kx = Math.cos(lat0) * (Math.PI / 180) * R, ky = (Math.PI / 180) * R;
  // Unwrap longitudes so rings across the antimeridian stay continuous.
  const pts = [];
  let prev = ring[0][0];
  for (const [lon, lat] of ring) {
    let x = lon;
    while (x - prev > 180) x -= 360;
    while (x - prev < -180) x += 360;
    prev = x;
    pts.push([x, lat]);
  }
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  // A closed ring starts and ends on the same point, so the first chord has no length:
  // split it at the point farthest from the start.
  let far = 1, farD = -1;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.hypot((pts[i][0] - pts[0][0]) * kx, (pts[i][1] - pts[0][1]) * ky);
    if (d > farD) (farD = d), (far = i);
  }
  keep[far] = 1;
  const stack = [[0, far], [far, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const ax = pts[a][0] * kx, ay = pts[a][1] * ky, bx = pts[b][0] * kx, by = pts[b][1] * ky;
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1e-9;
    let best = -1, bi = -1;
    for (let i = a + 1; i < b; i++) {
      const px = pts[i][0] * kx, py = pts[i][1] * ky;
      const d = Math.abs(dy * px - dx * py + bx * ay - by * ax) / len;
      if (d > best) (best = d), (bi = i);
    }
    if (best > tolKm) {
      keep[bi] = 1;
      stack.push([a, bi], [bi, b]);
    }
  }
  const out = pts.filter((_, i) => keep[i]);
  if (out.length < 4) {
    // Keep tiny islands recognisable: a quadrilateral of the extreme points.
    const q = [ring[0], ring[Math.floor(ring.length / 4)], ring[Math.floor(ring.length / 2)], ring[Math.floor((3 * ring.length) / 4)], ring[0]];
    return q;
  }
  return out.map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
}

function minGap(a, b) {
  let m = Infinity;
  for (const p of a) for (const q of b) {
    const d = geoDistance(p, q) * R;
    if (d < m) m = d;
  }
  return m;
}

function build(entry) {
  // Kosovo has no ISO numeric code: Natural Earth lists it by name only.
  const f = entry.iso2 === "xk" ? fc.features.find((x) => x.properties?.name === "Kosovo") : byNum.get(entry.num);
  if (!f) return null;
  // A few tiny islands are wound the wrong way round in the source (d3 then reads them as
  // "the whole globe except the island"): reverse those rings.
  const parts = polys(f.geometry).map((p) => {
    let a = geoArea(polyFeature(p));
    if (a > 2 * Math.PI) {
      p = p.map((ring) => [...ring].reverse());
      a = geoArea(polyFeature(p));
    }
    return { p, area: a * R * R };
  });
  parts.sort((a, b) => b.area - a.area);
  const total = parts.reduce((s, x) => s + x.area, 0);
  const main = parts[0];
  const mainC = geoCentroid(polyFeature(main.p));
  // The silhouette is the main landmass plus every part within GAP_KM of it (single linkage):
  // Japan keeps all its islands, the contiguous US drops Alaska and Hawaii, France drops its overseas regions.
  const GAP_KM = 350;
  const sample = (p) => p[0].filter((_, i, a) => a.length < 120 || i % Math.ceil(a.length / 120) === 0);
  const pts = parts.map((x) => sample(x.p));
  const boxes = parts.map((x) => geoBounds(polyFeature(x.p)));
  // Bounding boxes more than ~4° apart (in latitude, or longitude near the box) can't be within GAP_KM.
  const far = (i, j) => {
    const [[ax0, ay0], [ax1, ay1]] = boxes[i], [[bx0, by0], [bx1, by1]] = boxes[j];
    if (ay0 - by1 > 4 || by0 - ay1 > 4) return true;
    const lat = Math.max(Math.abs(ay0), Math.abs(ay1), Math.abs(by0), Math.abs(by1));
    if (lat > 70 || ax1 < ax0 || bx1 < bx0) return false;
    const gap = Math.max(ax0 - bx1, bx0 - ax1);
    return gap > 4 / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  };
  const inCluster = new Set([0]);
  for (let grew = true; grew; ) {
    grew = false;
    parts.forEach((_, i) => {
      if (inCluster.has(i)) return;
      for (const j of inCluster) {
        if (!far(i, j) && minGap(pts[i], pts[j]) <= GAP_KM) {
          inCluster.add(i);
          grew = true;
          return;
        }
      }
    });
  }
  const near = parts.filter((_, i) => inCluster.has(i));
  const nearArea = near.reduce((s, x) => s + x.area, 0);
  // Scoring and highlight geometry: everything above a size floor, simplified to the country's scale.
  const tol = Math.min(8, Math.max(0.25, Math.sqrt(total) / 160));
  const floor = Math.min(3, total * 0.001);
  const kept = parts.filter((x, i) => i === 0 || x.area >= floor).slice(0, 400);
  const simple = new Map(kept.map((x) => [x, x.p.map((ring) => simplifyRing(ring, tol))]));
  const geo = kept.map((x) => simple.get(x));
  // Equal-area outline around the silhouette's centroid, scaled so its larger side is 1000 units.
  const silParts = near.filter((x) => x.area >= Math.min(20, nearArea * 0.002));
  const silhouette = { type: "Feature", geometry: { type: "MultiPolygon", coordinates: silParts.map((x) => simple.get(x) ?? x.p.map((ring) => simplifyRing(ring, tol))) } };
  const c = geoCentroid(silhouette);
  const proj0 = geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).scale(R).translate([0, 0]).precision(0);
  const [[bx0, by0], [bx1, by1]] = geoPath(proj0).bounds(silhouette);
  const km = Math.max(bx1 - bx0, by1 - by0);
  const k = 1000 / km;
  const proj = geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).scale(R * k).translate([0, 0]).precision(0);
  const silPath = geoPath(proj).digits(0)(silhouette);
  const [[x0, y0], [x1, y1]] = geoPath(proj).bounds(silhouette);
  const bounds = geoBounds(f);
  return {
    area: Math.round(total),
    outlineArea: Math.round(nearArea),
    outlineNote: nearArea < total * 0.98 ? "main territory" : null,
    center: [Math.round(c[0] * 100) / 100, Math.round(c[1] * 100) / 100],
    mainCenter: [Math.round(mainC[0] * 100) / 100, Math.round(mainC[1] * 100) / 100],
    bbox: bounds.flat().map((v) => Math.round(v * 100) / 100),
    /** SVG path in units of `km`/1000 km: 1000 units span the larger side of the silhouette. */
    outline: { d: silPath, km: Math.round(km * 100) / 100, w: Math.round(x1 - x0), h: Math.round(y1 - y0), x: Math.round(x0), y: Math.round(y0) },
    geo,
  };
}

const out = {};
const missing = [];
for (const e of ids) {
  const s = build(e);
  if (!s) missing.push(e.iso2);
  else out[e.iso2] = s;
}
fs.writeFileSync(path.join(root, "src/content/geo/shapes.json"), JSON.stringify(out));
for (const res of ["110m", "50m"]) fs.copyFileSync(require.resolve(`world-atlas/land-${res}.json`), path.join(root, `public/geo/land-${res}.json`));
console.log(`shapes: ${Object.keys(out).length} countries, missing: ${missing.join(", ") || "none"}`);
console.log(`size: ${(fs.statSync(path.join(root, "src/content/geo/shapes.json")).size / 1024).toFixed(0)} KB`);
