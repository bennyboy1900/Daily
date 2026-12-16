#!/usr/bin/env python3
"""Transcribes auction results from pinned Wikipedia list articles into
scripts/content/curated/auctions.src.json, and checks the licence of every image
the lists show into scripts/content/curated/images.src.json.

Nothing is estimated or generated: every price, date, house and title is copied
from the cited table row; rows without an auction house, an exact price or at least
a month of sale are skipped. Private sales are skipped.

Images: a list's own image for a row is kept only when the file's description page
(Wikimedia Commons, read through en.wikipedia.org) carries a public-domain licence
template. Fair-use uploads and CC images are never used.

The article HTML is cached under .content-cache/html so reruns are reproducible.
Run: python3 scripts/content/wiki_lists.py   (then scripts/content/curate.py)
"""
import html as htmllib, json, os, re, sys, time, urllib.parse, urllib.request
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CUR = os.path.join(ROOT, "scripts", "content", "curated")
CACHE = os.path.join(ROOT, ".content-cache", "html")
UA = {"User-Agent": "knack-content-builder/1.0 (daily game hub; content curation script)"}
TODAY = "2026-12-16"
WIKI = "https://en.wikipedia.org/wiki/"


def fetch(page):
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, urllib.parse.quote(page, safe="") + ".html")
    if os.path.exists(path):
        return open(path, encoding="utf-8").read()
    url = WIKI + urllib.parse.quote(page, safe="/:(),'!")
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                body = r.read().decode("utf-8")
            open(path, "w", encoding="utf-8").write(body)
            time.sleep(1.5)
            return body
        except Exception as e:  # noqa: BLE001
            print(f"  fetch {page}: {e}", file=sys.stderr)
            time.sleep(10 * (attempt + 1))
    return None


def revision(body):
    m = re.search(r'"wgRevisionId":(\d+)', body) or re.search(r'oldid=(\d+)', body)
    return int(m.group(1)) if m else None


FILE_RE = re.compile(r'href="(?:https://en\.wikipedia\.org/wiki/|\./)File:([^"#?]+)"')


def cell(raw):
    img = FILE_RE.search(raw)
    t = re.sub(r"<style.*?</style>|<sup.*?</sup>", "", raw, flags=re.S)
    t = re.sub(r"<br\s*/?>", " ", t)
    t = htmllib.unescape(re.sub(r"<[^>]+>", "", t))
    t = re.sub(r"\S*\"\}\]\]\}'>", "", t)  # tooltip JSON that leaks out of data attributes
    t = re.sub(r"\s+", " ", t).strip()
    t = re.sub(r"\s*\[[a-z]{2}\]$", "", t)  # interlanguage marker such as "[de]"
    return {"t": t, "img": urllib.parse.unquote(img.group(1)) if img else None}


def table(body, index):
    """Returns the rows of the index-th wikitable with rowspans expanded."""
    t = re.findall(r'<table class="wikitable[^"]*".*?</table>', body, re.S)[index]
    rows, carry = [], {}
    for tr in re.findall(r"<tr.*?</tr>", t, re.S):
        cells = re.findall(r"<t([dh])([^>]*)>(.*?)(?=<t[dh][ >]|</tr>)", tr, re.S)
        row, col, it = [], 0, iter(cells)
        pending = list(cells)
        while pending or col in carry:
            if col in carry:
                c, left = carry[col]
                row.append(c)
                if left <= 1:
                    del carry[col]
                else:
                    carry[col] = (c, left - 1)
                col += 1
                continue
            kind, attrs, raw = pending.pop(0)
            c = cell(raw)
            c["th"] = kind == "h"
            rs = re.search(r'rowspan="?(\d+)', attrs)
            cs = re.search(r'colspan="?(\d+)', attrs)
            for _ in range(int(cs.group(1)) if cs else 1):
                row.append(c)
                if rs and int(rs.group(1)) > 1:
                    carry[col] = (c, int(rs.group(1)) - 1)
                col += 1
        rows.append(row)
    return rows


MONTHS = {m: i + 1 for i, m in enumerate(["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"])}


def parse_date(s, mdy_numeric=False):
    s = s.strip().rstrip(".")
    m = re.search(r"([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})", s)
    if m and m.group(1).lower() in MONTHS:
        return date(int(m.group(3)), MONTHS[m.group(1).lower()], int(m.group(2))).isoformat()
    m = re.search(r"(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})", s)
    if m and m.group(2).lower() in MONTHS:
        return date(int(m.group(3)), MONTHS[m.group(2).lower()], int(m.group(1))).isoformat()
    m = re.search(r"(\d{1,2})/(\d{1,2})/(\d{4})", s)
    if m and mdy_numeric:
        # The watch list mixes m/d/Y and d/m/Y. Keep only dates that read one way.
        a, b, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
        if a > 12 >= b:
            return date(y, b, a).isoformat()
        if b > 12 >= a or a == b:
            return date(y, a, b).isoformat()
        return None
    m = re.search(r"([A-Za-z]+)\s+(\d{4})", s)
    if m and m.group(1).lower() in MONTHS:
        # Month known, day not: the game only shows month and year.
        return f"{m.group(2)}-{MONTHS[m.group(1).lower()]:02d}"
    return None


def num(s):
    m = re.search(r"(\d[\d,]*(?:\.\d+)?)", s)
    return float(m.group(1).replace(",", "")) if m else None


def norm_house(s):
    s = s.replace("’", "'").replace(" ,", ",").strip().rstrip(".")
    return s


CITIES = ["New York", "London", "Paris", "Geneva", "Hong Kong", "Beijing", "Monaco", "Zurich", "Dallas", "Las Vegas", "Shanghai", "Milan"]


def split_house(s):
    s = norm_house(s)
    if "," in s:
        h, loc = s.split(",", 1)
        return h.strip(), loc.strip()
    for c in CITIES:
        if s.endswith(" " + c):
            return s[: -len(c) - 1].strip(), c
    return s, None


def private(h):
    return not h or "private" in h.lower() or h.lower() in {"—", "-", "n/a"}


def paintings(body):
    rows = table(body, 0)[1:]
    out = []
    for r in rows:
        if len(r) < 11:
            continue
        house, loc = split_house(r[10]["t"])
        if private(house):
            continue
        orig = r[1]["t"]
        usd = num(orig)
        gbp = re.search(r"£\s*([\d.]+)", orig)
        d = parse_date(r[6]["t"])
        if not usd or not d:
            continue
        out.append({
            "category": "painting", "title": r[2]["t"], "maker": re.sub(r"\(.*", "", r[4]["t"]).strip(), "made": r[5]["t"],
            "house": house, "location": loc, "saleDate": d,
            "currency": "GBP" if gbp else "USD", "value": round(float(gbp.group(1)) * 1e6) if gbp else round(usd * 1e6),
            "usd": round(usd * 1e6), "converted": bool(re.search(r"[¥F€]", orig)) and not gbp, "image": r[3]["img"],
        })
    return out


def sculptures(body):
    out = []
    for r in table(body, 0)[1:]:
        if len(r) < 10:
            continue
        house, loc = split_house(r[9]["t"])
        usd, d = num(r[1]["t"]), parse_date(r[6]["t"])
        if private(house) or not usd or not d:
            continue
        out.append({"category": "sculpture", "title": r[2]["t"], "maker": r[4]["t"], "made": r[5]["t"], "house": house, "location": loc,
                    "saleDate": d, "currency": "USD", "value": round(usd * 1e6), "usd": round(usd * 1e6), "image": r[3]["img"]})
    return out


def photographs(body):
    out = []
    for r in table(body, 0)[1:]:
        if len(r) < 6:
            continue
        house, loc = split_house(r[5]["t"])
        usd, d = num(r[3]["t"]), parse_date(r[4]["t"])
        if private(house) or not usd or not d or "$" not in r[3]["t"]:
            continue
        m = re.match(r"(.*?)\s*\((\d{4}[^)]*)\)\s*$", r[2]["t"])
        title, made = (m.group(1), m.group(2)) if m else (r[2]["t"], "")
        out.append({"category": "photograph", "title": title, "maker": r[1]["t"], "made": made, "house": house, "location": loc,
                    "saleDate": d, "currency": "USD", "value": round(usd), "usd": round(usd), "priceKind": "premium"})
    return out


def cars(body):
    out = []
    for r in table(body, 1)[1:]:
        if len(r) < 8 or r[0]["th"]:
            continue
        house = norm_house(r[4]["t"])
        usd, d = num(r[6]["t"]), parse_date(r[0]["t"])
        if private(house) or not usd or not d or "US$" not in r[6]["t"]:
            continue
        loc = re.sub(r"\s*,\s*", ", ", r[5]["t"]).strip()
        out.append({"category": "car", "title": f"{r[1]['t']} {r[2]['t']}".strip(), "maker": "", "made": r[1]["t"], "serial": r[3]["t"],
                    "house": house, "location": loc, "saleDate": d, "currency": "USD", "value": round(usd), "usd": round(usd), "priceKind": "premium"})
    return out


def watches(body):
    out = []
    for r in table(body, 3)[2:]:
        if len(r) < 10:
            continue
        house = norm_house(r[9]["t"])
        usd, d = num(r[5]["t"]), parse_date(r[7]["t"], mdy_numeric=True)
        if private(house) or not usd or not d:
            continue
        out.append({"category": "watch", "title": r[2]["t"] if r[2]["t"].startswith(r[1]["t"]) else f"{r[1]['t']} {r[2]['t']}".strip(), "maker": r[1]["t"], "made": r[3]["t"], "style": r[4]["t"],
                    "house": house, "location": r[8]["t"] or None, "saleDate": d, "currency": "USD", "value": round(usd * 1e6), "usd": round(usd * 1e6),
                    "priceKind": "premium"})
    return out


def coins(body):
    out = []
    for r in table(body, 0)[1:]:
        if len(r) < 8:
            continue
        house = norm_house(r[6]["t"])
        usd, d = num(r[0]["t"]), parse_date(r[7]["t"])
        if private(house) or not usd or not d or "$" not in r[0]["t"]:
            continue
        t = r[2]["t"]
        title = t if re.match(r"^\d{3,4}", t) else f"{r[1]['t']} {t}".strip()
        out.append({"category": "coin", "title": title, "maker": r[4]["t"], "made": r[1]["t"], "grade": r[3]["t"],
                    "house": house, "location": None, "saleDate": d, "currency": "USD", "value": round(usd), "usd": round(usd)})
    return out


def cards(body):
    out = []
    for r in table(body, 0)[1:]:
        if len(r) < 10:
            continue
        house, loc = split_house(r[9]["t"])
        usd, d = num(r[1]["t"]), parse_date(r[8]["t"])
        if private(house) or len(house) > 40 or not usd or not d or "$" not in r[1]["t"]:
            continue
        grade = re.sub(r'^.*?>', "", r[6]["t"]) if '>' in r[6]["t"] else r[6]["t"]
        out.append({"category": "sports card", "title": f"{r[3]['t']} {r[4]['t']} {r[2]['t']}".strip(), "maker": r[2]["t"], "made": r[3]["t"],
                    "grade": grade, "house": house, "location": loc, "saleDate": d, "currency": "USD", "value": round(usd), "usd": round(usd),
                    "image": r[7]["img"]})
    return out


LISTS = [
    ("List_of_most_expensive_paintings", paintings),
    ("List_of_most_expensive_sculptures", sculptures),
    ("List_of_most_expensive_photographs", photographs),
    ("List_of_most_expensive_cars_sold_at_auction", cars),
    ("List_of_most_expensive_watches_sold_at_auction", watches),
    ("List_of_most_expensive_coins", coins),
    ("List_of_most_expensive_sports_cards", cards),
]


def file_license(name):
    """Reads a file description page; returns licence facts or None."""
    body = fetch("File:" + name)
    if not body:
        return None
    shorts = [htmllib.unescape(x).strip() for x in re.findall(r'class="licensetpl_short"[^>]*>([^<]*)<', body)]
    nonfree = bool(re.search(r"non-free|fair use|Non-free", body[:400000]))
    thumbs = re.findall(r'(?:https:)?//(?:upload|thumb)\.wikimedia\.org/wikipedia/commons/thumb/[^"\s?]+', body)
    original = re.search(r'href="((?:https:)?//upload\.wikimedia\.org/wikipedia/commons/([0-9a-f]/[0-9a-f]{2})/([^"?]+))[?"]', body)
    author = re.search(r'id="fileinfotpl_aut"[^>]*>.*?</td>\s*<td[^>]*>(.*?)</td>', body, re.S)
    desc = re.search(r'id="fileinfotpl_desc"[^>]*>.*?</td>\s*<td[^>]*>(.*?)</td>', body, re.S)
    clean = lambda s: re.sub(r"\s+", " ", htmllib.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"<style.*?</style>", "", s, flags=re.S)))).strip()
    full = body[body.find('class="fullImageLink"'):] if 'class="fullImageLink"' in body else body
    w = re.search(r'data-file-width="(\d+)"', full)
    h = re.search(r'data-file-height="(\d+)"', full)
    commons = "commons.wikimedia.org/wiki/File:" in body or "wikipedia/commons/" in body
    pd = commons and not nonfree and any(s.lower().startswith(("public domain", "pd")) for s in shorts) and not any(s.lower().startswith("cc") for s in shorts)
    return {
        "file": name, "licenses": sorted(set(shorts)), "commons": commons, "nonfree": nonfree, "publicDomain": pd,
        "original": ("https://upload.wikimedia.org/wikipedia/commons/" + original.group(2) + "/" + original.group(3)) if original else None,
        # Wikimedia serves thumbnails only at standard widths; 960 px is one of them.
        "thumb960": ("https://upload.wikimedia.org/wikipedia/commons/thumb/" + original.group(2) + "/" + original.group(3) + "/960px-" + original.group(3)) if original else None,
        "width": int(w.group(1)) if w else None, "height": int(h.group(1)) if h else None,
        "author": clean(author.group(1))[:160] if author else None, "description": clean(desc.group(1))[:300] if desc else None,
        "page": "https://commons.wikimedia.org/wiki/File:" + urllib.parse.quote(name.replace(" ", "_")),
        "checked": TODAY,
    }


def main():
    out = []
    for page, fn in LISTS:
        body = fetch(page)
        if not body:
            print(f"skip {page}: unavailable", file=sys.stderr)
            continue
        rows = fn(body)
        rev = revision(body)
        for r in rows:
            r["source"] = {"page": page, "url": WIKI + page, "revision": rev}
        print(f"{page}: {len(rows)} auction rows (rev {rev})", file=sys.stderr)
        out += rows
    json.dump(out, open(os.path.join(CUR, "auctions.src.json"), "w"), ensure_ascii=False, indent=1)

    imgs_path = os.path.join(CUR, "images.src.json")
    imgs = json.load(open(imgs_path)) if os.path.exists(imgs_path) else {}
    for r in out:
        f = r.get("image")
        if f and (f not in imgs or not imgs[f].get("original")):
            info = file_license(f)
            if info:
                imgs[f] = info
                print(f"  {'PD ' if info['publicDomain'] else '-- '} {f[:70]} {info['licenses']}", file=sys.stderr)
    json.dump(imgs, open(imgs_path, "w"), ensure_ascii=False, indent=1)
    print(f"{len(out)} rows, {sum(1 for v in imgs.values() if v['publicDomain'])} public-domain images", file=sys.stderr)


if __name__ == "__main__":
    main()
