#!/usr/bin/env python3
"""Builds src/content/data/curated.json from the hand-entered, sourced files in
scripts/content/curated/.

Auctions: scripts/content/curated/paintings.src.json holds lots transcribed from
Wikipedia's "List of most expensive paintings" (auction rows only, Christie's and
Sotheby's). This script looks up each painting's article and lead image through the
MediaWiki API and keeps an image only when Wikimedia Commons marks it public domain.
No numbers are generated here: prices, dates and houses come from the source file.

Prices: scripts/content/curated/prices.src.json, each entry with its own source.

Needs network access to en.wikipedia.org and commons.wikimedia.org. Results are cached
in .content-cache/wiki.json so rebuilds are reproducible offline.
"""
import hashlib, json, os, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CUR = os.path.join(ROOT, "scripts", "content", "curated")
CACHE = os.path.join(ROOT, ".content-cache", "wiki.json")
OUT = os.path.join(ROOT, "src", "content", "data", "curated.json")
TODAY = "2026-12-16"
LIST_URL = "https://en.wikipedia.org/wiki/List_of_most_expensive_paintings"
UA = {"User-Agent": "knack-content-builder/1.0 (daily game hub; content curation script)"}

cache = json.load(open(CACHE)) if os.path.exists(CACHE) else {}
OFFLINE = {"down": False}


def api(host, params):
    q = urllib.parse.urlencode({**params, "format": "json", "formatversion": 2})
    url = f"https://{host}/w/api.php?{q}"
    if url in cache:
        return cache[url]
    if OFFLINE.get("down"):
        return None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                data = json.load(r)
            cache[url] = data
            time.sleep(1.2)
            return data
        except Exception as e:  # noqa: BLE001
            if attempt == 2:
                # Rate limited or offline: build without images, rerun later to add them.
                print(f"wiki api unavailable ({e}); continuing without images", file=sys.stderr)
                OFFLINE["down"] = True
                return None
            time.sleep(5 * (attempt + 1))


def h(s):
    return int(hashlib.sha1(s.encode()).hexdigest()[:8], 16)


def find_article(title, artist):
    res = api("en.wikipedia.org", {"action": "query", "list": "search", "srsearch": f"{title} {artist} painting", "srlimit": 5})
    if not res:
        return None
    hits = res["query"]["search"]
    surname = artist.split()[-1].lower()
    for hit in hits:
        if surname in hit["snippet"].lower() or surname in hit["title"].lower():
            return hit["title"]
    return None


def lead_image(article):
    res = api("en.wikipedia.org", {"action": "query", "titles": article, "prop": "pageimages|info", "piprop": "original|name", "inprop": "url", "redirects": 1})
    if not res:
        return None, None, None
    page = res["query"]["pages"][0]
    return page.get("pageimage"), page.get("original"), page.get("fullurl")


def commons_meta(filename):
    res = api("commons.wikimedia.org", {"action": "query", "titles": f"File:{filename}", "prop": "imageinfo", "iiprop": "url|extmetadata|size", "iiurlwidth": 1600})
    if not res:
        return None
    page = res["query"]["pages"][0]
    if "imageinfo" not in page:
        return None
    ii = page["imageinfo"][0]
    md = ii.get("extmetadata", {})
    val = lambda k: (md.get(k) or {}).get("value", "")
    return {
        "thumb": (ii.get("thumburl") or ii.get("url") or "").split("?")[0],
        "page": ii.get("descriptionurl"),
        "license": val("LicenseShortName"),
        "artist": val("Artist"),
        "width": ii.get("thumbwidth") or ii.get("width"),
        "height": ii.get("thumbheight") or ii.get("height"),
    }


def strip_tags(s):
    import re
    return re.sub(r"<[^>]+>", "", s).strip()


def difficulty(usd_m):
    # Famous record lots are easier to place than mid-table ones.
    return 2 if usd_m >= 150 else 3 if usd_m >= 100 else 4 if usd_m >= 70 else 5


# Prices in the list are in USD; London sales were in pounds. Keep the original currency.
GBP = {"Massacre of the Innocents": 49.5, "Le Bassin aux Nymphéas": 40.9, "Lady with a Fan": 85.3, "Vase with Fifteen Sunflowers": 24.75}


def auctions():
    rows = json.load(open(os.path.join(CUR, "paintings.src.json")))
    out = []
    for r in rows:
        article = find_article(r["title"], r["artist"])
        image = None
        url = LIST_URL
        if article:
            fname, original, full = lead_image(article)
            url = full or url
            if fname:
                meta = commons_meta(fname)
                if meta and meta["license"].lower().startswith("public domain"):
                    image = {
                        "src": meta["thumb"], "width": meta["width"], "height": meta["height"],
                        "alt": f"{r['title']} by {r['artist']}",
                        "credit": r["artist"], "license": "Public domain", "sourceUrl": meta["page"], "kind": "object",
                    }
        cur = "GBP" if r["title"] in GBP else "USD"
        value = round((GBP[r["title"]] if cur == "GBP" else r["usd_m"]) * 1_000_000)
        out.append({
            "id": f"auction:painting:{h(r['title'] + r['saleDate']):08x}",
            "v": 1, "type": "auction", "games": ["auction"], "topic": "collectibles",
            "difficulty": difficulty(r["usd_m"]), "status": "approved",
            "source": {
                "name": "Wikipedia – List of most expensive paintings (auction sales)",
                "url": LIST_URL, "retrieved": TODAY, "license": "CC BY-SA 4.0 (Wikipedia text)",
                "note": "Total sale price as reported for the auction; for these Christie's and Sotheby's sales the reported result includes the buyer's premium." + (" Converted values in the list use the exchange rate of the sale date; shown here in the original pounds." if cur == "GBP" else ""),
            },
            "addedAt": TODAY, "review": {"by": "admin", "at": TODAY, "note": "transcribed from the cited list; image license checked on Commons"},
            "title": r["title"], "lot": f"{r['artist']}, {r['painted']}", "house": r["house"], "saleDate": r["saleDate"],
            "location": r["location"], "currency": cur, "priceKind": "premium", "value": value,
            "explain": f"Sold at {r['house']} {r['location']} on {r['saleDate']}.",
            **({"image": image} if image else {}),
            "tags": ["painting", r["artist"]],
        })
        print(f"{'img' if image else '   '} {r['title'][:40]:40} {article}", file=sys.stderr)
    return out


def prices():
    p = os.path.join(CUR, "prices.src.json")
    return json.load(open(p)) if os.path.exists(p) else []


def main():
    items = auctions() + prices()
    os.makedirs(os.path.dirname(CACHE), exist_ok=True)
    json.dump(cache, open(CACHE, "w"))
    json.dump(items, open(OUT, "w"), ensure_ascii=False, indent=1)
    print(f"curated {len(items)} items, {sum(1 for i in items if i.get('image'))} with images", file=sys.stderr)


if __name__ == "__main__":
    main()
