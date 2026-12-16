#!/usr/bin/env python3
"""Download the pinned raw datasets listed in sources.json into .content-cache/.

Only GitHub-hosted mirrors pinned to a commit are used, so every build is
reproducible and the website itself never calls external data APIs.
Usage: python3 scripts/content/fetch.py [key ...]
"""
import json, os, sys, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
CACHE = os.path.join(ROOT, ".content-cache")


def main(keys):
    src = json.load(open(os.path.join(HERE, "sources.json")))["files"]
    os.makedirs(CACHE, exist_ok=True)
    for key, f in src.items():
        if keys and key not in keys:
            continue
        dest = os.path.join(CACHE, f"{key}{os.path.splitext(f['path'])[1]}")
        if os.path.exists(dest):
            print(f"✓ {key} (cached)")
            continue
        url = f"https://raw.githubusercontent.com/{f['repo']}/{f['sha']}/{f['path']}"
        print(f"↓ {key} {url}")
        with urllib.request.urlopen(url, timeout=120) as r, open(dest + ".part", "wb") as out:
            out.write(r.read())
        os.replace(dest + ".part", dest)


if __name__ == "__main__":
    main(sys.argv[1:])
