#!/usr/bin/env python3
"""Builds src/content/data/fun.json: the hand-written question catalogue (Dec 2026).

Ben's brief (17.12.2026): every trivia and data question should be interesting, a bit
funny and test general knowledge; estimation games may ask things nobody can know but
everybody can estimate; every question gets a picture that really fits.

Sources live in scripts/content/curated/fun/*.src.json. Every entry names its source
(a Wikipedia article, or an explicit name + URL); numbers were checked against those
pages when the entries were written (entries with "check" carry the exact phrase).
Nothing here is generated: this script only shapes the entries into content items
and looks up a picture for each one.

Pictures: the infobox (or first) image of the Wikipedia article named in "img". The site
is private, so any licence is fine (Ben, 16.12.); credits go to the sources page.

Writes:
  src/content/data/fun.json          content items
  src/content/data/fun-images.json   content id → picture record (credits for /sources)
and merges "id → picture URL" into src/content/data/subject-photos.json, which the
server adds to each public challenge as `photo`.

Run: python3 scripts/content/fun.py [--check] [--refresh]   (--check re-verifies "check" phrases;
--refresh looks up every picture again instead of reusing the last build's)
"""
import json, os, re, sys, urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from subject_images import fetch, infobox_image, lead_image, disambig, text  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, "scripts", "content", "curated", "fun")
DATA = os.path.join(ROOT, "src", "content", "data")
ADDED = "2026-12-17"
RETRIEVED = "2026-12-17"
WIKI = "https://en.wikipedia.org/wiki/"


def load(name):
    return json.load(open(os.path.join(SRC, name + ".src.json"), encoding="utf-8"))


def wiki_source(article, note=None, retrieved=RETRIEVED):
    s = {"name": f"Wikipedia – {article}", "url": WIKI + urllib.parse.quote(article.replace(" ", "_"), safe="(),'"), "retrieved": retrieved, "license": "CC BY-SA 4.0 (Wikipedia text)"}
    if note:
        s["note"] = note
    return s


def source_of(e):
    if e.get("src"):
        name, url = e["src"][0], e["src"][1]
        s = {"name": name, "url": url, "retrieved": e.get("added", RETRIEVED), "license": e["src"][2] if len(e["src"]) > 2 else "Facts cited from the publisher"}
        if len(e["src"]) > 3:
            s["version"] = e["src"][3]
        return s
    return wiki_source(e["wiki"], retrieved=e.get("added", RETRIEVED))


STEPS = [960, 500, 330, 250]
THUMB = re.compile(r"^(https://upload\.wikimedia\.org/wikipedia/[^/]+)/thumb/([0-9a-f]/[0-9a-f]{2})/([^/]+)/(\d+)px-[^/]+$")


def big(src, width):
    """A 960 px standard thumbnail when the file is that big (sharp when zoomed), else the original."""
    m = THUMB.match(src)
    if not m:
        return src
    base, h, file = m.group(1), m.group(2), m.group(3)
    if width and width >= 960:
        return f"{base}/thumb/{h}/{file}/960px-{file}"
    return f"{base}/{h}/{file}"


_memo = {}
# Logos, maps, seals, diagrams and charts are no fun to look at: prefer a real photo.
NOT_PHOTO = re.compile(r"(logo|wordmark|seal_of|emblem|orthographic|projection|_map|map_|locator|topo|(?-i:_in_[A-Z])|EU-|chart|graph|price|_vs_|diagram|viewers|ratings|spectrum|antigens|longitude|\.svg|\.gif|icon|signature|coat_of_arms|flag)", re.I)


def best_photo(body):
    """First real photograph: infobox first, then the article's figures."""
    i = body.find('class="infobox')
    zones = []
    if i >= 0:
        end = body.find("</table>", i)
        zones.append(body[i:end if end > 0 else i + 60000])
    zones.append(" ".join(m.group(0) for m in re.finditer(r"<figure[^>]*>.*?</figure>", body, re.S)) [:400000])
    for zi, zone in enumerate(zones):
        for m in re.finditer(r"<img [^>]+>", zone):
            tag = m.group(0)
            res = re.search(r'resource="[^"]*?File:([^"]+)"', tag)
            name = urllib.parse.unquote(res.group(1)) if res else ""
            if not name or NOT_PHOTO.search(name) or not re.search(r"\.(jpe?g|png|webp|tiff?)$", name, re.I):
                continue
            w = re.search(r'data-file-width="(\d+)"', tag)
            if not w or int(w.group(1)) < (200 if zi == 0 and i >= 0 else 400):
                continue
            got = infobox_image('class="infobox">' + tag + "</table>")
            if got:
                return got
    return None


def reuse_pictures():
    """Seeds the lookup with the pictures of the last build (fun-images.json), so a rebuild
    only fetches articles that are new; --refresh looks every picture up again."""
    try:
        for rec in json.load(open(os.path.join(DATA, "fun-images.json"))).values():
            if rec and rec.get("article"):
                _memo.setdefault(rec["article"], rec)
    except FileNotFoundError:
        pass


def picture(article):
    if article in _memo:
        return _memo[article]
    body = fetch(article)
    img = None
    if body and not disambig(body):
        img = best_photo(body) or infobox_image(body) or lead_image(body)
    rec = None
    if img:
        w, hgt = img.get("width"), img.get("height")
        src = big(img["src"], w)
        disp_w = 960 if w and w >= 960 else w
        rec = {
            "src": src, "width": disp_w, "height": round(disp_w * hgt / w) if (w and hgt and disp_w) else hgt,
            "alt": article, "credit": f"Wikipedia: {article}", "license": img["license"], "sourceUrl": img["sourceUrl"],
            "kind": "illustration", "article": article,
        }
    _memo[article] = rec
    return rec


def base(cid, e, typ, games, topic=None):
    return {
        "id": cid, "v": 1, "type": typ, "games": games, "topic": topic or e["topic"], "difficulty": e["d"], "status": "approved",
        "source": source_of(e), "addedAt": e.get("added", ADDED),
        "review": {"by": "seed", "at": RETRIEVED, "note": "fun-catalogue-2026-12: hand-written, sourced"},
        **({"explain": e["explain"]} if e.get("explain") else {}),
        # "added": entries written later (e.g. the 18.12. batch) join the pool from that day,
        # so dailies already composed keep their picks.
        # Taken out of the live pool from this day on (stays readable for frozen dailies).
        **({"retiredAt": e["retired"]} if e.get("retired") else {}),
    }


def build():
    items, images = [], {}

    def attach(item, article):
        rec = picture(article) if article else None
        if rec:
            item["image"] = {k: rec[k] for k in ("src", "width", "height", "alt", "credit", "license", "sourceUrl", "kind") if rec.get(k) is not None}
            images[item["id"]] = rec
        else:
            print(f"  no picture: {item['id']} ({article})", file=sys.stderr)

    for e in load("percent"):
        it = {**base(f"fact:q:{e['id']}", e, "fact", ["percent"]), "question": e["q"], "value": e["v"], "unit": "%", "precision": 0.1, "scale": "linear", "numberKind": "percent"}
        attach(it, e.get("img")); items.append(it)

    for e in load("numbers"):
        it = {**base(f"fact:n:{e['id']}", e, "fact", ["match"]), "question": e["clue"] + "?", "clue": e["clue"], "value": e["v"], "unit": e["unit"],
              "precision": 0.001 if isinstance(e["v"], float) else 1, "scale": "log", "numberKind": e["kind"]}
        attach(it, e.get("img")); items.append(it)

    for e in load("events"):
        lab = e["label"]
        it = {**base(f"event:q:{e['id']}", e, "event", ["when", "match"]), "question": f"{lab}. In which year?", "label": lab, "year": e["year"]}
        attach(it, e.get("img")); items.append(it)

    for e in load("prices"):
        it = {**base(f"price:q:{e['id']}", e, "price", ["price"]), "title": e["title"], "question": e["q"], "when": e["when"], "year": e["year"],
              "market": e["market"], "currency": e["cur"], "priceKind": e["kind"], "priceNote": e["note"], "value": e["v"], "tags": [e["cat"]]}
        attach(it, e.get("img")); items.append(it)

    for e in load("groups"):
        it = {**base(f"group:q:{e['id']}", e, "group", ["bars", "higher"]), "title": e["title"], "property": e["property"], "unit": e["unit"],
              "scale": e["scale"], "items": [], "tags": [e["id"]]}
        if e.get("year"):
            it["year"] = e["year"]
        for m in e["items"]:
            row = {"name": m["name"], "value": m["value"]}
            rec = picture(m.get("img") or m["name"])
            if rec:
                row["image"] = {k: rec[k] for k in ("src", "width", "height", "alt", "credit", "license", "sourceUrl", "kind") if rec.get(k) is not None}
                images[f"{it['id']}#{m['name']}"] = rec
            else:
                print(f"  no picture: {it['id']} / {m['name']}", file=sys.stderr)
            it["items"].append(row)
        attach(it, e["items"][0].get("img") or e["items"][0]["name"])
        items.append(it)

    # higher.src.json (18.12.): groups written for the higher trivia game only, not for bars.
    for e in load("higher"):
        it = {**base(f"group:q:{e['id']}", e, "group", ["higher"]), "title": e["title"], "property": e["property"], "unit": e["unit"],
              "scale": e["scale"], "items": [], "tags": [e["id"]]}
        if e.get("year"):
            it["year"] = e["year"]
        for m in e["items"]:
            row = {"name": m["name"], "value": m["value"]}
            rec = picture(m.get("img") or m["name"])
            if rec:
                row["image"] = {k: rec[k] for k in ("src", "width", "height", "alt", "credit", "license", "sourceUrl", "kind") if rec.get(k) is not None}
                images[f"{it['id']}#{m['name']}"] = rec
            it["items"].append(row)
        attach(it, e["items"][0].get("img") or e["items"][0]["name"])
        items.append(it)

    for e in load("distributions"):
        n = len(e["categories"])
        it = {**base(f"dist:q:{e['id']}", e, "distribution", ["slice", "bars"] if n <= 6 else ["slice"]), "title": e["title"], "subtitle": e["subtitle"],
              "total": e["total"], "totalUnit": e["totalUnit"], "categories": e["categories"], "tags": [e["id"].split("-")[0]]}
        attach(it, e.get("img")); items.append(it)

    for e in load("series"):
        it = {**base(f"series:q:{e['id']}", e, "series", ["trend"]), "title": e["title"], "unit": e["unit"], "region": e["region"],
              "indicator": e["indicator"], "points": e["points"], "cut": e["cut"], "zero": e["zero"], "tags": [e["id"]]}
        attach(it, e.get("img")); items.append(it)

    ids = [i["id"] for i in items]
    assert len(ids) == len(set(ids)), "duplicate ids"
    return items, images


def check():
    """Re-verifies every 'check' phrase against the live article text."""
    bad = 0
    for name in ("percent", "numbers", "events", "prices", "groups", "higher", "distributions", "series"):
        for e in load(name):
            if not e.get("check"):
                continue
            art, pat = e["check"].split("::", 1)
            body = fetch(art)
            ok = bool(body and re.search(pat, text(body), re.I))
            bad += not ok
            print(f"{'ok ' if ok else 'BAD'} {name}:{e['id']} {art} /{pat}/", file=sys.stderr)
    return bad


def main():
    if "--check" in sys.argv:
        sys.exit(1 if check() else 0)
    if "--refresh" not in sys.argv:
        reuse_pictures()
    items, images = build()
    json.dump(items, open(os.path.join(DATA, "fun.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    json.dump(images, open(os.path.join(DATA, "fun-images.json"), "w"), ensure_ascii=False, indent=0)
    photos_path = os.path.join(DATA, "subject-photos.json")
    photos = json.load(open(photos_path))
    for it in items:
        if it.get("image"):
            photos[it["id"]] = it["image"]["src"]
    json.dump(photos, open(photos_path, "w"), separators=(",", ":"))
    with_img = sum(1 for i in items if i.get("image"))
    print(f"{len(items)} items, {with_img} with a picture → src/content/data/fun.json", file=sys.stderr)


if __name__ == "__main__":
    main()
