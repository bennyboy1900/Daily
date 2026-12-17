#!/usr/bin/env python3
"""Builds the question pool of the "where" globe game.

Source of truth: scripts/where/questions.src.json (hand-written, one entry per
question, each with the Wikipedia article that backs it). For every entry this
script

  * checks that the article (`src`) really names the answer (`check` phrase),
  * checks the coordinates against the place article (`geo`) when it has any,
  * takes the first infobox picture of the `img` article as the question image.

Writes src/content/where/questions.json. Run:
  python3 scripts/where/build.py          (pages are cached in .content-cache)
  python3 scripts/where/build.py --strict (fail on any check)
"""
import json, math, os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "content"))
from subject_images import fetch, infobox_image, text  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, "scripts", "where", "questions.src.json")
OUT = os.path.join(ROOT, "src", "content", "where", "questions.json")
CATS = {"invention", "history", "people", "origins", "culture", "science", "internet", "gaming", "weird", "sport"}
# Coordinates here were set by hand (the place article has none, or names a wider area).
HAND_COORDS = {"marley", "point-nemo", "bliss", "darwin"}


def km(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(h))


def coords(body):
    m = re.search(r'<span class="geo">\s*(-?[\d.]+)\s*;\s*(-?[\d.]+)', body or "")
    return (float(m.group(1)), float(m.group(2))) if m else None


def first_image(body):
    """No infobox: the article's first real figure (its lead picture)."""
    i = body.find('id="mw-content-text"')
    if i < 0:
        return None
    # Reuse the infobox parser on the content area: it reads the first <img> that is a real picture.
    return infobox_image('class="infobox"' + body[i:i + 400000].replace("</table>", " "))


def main():
    strict = "--strict" in sys.argv
    items = json.load(open(SRC, encoding="utf-8"))
    out, problems = [], []
    ids = set()
    for it in items:
        iid = it["id"]
        assert iid not in ids, f"duplicate id {iid}"
        ids.add(iid)
        assert it["cat"] in CATS, f"{iid}: unknown category {it['cat']}"
        assert -90 <= it["lat"] <= 90 and -180 <= it["lon"] <= 180, iid
        body = fetch(it["src"])
        if not body or it["check"].replace("’", "'").lower() not in text(body).replace("’", "'").lower():
            problems.append(f"{iid}: '{it['check']}' not found in {it['src']}")
        g = coords(fetch(it["geo"])) if it.get("geo") else None
        if g and iid not in HAND_COORDS and km((it["lat"], it["lon"]), g) > 25:
            problems.append(f"{iid}: coordinates {km((it['lat'], it['lon']), g):.0f} km from {it['geo']}")
        page = fetch(it["img"]) or ""
        img = infobox_image(page) or first_image(page)
        if not img:
            problems.append(f"{iid}: no picture in {it['img']}")
        url = "https://en.wikipedia.org/wiki/" + it["src"].replace(" ", "_")
        out.append({
            "id": iid, "v": 1, "label": it["label"], "cat": it["cat"], "q": it["q"], "place": it["place"],
            "lat": it["lat"], "lon": it["lon"], "explain": it["explain"], "diff": it.get("diff", 2),
            "addedAt": it.get("addedAt", "2026-12-17"),
            "source": {"name": f"Wikipedia: {it['src']}", "url": url, "license": "CC BY-SA 4.0", "retrieved": "2026-12-17"},
            **({"image": img["src"], "imageCredit": {"file": img["file"], "url": img["sourceUrl"], "license": img["license"]}} if img else {}),
        })
    for p in problems:
        print("!", p, file=sys.stderr)
    if strict and problems:
        sys.exit(1)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{len(out)} questions → {os.path.relpath(OUT, ROOT)}")


if __name__ == "__main__":
    main()
