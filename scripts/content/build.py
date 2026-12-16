#!/usr/bin/env python3
"""Build the verified starter content from pinned public datasets.

    python3 scripts/content/fetch.py     # once: download pinned raw files
    python3 scripts/content/build.py     # writes src/content/data/*.json

Rules (see README → Content):
  * Every number comes straight from a pinned source file. Nothing is
    estimated, interpolated or written by hand here.
  * Series with any missing year inside their window are skipped, never filled.
  * Items built by this script are approved by rule "structured-stat-v1":
    complete data, consistent units, pinned source + license. Hand-curated
    content (prices, auctions, facts) lives in scripts/content/curated/ and
    keeps whatever review state it was given there.
  * Ids are stable: re-running produces the same ids for the same data, so
    published dailies keep pointing at the right items.
"""
import csv, hashlib, json, math, os, re, sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
CACHE = os.path.join(ROOT, ".content-cache")
OUT = os.path.join(ROOT, "src", "content", "data")
sys.path.insert(0, HERE)
from countries import BY_M49, BY_NAME, BY_OWID, COUNTRIES, THEMES  # noqa: E402
from iso2 import ISO2  # noqa: E402

SOURCES = json.load(open(os.path.join(HERE, "sources.json")))["files"]
RETRIEVED = "2026-12-16"
ADDED = "2026-12-16"
RULE = {"by": "rule", "at": ADDED, "note": "structured-stat-v1: complete values, pinned source and license"}


def source(key, url=None, note=None):
    f = SOURCES[key]
    s = {
        "name": f["name"],
        "url": url or f["landing"],
        "retrieved": RETRIEVED,
        "license": f["license"],
        "version": f"{f['repo']}@{f['sha'][:7]}",
    }
    if note:
        s["note"] = note
    return s


def h(s):
    return int(hashlib.sha1(s.encode()).hexdigest()[:8], 16)


def num(x):
    try:
        v = float(x)
        return v if math.isfinite(v) else None
    except (TypeError, ValueError):
        return None


def sig(v, digits=4):
    """Round for storage without changing the reported value meaningfully."""
    if v == 0:
        return 0
    d = max(0, digits - int(math.floor(math.log10(abs(v)))) - 1)
    return round(v, min(d, 3))


def fmt(v, unit=""):
    if abs(v) >= 100:
        s = f"{v:,.0f}"
    elif abs(v) >= 10:
        s = f"{v:,.1f}"
    else:
        s = f"{v:,.2f}"
    return f"{s} {unit}".strip()


def diff_level(x, cuts):
    """Map a 0..1 'hardness' to 1..5 using cut points."""
    for i, c in enumerate(cuts):
        if x < c:
            return i + 1
    return 5


# ---------------------------------------------------------------- loaders

def load_owid(key):
    rows = {}
    with open(os.path.join(CACHE, f"{key}.csv")) as f:
        for r in csv.DictReader(f):
            rows[(r["country"], int(r["year"]))] = r
    return rows


def load_wpp_ages(key):
    """code -> year -> [101 single ages, thousands]."""
    out = defaultdict(dict)
    with open(os.path.join(CACHE, f"{key}.txt")) as f:
        header = f.readline().rstrip("\n").split("\t")
        years = [int(y) for y in header[3:]]
        for line in f:
            p = line.rstrip("\n").split("\t")
            code, age = int(p[0]), int(p[2])
            if code not in BY_M49:
                continue
            for y, v in zip(years, p[3:]):
                out[code].setdefault(y, [0.0] * 101)[age] = float(v)
    return out


def load_wpp_e0():
    out = {}
    with open(os.path.join(CACHE, "wpp_e0.txt")) as f:
        header = f.readline().rstrip("\n").split("\t")
        cols = [(i, int(c)) for i, c in enumerate(header) if c.isdigit() and int(c) <= 2023]
        for line in f:
            p = line.rstrip("\n").split("\t")
            code = int(p[0])
            if code in BY_M49 or code == 900:
                out[code] = {y: float(p[i]) for i, y in cols if i < len(p) and p[i] not in ("", "NA")}
    return out


def load_csv(key):
    with open(os.path.join(CACHE, f"{key}.csv")) as f:
        return list(csv.DictReader(f))


energy = load_owid("owid_energy")
co2 = load_owid("owid_co2")
popM = load_wpp_ages("wpp_pop_m")
popF = load_wpp_ages("wpp_pop_f")
e0 = load_wpp_e0()
WPP_YEARS = range(1950, 2024)


def wpp_total(code, y):
    if code not in popM or y not in popM[code]:
        return None
    return sum(popM[code][y]) + sum(popF[code][y])


def wpp_share65(code, y):
    t = wpp_total(code, y)
    if not t:
        return None
    return 100 * (sum(popM[code][y][65:]) + sum(popF[code][y][65:])) / t


def wpp_share_under15(code, y):
    t = wpp_total(code, y)
    if not t:
        return None
    return 100 * (sum(popM[code][y][:15]) + sum(popF[code][y][:15])) / t


# Indicator registry: id -> (getter(country_tuple, year) -> value|None, meta)
THE = {"United States", "United Kingdom", "Netherlands", "Philippines", "United Arab Emirates", "DR Congo"}


def the(name):
    """'the United States', 'Germany'."""
    return f"the {name}" if name in THE else name


def owid_get(table, col):
    def g(c, y):
        if y > 2024:
            return None  # latest OWID year can be provisional/projected
        r = table.get((c[1], y))
        return num(r[col]) if r else None
    return g


IND = {
    "solar_twh": (owid_get(energy, "solar_electricity"), dict(src="owid_energy", unit="TWh", label="Solar power generation", topic="energy", per="solar electricity generated")),
    "wind_twh": (owid_get(energy, "wind_electricity"), dict(src="owid_energy", unit="TWh", label="Wind power generation", topic="energy", per="wind electricity generated")),
    "nuclear_twh": (owid_get(energy, "nuclear_electricity"), dict(src="owid_energy", unit="TWh", label="Nuclear power generation", topic="energy", per="nuclear electricity generated")),
    "coal_share": (owid_get(energy, "coal_share_elec"), dict(src="owid_energy", unit="%", label="Share of electricity from coal", topic="energy", per="share of electricity from coal")),
    "renew_share": (owid_get(energy, "renewables_share_elec"), dict(src="owid_energy", unit="%", label="Share of electricity from renewables", topic="energy", per="share of electricity from renewables")),
    "solar_share": (owid_get(energy, "solar_share_elec"), dict(src="owid_energy", unit="%", label="Share of electricity from solar", topic="energy", per="share of electricity from solar")),
    "nuclear_share": (owid_get(energy, "nuclear_share_elec"), dict(src="owid_energy", unit="%", label="Share of electricity from nuclear", topic="energy", per="share of electricity from nuclear power")),
    "elec_pc": (owid_get(energy, "per_capita_electricity"), dict(src="owid_energy", unit="kWh", label="Electricity generated per person", topic="energy", per="electricity generated per person")),
    "energy_pc": (owid_get(energy, "energy_per_capita"), dict(src="owid_energy", unit="kWh", label="Primary energy use per person", topic="energy", per="primary energy used per person")),
    "co2_mt": (owid_get(co2, "co2"), dict(src="owid_co2", unit="million tonnes", label="CO₂ emissions", topic="nature", per="CO₂ emitted (fossil fuels and industry)")),
    "co2_pc": (owid_get(co2, "co2_per_capita"), dict(src="owid_co2", unit="tonnes", label="CO₂ emissions per person", topic="nature", per="CO₂ emitted per person")),
    "pop": (lambda c, y: (wpp_total(c[2], y) or 0) / 1000 or None, dict(src="wpp_pop_m", unit="million people", label="Population", topic="society", per="population")),
    "e0": (lambda c, y: e0.get(c[2], {}).get(y), dict(src="wpp_e0", unit="years", label="Life expectancy at birth", topic="health", per="life expectancy at birth")),
    "old": (lambda c, y: wpp_share65(c[2], y), dict(src="wpp_pop_m", unit="%", label="Share of people aged 65 or older", topic="society", per="share of people aged 65+")),
}


def ind_source(ind, extra=None):
    meta = IND[ind][1]
    note = None
    if meta["src"] == "wpp_pop_m" and ind != "pop":
        note = "Computed from UN WPP 2024 population estimates by single age and sex."
    if meta["src"] == "wpp_pop_m" and ind == "pop":
        note = "Sum of UN WPP 2024 population estimates by single age and sex (1 July)."
    return source(meta["src"], note=extra or note)


# ---------------------------------------------------------------- series (trend)

# Demographic and emission lines change slowly; round 3 keeps fewer of them.
SLOW = {"e0", "co2_mt", "co2_pc", "elec_pc", "coal_share", "renew_share"}


def series_items():
    items = []
    plans = [
        # ind, start year, min last value, countries filter
        ("solar_twh", 2000, 5, 2), ("wind_twh", 1995, 5, 2), ("nuclear_twh", 1980, 10, 2),
        ("coal_share", 1985, 5, 2), ("renew_share", 1985, 5, 2), ("elec_pc", 1985, 0, 2),
        ("co2_mt", 1960, 10, 2), ("co2_pc", 1960, 0.5, 2), ("pop", 1950, 1, 3),
        ("e0", 1950, 0, 3), ("old", 1950, 0, 2),
    ]
    for ind, start, minlast, fame in plans:
        get, meta = IND[ind]
        for c in COUNTRIES:
            if c[5] > fame:
                continue
            pts = []
            for y in range(start, 2026):
                v = get(c, y)
                if v is None:
                    if pts:
                        break  # a gap ends the run: never fill missing years
                    continue
                pts.append((y, v))
            if len(pts) < 16:
                continue
            ws = windows(f"{ind}:{c[3]}", pts)
            if ind in SLOW and c[5] > 1:
                continue  # round 3: slow lines only for the best-known countries
            if ind in SLOW:
                ws = ws[:1]  # and only the most recent window
            for w in ws:
                it = make_series(ind, meta, c, w, minlast)
                if it:
                    items.append(it)
    # Global series from single-purpose datasets
    items += global_series()
    # Round 3: fewer slow demographic lines, more lively and recent ones.
    items = [i for i in items if i["tags"][0] not in ("pop", "old")]
    items += fresh_series()
    return items


def windows(key, pts):
    """Up to two deterministic windows: one ending at the latest year, one earlier."""
    out = []
    n = len(pts)
    seed = h(key)
    W = min(n, 18 + seed % 17)  # 18..34 points
    out.append(pts[n - W:])
    if n >= W + 12:
        back = min(n - W, 8 + (seed >> 5) % 10)
        out.append(pts[n - W - back:n - back])
    return out


def interest(pts, cut):
    vis, hid = pts[: cut + 1], pts[cut + 1:]
    xs = [p[0] for p in vis[-6:]]
    ys = [p[1] for p in vis[-6:]]
    mx, my = sum(xs) / len(xs), sum(ys) / len(ys)
    den = sum((x - mx) ** 2 for x in xs) or 1
    slope = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / den
    allv = [p[1] for p in pts]
    rng = (max(allv) - min(allv)) or 1
    err = sum(abs(my + slope * (x - mx) - y) for x, y in hid) / len(hid) / rng
    return err


def make_series(ind, meta, c, pts, minlast):
    n = len(pts)
    seed = h(f"{ind}:{c[3]}:{pts[0][0]}")
    hidden = min(n - 8, 5 + seed % 8)  # 5..12 points to draw
    cut = n - hidden - 1
    vals = [p[1] for p in pts]
    if max(vals[cut + 1:]) < minlast or max(vals) <= 0:
        return None
    if max(vals) - min(vals) < 0.02 * max(abs(v) for v in vals):
        return None  # flat line: nothing to guess
    e = interest(pts, cut)
    d = diff_level(e + 0.04 * (c[5] - 1), [0.05, 0.1, 0.18, 0.3])
    y0, yc, y1 = pts[0], pts[cut], pts[-1]
    unit = meta["unit"]
    title = f"{meta['label']} in {the(c[0])}"
    explain = (
        f"{meta['label']} in {the(c[0])} was {fmt(y0[1], unit)} in {y0[0]} and {fmt(yc[1], unit)} in {yc[0]}. "
        f"By {y1[0]} it was {fmt(y1[1], unit)}"
        + (f", after a peak of {fmt(max(vals), unit)} in {pts[vals.index(max(vals))][0]}." if max(vals) > max(y1[1], yc[1]) * 1.05 and pts[vals.index(max(vals))][0] > yc[0] else ".")
    )
    return {
        "id": f"series:{ind}:{c[3]}:{pts[0][0]}-{pts[-1][0]}",
        "v": 1, "type": "series", "games": ["trend"], "topic": meta["topic"], "difficulty": d,
        "status": "approved", "source": ind_source(ind), "explain": explain, "addedAt": ADDED, "review": RULE,
        "title": title, "unit": unit, "region": c[0], "indicator": meta["label"],
        "points": [[y, sig(v)] for y, v in pts], "cut": cut, "zero": ind not in ("e0",),
        "tags": [ind, c[3]],
    }


def global_series():
    out = []
    specs = [
        ("dh_co2ppm", "Year", "Mean", "CO₂ concentration at Mauna Loa", "ppm", "nature", False, None, "Annual mean CO₂ in the atmosphere measured at Mauna Loa Observatory, Hawaii."),
        ("dh_temp", "Year", "Mean", "Global temperature anomaly (NASA GISTEMP)", "°C vs 1951–1980", "nature", False, "GISTEMP", "Global land–ocean temperature anomaly relative to the 1951–1980 average."),
        ("dh_gold", "Date", "Price", "Price of gold", "USD per troy ounce", "economy", True, None, "Annual gold price in US dollars per troy ounce."),
        ("dh_brent", "Date", "Price", "Price of Brent crude oil", "USD per barrel", "economy", True, None, "Annual average Brent crude spot price."),
    ]
    for key, xc, yc, title, unit, topic, zero, srcfilter, note in specs:
        rows = load_csv(key)
        pts = []
        for r in rows:
            if srcfilter and r.get("Source") != srcfilter:
                continue
            y = int(str(r[xc])[:4])
            v = num(r[yc])
            if v is not None:
                pts.append((y, v))
        pts.sort()
        if key == "dh_gold":
            pts = [p for p in pts if p[0] >= 1960]
        last = pts[-1][0]
        if key in ("dh_gold", "dh_brent", "dh_temp") and last >= 2026:
            pts = [p for p in pts if p[0] <= 2025]  # partial current year
        # several windows over long histories
        n = len(pts)
        seen = set()
        for k, (W, back) in enumerate([(30, 0), (25, 10), (28, 20), (22, 30)]):
            if n < W + back:
                continue
            w = pts[n - W - back: n - back]
            if w[0][0] in seen:
                continue
            seen.add(w[0][0])
            fake_c = (title, "", 0, "WLD", "World", 1)
            it = make_series_raw(key, title, unit, topic, zero, w, note)
            if it:
                out.append(it)
    return out


def make_series_raw(key, title, unit, topic, zero, pts, note):
    n = len(pts)
    seed = h(f"{key}:{pts[0][0]}")
    hidden = 5 + seed % 7
    cut = n - hidden - 1
    vals = [p[1] for p in pts]
    e = interest(pts, cut)
    d = diff_level(e, [0.05, 0.1, 0.18, 0.3])
    explain = f"{title}: {fmt(pts[0][1], unit)} in {pts[0][0]}, {fmt(pts[cut][1], unit)} in {pts[cut][0]} and {fmt(pts[-1][1], unit)} in {pts[-1][0]}."
    return {
        "id": f"series:{key}:{pts[0][0]}-{pts[-1][0]}",
        "v": 1, "type": "series", "games": ["trend"], "topic": topic, "difficulty": d,
        "status": "approved", "source": source(key, note=note), "explain": explain, "addedAt": ADDED, "review": RULE,
        "title": title, "unit": unit, "region": "World", "indicator": title,
        "points": [[y, sig(v)] for y, v in pts], "cut": cut, "zero": zero, "tags": [key],
    }


# ---------------------------------------------------------------- fresh series (feedback round 3)
# Livelier graphs: game player counts, share prices, the space launch boom and US
# fuel prices. Monthly data uses x = year + (month - 1) / 12; the game shows months.

MONTH_NO = {m: i + 1 for i, m in enumerate(["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"])}
FRESH_ADDED = "2026-12-17"


def mx(y, m):
    return round(y + (m - 1) / 12, 4)


def month_label(x):
    y = int(x + 1e-6)
    m = int(round((x - y) * 12)) + 1
    return f"{['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} {y}"


def fresh_item(key, sid, title, unit, topic, region, pts, hidden, src, zero=True, monthly=False, extra_note=None):
    n = len(pts)
    cut = n - hidden - 1
    if cut < 4:
        return None
    vals = [p[1] for p in pts]
    if max(vals) - min(vals) < 0.05 * max(abs(v) for v in vals):
        return None
    e = interest(pts, cut)
    d = diff_level(e, [0.05, 0.1, 0.18, 0.3])
    lab = month_label if monthly else (lambda x: str(int(x)))
    fm = (lambda v, u: f"{round(v):,} {u}") if unit in ("players", "objects") else fmt  # counts are whole numbers
    peak_i = vals.index(max(vals))
    explain = (
        f"{title}: {fm(pts[0][1], unit)} in {lab(pts[0][0])}, {fm(pts[cut][1], unit)} in {lab(pts[cut][0])} "
        f"and {fm(pts[-1][1], unit)} in {lab(pts[-1][0])}"
        + (f", after a peak of {fm(vals[peak_i], unit)} in {lab(pts[peak_i][0])}." if peak_i > cut and vals[peak_i] > pts[-1][1] * 1.1 else ".")
    )
    return {
        "id": f"series:{key}:{sid}:{lab(pts[0][0]).replace(' ', '')}-{lab(pts[-1][0]).replace(' ', '')}",
        "v": 1, "type": "series", "games": ["trend"], "topic": topic, "difficulty": d,
        "status": "approved", "source": source(key, note=extra_note), "explain": explain, "addedAt": FRESH_ADDED, "review": RULE,
        "title": title, "unit": unit, "region": region, "indicator": title,
        "points": [[x, sig(v)] for x, v in pts], "cut": cut, "zero": zero, "tags": [key, sid] + (["monthly"] if monthly else []),
    }


STEAM_GAMES = [
    "PLAYERUNKNOWN'S BATTLEGROUNDS", "Counter-Strike: Global Offensive", "Dota 2", "Grand Theft Auto V", "Rust",
    "Tom Clancy's Rainbow Six Siege", "ARK: Survival Evolved", "Terraria", "Stardew Valley", "No Man's Sky",
    "Rocket League", "Fallout 4", "Dead by Daylight", "Monster Hunter: World", "Warframe", "Path of Exile",
    "Garry's Mod", "Team Fortress 2",
]


def steam_series():
    by = {}
    for r in load_csv("tt_steam"):
        if r["gamename"] in STEAM_GAMES and r["month"] in MONTH_NO and num(r["avg"]) is not None:
            by.setdefault(r["gamename"], []).append((mx(int(r["year"]), MONTH_NO[r["month"]]), num(r["avg"])))
    out = []
    for g, pts in by.items():
        pts.sort()
        # only unbroken monthly runs
        run = [pts[0]]
        for p in pts[1:]:
            run = run + [p] if abs(p[0] - run[-1][0] - 1 / 12) < 0.01 else [p]
        pts = run
        n = len(pts)
        seed = h("steam:" + g)
        for W, back in [(30, 0), (28, 14), (26, 30)]:
            if n < W + back:
                continue
            w = pts[n - W - back:n - back]
            it = fresh_item("tt_steam", re.sub(r"[^a-z0-9]+", "-", g.lower()).strip("-"), f"Average players online in {g} (Steam)", "players", "entertainment", "Steam, worldwide",
                            [(x, round(v)) for x, v in w], 6 + seed % 6, None, monthly=True,
                            extra_note="Monthly average of concurrent players on Steam, as recorded by SteamCharts.")
            if it:
                out.append(it)
    return out


STOCKS = {"AAPL": "Apple", "TSLA": "Tesla", "NVDA": "Nvidia", "META": "Meta (Facebook)", "NFLX": "Netflix", "AMZN": "Amazon", "MSFT": "Microsoft", "GOOGL": "Alphabet (Google)"}


def stock_series():
    month_close = {}
    for r in load_csv("tt_stocks"):
        if r["stock_symbol"] not in STOCKS:
            continue
        y, m = int(r["date"][:4]), int(r["date"][5:7])
        v = num(r["adj_close"])
        if v is not None:
            month_close[(r["stock_symbol"], y, m)] = (r["date"], v)  # rows are in date order: keeps the month's last close
    out = []
    for sym, name in STOCKS.items():
        pts = sorted((mx(y, m), v) for (s, y, m), (_, v) in month_close.items() if s == sym)
        if pts and pts[-1][0] >= 2023:
            pts = [p for p in pts if p[0] < 2023]  # January 2023 is only partly in the file
        n = len(pts)
        seed = h("stock:" + sym)
        for W, back in [(36, 0), (36, 12), (40, 30), (36, 54)]:
            if n < W + back:
                continue
            w = pts[n - W - back:n - back]
            it = fresh_item("tt_stocks", sym.lower(), f"Share price of {name}", "USD per share", "economy", "Nasdaq",
                            [(x, v) for x, v in w], 6 + seed % 7, None, monthly=True,
                            extra_note="Month-end closing price, adjusted for stock splits and dividends (Yahoo Finance adjusted close).")
            if it:
                out.append(it)
    return out


def space_series():
    by = {}
    for r in load_csv("tt_space"):
        if r["Entity"] in ("World", "United States", "China", "Russia", "United Kingdom", "Japan", "India"):
            v = num(r["num_objects"])
            if v is not None:
                by.setdefault(r["Entity"], []).append((int(r["Year"]), v))
    out = []
    for ent, pts in by.items():
        pts.sort()
        pts = [p for p in pts if p[0] >= 1990]
        # years without launches are simply missing in the file: fill them with 0 only inside the run
        full = {y: v for y, v in pts}
        pts = [(y, full.get(y, 0)) for y in range(pts[0][0], pts[-1][0] + 1)]
        seed = h("space:" + ent)
        for W, back in [(24, 0), (22, 4)]:
            if len(pts) < W + back:
                continue
            w = pts[len(pts) - W - back:len(pts) - back]
            region = "World" if ent == "World" else ent
            title = "Objects launched into space per year" + ("" if ent == "World" else f" by {the(ent)}")
            it = fresh_item("tt_space", ent.lower().replace(" ", "-"), title, "objects", "space", region, w, 5 + seed % 4, None,
                            extra_note="Satellites, probes, crewed spacecraft and landers registered with the UN; launch vehicles are not counted.")
            if it:
                out.append(it)
    return out


def gas_series():
    series = {"gasoline": {}, "diesel": {}}
    for r in load_csv("tt_gas"):
        key = "gasoline" if (r["fuel"], r["grade"], r["formulation"]) == ("gasoline", "regular", "all") else "diesel" if (r["fuel"], r["grade"]) == ("diesel", "all") else None
        v = num(r["price"])
        if key and v is not None:
            y, m = int(r["date"][:4]), int(r["date"][5:7])
            series[key].setdefault((y, m), []).append(v)
    out = []
    for fuel, months in series.items():
        pts = sorted((mx(y, m), sum(v) / len(v)) for (y, m), v in months.items())
        last_y, last_m = max(months)
        if len(months[(last_y, last_m)]) < 4:
            pts = pts[:-1]  # incomplete last month
        n = len(pts)
        seed = h("gas:" + fuel)
        for W, back in [(36, 0), (36, 30), (30, 60), (36, 160)]:
            if n < W + back:
                continue
            w = pts[n - W - back:n - back]
            label = "a gallon of regular gasoline" if fuel == "gasoline" else "a gallon of diesel"
            it = fresh_item("tt_gas", fuel, f"US price of {label}", "USD per gallon", "energy", "United States",
                            [(x, round(v, 3)) for x, v in w], 6 + seed % 6, None, zero=False, monthly=True,
                            extra_note="Monthly average of the EIA's weekly US retail prices, taxes included.")
            if it:
                out.append(it)
    return out


def fresh_series():
    return steam_series() + stock_series() + space_series() + gas_series()


# ---------------------------------------------------------------- groups (bars, order, higher)

GROUP_PLANS = [
    ("pop", 2023, "linear", "had more people in {y}"), ("pop", 1960, "linear", "had more people in {y}"),
    ("e0", 2023, "linear", "had a higher life expectancy in {y}"), ("e0", 1970, "linear", "had a higher life expectancy in {y}"),
    ("old", 2023, "linear", "had a larger share of people aged 65+ in {y}"),
    ("co2_pc", 2023, "linear", "emitted more CO₂ per person in {y}"), ("co2_mt", 2023, "log", "emitted more CO₂ in {y}"),
    ("elec_pc", 2024, "linear", "generated more electricity per person in {y}"),
    ("energy_pc", 2024, "linear", "used more energy per person in {y}"),
    ("renew_share", 2024, "linear", "got a larger share of its electricity from renewables in {y}"),
    ("coal_share", 2024, "linear", "got a larger share of its electricity from coal in {y}"),
    ("solar_share", 2024, "linear", "got a larger share of its electricity from solar in {y}"),
    ("nuclear_share", 2024, "linear", "got a larger share of its electricity from nuclear in {y}"),
]


def group_items():
    out = []
    for ind, year, scale, prop in GROUP_PLANS:
        get, meta = IND[ind]
        for theme, members in THEMES.items():
            vals = []
            for name in members:
                c = BY_NAME[name]
                v = get(c, year)
                if v is not None and v > 0:
                    vals.append({"name": name, "value": sig(v), **({"cc": ISO2[c[3]]} if c[3] in ISO2 else {})})
            if len(vals) < 5:
                continue
            vs = sorted(v["value"] for v in vals)
            # need spread, otherwise ordering is noise
            distinct = sum(1 for a, b in zip(vs, vs[1:]) if b > a * 1.04)
            if distinct < 4:
                continue
            close = sum(1 for a, b in zip(vs, vs[1:]) if b < a * 1.25) / (len(vs) - 1)
            d = diff_level(close, [0.15, 0.3, 0.45, 0.6])
            if ind == "nuclear_share" and sum(1 for v in vals if v["value"] > 1) < 5:
                continue
            out.append({
                "id": f"group:{ind}:{year}:{h(theme):08x}",
                "v": 1, "type": "group", "games": ["bars", "higher"], "topic": meta["topic"], "difficulty": d,
                "status": "approved", "source": ind_source(ind), "addedAt": ADDED, "review": RULE,
                "title": f"{meta['label']}, {year}", "property": prop.format(y=year), "unit": meta["unit"], "year": year,
                "items": vals, "scale": scale, "tags": [ind, theme],
                "explain": f"{meta['label']} in {year} across {theme.lower()}: highest {max(vals, key=lambda v: v['value'])['name']} ({fmt(vs[-1], meta['unit'])}), lowest {min(vals, key=lambda v: v['value'])['name']} ({fmt(vs[0], meta['unit'])}).",
            })
    out += peak_groups()
    return out


def peak_groups():
    rows = [r for r in load_csv("tt_peaks") if r["HEIGHTM"] and r["PSTATUS_FACTOR"] == "Climbed"]
    famous = ["Everest", "Kangchenjunga", "Lhotse", "Makalu", "Cho Oyu", "Dhaulagiri I", "Manaslu", "Annapurna I",
              "Ama Dablam", "Pumori", "Nuptse", "Baruntse", "Island Peak", "Gyachung Kang", "Himlung Himal", "Annapurna II", "Gangapurna", "Tilicho", "Lobuje East", "Mera Peak"]
    by = {r["PKNAME"]: r for r in rows}
    pool = [by[n] for n in famous if n in by]
    out = []
    for k in range(6):
        pick = sorted(pool, key=lambda r: h(f"{k}:{r['PKNAME']}"))[:6]
        items = [{"name": r["PKNAME"], "value": int(r["HEIGHTM"])} for r in pick]
        out.append({
            "id": f"group:peaks:{k}", "v": 1, "type": "group", "games": ["bars", "higher"], "topic": "nature", "difficulty": 4,
            "status": "approved", "source": source("tt_peaks"), "addedAt": ADDED, "review": RULE,
            "title": "Height of Himalayan peaks", "property": "is the higher mountain", "unit": "m", "items": items, "scale": "linear",
            "tags": ["peaks"], "explain": "Peak heights as listed in The Himalayan Database (Nepal).",
        })
    return out


# ---------------------------------------------------------------- distributions (slice)

ELEC_SOURCES = [("Coal", "coal_electricity", "#5B5B66"), ("Gas", "gas_electricity", "#F59E0B"), ("Oil", "oil_electricity", "#8B5E3C"),
                ("Nuclear", "nuclear_electricity", "#A78BFA"), ("Hydro", "hydro_electricity", "#3B82F6"), ("Wind", "wind_electricity", "#34D399"),
                ("Solar", "solar_electricity", "#FACC15"), ("Bioenergy & other", "other_renewable_electricity", "#84CC16")]

ENERGY_SOURCES = [("Coal", "coal_consumption", "#5B5B66"), ("Oil", "oil_consumption", "#8B5E3C"), ("Gas", "gas_consumption", "#F59E0B"),
                  ("Nuclear", "nuclear_consumption", "#A78BFA"), ("Hydro", "hydro_consumption", "#3B82F6"), ("Wind", "wind_consumption", "#34D399"),
                  ("Solar", "solar_consumption", "#FACC15"), ("Other renewables", "other_renewable_consumption", "#84CC16")]

CO2_SOURCES = [("Coal", "coal_co2", "#5B5B66"), ("Oil", "oil_co2", "#8B5E3C"), ("Gas", "gas_co2", "#F59E0B"),
               ("Cement", "cement_co2", "#A1A1AA"), ("Flaring", "flaring_co2", "#F97316"), ("Other industry", "other_industry_co2", "#14B8A6")]


def merge_small(cats, total, min_share=3.0):
    big = [c for c in cats if 100 * c["value"] / total >= min_share]
    small = [c for c in cats if 100 * c["value"] / total < min_share]
    if small:
        big.append({"name": "Other", "value": sum(c["value"] for c in small), "color": "#71717A"})
    return big


def distribution_items():
    out = []
    for c in COUNTRIES:
        for year in (2000, 2012, 2024):
            r = energy.get((c[1], year))
            if r:
                out += dist_from(c, year, r, ELEC_SOURCES, "elec", "Electricity generation by source", "TWh", "energy",
                                 num(r["electricity_generation"]), "owid_energy")
        for year in (2023,):
            r = energy.get((c[1], year))
            if r and c[5] <= 2:
                out += dist_from(c, year, r, ENERGY_SOURCES, "energy", "Primary energy by source", "TWh", "energy",
                                 num(r["primary_energy_consumption"]), "owid_energy")
            r2 = co2.get((c[1], year))
            if r2 and c[5] <= 2:
                out += dist_from(c, year, r2, CO2_SOURCES, "co2", "CO₂ emissions by source", "million tonnes", "nature",
                                 num(r2["co2"]), "owid_co2")
        for year in (1960, 2023):
            t = wpp_total(c[2], year)
            if not t:
                continue
            m, f = popM[c[2]][year], popF[c[2]][year]
            kids = sum(m[:15]) + sum(f[:15])
            work = sum(m[15:65]) + sum(f[15:65])
            old = sum(m[65:]) + sum(f[65:])
            out.append({
                "id": f"dist:age:{c[3]}:{year}", "v": 1, "type": "distribution", "games": ["slice"], "topic": "society",
                "difficulty": 2 + (c[5] > 1) + (year < 2000), "status": "approved",
                "source": source("wpp_pop_m", note="Sum of UN WPP 2024 estimates by single age and sex."), "addedAt": ADDED, "review": RULE,
                "title": f"{c[0]} by age, {year}", "subtitle": f"Population of {c[0]} by age group, {year}",
                "total": sig(t / 1000), "totalUnit": "million people",
                "categories": [{"name": "Children (0–14)", "value": sig(kids / 1000), "color": "#38BDF8"},
                               {"name": "Working age (15–64)", "value": sig(work / 1000), "color": "#A78BFA"},
                               {"name": "65 and older", "value": sig(old / 1000), "color": "#F472B6"}],
                "explain": f"In {year}, {100 * kids / t:.1f}% of people in {c[0]} were under 15 and {100 * old / t:.1f}% were 65 or older.",
                "tags": ["age", c[3]],
            })
    return out


def dist_from(c, year, r, spec, key, label, unit, topic, total, src):
    cats = []
    for name, col, color in spec:
        v = num(r.get(col))
        if v is None:
            return []
        if v > 0:
            cats.append({"name": name, "value": v, "color": color})
    s = sum(x["value"] for x in cats)
    if not total or s <= 0 or abs(s - total) / total > 0.02:
        return []  # categories must really add up to the published total
    cats = merge_small(cats, s)
    if len(cats) < 3:
        return []
    for x in cats:
        x["value"] = sig(x["value"])
    top = max(cats, key=lambda x: x["value"])
    even = 1 - max(x["value"] for x in cats) / s
    d = diff_level(even * 0.8 + 0.08 * (len(cats) - 3) + 0.05 * (c[5] - 1), [0.2, 0.32, 0.45, 0.6])
    return [{
        "id": f"dist:{key}:{c[3]}:{year}", "v": 1, "type": "distribution", "games": ["slice", "bars"], "topic": topic, "difficulty": d,
        "status": "approved", "source": source(src), "addedAt": ADDED, "review": RULE,
        "title": f"{c[0]}, {year}", "subtitle": f"{label}, {c[0]}, {year}", "total": sig(s), "totalUnit": unit, "categories": cats,
        "explain": f"{top['name']} was the largest source in {c[0]} in {year}: {100 * top['value'] / s:.1f}% of {fmt(s, unit)}.",
        "tags": [key, c[3]],
    }]


# ---------------------------------------------------------------- facts (percent, range, match)

def fact(id_, games, topic, d, src, question, value, unit, precision, scale, year=None, region=None, clue=None, kind=None, explain=None):
    it = {
        "id": id_, "v": 1, "type": "fact", "games": games, "topic": topic, "difficulty": d, "status": "approved",
        "source": src, "addedAt": ADDED, "review": RULE, "question": question, "value": value, "unit": unit,
        "precision": precision, "scale": scale,
    }
    if year is not None:
        it["year"] = year
    if region:
        it["region"] = region
    if clue:
        it["clue"] = clue
    if kind:
        it["numberKind"] = kind
    if explain:
        it["explain"] = explain
    return it


PERCENT_PLANS = [
    ("renew_share", 2024, "What share of electricity in {c} came from renewable sources in {y}?"),
    ("coal_share", 2024, "What share of electricity in {c} was generated from coal in {y}?"),
    ("nuclear_share", 2024, "What share of electricity in {c} came from nuclear power in {y}?"),
    ("solar_share", 2024, "What share of electricity in {c} came from solar power in {y}?"),
    ("old", 2023, "What share of people in {c} were 65 or older in {y}?"),
    ("old", 1960, "What share of people in {c} were 65 or older in {y}?"),
]


def fact_items():
    out = []
    for ind, year, q in PERCENT_PLANS:
        get, meta = IND[ind]
        for c in COUNTRIES:
            if c[5] > 2:
                continue
            v = get(c, year)
            if v is None or v < 0.5:
                continue
            d = diff_level(abs(v - 30) / 100 + 0.1 * (c[5] - 1), [0.12, 0.25, 0.4, 0.55])
            out.append(fact(f"fact:{ind}:{c[3]}:{year}", ["percent"], meta["topic"], 6 - d, ind_source(ind),
                            q.format(c=the(c[0]), y=year), round(v, 1), "%", 0.1, "linear", year, c[0], kind="percent",
                            explain=f"{meta['label']} in {the(c[0])} in {year}: {v:.1f}%."))
    # world-level shares from OWID energy
    w = energy.get(("World", 2024))
    for col, q in [("renewables_share_elec", "What share of the world's electricity came from renewable sources in 2024?"),
                   ("solar_share_elec", "What share of the world's electricity came from solar power in 2024?"),
                   ("wind_share_elec", "What share of the world's electricity came from wind power in 2024?"),
                   ("coal_share_elec", "What share of the world's electricity was generated from coal in 2024?"),
                   ("nuclear_share_elec", "What share of the world's electricity came from nuclear power in 2024?"),
                   ("hydro_share_elec", "What share of the world's electricity came from hydropower in 2024?"),
                   ("fossil_share_energy", "What share of the world's primary energy came from fossil fuels in 2024?"),
                   ("low_carbon_share_elec", "What share of the world's electricity came from low-carbon sources (renewables and nuclear) in 2024?")]:
        v = num(w[col]) if w else None
        if v is not None:
            out.append(fact(f"fact:world:{col}:2024", ["percent"], "energy", 2, source("owid_energy"), q, round(v, 1), "%", 0.1, "linear", 2024, "World", kind="percent"))
    for c in COUNTRIES:
        r = co2.get((c[1], 2023))
        v = num(r["share_global_co2"]) if r else None
        if v is not None and v >= 1 and c[5] <= 2:
            out.append(fact(f"fact:share_global_co2:{c[3]}:2023", ["percent"], "nature", 3, source("owid_co2"),
                            f"What share of the world's CO₂ emissions came from {the(c[0])} in 2023?", round(v, 1), "%", 0.1, "linear", 2023, c[0], kind="percent"))
    # range facts: populations, life expectancy, per-capita values
    for c in COUNTRIES:
        p = wpp_total(c[2], 2023)
        if p and c[5] <= 2:
            out.append(fact(f"fact:pop:{c[3]}:2023", ["range", "match"], "society", 1 + c[5], ind_source("pop"),
                            f"How many people lived in {the(c[0])} in 2023?", round(p / 1000, 1), "million people", 0.1, "log", 2023, c[0],
                            clue=f"Population of {c[0]} in 2023, in millions", kind="millions"))
        v = e0.get(c[2], {}).get(2023)
        if v and c[5] <= 2:
            out.append(fact(f"fact:e0:{c[3]}:2023", ["range"], "health", 2 + c[5], ind_source("e0"),
                            f"What was the life expectancy at birth in {the(c[0])} in 2023?", round(v, 1), "years", 0.1, "linear", 2023, c[0]))
        r = energy.get((c[1], 2024))
        v = num(r["per_capita_electricity"]) if r else None
        if v and c[5] <= 1:
            out.append(fact(f"fact:elec_pc:{c[3]}:2024", ["range"], "energy", 4, source("owid_energy"),
                            f"How much electricity was generated per person in {the(c[0])} in 2024?", round(v), "kWh", 1, "log", 2024, c[0]))
        r = co2.get((c[1], 2023))
        v = num(r["co2_per_capita"]) if r else None
        if v and c[5] <= 1:
            out.append(fact(f"fact:co2_pc:{c[3]}:2023", ["range"], "nature", 4, source("owid_co2"),
                            f"How many tonnes of CO₂ were emitted per person in {the(c[0])} in 2023?", round(v, 2), "tonnes", 0.01, "log", 2023, c[0]))
    # peaks
    for r in load_csv("tt_peaks"):
        if r["HEIGHTM"] and int(r["HEIGHTM"]) >= 8000 and r["PSTATUS_FACTOR"] == "Climbed" and r["PKNAME"] in (
                "Everest", "Kangchenjunga", "Lhotse", "Makalu", "Cho Oyu", "Dhaulagiri I", "Manaslu", "Annapurna I"):
            out.append(fact(f"fact:peak:{r['PEAKID']}", ["range", "match"], "nature", 3, source("tt_peaks"),
                            f"How high is {r['PKNAME']}, in metres?", int(r["HEIGHTM"]), "m", 1, "linear", None, "Nepal",
                            clue=f"Height of {r['PKNAME']} in metres", kind="metres"))
    # Mauna Loa, gold, brent by year
    for r in load_csv("dh_co2ppm"):
        y = int(r["Year"])
        if y % 5 == 0 or y >= 2020:
            out.append(fact(f"fact:co2ppm:{y}", ["range"], "nature", 4, source("dh_co2ppm"),
                            f"What was the average CO₂ concentration at Mauna Loa in {y}, in parts per million?", round(float(r["Mean"]), 2), "ppm", 0.01, "linear", y, "World"))
    for r in load_csv("dh_gold"):
        y = int(r["Date"][:4])
        if 1970 <= y <= 2025 and y % 5 == 0:
            out.append(fact(f"fact:gold:{y}", ["range"], "economy", 4, source("dh_gold"),
                            f"What was the average price of one troy ounce of gold in {y}, in US dollars?", round(float(r["Price"]), 2), "USD", 0.01, "log", y))
    return out


# ---------------------------------------------------------------- events (when, match)

NOBEL_FAMOUS = {
    "Albert Einstein", "Marie Curie, née Sklodowska", "Niels Henrik David Bohr", "Max Karl Ernst Ludwig Planck", "Wilhelm Conrad Röntgen",
    "Ernest Hemingway", "Martin Luther King Jr.", "Nelson Mandela", "Barack H. Obama", "Malala Yousafzai", "Bob Dylan", "Mother Teresa",
    "Alexander Fleming", "Francis Harry Compton Crick", "James Dewey Watson", "Werner Karl Heisenberg", "Erwin Schrödinger", "Paul Adrien Maurice Dirac",
    "Richard P. Feynman", "Enrico Fermi", "Linus Carl Pauling", "Toni Morrison", "Gabriel García Márquez", "Kazuo Ishiguro", "Rabindranath Tagore",
    "Winston Leonard Spencer Churchill", "Jimmy Carter", "Desmond Mpilo Tutu", "Dalai Lama (Tenzin Gyatso)", "Mikhail Sergeyevich Gorbachev",
    "Kofi Annan", "Al Gore", "Albert Schweitzer", "Peter Higgs", "Guglielmo Marconi", "Ivan Petrovich Pavlov", "Robert Koch", "Ernest Rutherford",
    "Thomas Mann", "Hermann Hesse", "Albert Camus", "Jean-Paul Sartre", "Pablo Neruda", "Henry Kissinger", "Woodrow Wilson", "Theodore Roosevelt",
    "Aung San Suu Kyi", "Lech Walesa", "Elie Wiesel", "Kip S. Thorne", "Stephen Hawking", "Doris Lessing", "Orhan Pamuk", "Alice Munro",
}


def event(id_, games, topic, d, src, question, label, year, explain=None, tags=None):
    it = {"id": id_, "v": 1, "type": "event", "games": games, "topic": topic, "difficulty": d, "status": "approved",
          "source": src, "addedAt": ADDED, "review": RULE, "question": question, "label": label, "year": year}
    if explain:
        it["explain"] = explain
    if tags:
        it["tags"] = tags
    return it


def lang_question(title):
    return f"In which year was the programming language {title} first released or publicly described?"


LANG_YEARS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "curated", "language_years.json"))) if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), "curated", "language_years.json")) else {}
# Hand-checked corrections with a primary source.
LANG_FIXES = {
    "scheme": {
        "question": "In which year was the programming language Scheme first described in a published paper (Sussman & Steele, MIT AI Memo 349)?",
        "label": "Scheme first described (MIT AI Memo 349)",
        "year": 1975,
        "explain": "Sussman and Steele described Scheme in “Scheme: An Interpreter for Extended Lambda Calculus”, MIT AI Memo 349, December 1975.",
        "source": {"name": "MIT DSpace: AI Memo 349 (Sussman & Steele, 1975)", "url": "https://dspace.mit.edu/entities/publication/83ae1e70-c572-430d-abc1-c52725abfefb", "retrieved": "2026-12-16", "license": "Citation (facts)"},
        "review": {"by": "admin", "at": "2026-12-16", "note": "Ben: PLDB 1970 was wrong; MIT CSAIL and the 1975 memo give 1975"},
    },
}


def event_items():
    out = []
    for r in load_csv("tt_pixar"):
        if not r["release_date"] or r["release_date"] == "NA":
            continue
        y = int(r["release_date"][:4])
        out.append(event(f"event:pixar:{r['number']}", ["when", "match"], "entertainment", 2 if int(r["number"]) <= 12 else 3,
                         source("tt_pixar", url="https://en.wikipedia.org/wiki/List_of_Pixar_films"),
                         f"In which year was Pixar's “{r['film']}” released in US cinemas?", f"Pixar's {r['film']} hits cinemas", y,
                         f"“{r['film']}” was released on {r['release_date']} and is Pixar feature film no. {r['number']}.", ["pixar"]))
    seen = set()
    for r in load_csv("tt_nobel"):
        name = r["full_name"]
        if name not in NOBEL_FAMOUS or (name, r["category"]) in seen:
            continue
        seen.add((name, r["category"]))
        y = int(r["prize_year"])
        short = name.split(",")[0].replace(" Henrik David", "").replace(" Karl Ernst Ludwig", "").replace(" Conrad", "")
        out.append(event(f"event:nobel:{r['laureate_id']}:{r['category'].lower()}", ["when", "match"], "history", 3,
                         source("tt_nobel", url="https://www.nobelprize.org/prizes/lists/all-nobel-prizes/"),
                         f"In which year did {short} receive the Nobel Prize in {r['category']}?", f"{short} wins the Nobel Prize in {r['category']}", y,
                         f"{short}: Nobel Prize in {r['category']} {y}{(' – ' + r['motivation'].strip(chr(34))) if r['motivation'] and r['motivation'] != 'NA' else ''}.",
                         ["nobel"]))
    langs = [r for r in load_csv("tt_languages") if r["type"] == "pl" and r["appeared"] not in ("NA", "") and r["language_rank"] not in ("NA", "")]
    langs.sort(key=lambda r: int(r["language_rank"]))
    for r in langs[:70]:
        y = int(r["appeared"])
        if y < 1940:
            continue
        url = r["wikipedia"] if r["wikipedia"] not in ("NA", "") else f"https://pldb.io/concepts/{r['pldb_id']}.html"
        it = event(f"event:lang:{r['pldb_id']}", ["when", "match"], "technology", 3 if int(r["language_rank"]) < 25 else 4,
                   source("tt_languages", url=url), lang_question(r["title"]),
                   f"{r['title']} (programming language) first appears", y,
                   f"PLDB and Wikipedia both give {y} as the year {r['title']} first appeared (first release or published description).", ["language"])
        # Only years two sources agree on (scripts/content/verify_languages.py). Ben, 16.12.: PLDB said 1970 for Scheme, MIT says 1975.
        check = LANG_YEARS.get(r["pldb_id"])
        if r["pldb_id"] in LANG_FIXES:
            it.update(LANG_FIXES[r["pldb_id"]])
        elif not check or not check.get("agree"):
            it["status"] = "archived"
            it["review"] = {"by": "rule", "at": "2026-12-16", "note": f"year not confirmed: PLDB {y}, Wikipedia {check.get('wikipedia') if check else 'n/a'}"}
        out.append(it)
    films = [r for r in load_csv("tt_movies") if num(r["worldwide_gross"])]
    films.sort(key=lambda r: -float(r["worldwide_gross"]))
    pixar_titles = {r["film"] for r in load_csv("tt_pixar")}
    for r in films[:160]:
        if r["movie"] in pixar_titles:
            continue
        m, d_, y = r["release_date"].split("/")
        y = int(y)
        out.append(event(f"event:film:{h(r['movie']):08x}", ["when"], "entertainment", 2 if float(r["worldwide_gross"]) > 8e8 else 3,
                         source("tt_movies"), f"In which year was “{r['movie']}” released in US cinemas?",
                         f"“{r['movie']}” opens in US cinemas", y, f"US release date: {y}-{int(m):02d}-{int(d_):02d} ({r['distributor']}).", ["film"]))
    for r in load_csv("tt_peaks"):
        if r["HEIGHTM"] and int(r["HEIGHTM"]) >= 7000 and r["PYEAR"] not in ("NA", "") and r["PSTATUS_FACTOR"] == "Climbed":
            if int(r["HEIGHTM"]) < 8000 and r["PKNAME"] not in ("Ama Dablam", "Pumori", "Nuptse", "Annapurna II", "Himlung Himal", "Baruntse"):
                continue
            if r["PKNAME"] not in ("Everest", "Kangchenjunga", "Lhotse", "Makalu", "Cho Oyu", "Dhaulagiri I", "Manaslu", "Annapurna I",
                                   "Ama Dablam", "Pumori", "Nuptse", "Annapurna II", "Himlung Himal", "Baruntse"):
                continue
            y = int(r["PYEAR"])
            out.append(event(f"event:ascent:{r['PEAKID']}", ["when", "match"], "history", 3 if r["PKNAME"] == "Everest" else 4,
                             source("tt_peaks"), f"In which year was {r['PKNAME']} ({int(r['HEIGHTM']):,} m) first climbed?",
                             f"First ascent of {r['PKNAME']}", y,
                             f"First ascent of {r['PKNAME']} in {y} by {r['PSMTNOTE'] if r['PSMTNOTE'] not in ('NA', '') else r['PSUMMITERS'] if r['PSUMMITERS'] != 'NA' else 'an expedition from ' + r['PCOUNTRY']}.",
                             ["ascent"]))
    return out



# ---------------------------------------------------------------- additions 2026-12-17
# New items become eligible for dailies from ADDED2, so days already composed or
# published keep exactly the pool they were built from.

ADDED2 = "2026-12-17"

# First orbital flight per astronaut as the dataset records it. Two famous names are
# left out on purpose: Alan Shepard (the dataset skips his 1961 suborbital flight) and
# Yang Liwei (the dataset gives 2005; Shenzhou 5 flew in 2003).
ASTRONAUTS = {
    "Gagarin, Yuri": "Yuri Gagarin", "Titov, Gherman": "Gherman Titov", "Glenn, John H., Jr.": "John Glenn",
    "Tereshkova, Valentina": "Valentina Tereshkova", "Leonov, Aleksei": "Alexei Leonov", "Armstrong, Neil A.": "Neil Armstrong",
    "Aldrin, Edwin Eugene, Jr.": "Buzz Aldrin", "Collins, Michael": "Michael Collins", "Lovell, James A., Jr.": "Jim Lovell",
    "Cernan, Eugene A.": "Eugene Cernan", "Jahn, Sigmund": "Sigmund Jähn", "Chrétien, Jean-Loup": "Jean-Loup Chrétien",
    "Savitskaya, Svetlana": "Svetlana Savitskaya", "Merbold, Ulf": "Ulf Merbold", "Ride, Sally K.": "Sally Ride",
    "Bluford, Guion S., Jr.": "Guion Bluford", "Polyakov, Valeri": "Valeri Polyakov", "Krikalev, Sergei": "Sergei Krikalev",
    "Akiyama, Toyohiro": "Toyohiro Akiyama", "Helen Sharman": "Helen Sharman", "Jemison, Mae C.": "Mae Jemison",
    "Ochoa, Ellen": "Ellen Ochoa", "Mukai, Chiaki": "Chiaki Mukai", "Chris Hadfield": "Chris Hadfield",
    "Collins, Eileen M.": "Eileen Collins", "André-Deshays, Claudie (Haigneré)": "Claudie Haigneré", "Chawla, Kalpana": "Kalpana Chawla",
    "Kelly, Scott J.": "Scott Kelly", "Tito, Dennis Anthony": "Dennis Tito", "Whitson, Peggy A.": "Peggy Whitson",
    "Ramon, Ilan": "Ilan Ramon", "Parmitano, Luca": "Luca Parmitano", "Gerst, Alexander": "Alexander Gerst",
    "Peake, Timothy Nigel": "Tim Peake", "Pesquet, Thomas": "Thomas Pesquet", "Wakata, Koichi": "Koichi Wakata",
}

# Tour de France: first win per rider. Titles that were stripped or awarded later are left out.
TDF_RIDERS = {"Eddy Merckx", "Bernard Hinault", "Jacques Anquetil", "Miguel Induráin", "Greg LeMond", "Laurent Fignon", "Fausto Coppi",
              "Gino Bartali", "Louison Bobet", "Marco Pantani", "Jan Ullrich", "Alberto Contador", "Cadel Evans", "Bradley Wiggins",
              "Chris Froome", "Vincenzo Nibali", "Geraint Thomas", "Egan Bernal", "Felice Gimondi", "Bernard Thévenet", "Joop Zoetemelk",
              "Stephen Roche", "Pedro Delgado", "Carlos Sastre", "Lucien Van Impe", "Federico Bahamontes"}

# Smithsonian names -> common names. Only volcanoes whose summit is the listed elevation.
VOLCANOES = {
    "Etna": "Mount Etna", "Vesuvius": "Mount Vesuvius", "Fujisan": "Mount Fuji", "Mauna Kea": "Mauna Kea", "Mauna Loa": "Mauna Loa",
    "Kilauea": "Kīlauea", "Pinatubo": "Mount Pinatubo", "St. Helens": "Mount St. Helens", "Rainier": "Mount Rainier",
    "Popocatepetl": "Popocatépetl", "Cotopaxi": "Cotopaxi", "Erebus": "Mount Erebus", "Hekla": "Hekla", "Eyjafjallajokull": "Eyjafjallajökull",
    "Stromboli": "Stromboli", "Tenerife": "Teide (Tenerife)", "Pico": "Mount Pico (Azores)", "Ararat": "Mount Ararat", "Elbrus": "Mount Elbrus",
    "Damavand": "Mount Damavand", "Merapi": "Mount Merapi", "Tambora": "Mount Tambora", "Ruapehu": "Mount Ruapehu", "Taranaki": "Mount Taranaki",
    "Nyiragongo": "Mount Nyiragongo", "Shasta": "Mount Shasta", "Hood": "Mount Hood", "Baker": "Mount Baker", "Soufriere Hills": "Soufrière Hills",
    "Pelee": "Mount Pelée", "Villarrica": "Villarrica", "Agung": "Mount Agung", "Cameroon": "Mount Cameroon", "Colima": "Volcán de Colima",
    "Arenal": "Arenal", "Calbuco": "Calbuco", "Erta Ale": "Erta Ale", "Sinabung": "Mount Sinabung", "Fuego": "Volcán de Fuego",
    "Pacaya": "Pacaya", "Sabancaya": "Sabancaya", "Licancabur": "Licancabur", "Klyuchevskoy": "Klyuchevskaya Sopka", "Asosan": "Mount Aso",
    "Asamayama": "Mount Asama", "Unzendake": "Mount Unzen", "Ojos del Salado, Nevados": "Ojos del Salado", "Lengai, Ol Doinyo": "Ol Doinyo Lengai",
    "Fournaise, Piton de la": "Piton de la Fournaise", "Changbaishan": "Paektu Mountain", "Grimsvotn": "Grímsvötn", "Katla": "Katla",
}

EXTRA_PERCENT = [
    ("wind_share_elec", "wind power", "Share of electricity from wind"),
    ("hydro_share_elec", "hydropower", "Share of electricity from hydropower"),
    ("gas_share_elec", "natural gas", "Share of electricity from gas"),
]


def stamp(items):
    for it in items:
        it["addedAt"] = ADDED2
        it["review"] = {**RULE, "at": ADDED2}
    return items


def fact_items_v2():
    out = []
    for col, what, label in EXTRA_PERCENT:
        for c in COUNTRIES:
            if c[5] > 2:
                continue
            r = energy.get((c[1], 2024))
            v = num(r[col]) if r else None
            if v is None or v < 0.5:
                continue
            d = diff_level(abs(v - 30) / 100 + 0.1 * (c[5] - 1), [0.12, 0.25, 0.4, 0.55])
            verb = "was generated from" if what == "natural gas" else "came from"
            out.append(fact(f"fact:{col}:{c[3]}:2024", ["percent"], "energy", 6 - d, source("owid_energy"),
                            f"What share of electricity in {the(c[0])} {verb} {what} in 2024?", round(v, 1), "%", 0.1, "linear", 2024, c[0],
                            kind="percent", explain=f"{label} in {the(c[0])} in 2024: {v:.1f}%."))
    for c in COUNTRIES:
        if c[5] > 2:
            continue
        v = wpp_share_under15(c[2], 2023)
        if v:
            out.append(fact(f"fact:young:{c[3]}:2023", ["percent"], "society", 2 + c[5], ind_source("old", "Computed from UN WPP 2024 population estimates by single age and sex."),
                            f"What share of people in {the(c[0])} were younger than 15 in 2023?", round(v, 1), "%", 0.1, "linear", 2023, c[0],
                            kind="percent", explain=f"Children under 15 in {the(c[0])} in 2023: {v:.1f}% of the population."))
        p = wpp_total(c[2], 1950)
        if p:
            out.append(fact(f"fact:pop:{c[3]}:1950", ["range", "match"] if c[5] == 1 else ["range"], "society", 2 + c[5], ind_source("pop"),
                            f"How many people lived in {the(c[0])} in 1950?", round(p / 1000, 1), "million people", 0.1, "log", 1950, c[0],
                            clue=f"Population of {c[0]} in 1950, in millions" if c[5] == 1 else None, kind="millions"))
        v = e0.get(c[2], {}).get(1950)
        if v:
            out.append(fact(f"fact:e0:{c[3]}:1950", ["range"], "health", 3 + min(c[5], 2), ind_source("e0"),
                            f"What was the life expectancy at birth in {the(c[0])} in 1950?", round(v, 1), "years", 0.1, "linear", 1950, c[0]))
    vol = {r["volcano_name"]: r for r in load_csv("tt_volcano")}
    for key, name in VOLCANOES.items():
        r = vol.get(key)
        if not r or not num(r["elevation"]) or num(r["elevation"]) < 100:
            continue
        m = int(num(r["elevation"]))
        out.append(fact(f"fact:volcano:{r['volcano_number']}", ["range", "match"], "nature", 3 if m > 3000 else 4,
                        source("tt_volcano", url=f"https://volcano.si.edu/volcano.cfm?vn={r['volcano_number']}"),
                        f"How high is {name}, in metres above sea level?", m, "m", 1, "linear", None, r["country"],
                        clue=f"Height of {name} in metres", kind="metres",
                        explain=f"The Smithsonian Global Volcanism Program lists {name} ({r['country']}) at {m:,} m."))
    for r in load_csv("tt_pixar"):
        if num(r["run_time"]):
            out.append(fact(f"fact:pixar_runtime:{r['number']}", ["range", "match"], "entertainment", 3, source("tt_pixar", url="https://en.wikipedia.org/wiki/List_of_Pixar_films"),
                            f"How long is Pixar's “{r['film']}”, in minutes?", int(num(r["run_time"])), "minutes", 1, "linear", int(r["release_date"][:4]) if r["release_date"][:4].isdigit() else None,
                            clue=f"Running time of “{r['film']}” in minutes", kind="minutes"))
    films = [r for r in load_csv("tt_movies") if num(r["worldwide_gross"]) and num(r["production_budget"])]
    films.sort(key=lambda r: -float(r["worldwide_gross"]))
    for r in films[:120]:
        b = num(r["production_budget"])
        y = int(r["release_date"].split("/")[2])
        out.append(fact(f"fact:budget:{h(r['movie']):08x}", ["range"], "entertainment", 3 if b >= 1e8 else 4, source("tt_movies"),
                        f"What was the production budget of “{r['movie']}” ({y}), in US dollars?", round(b), "USD", 1, "log", y,
                        explain=f"The Numbers lists a production budget of ${b:,.0f} for “{r['movie']}”."))
    for r in load_csv("tt_billboard"):
        w = int(r["weeks_at_number_one"])
        if w >= 10:
            song, artist = r["song"], r["artist"]
            out.append(fact(f"fact:no1weeks:{h(song + artist):08x}", ["range", "match"], "entertainment", 3, source("tt_billboard"),
                            f"How many weeks did “{song}” by {artist} spend at No. 1 on the Billboard Hot 100?", w, "weeks", 1, "linear", int(r["date"][:4]),
                            clue=f"Weeks at No. 1 for “{song}” ({artist})", kind="weeks"))
    peaks = {"Ama Dablam", "Pumori", "Nuptse", "Annapurna II", "Himlung Himal", "Baruntse"}
    for r in load_csv("tt_peaks"):
        if r["PKNAME"] in peaks and r["HEIGHTM"]:
            out.append(fact(f"fact:peak:{r['PEAKID']}", ["range", "match"], "nature", 4, source("tt_peaks"),
                            f"How high is {r['PKNAME']}, in metres?", int(r["HEIGHTM"]), "m", 1, "linear", None, "Nepal",
                            clue=f"Height of {r['PKNAME']} in metres", kind="metres"))
    for r in load_csv("tt_tdf"):
        y = int(r["start_date"][:4])
        if y % 10 in (0, 5) and num(r["distance"]):
            out.append(fact(f"fact:tdf_km:{y}", ["range"], "sport", 4, source("tt_tdf", url="https://en.wikipedia.org/wiki/List_of_Tour_de_France_general_classification_winners"),
                            f"How long was the {y} Tour de France in total, in kilometres?", int(num(r["distance"])), "km", 1, "linear", y,
                            explain=f"The {y} Tour de France covered {int(num(r['distance'])):,} km; {r['winner_name']} won."))
    return stamp(out)


def event_items_v2():
    out = []
    for r in load_csv("tt_billboard"):
        w = int(r["weeks_at_number_one"])
        if w < 4:
            continue
        y = int(r["date"][:4])
        song, artist = r["song"], r["artist"]
        d = 2 if w >= 10 else 3 if w >= 6 else 4
        if y < 1975:
            d = min(5, d + 1)
        out.append(event(f"event:no1:{h(song + artist):08x}", ["when", "match"] if w >= 6 else ["when"], "entertainment", d, source("tt_billboard"),
                         f"In which year did “{song}” by {artist} first reach No. 1 on the Billboard Hot 100?",
                         f"“{song}” ({artist}) reaches No. 1 in the US", y,
                         f"“{song}” first topped the Billboard Hot 100 in the week of {r['date'][:10]} and stayed {w} weeks at No. 1.", ["billboard"]))
    for r in load_csv("tt_eurovision"):
        if r["winner"] != "TRUE" or r["section"] not in ("final", "grand-final"):
            continue
        y = int(r["year"])
        out.append(event(f"event:esc:{y}:{h(r['artist']):08x}", ["when", "match"], "entertainment", 2 if r["artist"] in ("ABBA", "Céline Dion", "Lordi", "Måneskin", "Conchita Wurst", "Lena", "Loreen") else 4,
                         source("tt_eurovision", url=r["event_url"]),
                         f"In which year did {r['artist']} win the Eurovision Song Contest with “{r['song']}”?",
                         f"“{r['song']}” ({r['artist']}) wins Eurovision", y,
                         f"{r['artist']} won for {r['artist_country']} in {r['host_city']} {y}.", ["eurovision"]))
    first = {}
    for r in load_csv("tt_astronauts"):
        if r["name"] in ASTRONAUTS:
            y = int(r["year_of_mission"])
            if r["name"] not in first or y < first[r["name"]][0]:
                first[r["name"]] = (y, r)
    for key, (y, r) in first.items():
        name = ASTRONAUTS[key]
        out.append(event(f"event:astronaut:{r['id']}", ["when", "match"], "space", 2 if y <= 1969 else 3,
                         source("tt_astronauts"), f"In which year did {name} first fly into orbit?", f"{name}'s first spaceflight", y,
                         f"{name} first flew in {y} ({r['mission_title']}).", ["astronaut"]))
    wins = {}
    for r in load_csv("tt_tdf"):
        n = r["winner_name"]
        if n in TDF_RIDERS:
            wins.setdefault(n, []).append(int(r["start_date"][:4]))
    for n, ys in wins.items():
        y = min(ys)
        tail = f"He won {len(ys)} times: {', '.join(map(str, sorted(ys)))}." if len(ys) > 1 else "It was his only win."
        out.append(event(f"event:tdf:{h(n):08x}", ["when"], "sport", 3 if len(ys) > 2 else 4,
                         source("tt_tdf", url="https://en.wikipedia.org/wiki/List_of_Tour_de_France_general_classification_winners"),
                         f"In which year did {n} win his first Tour de France?", f"{n} wins his first Tour de France", y,
                         f"{n} first won the Tour de France in {y}. {tail}", ["cycling"]))
    return stamp(out)

# ---------------------------------------------------------------- prices

MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]


def price_items():
    out = []
    rows = load_csv("tt_bigmac")
    for r in rows:
        y, m = int(r["date"][:4]), int(r["date"][5:7])
        name = {"Britain": "United Kingdom", "Euro area": "the euro area"}.get(r["name"], r["name"])
        if name not in BY_NAME and name != "the euro area":
            continue
        fame = BY_NAME[name][5] if name in BY_NAME else 1
        if fame > 2 or y not in (2000, 2005, 2010, 2015, 2020) or m not in (4, 7):
            continue
        if y != 2000 and m != 7:
            continue
        v = round(float(r["dollar_price"]), 2)
        when = f"{MONTHS[m - 1]} {y}"
        out.append({
            "id": f"price:bigmac:{r['iso_a3']}:{r['date']}", "v": 1, "type": "price", "games": ["price"], "topic": "everyday",
            "difficulty": 3 if name == "United States" else 4, "status": "approved", "source": source("tt_bigmac", url="https://github.com/TheEconomist/big-mac-data"),
            "addedAt": ADDED, "review": RULE, "title": f"A Big Mac in {name}", "question": f"What did a Big Mac cost in {name} in {when}, converted to US dollars?",
            "when": when, "year": y, "market": name, "currency": "USD", "priceKind": "average",
            "priceNote": f"Local menu price recorded by The Economist ({r['local_price']} {r['currency_code']}), converted at that month's exchange rate.",
            "value": v, "tags": ["bigmac"],
            "explain": f"The Economist recorded {float(r['local_price']):g} {r['currency_code']} for a Big Mac in {name} in {when} — {v:.2f} US dollars at {float(r['dollar_ex']):g} {r['currency_code']} per dollar.",
        })
    gas = [r for r in load_csv("tt_gas") if r["fuel"] == "gasoline" and r["grade"] == "regular" and r["formulation"] == "all"]
    by_year = defaultdict(list)
    for r in gas:
        by_year[int(r["date"][:4])].append(r)
    for y, rs in sorted(by_year.items()):
        if y < 1991 or y > 2025:
            continue
        july = [r for r in rs if r["date"][5:7] == "07"]
        if not july:
            continue
        r = july[0]
        v = round(float(r["price"]), 3)
        out.append({
            "id": f"price:gas:{r['date']}", "v": 1, "type": "price", "games": ["price"], "topic": "everyday", "difficulty": 3,
            "status": "approved", "source": source("tt_gas", url="https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=EMM_EPMR_PTE_NUS_DPG&f=W"),
            "addedAt": ADDED, "review": RULE, "title": "A gallon of regular gasoline in the US",
            "question": f"What was the average US retail price of a gallon of regular gasoline in the week of {MONTHS[6]} {int(r['date'][8:10])}, {y}?",
            "when": f"July {y}", "year": y, "market": "United States", "currency": "USD", "priceKind": "average",
            "priceNote": "U.S. EIA weekly average retail price, regular grade, all formulations, including taxes.", "value": v, "tags": ["gasoline"],
            "explain": f"The EIA weekly survey recorded an average of ${v:.3f} per gallon for the week of {r['date']}.",
        })
    peak = max(gas, key=lambda r: float(r["price"]))
    films = [r for r in load_csv("tt_movies") if num(r["worldwide_gross"]) and num(r["production_budget"])]
    films.sort(key=lambda r: -float(r["worldwide_gross"]))
    for r in films[:140]:
        y = int(r["release_date"].split("/")[2])
        b = float(r["production_budget"])
        out.append({
            "id": f"price:budget:{h(r['movie']):08x}", "v": 1, "type": "price", "games": ["price"], "topic": "entertainment",
            "difficulty": 3, "status": "approved", "source": source("tt_movies"), "addedAt": ADDED, "review": RULE,
            "title": f"“{r['movie']}” ({y})", "question": f"What was the reported production budget of “{r['movie']}” ({y})?",
            "when": str(y), "year": y, "market": "Film production", "currency": "USD", "priceKind": "budget",
            "priceNote": "Reported production budget as listed by The Numbers; studios rarely publish exact figures.", "value": b,
            "explain": f"Reported budget ${b:,.0f}; it went on to gross ${float(r['worldwide_gross']):,.0f} worldwide.", "tags": ["film"],
        })
    for r in load_csv("dh_gold"):
        y = int(r["Date"][:4])
        if 1960 <= y <= 2025 and y % 3 == 0:
            v = round(float(r["Price"]), 2)
            out.append({
                "id": f"price:gold:{y}", "v": 1, "type": "price", "games": ["price"], "topic": "economy", "difficulty": 4, "status": "approved",
                "source": source("dh_gold"), "addedAt": ADDED, "review": RULE, "title": "One troy ounce of gold",
                "question": f"What was the average price of one troy ounce of gold in {y}?", "when": str(y), "year": y, "market": "World market",
                "currency": "USD", "priceKind": "average", "priceNote": "Annual average, World Bank Commodity Markets (Pink Sheet).", "value": v, "tags": ["gold"],
            })
    return out


# Games that were retired from the hub; auction lots now feed "price".
RETIRED = {"auction": "price", "range": None, "order": None, "pyramid": None}


def live_games(items):
    out = []
    for it in items:
        games = []
        for g in it["games"]:
            g = RETIRED.get(g, g)
            if g and g not in games:
                games.append(g)
        if games:
            out.append({**it, "games": games})
    return out


SERIES_IMAGE = {"film": "movie", "bigmac": "bigmac", "gasoline": "gasoline", "gold": "gold"}


def with_series_images(items):
    """One freely licensed Commons photo per price series (see item_images.py),
    labelled in the game as a symbol image, never as the thing itself."""
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "curated", "item-images.src.json")
    found = json.load(open(path)).get("series", {}) if os.path.exists(path) else {}
    keep = ("src", "width", "height", "alt", "credit", "license", "sourceUrl")
    # The film's own poster (subject_images.py) beats the generic cinema photo.
    sp = os.path.join(OUT, "subject-images.json")
    subject = json.load(open(sp)) if os.path.exists(sp) else {}
    for it in items:
        rec = subject.get(it["id"])
        if rec and not it.get("image"):
            it["image"] = {**{k: rec[k] for k in keep if rec.get(k) is not None}, "kind": "object"}
    for it in items:
        rec = found.get(SERIES_IMAGE.get((it.get("tags") or [""])[0], ""))
        if rec and not it.get("image"):
            it["image"] = {**{k: rec[k] for k in keep}, "kind": "illustration"}
    return items


def write(name, items):
    items = live_games(items)
    items.sort(key=lambda x: x["id"])
    ids = [x["id"] for x in items]
    dup = {i for i in ids if ids.count(i) > 1}
    if dup:
        raise SystemExit(f"duplicate ids in {name}: {sorted(dup)[:5]}")
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, f"{name}.json"), "w") as f:
        json.dump(items, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{name:14s} {len(items):5d} items  {os.path.getsize(os.path.join(OUT, name + '.json')) / 1024:8.1f} KB")


if __name__ == "__main__":
    write("series", series_items())
    write("groups", group_items())
    write("distributions", distribution_items())
    # Round 3: the 1960 old-age shares were the dullest percent questions; recent ones stay.
    write("facts", [f for f in fact_items() + fact_items_v2() if not (f["id"].split(":")[1] == "old" and f.get("year") == 1960)])
    write("events", event_items() + event_items_v2())
    write("prices", with_series_images(price_items()))
