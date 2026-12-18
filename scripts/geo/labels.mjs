// Builds public/geo/labels.json: one name label per country for globes that show names.
// Label point: centroid of the country's largest polygon in the 110m map when it lies inside it,
// else the country's reference lat/lng. Countries missing from the 110m map (microstates) use lat/lng.
// Run: node scripts/geo/labels.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { geoArea, geoCentroid, geoContains } from "d3-geo";
import { feature } from "topojson-client";

const countries = JSON.parse(readFileSync("src/content/geo/countries.json", "utf8"));
const topo = JSON.parse(readFileSync("public/geo/countries-110m.json", "utf8"));
const features = feature(topo, topo.objects.countries).features;
const byNum = new Map(features.map((f) => [String(f.id), f]));

// Short names that fit on a globe.
const SHORT = {
  "United States": "USA",
  "United Kingdom": "UK",
  "United Arab Emirates": "UAE",
  "Central African Republic": "C. African Rep.",
  "DR Congo": "DR Congo",
  "Bosnia and Herzegovina": "Bosnia",
  "Dominican Republic": "Dominican Rep.",
  "Papua New Guinea": "Papua N. Guinea",
  "Saint Vincent and the Grenadines": "St Vincent",
  "Saint Kitts and Nevis": "St Kitts",
  "São Tomé and Príncipe": "São Tomé",
  "Trinidad and Tobago": "Trinidad",
  "Antigua and Barbuda": "Antigua",
  "Vatican City": "Vatican",
  "Marshall Islands": "Marshall Is.",
  "Solomon Islands": "Solomon Is.",
};
// Hand-placed label points [lon, lat] where the automatic one sits badly.
const AT = {
  US: [-99, 39],
  CA: [-105, 58],
  RU: [95, 62],
  NO: [9, 61.5],
  CL: [-71, -33],
  VN: [105.8, 21],
  HR: [16, 45.3],
  IT: [12.5, 42.8],
  JP: [138.5, 36.5],
  ID: [114, -1],
  FR: [2.4, 46.8],
  GB: [-1.6, 52.6],
  MY: [102, 4],
  AQ: [20, -80],
};

const largest = (f) => {
  if (f.geometry.type === "Polygon") return f;
  let best = null, area = -1;
  for (const coords of f.geometry.coordinates) {
    const poly = { type: "Feature", geometry: { type: "Polygon", coordinates: coords } };
    const a = geoArea(poly);
    if (a > area) (area = a), (best = poly);
  }
  return best;
};

const out = [];
for (const c of countries) {
  const ll = [c.latlng[1], c.latlng[0]];
  const f = byNum.get(String(Number(c.num))) ?? byNum.get(c.num);
  let at = ll;
  if (AT[c.id.toUpperCase()]) at = AT[c.id.toUpperCase()];
  else if (f) {
    const poly = largest(f);
    const cen = geoCentroid(poly);
    at = geoContains(poly, cen) ? cen : geoContains(poly, ll) ? ll : cen;
  }
  out.push({ n: SHORT[c.name] ?? c.name, at: at.map((v) => Math.round(v * 100) / 100), a: c.area ?? c.mappedArea ?? 1 });
}
out.sort((x, y) => y.a - x.a);
writeFileSync("public/geo/labels.json", JSON.stringify(out));
console.log(`${out.length} labels → public/geo/labels.json`);
