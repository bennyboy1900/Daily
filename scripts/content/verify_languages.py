"""Cross-checks the PLDB "first appeared" years against the English Wikipedia infobox.

Writes scripts/content/curated/language_years.json: per PLDB id the Wikipedia year, the
article revision and whether both sources agree. build.py only keeps language questions
where they agree (Ben, 16.12.: PLDB said 1970 for Scheme, MIT says 1975).
Run: python3 scripts/content/verify_languages.py
"""
import csv, json, os, re, sys, urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wiki_lists import fetch, revision  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "scripts", "content", "curated", "language_years.json")


def rows():
    import build  # noqa: E402  (same loader as the builder)
    langs = [r for r in build.load_csv("tt_languages") if r["type"] == "pl" and r["appeared"] not in ("NA", "") and r["language_rank"] not in ("NA", "")]
    langs.sort(key=lambda r: int(r["language_rank"]))
    return langs[:70]


def first_appeared(html):
    m = re.search(r'<th[^>]*class="infobox-label"[^>]*>First(?:<span[^>]*>(?:&#160;|\xa0| )</span>|&#160;|\xa0|\s)appeared</th>\s*<td[^>]*>(.*?)</td>', html, re.S)
    if not m:
        return None
    text = re.sub(r"<sup.*?</sup>", "", m.group(1), flags=re.S)
    text = re.sub(r'<span class="noprint">.*$', "", text, flags=re.S)
    text = re.sub(r"<[^>]+>", " ", text)
    y = re.search(r"\b(1[89]\d\d|20[0-2]\d)\b", text)
    return int(y.group(1)) if y else None


out = {}
for r in rows():
    url = r["wikipedia"]
    if url in ("NA", ""):
        out[r["pldb_id"]] = {"pldb": int(r["appeared"]), "wikipedia": None, "agree": False, "note": "no Wikipedia article"}
        continue
    page = urllib.parse.unquote(url.split("/wiki/", 1)[1])
    html = fetch(page)
    wy = first_appeared(html) if html else None
    out[r["pldb_id"]] = {"title": r["title"], "pldb": int(r["appeared"]), "wikipedia": wy, "url": url, "revision": revision(html) if html else None, "agree": wy == int(r["appeared"])}
    print(f"{r['title']:<24} PLDB {r['appeared']}  Wikipedia {wy}  {'ok' if wy == int(r['appeared']) else 'MISMATCH'}")
json.dump(out, open(OUT, "w"), indent=1, ensure_ascii=False)
print(sum(v["agree"] for v in out.values()), "of", len(out), "agree")
