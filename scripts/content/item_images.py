#!/usr/bin/env python3
"""Finds a freely licensed Wikimedia Commons photo for every price question.

* Auction lots without an image: the lot's row in the pinned Wikipedia list links
  the object or its model (e.g. "Ferrari 250 GTO", "1933 double eagle"). The lead
  image of that article is used when its Commons file page carries a free licence
  (public domain, CC0, CC BY, CC BY-SA). Such photos show the same model or type,
  not necessarily the very lot that was sold, so they are stored as
  kind "reference" and labelled "reference photo" in the game.
* Everyday price series (Big Mac, gasoline, gold, film budgets): one photo per
  series, stored as kind "illustration" and labelled "symbol image".

Nothing here claims more than the file page says: licence, author and file page
URL are stored with each image. Non-free files (fair use, PD-US-only, files that
only live on en.wikipedia.org) are skipped.

Writes scripts/content/curated/item-images.src.json; curate.py and build.py read it.
Run: python3 scripts/content/item_images.py
"""
import html as htmllib
import json, os, re, sys, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wiki_lists import FILE_RE, fetch, file_license  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
CUR = os.path.join(HERE, "curated")
OUT = os.path.join(CUR, "item-images.src.json")

LISTS = {
    "painting": "List_of_most_expensive_paintings",
    "sculpture": "List_of_most_expensive_sculptures",
    "photograph": "List_of_most_expensive_photographs",
    "car": "List_of_most_expensive_cars_sold_at_auction",
    "watch": "List_of_most_expensive_watches_sold_at_auction",
    "coin": "List_of_most_expensive_coins",
    "sports card": "List_of_most_expensive_sports_cards",
}

# One photo per everyday price series: candidate articles, best first.
SERIES = {
    "bigmac": ["Big Mac", "McDonald's"],
    "gasoline": ["Fuel dispenser", "Filling station", "Gasoline"],
    "gold": ["Gold bar", "Bullion", "Gold as an investment"],
    "movie": ["Movie theater", "Clapperboard", "Film studio", "Movie camera"],
}

FREE = re.compile(r"^(public domain|pd\b|pdm|cc0|cc[- ]by(-sa)?[- ]\d|cc[- ]by(-sa)?$|gfdl|attribution)", re.I)
SKIP = re.compile(r"(icon|logo|symbol|flag_of|map_of|locator|commons-logo|wiki|question_book|edit-clear|padlock|ambox|signature|portrait|_map|map_|gradient|\.svg$)", re.I)
NOT_OBJECT = re.compile(r"^(Christie|Sotheby|Bonhams|Phillips|RM_Sotheby|Gooding|Heritage_Auctions|Stack|Goldberg|Antiquorum|Monaco_Legend|PWCC|Goldin|SCP_Auctions|Robert_Edward|Mecum|Artcurial|United_States_dollar|Pound_sterling|Euro|Swiss_franc|Hong_Kong_dollar|Renminbi|Japanese_yen|Inflation|Template|Help|Wikipedia|Special|Category|Portal)", re.I)


def norm(s):
    return re.sub(r"[^a-z0-9 ]+", " ", s.lower())


def tokens(s):
    return {t for t in norm(s).split() if len(t) > 1 and not t.isdigit()}


def rows_of(body):
    return re.findall(r"<tr.*?</tr>", body, re.S)


def text_of(raw):
    t = re.sub(r"<style.*?</style>|<sup.*?</sup>", "", raw, flags=re.S)
    return re.sub(r"\s+", " ", htmllib.unescape(re.sub(r"<[^>]+>", " ", t))).strip()


LINK_RE = re.compile(r'<a rel="mw:WikiLink" href="https://en\.wikipedia\.org/wiki/([^"#?]+)" title="([^"]+)"[^>]*>(.*?)</a>', re.S)


def article_for(lot, body):
    """The article the lot's own row links for the object or its model."""
    title = lot["title"]
    core = re.sub(r"^\d{4}\s+", "", title)
    want = tokens(core)
    if not want:
        return None
    best, best_score = None, 0.0
    for tr in rows_of(body):
        txt = text_of(tr)
        if norm(core)[:40].strip() not in norm(txt):
            continue
        for href, ttl, anchor in LINK_RE.findall(tr):
            if NOT_OBJECT.match(href) or href.startswith("File:"):
                continue
            have = tokens(ttl) | tokens(text_of(anchor))
            score = len(want & have) / max(1, len(tokens(ttl)))
            maker = lot.get("tags", [None, None])[1] if len(lot.get("tags", [])) > 1 else None
            if maker and norm(ttl).strip() == norm(maker).strip():
                continue  # the artist, not the work
            if score > best_score:
                best, best_score = urllib.parse.unquote(href).replace("_", " "), score
        if best:
            break
    return best if best_score >= 0.5 else None


def lead_free_image(page, used=()):
    body = fetch(page)
    if not body:
        return None
    seen = []
    for m in FILE_RE.finditer(body):
        name = urllib.parse.unquote(m.group(1))
        if SKIP.search(name) or name in seen or name in used:
            continue
        seen.append(name)
        if len(seen) > 3:
            break
        if not re.search(r"\.(jpe?g|png|tiff?)$", name, re.I):
            continue
        lic = file_license(name)
        if not lic or not lic["commons"] or lic["nonfree"] or not lic["original"]:
            continue
        shorts = [s for s in lic["licenses"] if s]
        if not shorts or not all(FREE.match(s) for s in shorts if not s.lower().startswith(("pd-us", "pd us"))):
            continue
        if any(s.lower().startswith(("pd-us", "pd us")) for s in shorts) and not lic["publicDomain"]:
            continue
        if (lic["width"] or 0) < 500:
            continue
        return page, lic
    return None


def image_record(page, lic, kind, alt):
    shorts = [s for s in lic["licenses"] if s]
    pd = lic["publicDomain"] or any(s.lower().startswith(("public domain", "pdm", "cc0")) for s in shorts)
    license = "Public domain" if pd else next((s for s in shorts if s.lower().startswith("cc")), shorts[0])
    big = (lic["width"] or 0) > 960
    return {
        "src": lic["thumb960"] if big else lic["original"],
        "width": 960 if big else lic["width"],
        "height": round(960 * lic["height"] / lic["width"]) if big and lic["height"] else lic["height"],
        "alt": alt[:140],
        "credit": re.sub(r"^(.+?) \1$", r"\1", lic["author"] or "Wikimedia Commons")[:120],
        "license": license,
        "sourceUrl": lic["page"],
        "kind": kind,
        "article": page,
        "checked": lic["checked"],
    }


def main():
    out = json.load(open(OUT)) if os.path.exists(OUT) else {"lots": {}, "series": {}}
    for key, pages in SERIES.items():
        if key in out["series"]:
            continue
        for p in pages:
            got = lead_free_image(p)
            if got:
                out["series"][key] = image_record(got[0], got[1], "illustration", got[1]["description"] or p)
                print(f"series {key:9s} {p}: {got[1]['file']} {got[1]['licenses']}", file=sys.stderr)
                break
        else:
            print(f"series {key:9s} – none", file=sys.stderr)
        json.dump(out, open(OUT, "w"), ensure_ascii=False, indent=1)

    items = json.load(open(os.path.join(ROOT, "src", "content", "data", "curated.json")))
    lots = [i for i in items if i["type"] == "auction" and not i.get("image")]
    bodies = {}
    for n, lot in enumerate(lots):
        if lot["id"] in out["lots"]:
            continue
        cat = lot["tags"][0]
        if cat not in bodies:
            bodies[cat] = fetch(LISTS[cat]) or ""
        page = article_for(lot, bodies[cat])
        rec = None
        if page:
            got = lead_free_image(page)
            if got:
                rec = image_record(got[0], got[1], "reference", f"{lot['title']} (same model or type, not necessarily this lot)")
        out["lots"][lot["id"]] = rec
        print(f"[{n + 1}/{len(lots)}] {cat:11s} {lot['title'][:50]:50s} → {page or '-'} {'✓ ' + rec['license'] if rec else ''}", file=sys.stderr)
        if n % 10 == 0:
            json.dump(out, open(OUT, "w"), ensure_ascii=False, indent=1)
    json.dump(out, open(OUT, "w"), ensure_ascii=False, indent=1)
    print(f"{sum(1 for v in out['lots'].values() if v)} lots and {len(out['series'])} series with images → {OUT}", file=sys.stderr)


if __name__ == "__main__":
    main()
