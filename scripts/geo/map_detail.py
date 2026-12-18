"""Builds the zoom-in detail for the globe (where): cities and state/province lines.

Source: Natural Earth (public domain) via github.com/nvkelso/natural-earth-vector, pinned below.
  public/geo/cities.json  [[name, lon, lat, tier], ...] biggest first; tier 0 = national capital,
                          1 = world city / megacity, 2 = other city. Drop sci stations and historic places.
  public/geo/admin1.json  GeoJSON MultiLineString of first-level borders (50m), rounded to 0.01°.
Run: python3 scripts/geo/map_detail.py [folder with the two .geojson files]
"""
import json, os, sys, urllib.request

SHA = "ca96624a56bd078437bca8184e78163e5039ad19"
FILES = ["ne_10m_populated_places_simple", "ne_50m_admin_1_states_provinces_lines"]
src = sys.argv[1] if len(sys.argv) > 1 else "/tmp/ne"
os.makedirs(src, exist_ok=True)
for f in FILES:
    path = os.path.join(src, f + ".geojson")
    if not os.path.exists(path):
        urllib.request.urlretrieve(f"https://raw.githubusercontent.com/nvkelso/natural-earth-vector/ca96624a56bd078437bca8184e78163e5039ad19/geojson/{f}.geojson", path)

places = json.load(open(os.path.join(src, FILES[0] + ".geojson")))["features"]
keep = {"Populated place", "Populated Place", "Admin-1 capital", "Admin-0 capital", "Admin-1 region capital", "Admin-0 region capital", "Admin-0 capital alt"}
rows = []
for f in places:
    p = f["properties"]
    if p["featurecla"] not in keep:
        continue
    tier = 0 if p["featurecla"] == "Admin-0 capital" or p.get("adm0cap") == 1 else 1 if (p.get("worldcity") or p.get("megacity")) else 2
    rows.append((p.get("pop_max") or 0, [p["name"], round(p["longitude"], 3), round(p["latitude"], 3), tier]))
rows.sort(key=lambda r: -r[0])
cities = [r[1] for r in rows]
json.dump(cities, open("public/geo/cities.json", "w"), ensure_ascii=False, separators=(",", ":"))

lines = []
for f in json.load(open(os.path.join(src, FILES[1] + ".geojson")))["features"]:
    g = f["geometry"]
    parts = [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]
    for part in parts:
        pts, last = [], None
        for x, y in part:
            q = [round(x, 2), round(y, 2)]
            if q != last:
                pts.append(q)
            last = q
        if len(pts) > 1:
            lines.append(pts)
json.dump({"type": "MultiLineString", "coordinates": lines}, open("public/geo/admin1.json", "w"), separators=(",", ":"))
print(len(cities), "cities,", len(lines), "admin-1 lines")
