"""Geography content database: one record per country plus comparable statistics.

Reads only pinned, cached source files (see scripts/content/sources.json and
scripts/geo/sources.json) and writes

  src/content/geo/countries.json  names, codes, continent, capital, neighbours, languages,
                                  currencies, population, official area, fame (difficulty)
  src/content/geo/stats.json      comparable indicators (one definition, unit and year
                                  each), time series and shares that add up to 100 %

Nothing is estimated or filled in: a country without a value simply has none, and the
games pick other questions for it.
"""
import csv
import json
import os
import sys
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE = os.path.join(ROOT, ".content-cache")
OUT = os.path.join(ROOT, "src", "content", "geo")
sys.path.insert(0, os.path.join(ROOT, "scripts", "content"))
from countries import COUNTRIES  # noqa: E402  (display name, OWID name, M49, ISO3, region, fame)

SRC = json.load(open(os.path.join(ROOT, "scripts", "content", "sources.json")))["files"]
GEO_SRC = json.load(open(os.path.join(ROOT, "scripts", "geo", "sources.json")))
RETRIEVED = "2026-12-16"


def source(key, note=None):
    f = SRC.get(key) or GEO_SRC[key]
    s = {"name": f["name"], "url": f["landing"], "retrieved": RETRIEVED, "license": f["license"], "version": f"{f['repo']}@{f['sha'][:7]}"}
    if note:
        s["note"] = note
    return s


def sig(x, n=3):
    if x is None:
        return None
    if x == 0:
        return 0
    from math import floor, log10

    d = n - 1 - int(floor(log10(abs(x))))
    return round(x, max(0, d)) if d > 0 else round(x, d)


# ------------------------------------------------------------------ countries

raw = json.load(open(os.path.join(CACHE, "geo", "countries.json")))
ids = json.load(open(os.path.join(ROOT, "scripts", "geo", "ids.json")))
want = {e["iso2"]: e for e in ids}
shapes = json.load(open(os.path.join(OUT, "shapes.json")))
FAME = {iso3: fame for (_, _, _, iso3, _, fame) in COUNTRIES}
# Household names beyond the content table's own list.
FAME_EXTRA = {"VAT": 2, "MCO": 2, "ISL": 2, "LUX": 2, "MLT": 2, "CYP": 2, "MDV": 2, "FJI": 2, "BHS": 2, "BRB": 3}

TERRITORY_NOTE = {
    "gl": "autonomous territory of Denmark",
    "tw": "self-governing; not a UN member",
    "xk": "partially recognised; not a UN member",
    "eh": "disputed territory",
    "pr": "territory of the United States",
    "hk": "special administrative region of China",
    "fo": "autonomous territory of Denmark",
    "nc": "special collectivity of France",
    "pf": "overseas collectivity of France",
    "gu": "territory of the United States",
    "aq": "continent governed by the Antarctic Treaty",
}


def continent(c):
    r, s = c["region"], c.get("subregion", "")
    if r == "Americas":
        return "South America" if s == "South America" else "North America"
    if r == "Antarctic":
        return "Antarctica"
    return r


by_iso3 = {c["cca3"]: c for c in raw}

# UN WPP population (thousands, 1 July) and life expectancy, keyed by M49 code.
def load_wpp_ages(key):
    out = defaultdict(dict)
    with open(os.path.join(CACHE, f"{key}.txt")) as f:
        header = f.readline().rstrip("\n").split("\t")
        years = [int(y) for y in header[3:]]
        for line in f:
            p = line.rstrip("\n").split("\t")
            code, age = int(p[0]), int(p[2])
            for y, v in zip(years, p[3:]):
                if v not in ("", "NA"):
                    out[code].setdefault(y, [0.0] * 101)[age] = float(v)
    return out


popM, popF = load_wpp_ages("wpp_pop_m"), load_wpp_ages("wpp_pop_f")
e0 = {}
with open(os.path.join(CACHE, "wpp_e0.txt")) as f:
    header = f.readline().rstrip("\n").split("\t")
    cols = [(i, int(c)) for i, c in enumerate(header) if c.isdigit() and int(c) <= 2023]
    for line in f:
        p = line.rstrip("\n").split("\t")
        e0[int(p[0])] = {y: float(p[i]) for i, y in cols if i < len(p) and p[i] not in ("", "NA")}

WPP_LAST = 2023


def ages(code, y):
    m, f = popM.get(code, {}).get(y), popF.get(code, {}).get(y)
    if not m or not f:
        return None
    return [a + b for a, b in zip(m, f)]


def median_age(a):
    total, acc = sum(a), 0
    for i, v in enumerate(a):
        if acc + v >= total / 2:
            return i + (total / 2 - acc) / v if v else i
        acc += v
    return None


countries = []
for c in raw:
    iso2 = c["cca2"].lower()
    if iso2 not in want:
        continue
    core = want[iso2]["core"]
    num = int(c["ccn3"]) if c.get("ccn3") else None
    a = ages(num, WPP_LAST) if num else None
    sh = shapes.get(iso2)
    borders = sorted(by_iso3[b]["cca2"].lower() for b in c.get("borders", []) if b in by_iso3)
    rec = {
        "id": iso2,
        "iso3": c["cca3"],
        "num": c.get("ccn3") or None,
        "name": c["name"]["common"],
        "official": c["name"]["official"],
        "alt": sorted({s for s in c.get("altSpellings", []) if len(s) > 3 and s != c["name"]["common"]})[:4],
        "core": core,
        "status": "UN observer state" if iso2 in ("va", "ps") else ("UN member state" if core else TERRITORY_NOTE.get(iso2, "territory")),
        "continent": continent(c),
        "region": c.get("subregion") or c["region"],
        "capital": c.get("capital", []),
        "latlng": c.get("latlng"),
        "landlocked": bool(c.get("landlocked")),
        "borders": [b for b in borders if b in want],
        "languages": sorted(c.get("languages", {}).values()),
        "currencies": [{"code": k, "name": v.get("name"), "symbol": v.get("symbol")} for k, v in sorted(c.get("currencies", {}).items())],
        "tld": (c.get("tld") or [None])[0],
        "calling": (c["idd"]["root"] + (c["idd"]["suffixes"][0] if len(c["idd"].get("suffixes", [])) == 1 else "")) if c.get("idd", {}).get("root") else None,
        "area": c.get("area"),
        "mappedArea": sh["area"] if sh else None,
        "population": round(sum(a) * 1000) if a else None,
        "populationYear": WPP_LAST if a else None,
        "fame": FAME.get(c["cca3"], FAME_EXTRA.get(c["cca3"], 3)),
        "demonym": (c.get("demonyms", {}).get("eng") or {}).get("m"),
    }
    countries.append(rec)

countries.sort(key=lambda r: r["name"])
core = [r for r in countries if r["core"]]
assert len(core) == 195, len(core)

# ------------------------------------------------------------------ statistics

def load_owid(key):
    rows = defaultdict(dict)
    with open(os.path.join(CACHE, f"{key}.csv")) as f:
        for r in csv.DictReader(f):
            if r["iso_code"] and len(r["iso_code"]) == 3:
                rows[r["iso_code"]][int(r["year"])] = r
    return rows


energy, co2 = load_owid("owid_energy"), load_owid("owid_co2")
ISO3_TO_2 = {r["iso3"]: r["id"] for r in countries}
NUM = {r["id"]: int(r["num"]) for r in countries if r["num"]}


def fnum(v):
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    return x


def owid_latest(table, col, min_year=2018, positive=True):
    """Latest value per country (one common year if most countries share it)."""
    per = {}
    for iso3, years in table.items():
        if iso3 not in ISO3_TO_2:
            continue
        for y in sorted(years, reverse=True):
            if y < min_year:
                break
            v = fnum(years[y].get(col))
            if v is not None and (v > 0 or not positive):
                per[ISO3_TO_2[iso3]] = (v, y)
                break
    if not per:
        return None, {}
    # One reference year for every country: the latest year that covers at least 85 % of
    # the countries the best year covers (preliminary latest years often cover only a few).
    cover = defaultdict(int)
    for iso3, years in table.items():
        if iso3 in ISO3_TO_2:
            for y, r in years.items():
                v = fnum(r.get(col))
                if y >= min_year and v is not None and (v > 0 or not positive):
                    cover[y] += 1
    best = max(cover.values())
    year = max(y for y, n in cover.items() if n >= 0.85 * best)
    vals = {}
    for iso3, years in table.items():
        iso2 = ISO3_TO_2.get(iso3)
        if not iso2 or year not in years:
            continue
        v = fnum(years[year].get(col))
        if v is not None and (v > 0 or not positive):
            vals[iso2] = v
    return year, vals


indicators = {}


def add(key, label, unit, year, values, src, per, topic, higher="more", decimals=None, note=None, ratio=True):
    values = {k: sig(v) for k, v in values.items() if v is not None}
    if len(values) < 30:
        return
    indicators[key] = {
        "label": label, "unit": unit, "year": year, "per": per, "topic": topic, "higher": higher,
        "ratio": ratio, "decimals": decimals, "source": source(src, note), "values": values,
    }


pop = {r["id"]: r["population"] for r in countries if r["population"]}
add("population", "Population", "people", WPP_LAST, pop, "wpp_pop_m", "population", "people", note="Sum of UN WPP 2024 estimates by single age and sex (1 July 2023).")
area = {r["id"]: r["area"] for r in countries if r["area"] and r["area"] >= 0.4}
add("area", "Area", "km²", None, area, "mledoze", "total area", "land", note="Total area as listed by mledoze/countries (land and inland water).")
dens = {k: pop[k] / area[k] for k in pop if k in area}
add("density", "Population density", "people per km²", WPP_LAST, dens, "wpp_pop_m", "population density", "people", note="UN WPP 2023 population divided by total area from mledoze/countries.")
add("lifeExp", "Life expectancy at birth", "years", WPP_LAST, {k: e0[NUM[k]][WPP_LAST] for k in NUM if NUM[k] in e0 and WPP_LAST in e0[NUM[k]]}, "wpp_e0", "life expectancy at birth", "health", decimals=1)
med, old, kids = {}, {}, {}
for k, n in NUM.items():
    a = ages(n, WPP_LAST)
    if a and sum(a) > 0:
        med[k] = median_age(a)
        old[k] = 100 * sum(a[65:]) / sum(a)
        kids[k] = 100 * sum(a[:15]) / sum(a)
add("medianAge", "Median age", "years", WPP_LAST, med, "wpp_pop_m", "median age", "people", decimals=1, note="Computed from UN WPP 2024 population by single age, 2023.")
add("over65", "Share of people aged 65 or older", "%", WPP_LAST, old, "wpp_pop_m", "share of people aged 65+", "people", decimals=1, note="Computed from UN WPP 2024 population by single age, 2023.")
add("under15", "Share of children under 15", "%", WPP_LAST, kids, "wpp_pop_m", "share of children under 15", "people", decimals=1, note="Computed from UN WPP 2024 population by single age, 2023.")
growth = {}
for k, n in NUM.items():
    a0, a1 = ages(n, 2000), ages(n, WPP_LAST)
    if a0 and a1 and sum(a0) > 0:
        growth[k] = 100 * (sum(a1) / sum(a0) - 1)
add("popGrowth", "Population growth since 2000", "%", WPP_LAST, growth, "wpp_pop_m", "population growth 2000–2023", "people", decimals=0, ratio=False, note="Change of UN WPP 2024 population between 2000 and 2023.")

ENERGY = [
    ("energyPc", "energy_per_capita", "Primary energy use per person", "kWh per person", "energy use per person", "energy"),
    ("elecPc", "per_capita_electricity", "Electricity generation per person", "kWh per person", "electricity generated per person", "energy"),
    ("renewShare", "renewables_share_elec", "Share of electricity from renewables", "%", "renewable share of electricity", "energy"),
    ("lowCarbonShare", "low_carbon_share_elec", "Share of electricity from low-carbon sources", "%", "low-carbon share of electricity", "energy"),
    ("solarShare", "solar_share_elec", "Share of electricity from solar", "%", "solar share of electricity", "energy"),
    ("windShare", "wind_share_elec", "Share of electricity from wind", "%", "wind share of electricity", "energy"),
    ("hydroShare", "hydro_share_elec", "Share of electricity from hydropower", "%", "hydropower share of electricity", "energy"),
    ("nuclearShare", "nuclear_share_elec", "Share of electricity from nuclear", "%", "nuclear share of electricity", "energy"),
    ("coalShare", "coal_share_elec", "Share of electricity from coal", "%", "coal share of electricity", "energy"),
    ("gasShare", "gas_share_elec", "Share of electricity from gas", "%", "gas share of electricity", "energy"),
    ("solarPc", "solar_elec_per_capita", "Solar electricity per person", "kWh per person", "solar electricity per person", "energy"),
    ("windPc", "wind_elec_per_capita", "Wind electricity per person", "kWh per person", "wind electricity per person", "energy"),
]
for key, col, label, unit, per, topic in ENERGY:
    y, vals = owid_latest(energy, col)
    if y:
        add(key, label, unit, y, vals, "owid_energy", per, topic, decimals=1 if unit == "%" else 0)

CO2 = [
    ("co2Pc", "co2_per_capita", "CO₂ emissions per person", "tonnes per person", "CO₂ emissions per person", "climate"),
    ("co2", "co2", "CO₂ emissions", "million tonnes", "CO₂ emissions", "climate"),
    ("gdpPc", None, "GDP per person (PPP)", "international $ (2011 prices)", "GDP per person", "economy"),
]
for key, col, label, unit, per, topic in CO2:
    if col:
        y, vals = owid_latest(co2, col)
        if y:
            add(key, label, unit, y, vals, "owid_co2", per, topic, decimals=1)
    else:
        y, g = owid_latest(co2, "gdp", min_year=2016)
        _, p = owid_latest(co2, "population", min_year=y or 2016)
        vals = {}
        for iso3, years in co2.items():
            iso2 = ISO3_TO_2.get(iso3)
            if iso2 and y in years and fnum(years[y].get("gdp")) and fnum(years[y].get("population")):
                vals[iso2] = fnum(years[y]["gdp"]) / fnum(years[y]["population"])
        add(key, label, unit, y, vals, "owid_co2", per, topic, decimals=0, note="GDP (Maddison Project, PPP, 2011 international $) divided by population, as published in the OWID CO₂ dataset.")

# Time series for the trend rounds of the country game.
series = {}


def add_series(key, label, unit, years, values, src, topic, note=None, decimals=1):
    series[key] = {"label": label, "unit": unit, "years": years, "topic": topic, "decimals": decimals, "source": source(src, note), "values": values}


yrs = list(range(1950, WPP_LAST + 1))
pop_series = {}
for k, n in NUM.items():
    vals = []
    for y in yrs:
        a = ages(n, y)
        vals.append(sig(sum(a) / 1000, 4) if a else None)
    if all(v is not None for v in vals):
        pop_series[k] = vals
add_series("population", "Population", "million people", yrs, pop_series, "wpp_pop_m", "people", "Sum of UN WPP 2024 estimates by single age and sex (1 July).", decimals=2)
add_series("lifeExp", "Life expectancy at birth", "years", yrs, {k: [sig(e0[n].get(y), 3) for y in yrs] for k, n in NUM.items() if n in e0 and all(y in e0[n] for y in yrs)}, "wpp_e0", "health")
med_series = {}
for k, n in NUM.items():
    vals = [sig(median_age(ages(n, y)), 3) if ages(n, y) else None for y in yrs]
    if all(v is not None for v in vals):
        med_series[k] = vals
add_series("medianAge", "Median age", "years", yrs, med_series, "wpp_pop_m", "people", "Computed from UN WPP 2024 population by single age.")


def owid_series(table, col, start, end, min_points):
    out = {}
    for iso3, years in table.items():
        iso2 = ISO3_TO_2.get(iso3)
        if not iso2:
            continue
        vals = [fnum(years.get(y, {}).get(col)) for y in range(start, end + 1)]
        if sum(v is not None for v in vals) >= min_points and vals[-1] is not None and vals[0] is not None and all(v is not None for v in vals):
            out[iso2] = [sig(v, 3) for v in vals]
    return out


add_series("renewShare", "Share of electricity from renewables", "%", list(range(2000, 2024)), owid_series(energy, "renewables_share_elec", 2000, 2023, 24), "owid_energy", "energy")
add_series("solarShare", "Share of electricity from solar", "%", list(range(2010, 2024)), owid_series(energy, "solar_share_elec", 2010, 2023, 14), "owid_energy", "energy")
add_series("windShare", "Share of electricity from wind", "%", list(range(2005, 2024)), owid_series(energy, "wind_share_elec", 2005, 2023, 19), "owid_energy", "energy")
add_series("coalShare", "Share of electricity from coal", "%", list(range(2000, 2024)), owid_series(energy, "coal_share_elec", 2000, 2023, 24), "owid_energy", "energy")
add_series("co2Pc", "CO₂ emissions per person", "tonnes", list(range(1970, 2024)), owid_series(co2, "co2_per_capita", 1970, 2023, 54), "owid_co2", "climate")
add_series("nuclearShare", "Share of electricity from nuclear", "%", list(range(1990, 2024)), {k: v for k, v in owid_series(energy, "nuclear_share_elec", 1990, 2023, 34).items() if max(v) >= 2}, "owid_energy", "energy")
add_series("co2World", "Share of the world's CO₂ emissions", "%", list(range(1970, 2024)), owid_series(co2, "share_global_co2", 1970, 2023, 54), "owid_co2", "climate", decimals=2)


# Livelier series for the trend rounds (Gapminder Systema Globalis; gaps stay null).
def load_sg(key):
    out = defaultdict(dict)
    with open(os.path.join(CACHE, f"{key}.csv")) as f:
        rd = csv.reader(f)
        next(rd)
        for geo, t, v in rd:
            iso2 = ISO3_TO_2.get(geo.upper())
            x = fnum(v)
            if iso2 and x is not None:
                out[iso2][int(t)] = x
    return out


def sg_series(key, start, end, min_points, recent=None):
    """Years start..end; a country needs min_points values and one from the last few years."""
    recent = recent or end - 2
    out = {}
    for iso2, ys in load_sg(key).items():
        vals = [ys.get(y) for y in range(start, end + 1)]
        have = [y for y in range(start, end + 1) if ys.get(y) is not None]
        if len(have) >= min_points and have[-1] >= recent:
            out[iso2] = [sig(v, 3) if v is not None else None for v in vals]
    return out


def sg_add(key, label, unit, src, start, end, topic, min_points=15, decimals=1, note=None):
    add_series(key, label, unit, list(range(start, end + 1)), sg_series(src, start, end, min_points), src, topic, note, decimals)


sg_add("internet", "Share of people using the internet", "%", "sg_internet", 1995, 2024, "tech")
sg_add("mobile", "Mobile phone subscriptions per 100 people", "per 100 people", "sg_mobile", 1995, 2024, "tech", decimals=0)
sg_add("broadband", "Home broadband connections per 100 people", "per 100 people", "sg_broadband", 2000, 2024, "tech")
sg_add("urban", "Share of people living in cities", "%", "sg_urban", 1960, 2024, "people", decimals=0)
sg_add("gdpPc", "GDP per person", "US$ (2015 prices)", "sg_gdppc", 1970, 2024, "economy", decimals=0)
sg_add("billionaires", "Number of billionaires", "billionaires", "sg_billionaires", 2001, 2025, "economy", decimals=0,
       note="Dollar billionaires living in the country (Forbes and Hurun lists, compiled by Gapminder).")
sg_add("under5", "Children who die before their 5th birthday", "per 1,000 births", "sg_under5", 1960, 2024, "health", decimals=0)
sg_add("military", "Military spending", "% of GDP", "sg_military", 1990, 2024, "economy", decimals=2)
sg_add("farmJobs", "Share of workers in farming", "%", "sg_jobs_agri", 1991, 2023, "economy", decimals=0)
sg_add("forest", "Share of land covered by forest", "%", "sg_forest", 1990, 2023, "climate")


def wpp_table(key, scale=1.0, last=2023):
    out = {}
    with open(os.path.join(CACHE, f"{key}.txt")) as f:
        header = f.readline().rstrip("\n").split("\t")
        cols = [(i, int(c)) for i, c in enumerate(header) if c.isdigit() and int(c) <= last]
        for line in f:
            p = line.rstrip("\n").split("\t")
            out[int(p[0])] = {y: float(p[i]) * scale for i, y in cols if i < len(p) and p[i] not in ("", "NA")}
    return out


tfr, births = wpp_table("wpp_tfr"), wpp_table("wpp_births")
add_series("fertility", "Babies per woman (fertility rate)", "children per woman", yrs, {k: [sig(tfr[n][y], 3) for y in yrs] for k, n in NUM.items() if n in tfr and all(y in tfr[n] for y in yrs)}, "wpp_tfr", "people", decimals=2)
sg_add("sugar", "Sugar available per person per day", "grams", "sg_sugar", 2010, 2022, "food", min_points=12, decimals=0)
sg_add("computers", "Computers per 100 people", "per 100 people", "sg_pcs", 1990, 2006, "tech", decimals=0, min_points=12)

# How many more years women live than men (UN WPP). Countries where the gap ever turns negative are left out.
e0m, e0f = wpp_table("wpp_e0m"), wpp_table("wpp_e0f")
gap = {}
for k, n in NUM.items():
    if n in e0m and n in e0f and all(y in e0m[n] and y in e0f[n] for y in yrs):
        v = [round(e0f[n][y] - e0m[n][y], 1) for y in yrs]
        if min(v) > 0:
            gap[k] = v
add_series("womenGap", "How many years longer women live than men", "years", yrs, gap, "wpp_e0f", "health",
           "Female minus male life expectancy at birth, UN WPP 2024.")

# Big Mac price in US dollars (The Economist's Big Mac index), yearly average of the published dates.
bm = defaultdict(lambda: defaultdict(list))
with open(os.path.join(CACHE, "tt_bigmac.csv")) as f:
    for r in csv.DictReader(f):
        iso2, x = ISO3_TO_2.get(r["iso_a3"]), fnum(r["dollar_price"])
        if iso2 and x:
            bm[iso2][int(r["date"][:4])].append(x)
bm_years = list(range(2000, 2021))
add_series("bigMac", "Price of a Big Mac", "US$", bm_years,
           {k: [sig(sum(ys[y]) / len(ys[y]), 3) if ys.get(y) else None for y in bm_years] for k, ys in bm.items() if sum(1 for y in bm_years if ys.get(y)) >= 12},
           "tt_bigmac", "food", "The Economist's Big Mac index: local price converted at that day's exchange rate; average of the year's dates.", decimals=2)
add_series("births","Babies born per year", "thousand", yrs, {k: [sig(births[n][y], 3) for y in yrs] for k, n in NUM.items() if n in births and all(y in births[n] for y in yrs)}, "wpp_births", "people", decimals=0)

# Shares that add up to 100 % (slice rounds).
mixes = {}
ELEC = [("Coal", "coal_electricity", "#57534E"), ("Gas", "gas_electricity", "#F59E0B"), ("Oil", "oil_electricity", "#B45309"), ("Nuclear", "nuclear_electricity", "#A855F7"),
        ("Hydro", "hydro_electricity", "#38BDF8"), ("Wind", "wind_electricity", "#2DD4BF"), ("Solar", "solar_electricity", "#FACC15"), ("Other renewables", "other_renewable_electricity", "#4ADE80")]
y_elec, _ = owid_latest(energy, "electricity_generation")
elec_vals = {}
for iso3, years in energy.items():
    iso2 = ISO3_TO_2.get(iso3)
    if not iso2 or y_elec not in years:
        continue
    r = years[y_elec]
    parts = [fnum(r.get(col)) for _, col, _ in ELEC]
    if any(p is None for p in parts):
        continue
    total = sum(parts)
    if total <= 0.5:
        continue
    elec_vals[iso2] = [round(100 * p / total, 1) for p in parts]
mixes["electricity"] = {"label": "Electricity generation by source", "year": y_elec, "categories": [{"name": n, "color": c} for n, _, c in ELEC], "values": elec_vals,
                        "source": source("owid_energy", "Shares of total generation; 'Other renewables' includes bioenergy, geothermal and marine.")}
age_vals = {}
for k, n in NUM.items():
    a = ages(n, WPP_LAST)
    if a and sum(a) > 0:
        t = sum(a)
        age_vals[k] = [round(100 * sum(a[:15]) / t, 1), round(100 * sum(a[15:65]) / t, 1), round(100 * sum(a[65:]) / t, 1)]
mixes["ages"] = {"label": "Population by age", "year": WPP_LAST, "categories": [{"name": "Children (0–14)", "color": "#38BDF8"}, {"name": "Working age (15–64)", "color": "#A78BFA"}, {"name": "65 and older", "color": "#F59E0B"}],
                 "values": age_vals, "source": source("wpp_pop_m", "Computed from UN WPP 2024 population by single age, 2023.")}

JOBS_YEAR = 2023
jobs = [load_sg(k) for k in ("sg_jobs_agri", "sg_jobs_ind", "sg_jobs_serv")]
job_vals = {}
for k in NUM:
    parts = [j.get(k, {}).get(JOBS_YEAR) for j in jobs]
    if all(p is not None for p in parts) and sum(parts) > 0:
        t = sum(parts)
        job_vals[k] = [round(100 * p / t, 1) for p in parts]
mixes["jobs"] = {"label": "What people work in", "year": JOBS_YEAR, "categories": [{"name": "Farming, fishing & forestry", "color": "#4ADE80"}, {"name": "Industry & construction", "color": "#F59E0B"}, {"name": "Services", "color": "#38BDF8"}],
                 "values": job_vals, "source": source("sg_jobs_agri", "Share of employed people by sector (ILO modelled estimates), via Gapminder.")}

os.makedirs(OUT, exist_ok=True)
json.dump(countries, open(os.path.join(OUT, "countries.json"), "w"), ensure_ascii=False, separators=(",", ":"))
json.dump({"indicators": indicators, "series": series, "mixes": mixes}, open(os.path.join(OUT, "stats.json"), "w"), ensure_ascii=False, separators=(",", ":"))

print(f"countries: {len(countries)} ({len(core)} core)")
print("indicators:", {k: (v['year'], len(v['values'])) for k, v in indicators.items()})
print("series:", {k: len(v['values']) for k, v in series.items()})
print("mixes:", {k: len(v['values']) for k, v in mixes.items()})
missing_pop = [r["id"] for r in core if not r["population"]]
print("core without population:", missing_pop)
