#!/usr/bin/env python3
"""A fitting picture for every question about a named subject.

Films (release year, budget), songs, Eurovision winners, Nobel laureates,
astronauts, Tour de France winners, programming languages, peaks, volcanoes and
auction lots: the subject's own Wikipedia article is looked up (with the usual
disambiguations such as "Title (2016 film)" or "Song (Artist song)") and the first
image of its infobox is used: the film poster, the single cover, the portrait,
the mountain. The site is private (Ben, 2026-12-16), so non-free files such as
posters are used too; every picture is still credited on the sources page.

An article only counts when it plainly is the subject: a film page must mention
the release year, a song page the artist, a person page must not be a
disambiguation page. Nothing is guessed when no article fits.

Writes src/content/data/subject-images.json: content id → picture.
Run: python3 scripts/content/subject_images.py   (resumable; pages are cached)
"""
import html as htmllib
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json, re, time, urllib.error, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA = os.path.join(ROOT, "src", "content", "data")
OUT = os.path.join(DATA, "subject-images.json")
CACHE = os.path.join(ROOT, ".content-cache", "html")
MISS = os.path.join(ROOT, ".content-cache", "missing-pages.json")
UA = {"User-Agent": "knack-content-builder/1.0 (daily game hub; content curation script)"}
WIKI = "https://en.wikipedia.org/wiki/"

_missing = set(json.load(open(MISS))) if os.path.exists(MISS) else set()


def fetch(page):
    """Article HTML, cached; None for pages that do not exist (remembered)."""
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, urllib.parse.quote(page, safe="") + ".html")
    if os.path.exists(path):
        return open(path, encoding="utf-8").read()
    if page in _missing:
        return None
    url = WIKI + urllib.parse.quote(page.replace(" ", "_"), safe="/:(),'!")
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                body = r.read().decode("utf-8")
            open(path, "w", encoding="utf-8").write(body)
            time.sleep(0.6)
            return body
        except urllib.error.HTTPError as e:
            if e.code == 404:
                _missing.add(page)
                json.dump(sorted(_missing), open(MISS, "w"))
                time.sleep(0.3)
                return None
            print(f"  {page}: HTTP {e.code}", file=sys.stderr)
            time.sleep(15 * (attempt + 1))
        except Exception as e:  # noqa: BLE001
            print(f"  {page}: {e}", file=sys.stderr)
            if "Tunnel connection failed" in str(e):
                # "E.T.: …" reads as an interwiki link to another wiki: not an article here.
                _missing.add(page)
                return None
            time.sleep(10 * (attempt + 1))
    return None


def text(raw):
    t = re.sub(r"<style.*?</style>|<sup.*?</sup>|<script.*?</script>", " ", raw, flags=re.S)
    return re.sub(r"\s+", " ", htmllib.unescape(re.sub(r"<[^>]+>", " ", t))).strip()


SKIP_FILE = re.compile(r"(Flag_of|_flag|Coat_of_arms|Emblem_of|locator|_map|Map_of|Location|Wikidata|Commons-logo|Edit-clear|Question_book|Ambox|Symbol_|Increase|Decrease|Steady|signature|Signature|Gold_medal|Silver_medal|Bronze_medal|Nobel_prize_medal|Red_pog|Relief_map|OOjs|Padlock)", re.I)


def infobox_image(body):
    """First real picture in the article's infobox: src (≥ ~500 px when offered), file name."""
    i = body.find('class="infobox')
    if i < 0:
        return None
    end = body.find("</table>", i)
    box = body[i:end if end > 0 else i + 60000]
    for m in re.finditer(r"<img [^>]+>", box):
        tag = m.group(0)
        res = re.search(r'resource="[^"]*?File:([^"]+)"', tag)
        name = urllib.parse.unquote(htmllib.unescape(res.group(1))) if res else ""
        if not name or SKIP_FILE.search(name):
            continue
        w = int((re.search(r'data-file-width="(\d+)"', tag) or re.search(r'width="(\d+)"', tag)).group(1))
        if w < 120:
            continue
        src = re.search(r' src="([^"]+)"', tag).group(1)
        srcset = re.search(r'srcset="([^"]+)"', tag)
        if srcset:
            src = srcset.group(1).split(",")[-1].strip().split(" ")[0]
        src = htmllib.unescape(src).split("?")[0]
        if src.startswith("//"):
            src = "https:" + src
        src = src.replace("//thumb.wikimedia.org/", "//upload.wikimedia.org/")
        h = re.search(r'data-file-height="(\d+)"', tag)
        nonfree = "/wikipedia/en/" in src
        return {
            "src": src, "file": name, "width": w, "height": int(h.group(1)) if h else None,
            "license": "Non-free (fair use, via Wikipedia)" if nonfree else "Wikimedia Commons (see file page)",
            "sourceUrl": "https://en.wikipedia.org/wiki/File:" + urllib.parse.quote(name.replace(" ", "_")),
        }
    return None


def disambig(body):
    return 'id="disambigbox"' in body or '"Disambiguation pages"' in body or 'Category:Disambiguation_pages' in body


def lead(body, n=6000):
    i = body.find('class="infobox')
    return text(body[: (i + n) if i >= 0 else 120000][-n * 3:]) if body else ""


def try_pages(cands, check):
    for p in cands:
        b = fetch(p)
        if not b or disambig(b):
            continue
        if check(b):
            img = infobox_image(b)
            if img:
                return p, img
            return p, None  # right article, but it has no picture: stop here
    return None, None


QUOTE = re.compile(r"[“\"]([^”\"]+)[”\"]")


def clean_title(t):
    return re.sub(r"\s+", " ", t).strip()


def film(title, year):
    def ok(b):
        box = b[b.find('class="infobox'):][:30000] if 'class="infobox' in b else b[:30000]
        t = text(box)
        # US releases of foreign films often come a year after the premiere.
        return ("Directed by" in box or "Release date" in box) and (str(year) in t or str(year - 1) in t)
    alt = re.sub(r"^(Les|Le|La|Die|Der|Das|El) ", "The ", title)
    cands = [f"{title} ({year} film)", f"{title} (film)", title, f"{title} ({year} American film)", f"{title} ({year - 1} film)"]
    if alt != title:
        cands += [f"{alt} (film)", alt]
    return try_pages(cands, ok)


def song(title, artist):
    lead_artist = re.split(r"\s*,\s*|\s+(?:ft\.|feat\.|featuring|with|&|and|x)\s+", artist)[0].strip()
    def ok(b):
        box = text(b[b.find('class="infobox'):][:20000]) if 'class="infobox' in b else ""
        return ("Single by" in box or "Song by" in box or "song by" in box) and lead_artist.split(" ")[-1].lower() in box.lower()
    p, img = try_pages([f"{title} ({lead_artist} song)", f"{title} (song)", title], ok)
    if img:
        return p, img
    return person(lead_artist, ("singer", "musician", "band", "rapper", "group", "duo", "songwriter"))


def person(name, words=()):
    def ok(b):
        return bool(re.search(r'class="infobox[^"]*(biography|vcard|musical-artist)', b)) or 'class="infobox' in b
    cands = [name] + [f"{name} ({w})" for w in words]
    return try_pages(cands, ok)


def place(name, words):
    def ok(b):
        return 'class="infobox' in b
    return try_pages([name] + [f"{name} ({w})" for w in words], ok)


def lang(name):
    """A programming language's own article ("C" alone is the letter)."""
    def ok(b):
        box = text(b[b.find('class="infobox'):][:20000]) if 'class="infobox' in b else ""
        return "Paradigm" in box or "First appeared" in box or "Designed by" in box
    return try_pages([f"{name} (programming language)", name, f"{name} (software)"], ok)


def subjects():
    """(content id, kind, args) for every item about a named subject."""
    ev = json.load(open(os.path.join(DATA, "events.json")))
    pr = json.load(open(os.path.join(DATA, "prices.json")))
    out = []
    for i in ev:
        t, q, y = i["id"].split(":")[1], i["question"], i.get("year")
        qs = QUOTE.findall(q)
        if t in ("film", "pixar") and qs:
            out.append((i["id"], "film", (clean_title(qs[0]), y)))
        elif t == "no1" and qs:
            m = re.search(r"” by (.+?) first reach", q)
            if m:
                out.append((i["id"], "song", (clean_title(qs[0]), m.group(1))))
        elif t == "esc":
            m = re.search(r"did (.+?) win the Eurovision", q)
            if m:
                out.append((i["id"], "person", (m.group(1), ("singer", "band", "musician", "group"))))
        elif t == "nobel":
            m = re.search(r"did (.+?) receive the Nobel", q)
            if m:
                out.append((i["id"], "person", (m.group(1), ("scientist", "physicist", "chemist", "writer", "economist"))))
        elif t == "astronaut":
            m = re.search(r"did (.+?) first fly", q)
            if m:
                out.append((i["id"], "person", (m.group(1), ("astronaut", "cosmonaut"))))
        elif t == "tdf":
            m = re.search(r"did (.+?) win his", q)
            if m:
                out.append((i["id"], "person", (m.group(1), ("cyclist",))))
        elif t == "lang":
            m = re.search(r"programming language (.+?) first appear", q)
            if m:
                out.append((i["id"], "lang", (m.group(1),)))
        elif t == "ascent":
            m = re.search(r"was (.+?) \(", q)
            if m:
                out.append((i["id"], "place", (m.group(1), ("mountain",))))
    for i in pr:
        if i["id"].startswith("price:budget:"):
            m = re.match(r"“(.+)” \((\d{4})\)", i["title"])
            if m:
                out.append((i["id"], "film", (m.group(1), int(m.group(2)))))
    cur = json.load(open(os.path.join(DATA, "curated.json")))
    for i in cur:
        if i["type"] == "auction" and not i.get("image"):
            out.append((i["id"], "lot", (i["title"], i["tags"][0], i["tags"][1] if len(i["tags"]) > 1 else "")))
    return out


_lists = {}


def lot(title, cat, maker):
    """The article the lot's row in its Wikipedia list links (work, model, coin type),
    else an article named like the lot; its infobox or lead picture."""
    from item_images import LISTS, article_for  # noqa: E402
    if cat not in _lists:
        _lists[cat] = fetch(LISTS[cat]) or ""
    page = article_for({"title": title, "tags": [cat, maker]}, _lists[cat])
    cands = [page] if page else []
    core = re.sub(r"^\d{4}\s+", "", title)
    cands += [core, title] if cat in ("painting", "sculpture", "photograph") else [core]
    for p in cands:
        b = fetch(p)
        if not b or disambig(b):
            continue
        img = infobox_image(b) or lead_image(b)
        # A maker's or company's logo is no picture of the lot.
        if img and not re.search(r"logo|wordmark", img["file"], re.I):
            return p, img
    return None, None


def lead_image(body):
    """First figure of an article without infobox (many artworks and models)."""
    m = re.search(r'<figure[^>]*>.*?</figure>', body, re.S)
    return infobox_image('class="infobox">' + m.group(0) + "</table>") if m else None


def main():
    out = json.load(open(OUT)) if os.path.exists(OUT) else {}
    todo = subjects()
    memo = {}
    for n, (cid, kind, args) in enumerate(todo):
        if out.get(cid) or (cid in out and "--fast" in sys.argv):
            continue
        key = (kind, json.dumps(args))
        if key not in memo:
            fn = {"film": film, "song": song, "person": person, "place": place, "lot": lot, "lang": lang}[kind]
            memo[key] = fn(*args)
        page, img = memo[key]
        out[cid] = {**img, "alt": page, "credit": f"Wikipedia: {page}", "article": page} if img else None
        print(f"[{n + 1}/{len(todo)}] {cid[:34]:34s} {str(args)[:50]:50s} → {page or '-'} {'✓' if img else ''}", file=sys.stderr)
        if n % 10 == 0:
            json.dump(out, open(OUT, "w"), ensure_ascii=False, indent=0)
    out = {k: v for k, v in sorted(out.items())}
    for v in out.values():
        if v:
            v.setdefault("credit", f"Wikipedia: {v['article']}")
    json.dump(out, open(OUT, "w"), ensure_ascii=False, indent=0)
    # The games only need the picture; credits stay in subject-images.json for /sources.
    json.dump({k: v["src"] for k, v in out.items() if v}, open(os.path.join(DATA, "subject-photos.json"), "w"), separators=(",", ":"))
    print(f"{sum(1 for v in out.values() if v)} of {len(out)} subjects with a picture → {OUT}", file=sys.stderr)


if __name__ == "__main__":
    main()
