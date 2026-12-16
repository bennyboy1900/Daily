#!/usr/bin/env python3
"""Picks one calm background image per content topic for the data and trivia
questions. Images only come from Wikimedia Commons and only when the file's
description page carries a public-domain licence template (same check as
wiki_lists.py). The image is decoration: it never claims to show the thing a
question asks about, and the UI credits it.

Writes src/content/data/topic-images.json.
Run: python3 scripts/content/topic_images.py
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wiki_lists import FILE_RE, fetch, file_license  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "src", "content", "data", "topic-images.json")

# Candidate articles per topic, best first. The lead images are mostly NASA,
# US government or old photographs, which are public domain.
CANDIDATES = {
    "technology": ["ENIAC", "Transistor", "Computer", "Integrated circuit"],
    "vehicles": ["Ford Model T", "Locomotive", "Car", "Steam locomotive"],
    "architecture": ["Empire State Building", "Brooklyn Bridge", "Skyscraper", "Golden Gate Bridge"],
    "everyday": ["Supermarket", "Grocery store", "Bread", "Kitchen"],
    "entertainment": ["Movie theater", "Cinema", "Television", "Phonograph"],
    "history": ["Apollo 11", "Wright Flyer", "Library of Congress", "Mayflower"],
    "science": ["Hubble Space Telescope", "Laboratory", "Microscope", "Chemistry"],
    "nature": ["Grand Canyon", "Yosemite National Park", "Mount Rainier", "Earth"],
    "economy": ["New York Stock Exchange", "Wall Street", "Gold bar", "Federal Reserve"],
    "society": ["Ellis Island", "Census", "City", "Crowd"],
    "energy": ["Hoover Dam", "Wind farm", "Solar panel", "Power station"],
    "health": ["National Institutes of Health", "Hospital", "Stethoscope", "Vaccine"],
    "sport": ["Olympic Games", "Stadium", "Tour de France", "Marathon"],
    "space": ["The Blue Marble", "Earthrise", "Moon", "Milky Way"],
    "collectibles": ["Coin collecting", "Numismatics", "Stamp collecting", "Philately"],
    "geography": ["The Blue Marble", "Earth", "World map", "Continent"],
}
SKIP = re.compile(r"(icon|logo|symbol|flag|map_of|locator|\.svg$|commons-logo|wiki|question_book|edit-clear|padlock|ambox|coubertin|portrait)", re.I)


def lead_files(body, limit=6):
    out = []
    for m in FILE_RE.finditer(body):
        name = m.group(1)
        from urllib.parse import unquote
        name = unquote(name)
        if SKIP.search(name) or name in out:
            continue
        out.append(name)
        if len(out) >= limit:
            break
    return out


def main():
    result = {}
    used = set()
    for topic, pages in CANDIDATES.items():
        pick = None
        for page in pages:
            body = fetch(page)
            if not body:
                continue
            for name in lead_files(body):
                if name in used:
                    continue
                lic = file_license(name)
                if not lic or not lic["publicDomain"] or not lic["thumb960"] or (lic["width"] or 0) < 900:
                    continue
                if not re.search(r"\.(jpe?g|png|tiff?)$", name, re.I):
                    continue
                pick = (page, lic)
                break
            if pick:
                break
        if not pick:
            print(f"{topic:14s} – none found", file=sys.stderr)
            continue
        page, lic = pick
        used.add(lic["file"])
        result[topic] = {
            "src": lic["thumb960"],
            "width": 960,
            "height": round(960 * lic["height"] / lic["width"]) if lic["width"] and lic["height"] else None,
            "alt": (lic["description"] or page).replace("English: ", "")[:140],
            "credit": re.sub(r"^(.+?) \1$", r"\1", lic["author"] or "Wikimedia Commons")[:120],
            "license": "Public domain",
            "sourceUrl": lic["page"],
            "article": page,
            "checked": lic["checked"],
        }
        print(f"{topic:14s} {page}: {lic['file']}")
    json.dump(result, open(OUT, "w"), ensure_ascii=False, indent=1)
    print(f"{len(result)} topics → {OUT}")


if __name__ == "__main__":
    main()
