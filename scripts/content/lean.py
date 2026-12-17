#!/usr/bin/env python3
"""Builds src/games/lean/questions.json: the two-answer confidence quiz ("lean", Dec 2026).

Ben's brief (17.12.2026): five questions a day, each with exactly two answers that both
sound believable: surprising, weird, funny general knowledge from every corner (history,
animals, space, food, pop culture, records, brands…). Every answer gets a picture.

Source: scripts/content/curated/lean.src.json, hand-written. Every entry names the
Wikipedia article that backs it and a "check" (article::regex) that must match that
article's text; `--check` re-verifies all of them. Pictures: the best photo of the
Wikipedia article named in each answer's "img" (same lookup as fun.py).

The catalogue order is the daily order: day n (from 2026-12-17) plays entries 5n … 5n+4.
Append new entries at the end; never reorder or delete published ones.

Run: python3 scripts/content/lean.py [--check] [--refresh]
"""
import json, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fun  # noqa: E402
from subject_images import fetch, text  # noqa: E402

ROOT = fun.ROOT
SRC = os.path.join(ROOT, "scripts", "content", "curated", "lean.src.json")
OUT = os.path.join(ROOT, "src", "games", "lean", "questions.json")
KEYS = ("src", "width", "height", "alt", "credit", "license", "sourceUrl", "kind")


def check(entries):
    bad = 0
    for e in entries:
        art, pat = e["check"].split("::", 1)
        body = fetch(art)
        ok = bool(body and re.search(pat, text(body), re.I))
        bad += not ok
        print(f"{'ok ' if ok else 'BAD'} {e['id']}: {art} /{pat}/", file=sys.stderr)
    return bad


def reuse():
    try:
        for q in json.load(open(OUT)):
            for side in q["cards"]:
                if side.get("image") and side.get("article"):
                    fun._memo.setdefault(side["article"], {**side["image"], "article": side["article"]})
    except FileNotFoundError:
        pass


def main():
    entries = json.load(open(SRC, encoding="utf-8"))
    ids = [e["id"] for e in entries]
    assert len(ids) == len(set(ids)), "duplicate ids"
    if "--check" in sys.argv:
        sys.exit(1 if check(entries) else 0)
    if "--refresh" not in sys.argv:
        reuse()
    out = []
    for e in entries:
        cards = []
        for side in ("a", "b"):
            o = e[side]
            rec = fun.picture(o["img"])
            card = {"name": o["name"], "fact": o["fact"], "article": o["img"]}
            if rec:
                card["image"] = {k: rec[k] for k in KEYS if rec.get(k) is not None}
                card["image"]["alt"] = o["name"]
            else:
                print(f"  no picture: {e['id']} / {o['img']}", file=sys.stderr)
            cards.append(card)
        out.append({
            "id": e["id"], "q": e["q"], "topic": e["topic"], "cards": cards, "correct": 0 if e["correct"] == "a" else 1,
            "fact": e["fact"], "source": fun.wiki_source(e["wiki"]),
        })
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(out, open(OUT, "w"), ensure_ascii=False, indent=0)
    print(f"{len(out)} questions, {sum(1 for q in out for c in q['cards'] if c.get('image'))}/{2 * len(out)} pictures → {OUT}", file=sys.stderr)


if __name__ == "__main__":
    main()
