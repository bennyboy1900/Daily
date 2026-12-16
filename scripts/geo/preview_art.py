"""Builds src/games/geo-preview-art.json: small, real map art for the geography previews.

- world: every country as an equirectangular path (x = lon + 180, y = 84 - lat), simplified,
  so a preview can scroll it behind a round clip and look like a turning globe.
- outlines: a few real country outlines from shapes.json, scaled to fit 100 units, plus area.
Run: python3 scripts/geo/preview_art.py
"""
import json, math, re, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
SHAPES = json.loads((ROOT / "src/content/geo/shapes.json").read_text())
OUTLINES = ["it", "jp", "br", "in", "au", "fr", "eg", "mx", "de", "ua", "ch", "at", "hu", "cz", "ng"]


def dp(pts, tol):
    if len(pts) < 3:
        return pts
    a, b = pts[0], pts[-1]
    dx, dy = b[0] - a[0], b[1] - a[1]
    n = math.hypot(dx, dy) or 1e-9
    best, idx = -1, 0
    for i in range(1, len(pts) - 1):
        p = pts[i]
        d = abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / n if n > 1e-9 else math.hypot(p[0] - a[0], p[1] - a[1])
        if d > best:
            best, idx = d, i
    if best <= tol:
        return [a, b]
    return dp(pts[: idx + 1], tol)[:-1] + dp(pts[idx:], tol)


def ring_simplify(ring, tol):
    # closed ring: split at the farthest point from the start so DP keeps the shape
    far = max(range(len(ring)), key=lambda i: (ring[i][0] - ring[0][0]) ** 2 + (ring[i][1] - ring[0][1]) ** 2)
    return dp(ring[: far + 1], tol)[:-1] + dp(ring[far:] + [ring[0]], tol)[:-1]


def area(ring):
    return abs(sum(ring[i][0] * ring[(i + 1) % len(ring)][1] - ring[(i + 1) % len(ring)][0] * ring[i][1] for i in range(len(ring)))) / 2


def fmt(v):
    s = f"{v:.1f}".rstrip("0").rstrip(".")
    return "0" if s == "-0" else s


def world():
    parts = []
    for cc, s in SHAPES.items():
        geo = s["geo"]
        polys = geo if isinstance(geo[0][0][0], list) else [geo]
        for poly in polys:
            ring = [(lon + 180, 84 - lat) for lon, lat in poly[0] if lat > -58]
            if len(ring) < 4 or area(ring) < 1.5:
                continue
            r = ring_simplify(ring, 0.6)
            if len(r) < 3:
                continue
            parts.append("M" + "L".join(f"{fmt(x)},{fmt(y)}" for x, y in r) + "Z")
    return "".join(parts)


def parse(d):
    rings = []
    for chunk in re.split(r"[Mm]", d):
        chunk = re.sub(r"[Zz]", "", chunk).strip()
        if chunk:
            rings.append([tuple(map(float, p.split(","))) for p in re.split(r"[Ll]", chunk) if "," in p])
    return rings


def outline(cc):
    o = SHAPES[cc]["outline"]
    k = 100 / max(o["w"], o["h"])
    out = []
    for ring in parse(o["d"]):
        r = [((x - o["x"]) * k, (y - o["y"]) * k) for x, y in ring]
        if len(r) < 4 or area(r) < 6:
            continue
        r = ring_simplify(r, 0.7)
        if len(r) >= 3:
            out.append("M" + "L".join(f"{fmt(x)},{fmt(y)}" for x, y in r) + "Z")
    return {"d": "".join(out), "w": round(o["w"] * k, 1), "h": round(o["h"] * k, 1), "area": float(SHAPES[cc]["outlineArea"])}


art = {"world": world(), "outlines": {cc: outline(cc) for cc in OUTLINES}}
p = ROOT / "src/games/geo-preview-art.json"
p.write_text(json.dumps(art, separators=(",", ":")))
print(p, p.stat().st_size, "bytes; world", len(art["world"]))
