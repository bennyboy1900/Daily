#!/usr/bin/env python3
"""One fitting, freely licensed Commons photo per question theme.

A question's theme is the second part of its content id (series:solar_twh:…,
event:nobel:…), and for share prices and Steam games the company or game. The
photo is the lead image of a Wikipedia article about that theme, used only when
its Commons file page shows a free licence (public domain, CC0, CC BY, CC BY-SA).
It illustrates the subject; it never claims to show the data. Credits are listed
on the site's sources page.

Writes src/content/data/theme-images.json.
Run: python3 scripts/content/theme_images.py
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from item_images import image_record, lead_free_image  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "src", "content", "data", "theme-images.json")

THEMES = {
    "age": ["Crowd", "Demography"],
    "pop": ["Shibuya Crossing", "Crowd", "Megacity"],
    "old": ["Old age", "Retirement home"],
    "young": ["Child", "Primary school"],
    "e0": ["Centenarian", "Grandparent", "Elderly care"],
    "co2": ["Air pollution", "Smokestack"],
    "co2_mt": ["Fossil fuel power station", "Flue-gas stack", "Air pollution"],
    "co2_pc": ["Traffic congestion", "Air pollution"],
    "share_global_co2": ["Coal-fired power station", "Air pollution"],
    "elec": ["Electric power transmission", "Transmission tower"],
    "elec_pc": ["Transmission tower", "Electricity"],
    "energy": ["Power station", "Energy"],
    "energy_pc": ["Power station", "Electricity generation"],
    "coal_share": ["Coal-fired power station", "Coal mining"],
    "gas_share_elec": ["Combined cycle power plant", "Natural gas"],
    "hydro_share_elec": ["Three Gorges Dam", "Hydroelectricity"],
    "nuclear_share": ["Nuclear power plant", "Cooling tower"],
    "nuclear_twh": ["Nuclear power", "Nuclear reactor", "Grafenrheinfeld Nuclear Power Plant"],
    "renew_share": ["Renewable energy", "Wind farm"],
    "solar_share": ["Photovoltaic power station", "Solar power"],
    "solar_twh": ["Solar power", "Photovoltaic power station"],
    "wind_share_elec": ["Offshore wind power", "Wind farm"],
    "wind_twh": ["Wind farm", "Wind turbine"],
    "ascent": ["Mountaineering", "Mount Everest"],
    "peak": ["Mount Everest", "Himalayas"],
    "peaks": ["Mountain", "K2", "Matterhorn"],
    "volcano": ["Volcano", "Mount Etna"],
    "world": ["The Blue Marble", "Earth"],
    "astronaut": ["Extravehicular activity", "Astronaut"],
    "tt_space": ["Falcon 9", "Rocket launch", "Starlink"],
    "esc": ["Eurovision Song Contest", "Eurovision Song Contest 2023"],
    "no1": ["Jukebox", "Phonograph record", "Billboard Hot 100"],
    "no1weeks": ["Phonograph record", "Jukebox"],
    "film": ["Movie theater", "Film director"],
    "pixar": ["Pixar", "Computer animation"],
    "pixar_runtime": ["Film projector", "Computer animation"],
    "lang": ["Rosetta Stone", "Language"],
    "nobel": ["Nobel Prize", "Stockholm Concert Hall"],
    "tdf": ["Tour de France", "Road bicycle racing"],
    "dh_brent": ["Oil platform", "Petroleum"],
    "dh_co2ppm": ["Mauna Loa Observatory", "Keeling Curve"],
    "dh_gold": ["Gold bar", "Bullion"],
    "dh_temp": ["Climate change", "Retreat of glaciers since 1850"],
    "tt_gas": ["Fuel dispenser", "Filling station"],
    "tt_steam": ["LAN party", "Esports", "Gaming computer"],
    "tt_stocks": ["Nasdaq", "Wall Street"],
    "tt_stocks:aapl": ["Apple Park", "Apple Inc."],
    "tt_stocks:tsla": ["Tesla Model 3", "Tesla, Inc."],
    "tt_stocks:nvda": ["Nvidia", "Graphics processing unit"],
    "tt_stocks:meta": ["Meta Platforms", "Menlo Park, California"],
    "tt_stocks:nflx": ["Netflix", "Los Gatos, California"],
    "tt_stocks:amzn": ["Amazon (company)", "Amazon Spheres"],
    "tt_stocks:msft": ["Microsoft Redmond campus", "Microsoft"],
    "tt_stocks:googl": ["Googleplex", "Google"],
}


def main():
    out = json.load(open(OUT)) if os.path.exists(OUT) else {}
    used = {v["sourceUrl"] for v in out.values()}
    for key, pages in THEMES.items():
        if key in out:
            continue
        for p in pages:
            got = lead_free_image(p)
            if got and got[1]["page"] not in used:
                rec = image_record(got[0], got[1], "illustration", got[1]["description"] or p)
                out[key] = rec
                used.add(rec["sourceUrl"])
                print(f"{key:18s} {p}: {got[1]['file']} {got[1]['licenses']}", file=sys.stderr)
                break
        else:
            print(f"{key:18s} – none", file=sys.stderr)
        json.dump(out, open(OUT, "w"), ensure_ascii=False, indent=1)
    print(f"{len(out)} of {len(THEMES)} themes → {OUT}", file=sys.stderr)


if __name__ == "__main__":
    main()
