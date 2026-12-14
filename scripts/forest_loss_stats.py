#!/usr/bin/env python3
"""Build the country data for the deforestation globe on portfolio/forest.html.

Writes two files:
  portfolio/forest-loss.json         per-country tree cover loss, primary forest loss, CO2e
                                     emissions and loss drivers, plus dataset versions
  portfolio/forest-countries.geojson simplified country outlines used for clicking on the globe

Statistics come from Global Forest Watch's public data API. Its CSV download endpoint takes a SQL
query and needs no API key. Figures use the same settings as the GFW country dashboards: tree
cover above 30% canopy density in 2000, primary forest as defined by Turubanova et al. (2018), and
drivers from the WRI/Google DeepMind dominant-driver map. Outlines and names come from Natural
Earth (public domain). Uses only the Python standard library.

Usage:
  python3 scripts/forest_loss_stats.py                       # newest GFW versions
  python3 scripts/forest_loss_stats.py --version v20260424   # pin the GFW table version
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import io
import json
import sys
import time
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_STATS = ROOT / "portfolio" / "forest-loss.json"
OUT_SHAPES = ROOT / "portfolio" / "forest-countries.geojson"
USER_AGENT = "forest-loss-globe/1.0 (+https://gutiguti1.github.io/README/portfolio/forest.html)"
API = "https://data-api.globalforestwatch.org"
CHANGE = "gadm__tcl__iso_change"
SUMMARY = "gadm__tcl__iso_summary"
LOSS = "umd_tree_cover_loss"
DRIVERS = "wri_google_tree_cover_loss_drivers"
NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"
THRESHOLD = 30

# GADM codes that Natural Earth names differently or not at all.
EXTRA_NAMES = {
    "XCA": "Caspian Sea",
    "XKO": "Kosovo",
    "XNC": "Northern Cyprus",
    "XAD": "Akrotiri and Dhekelia",
    "XCL": "Clipperton Island",
    "XPI": "Paracel Islands",
    "XSP": "Spratly Islands",
    "Z01": "India (disputed)",
    "Z02": "China (disputed)",
    "Z03": "China (disputed)",
    "Z04": "India (disputed)",
    "Z05": "India (disputed)",
    "Z06": "Pakistan (disputed)",
    "Z07": "India (disputed)",
    "Z08": "China (disputed)",
    "Z09": "India (disputed)",
    "BES": "Caribbean Netherlands",
    "GLP": "Guadeloupe",
    "GUF": "French Guiana",
    "MTQ": "Martinique",
    "MYT": "Mayotte",
    "REU": "Réunion",
    "UMI": "US Minor Outlying Islands",
    "ZNC": "Northern Cyprus",
    "CHN": "China",
    "USA": "United States",
    "RUS": "Russia",
}
# Fly-to boxes for countries whose outlines span the antimeridian or include far-off territories.
BBOX_OVERRIDES = {
    "FRA": [-5.2, 41.3, 9.6, 51.1],
    "GUF": [-54.6, 2.1, -51.6, 5.8],
    "GLP": [-61.8, 15.8, -61.0, 16.5],
    "MTQ": [-61.25, 14.38, -60.8, 14.9],
    "REU": [55.2, -21.4, 55.84, -20.87],
    "MYT": [44.95, -13.0, 45.3, -12.6],
    "RUS": [27.0, 41.2, 180.0, 77.7],
    "USA": [-125.0, 24.5, -66.9, 49.4],
    "FJI": [177.0, -19.2, 180.0, -16.0],
    "NZL": [166.4, -47.3, 178.6, -34.4],
    "KIR": [172.6, -1.6, 173.2, 3.4],
    "NOR": [4.5, 57.9, 31.2, 71.2],
}
NE_TO_GADM = {"KOS": "XKO", "SDS": "SSD", "PSX": "PSE", "SAH": "ESH", "CYN": "XNC"}


def fetch(url: str, tries: int = 4) -> bytes:
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=180) as resp:
                return resp.read()
        except Exception as exc:  # noqa: BLE001
            if attempt == tries - 1 or getattr(exc, "code", 500) < 500:
                raise
            print(f"  retry {attempt + 1} after {exc}", file=sys.stderr)
            time.sleep(4 * 2**attempt)
    raise RuntimeError("unreachable")


def latest_version(dataset: str) -> str:
    data = json.loads(fetch(f"{API}/dataset/{dataset}"))["data"]
    versions = data["versions"]

    def key(v: str):
        return [int(p) if p.isdigit() else p for p in v.lstrip("v").replace("-", ".").split(".")]

    return max(versions, key=key)


def matching_version(dataset: str, version: str) -> str:
    versions = json.loads(fetch(f"{API}/dataset/{dataset}"))["data"]["versions"]
    return version if version in versions else latest_version(dataset)


def version_info(dataset: str, version: str) -> dict:
    data = json.loads(fetch(f"{API}/dataset/{dataset}/{version}"))["data"]
    return {"version": version, "updated": (data.get("updated_on") or data.get("created_on") or "")[:10]}


def query(dataset: str, version: str, sql: str) -> list[dict]:
    url = f"{API}/dataset/{dataset}/{version}/download/csv?" + urllib.parse.urlencode({"sql": sql})
    text = fetch(url).decode("utf-8")
    return list(csv.DictReader(io.StringIO(text)))


def truthy(value: str) -> bool:
    return value.strip().lower() in ("true", "t", "1")


def round_ring(ring: list, digits: int = 2) -> list:
    out = []
    for x, y in ring:
        pt = [round(x, digits), round(y, digits)]
        if not out or out[-1] != pt:
            out.append(pt)
    return out if len(out) >= 4 else []


def simplify_geometry(geom: dict) -> dict | None:
    polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
    kept = []
    for poly in polys:
        rings = [r for r in (round_ring(ring) for ring in poly) if r]
        if rings:
            kept.append(rings)
    if not kept:
        return None
    if len(kept) == 1:
        return {"type": "Polygon", "coordinates": kept[0]}
    return {"type": "MultiPolygon", "coordinates": kept}


def ring_area(ring: list) -> float:
    return abs(sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(ring, ring[1:]))) / 2


def bbox(geom: dict) -> list[float]:
    """Box around the main landmasses, ignoring islands under 15% of the largest one."""
    polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
    biggest = max(ring_area(p[0]) for p in polys)
    polys = [p for p in polys if ring_area(p[0]) >= 0.15 * biggest]
    xs = [p[0] for poly in polys for p in poly[0]]
    ys = [p[1] for poly in polys for p in poly[0]]
    return [round(min(xs), 2), round(min(ys), 2), round(max(xs), 2), round(max(ys), 2)]


def ne_iso(props: dict) -> str:
    iso = props.get("ISO_A3_EH") or props.get("ISO_A3") or "-99"
    if iso == "-99":
        iso = props.get("ADM0_A3", "-99")
    return NE_TO_GADM.get(iso, iso)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--version", help="GFW country table version, e.g. v20260424")
    args = parser.parse_args()

    version = args.version or latest_version(CHANGE)
    loss_version = latest_version(LOSS)
    drivers_version = matching_version(DRIVERS, loss_version)
    print(f"GFW tables {version}, tree cover loss {loss_version}, drivers {drivers_version}")

    print("Querying annual loss by country…")
    rows = query(
        CHANGE,
        version,
        "select iso, umd_tree_cover_loss__year as year, is__umd_regional_primary_forest_2001 as primary_forest, "
        "sum(umd_tree_cover_loss__ha) as loss, sum(\"gfw_gross_emissions_co2e_all_gases__Mg\") as co2e "
        f"from data where umd_tree_cover_density_2000__threshold = {THRESHOLD} "
        "group by iso, umd_tree_cover_loss__year, is__umd_regional_primary_forest_2001",
    )
    years = sorted({int(r["year"]) for r in rows})
    first, last = years[0], years[-1]
    n = last - first + 1
    loss = defaultdict(lambda: [0.0] * n)
    primary = defaultdict(lambda: [0.0] * n)
    co2e = defaultdict(lambda: [0.0] * n)
    for r in rows:
        i = int(r["year"]) - first
        ha = float(r["loss"] or 0)
        loss[r["iso"]][i] += ha
        co2e[r["iso"]][i] += float(r["co2e"] or 0)
        if truthy(r["primary_forest"]):
            primary[r["iso"]][i] += ha

    print("Querying loss drivers by country…")
    drivers = defaultdict(dict)
    for r in query(
        CHANGE,
        version,
        "select iso, wri_google_tree_cover_loss_drivers__driver as driver, sum(umd_tree_cover_loss__ha) as loss "
        f"from data where umd_tree_cover_density_2000__threshold = {THRESHOLD} "
        "group by iso, wri_google_tree_cover_loss_drivers__driver",
    ):
        name = (r["driver"] or "").strip() or "Unknown"
        drivers[r["iso"]][name] = drivers[r["iso"]].get(name, 0) + float(r["loss"] or 0)

    print("Querying tree cover extent…")
    extent = defaultdict(float)
    primary_extent = defaultdict(float)
    for r in query(
        SUMMARY,
        version,
        "select iso, is__umd_regional_primary_forest_2001 as primary_forest, "
        "sum(umd_tree_cover_extent_2000__ha) as extent "
        f"from data where umd_tree_cover_density_2000__threshold = {THRESHOLD} "
        "group by iso, is__umd_regional_primary_forest_2001",
    ):
        ha = float(r["extent"] or 0)
        extent[r["iso"]] += ha
        if truthy(r["primary_forest"]):
            primary_extent[r["iso"]] += ha

    print("Reading Natural Earth outlines…")
    ne50 = json.loads(fetch(NE + "ne_50m_admin_0_countries.geojson"))
    ne110 = json.loads(fetch(NE + "ne_110m_admin_0_countries.geojson"))
    names: dict[str, str] = dict(EXTRA_NAMES)
    boxes: dict[str, list[float]] = {}
    for f in sorted(ne50["features"], key=lambda f: f["properties"].get("ADM0_A3") != ne_iso(f["properties"])):
        iso = ne_iso(f["properties"])
        if iso in boxes:
            continue
        names.setdefault(iso, f["properties"].get("NAME_EN") or f["properties"]["NAME"])
        geom = simplify_geometry(f["geometry"])
        if geom:
            boxes[iso] = bbox(geom)
    boxes.update(BBOX_OVERRIDES)

    features = []
    for f in ne110["features"]:
        iso = ne_iso(f["properties"])
        geom = simplify_geometry(f["geometry"])
        if not geom or iso not in loss:
            continue
        features.append({"type": "Feature", "properties": {"iso": iso, "name": names.get(iso, iso)}, "geometry": geom})

    countries = {}
    unnamed = []
    for iso in sorted(loss):
        total = sum(loss[iso])
        if total < 1:
            continue
        if iso not in names:
            unnamed.append(iso)
        driver_total = sum(drivers[iso].values()) or 1
        countries[iso] = {
            "name": names.get(iso, iso),
            "bbox": boxes.get(iso),
            "extent2000": round(extent[iso]),
            "primaryExtent2001": round(primary_extent[iso]),
            "loss": [round(v) for v in loss[iso]],
            "primary": [round(v) for v in primary[iso]],
            "co2e": [round(v) for v in co2e[iso]],
            "drivers": {
                k: round(v / driver_total, 4)
                for k, v in sorted(drivers[iso].items(), key=lambda kv: -kv[1])
                if v / driver_total >= 0.005
            },
        }
    if unnamed:
        print(f"  no name for {', '.join(unnamed)}", file=sys.stderr)

    out = {
        "generated": dt.date.today().isoformat(),
        "firstYear": first,
        "lastYear": last,
        "threshold": THRESHOLD,
        "sources": {
            "stats": {
                "name": "Global Forest Watch country statistics",
                "tables": [CHANGE, SUMMARY],
                **version_info(CHANGE, version),
                "url": f"{API}/dataset/{CHANGE}/{version}",
            },
            "loss": {
                "name": "UMD Hansen/GLAD Global Forest Change, tree cover loss",
                **version_info(LOSS, loss_version),
                "url": "https://glad.earthengine.app/view/global-forest-change",
            },
            "drivers": {
                "name": "WRI/Google DeepMind drivers of tree cover loss",
                **version_info(DRIVERS, drivers_version),
                "url": f"{API}/dataset/{DRIVERS}/{drivers_version}",
            },
            "outlines": {
                "name": "Natural Earth 1:110m and 1:50m admin 0 countries",
                "url": "https://www.naturalearthdata.com/",
            },
        },
        "countries": countries,
    }
    OUT_STATS.write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8")
    OUT_SHAPES.write_text(
        json.dumps({"type": "FeatureCollection", "features": features}, separators=(",", ":"), ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(f"Wrote {len(countries)} countries ({first}–{last}) to {OUT_STATS.relative_to(ROOT)}")
    print(f"Wrote {len(features)} outlines to {OUT_SHAPES.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
