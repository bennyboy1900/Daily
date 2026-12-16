#!/usr/bin/env python3
"""Builds src/content/data/curated.json from the hand-entered, sourced files in
scripts/content/curated/.

Auctions: auctions.src.json holds lots that scripts/content/wiki_lists.py transcribed
from pinned revisions of Wikipedia's "List of most expensive ..." articles (paintings,
sculptures, photographs, cars, watches, coins, sports cards; auction sales only).
images.src.json records, for every image those lists show, the licence read from the
file page; only public-domain files are used. No numbers are generated here.

paintings.src.json is the first hand transcription (50 lots); lots found there keep
their original title and id so published dailies and community data stay valid.

Prices: prices.src.json, each entry with its own source.

Runs offline: rerun wiki_lists.py first to refresh the transcription.
"""
import hashlib, json, os, re, sys, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CUR = os.path.join(ROOT, "scripts", "content", "curated")
OUT = os.path.join(ROOT, "src", "content", "data", "curated.json")
TODAY = "2026-12-16"
# New lots become eligible for dailies from this day; manifests up to it are untouched.
NEW_ADDED = "2026-12-17"

def h(s):
    return int(hashlib.sha1(s.encode()).hexdigest()[:8], 16)


# Auction lots come from scripts/content/curated/auctions.src.json, which
# scripts/content/wiki_lists.py transcribes from pinned Wikipedia lists, and image
# licences from images.src.json, which the same script reads off each file page.
CATEGORY = {
    "painting": ("List of most expensive paintings", "reported", None),
    "sculpture": ("List of most expensive sculptures", "reported", None),
    "photograph": ("List of most expensive photographs", "premium", "The list states that all prices include the buyer's premium."),
    "car": ("List of most expensive cars sold at auction", "premium", "The list states that prices include the mandatory buyer's premium."),
    "watch": ("List of most expensive watches sold at auction", "premium", "The list states that prices are hammer price plus buyer's premium."),
    "coin": ("List of most expensive coins", "reported", None),
    "sports card": ("List of most expensive sports cards", "reported", None),
}
# How many lots per category go into the pool (highest prices first) and how many
# lots may share one title. Paintings and sculptures are all kept.
LIMITS = {"painting": (999, 9), "sculpture": (999, 1), "photograph": (999, 1), "car": (60, 2), "watch": (70, 1), "coin": (30, 1), "sports card": (999, 1)}

# The list's image shows another version, a copy or another painting of a series, or
# only the same card design: show it, but labelled as a reference image.
REFERENCE = {
    "Bal du moulin de la Galette",           # image is the larger Musée d'Orsay version
    "Massacre of the Innocents",             # image is a copy after Rubens (Brussels)
    "Les Poseuses, Ensemble (Petite version)",  # image may be the large Barnes version
    "La Montagne Sainte-Victoire",           # Cézanne painted the motif many times
    "Vase with Fifteen Sunflowers",          # several versions exist
    "Meule",                                 # image is another painting of the series
    "Le Bassin Aux Nymphéas (1917-19)",      # image is another water-lily painting
    "Nymphéas en fleur",
}

JUNK_TITLE = __import__("re").compile(r"^\d{4}\s+\d+C$|^\d{4}\s+[\w$]+$")


def lot_line(r):
    c, maker, made = r["category"], r.get("maker", "").strip(), r.get("made", "").strip()
    if c == "painting":
        return f"{maker}, {made}." if made else f"{maker}."
    if c == "sculpture":
        return f"Sculpture by {maker}, {made}."
    if c == "photograph":
        return f"Photograph by {maker}, {made}." if made else f"Photograph by {maker}."
    if c == "car":
        return f"Model year {made}, chassis {r['serial']}." if r.get("serial") else f"Model year {made}."
    if c == "watch":
        kind = {"wrist": "Wristwatch", "pocket": "Pocket watch"}.get((r.get("style") or "").strip().lower(), "Watch")
        return f"{kind}, {made}."
    if c == "coin":
        return f"Coin, {maker}, {made}" + (f", grade {r['grade']}." if r.get("grade") else ".")
    return f"Trading card, {made}" + (f", graded {r['grade']}." if r.get("grade") else ".")


def difficulty(rank, category):
    base = 2 if rank < 10 else 3 if rank < 30 else 4
    return min(5, base + (1 if category in ("coin", "watch", "car", "sports card") else 0))


def auctions():
    import re
    rows = json.load(open(os.path.join(CUR, "auctions.src.json")))
    images = json.load(open(os.path.join(CUR, "images.src.json")))
    # Lots published before this script read the list keep their title and so their id.
    legacy = json.load(open(os.path.join(CUR, "paintings.src.json")))
    import difflib
    def norm(t):
        return re.sub(r"[^a-z0-9]+", " ", t.lower().replace("’", "'")).strip()
    def legacy_match(r):
        best, score = None, 0.0
        for l in legacy:
            if l["saleDate"] != r["saleDate"] or r["maker"].split()[-1].lower() not in l["artist"].lower():
                continue
            sc = difflib.SequenceMatcher(None, norm(l["title"]), norm(r["title"])).ratio()
            if sc > score:
                best, score = l, sc
        return best if score >= 0.6 else None

    picked, by_cat = [], {}
    for r in sorted(rows, key=lambda r: -r["usd"]):
        if r["category"] == "coin" and JUNK_TITLE.match(r["title"]):
            continue
        cap, per_title = LIMITS[r["category"]]
        lst = by_cat.setdefault(r["category"], [])
        if len(lst) >= cap or sum(1 for x in lst if x["title"].lower() == r["title"].lower()) >= per_title:
            continue
        lst.append(r)
        picked.append(r)

    out, seen = [], set()
    for cat, lst in by_cat.items():
        list_name, kind, kind_note = CATEGORY[cat]
        for rank, r in enumerate(lst):
            leg = legacy_match(r) if cat == "painting" else None
            title = leg["title"] if leg else r["title"]
            maker = leg["artist"] if leg else r.get("maker", "")
            if leg:
                r = {**r, "maker": maker, "made": leg["painted"]}
            key = title + r["saleDate"]
            iid = f"auction:painting:{h(key):08x}" if cat == "painting" else f"auction:{cat.replace(' ', '-')}:{h(cat + key + r['house']):08x}"
            img = images.get(r.get("image") or "")
            image = None
            if img and img.get("publicDomain") and img.get("original"):
                ref = cat == "sports card" or r["title"] in REFERENCE or title in REFERENCE
                big = (img.get("width") or 0) > 960 and img.get("thumb960")
                scale = 960 / img["width"] if big else 1
                image = {
                    "src": img["thumb960"] if big else img["original"],
                    "width": round(img["width"] * scale) if img.get("width") else None,
                    "height": round(img["height"] * scale) if img.get("height") else None,
                    "alt": f"{title}" + (f" by {maker}" if maker and cat in ("painting", "sculpture") else ""),
                    "credit": re.sub(r"^(.+?) \1$", r"\1", re.sub(r"\s*(Description|Alternative names).*$", "", img.get("author") or maker or "Unknown").strip()) or "Unknown",
                    "license": "Public domain", "sourceUrl": img["page"], "kind": "reference" if ref else "object",
                }
            if image is None:
                image = found_image(iid, cat, title)
            src = r["source"]
            note = kind_note or "The list gives one sale price per lot and does not say whether it includes the buyer's premium."
            if r["currency"] == "GBP":
                note += " Shown in the original pounds, as the list gives them."
            elif r.get("converted"):
                note += " Sold in another currency; shown in US dollars as converted in the list."
            if iid in seen:
                raise SystemExit(f"duplicate id {iid} for {title}")
            seen.add(iid)
            out.append({
                "id": iid, "v": 1, "type": "auction", "games": ["price"], "topic": "sport" if cat == "sports card" else "collectibles",
                "difficulty": difficulty(rank, cat), "status": "approved",
                "source": {"name": f"Wikipedia – {list_name}", "url": src["url"], "retrieved": TODAY,
                           "license": "CC BY-SA 4.0 (Wikipedia text)", "version": f"revision {src['revision']}", "note": note},
                "addedAt": "2026-12-16" if leg else NEW_ADDED, "review": {"by": "admin", "at": TODAY, "note": "transcribed by scripts/content/wiki_lists.py from the cited revision; image licence read from the file page"},
                "title": title, "lot": lot_line({**r, "maker": maker}), "house": r["house"], "saleDate": r["saleDate"],
                **({"location": r["location"]} if r.get("location") else {}),
                "currency": r["currency"], "priceKind": kind, "value": r["value"],
                "explain": f"Sold at {r['house']}" + (f" {r['location'].split(',')[0]}" if r.get("location") else "") + f" in {r['saleDate'][:4]}.",
                **({"image": image} if image else {}),
                "tags": [cat] + ([maker] if maker else []),
            })
    print(f"auctions: {len(out)} lots, " + ", ".join(f"{c} {len(l)}" for c, l in by_cat.items()) + f"; {sum(1 for o in out if o.get('image'))} with images", file=sys.stderr)
    return out


ITEM_IMAGES = os.path.join(CUR, "item-images.src.json")
_found = json.load(open(ITEM_IMAGES)).get("lots", {}) if os.path.exists(ITEM_IMAGES) else {}
# Artworks, photographs and sculptures may still be in copyright: for them only a
# public-domain file counts. Cars, watches, coins and cards show the model or type,
# so a freely licensed (CC) Commons photo is fine and is labelled as a reference.
ART = {"painting", "sculpture", "photograph"}


CAT_WORDS = {"watch": {"watch", "pocket", "chronograph", "wristwatch", "daytona", "calatrava", "speedmaster", "tourbillon", "patek", "rolex", "multichron"},
             "coin": {"coin", "dollar", "eagle", "doubloon", "cent", "dime", "obv", "rev", "tael", "penny", "drachm", "tetradrachm", "aureus", "dinar", "nickel", "ruble"},
             "sports card": {"card", "t206", "topps", "bowman", "goudey"}}


def _words(s):
    return {w for w in re.sub(r"[^a-z0-9]+", " ", s.lower()).split() if len(w) > 2 and not w.isdigit()}


_SUBJECT = os.path.join(ROOT, "src", "content", "data", "subject-images.json")
_subject = json.load(open(_SUBJECT)) if os.path.exists(_SUBJECT) else {}


def found_image(iid, cat, title=""):
    """The free reference photo below if it fits, else the picture from the lot's own
    Wikipedia article (subject_images.py; the site is private, any licence)."""
    img = _found_free(iid, cat, title)
    rec = _subject.get(iid)
    if img or not rec:
        return img
    keep = ("src", "width", "height", "alt", "credit", "license", "sourceUrl")
    return {**{k: rec[k] for k in keep if rec.get(k) is not None}, "alt": title, "kind": "object"}


def _found_free(iid, cat, title=""):
    """A found photo is used only if its file name plainly shows the lot's model or
    kind of object; portraits, materials and buildings linked from a row are dropped."""
    rec = _found.get(iid)
    if not rec:
        return None
    if cat in ART and rec["license"] != "Public domain":
        return None
    fname = _words(urllib.parse.unquote(rec["sourceUrl"].rsplit("File:", 1)[-1]))
    if cat in CAT_WORDS:
        # watches, coins and cards: the file must name the kind of object (titles hold
        # owners' names and metals, which match portraits and mineral photos)
        if not any(w in fname or any(f.startswith(w) for f in fname) for w in CAT_WORDS[cat]):
            return None
        # …and share a name with the lot (model, player, coin type), not just the category
        tw = _words(title) - {"gold", "white", "pink", "yellow", "rose", "platinum", "ref", "watch", "card", "chrome"}
        if not any(f.startswith(w) for f in fname for w in tw):
            return None
    elif not fname & (_words(title) - {"ferrari", "the", "spider", "spyder", "special", "sport", "competizione", "berlinetta"}):
        return None
    keep = ("src", "width", "height", "alt", "credit", "license", "sourceUrl")
    return {**{k: rec[k] for k in keep}, "kind": "reference"}


def prices():
    p = os.path.join(CUR, "prices.src.json")
    return json.load(open(p)) if os.path.exists(p) else []


def main():
    items = auctions() + prices()
    json.dump(items, open(OUT, "w"), ensure_ascii=False, indent=1)
    print(f"curated {len(items)} items, {sum(1 for i in items if i.get('image'))} with images", file=sys.stderr)


if __name__ == "__main__":
    main()
