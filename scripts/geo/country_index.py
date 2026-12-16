"""Writes src/content/geo/country-index.json: what the mystery guess box suggests.
Only names (and simple aliases) of the 195 core countries, small enough for the client.
Run after build_geo.py: python3 scripts/geo/country_index.py
"""
import json, pathlib, unicodedata

ROOT = pathlib.Path(__file__).resolve().parents[2]
countries = json.loads((ROOT / "src/content/geo/countries.json").read_text())


def plain(s):
    return "".join(ch for ch in unicodedata.normalize("NFKD", s) if not unicodedata.combining(ch)).lower()


# Common short forms people type (not in the source data).
EXTRA = {"us": ["usa", "us", "america"], "gb": ["uk", "britain"], "ae": ["uae"], "cd": ["drc", "dr congo"], "cg": ["congo-brazzaville"], "kr": ["korea"], "kp": ["north korea", "dprk"], "nl": ["holland"], "cz": ["czech"], "mm": ["burma"], "sz": ["swaziland"], "mk": ["macedonia"], "tr": ["turkey", "turkiye"], "va": ["vatican"]}

out = []
for c in countries:
    if not c["core"]:
        continue
    aliases = {plain(c["official"])} | {plain(a) for a in c["alt"] if a.isascii() and len(a) >= 2}
    aliases.discard(plain(c["name"]))
    extra = EXTRA.get(c["id"], [])
    out.append([c["id"], c["name"], extra + [a for a in sorted(aliases, key=len) if a not in extra][:4]])
out.sort(key=lambda x: x[1])
p = ROOT / "src/content/geo/country-index.json"
p.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
print(p, len(out), p.stat().st_size)
