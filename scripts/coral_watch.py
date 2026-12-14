#!/usr/bin/env python3
"""Build the data for the coral bleaching watch on portfolio/coral.html.

Reads NOAA Coral Reef Watch's daily 5km Regional Virtual Stations, which summarise the 5km
satellite products (SST, HotSpots, Degree Heating Weeks and the 7-day maximum Bleaching Alert
Area) over each reef region:

  vs_polygons.json   every station's point, reef-region outline and latest values
  data/<id>.txt      each station's daily time series since 1985

Only the end of each time series is downloaded, with an HTTP Range request, since the page needs
the current year and the three before it. Writes:

  portfolio/coral-watch.json           stations, latest values and the last DAYS of alert levels
  portfolio/coral-reefs.geojson        simplified reef-region outlines, keyed by station id
  portfolio/coral-stations/<id>.json   daily SST and DHW for the current year and three before it

Output carries the latest data date rather than a run timestamp, so files only change when NOAA
publishes new data. A station that fails to download keeps its previous file. Uses only the
Python standard library.

Usage:
  python3 scripts/coral_watch.py
"""

from __future__ import annotations

import datetime as dt
import json
import re
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_SUMMARY = ROOT / "portfolio" / "coral-watch.json"
OUT_SHAPES = ROOT / "portfolio" / "coral-reefs.geojson"
OUT_STATIONS = ROOT / "portfolio" / "coral-stations"
BASE = "https://coralreefwatch.noaa.gov/product/vs/"
USER_AGENT = "coral-bleaching-watch/1.0 (+https://aguti.xyz/portfolio/coral.html)"
DAYS = 90
PAST_YEARS = 3
HEADER_BYTES = 2048
SIMPLIFY_DEG = 0.04

REGIONS = {
    "atlantic_ocean": "Atlantic Ocean",
    "australia": "Australia",
    "brazil": "Brazil",
    "caribbean": "Caribbean",
    "coral_triangle": "Coral Triangle",
    "east_asia": "East Asia",
    "eastern_atlantic": "Eastern Atlantic",
    "eastern_pacific": "Eastern Pacific",
    "florida": "Florida",
    "great_barrier_reef": "Great Barrier Reef",
    "gulf_of_america": "Gulf of America",
    "melanesia": "Melanesia",
    "micronesia": "Micronesia",
    "middle_east": "Middle East",
    "polynesia": "Polynesia",
    "south_asia": "South Asia",
    "southeast_asia": "Southeast Asia",
    "us_pacific_remote_islands": "US Pacific Remote Islands",
    "western_indian_ocean": "Western Indian Ocean",
}

ROW = re.compile(r"^(\d{4}) (\d\d) (\d\d)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(-?\d+)\s*$")


def fetch(url: str, byte_range: str | None = None, tries: int = 4) -> bytes:
    headers = {"User-Agent": USER_AGENT}
    if byte_range:
        headers["Range"] = f"bytes={byte_range}"
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=60) as r:
                return r.read()
        except (urllib.error.URLError, TimeoutError) as err:
            if attempt == tries - 1:
                raise
            print(f"  retry {url}: {err}", file=sys.stderr)
            time.sleep(4 * 2**attempt)
    raise RuntimeError("unreachable")


def num(text: str) -> float | None:
    try:
        v = float(text)
    except ValueError:
        return None
    return None if v < -90 or v > 900 else v


def parse_rows(text: str):
    for line in text.splitlines():
        m = ROW.match(line)
        if not m:
            continue
        y, mo, d, _smin, _smax, sst, _ssta, _hs, dhw, baa = m.groups()
        yield dt.date(int(y), int(mo), int(d)), num(sst), num(dhw), int(baa)


def station_series(sid: str, since: dt.date) -> tuple[float | None, list]:
    """Return the station's maximum monthly mean and its rows from `since` on."""
    url = f"{BASE}data/{sid}.txt"
    head = fetch(url, f"0-{HEADER_BYTES - 1}").decode("latin-1")
    m = re.search(r"Averaged Maximum Monthly Mean:\s*([-\d.]+)", head)
    mmm = float(m.group(1)) if m else None
    line_len = 84
    days = (dt.date.today() - since).days + 10
    tail = fetch(url, f"-{int(days * line_len * 1.2)}").decode("latin-1")
    rows = list(parse_rows(tail.split("\n", 1)[1] if "\n" in tail else tail))
    if not rows or rows[0][0] > since:
        rows = list(parse_rows(fetch(url).decode("latin-1")))
    return mmm, [r for r in rows if r[0] >= since]


def simplify(points: list, tol: float) -> list:
    """Douglas-Peucker on one ring, keeping it closed and at least a triangle."""
    if len(points) < 5:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        a, b = stack.pop()
        ax, ay = points[a]
        bx, by = points[b]
        dx, dy = bx - ax, by - ay
        norm = (dx * dx + dy * dy) ** 0.5
        best, idx = 0.0, -1
        for i in range(a + 1, b):
            px, py = points[i]
            d = abs(dy * (px - ax) - dx * (py - ay)) / norm if norm else ((px - ax) ** 2 + (py - ay) ** 2) ** 0.5
            if d > best:
                best, idx = d, i
        if best > tol and idx > 0:
            keep[idx] = True
            stack += [(a, idx), (idx, b)]
    out = [p for p, k in zip(points, keep) if k]
    return out if len(out) >= 4 else points


def shrink_geometry(geom: dict) -> dict:
    polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
    out = []
    for poly in polys:
        rings = [[[round(x, 3), round(y, 3)] for x, y in simplify(ring, SIMPLIFY_DEG)] for ring in poly]
        out.append(rings)
    return {"type": "MultiPolygon", "coordinates": out}


def write_json(path: Path, data, indent=None) -> None:
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":") if indent is None else None, indent=indent)
    path.write_text(text + "\n", encoding="utf-8")


def main() -> int:
    print("Reading virtual station list…")
    vs = json.loads(fetch(f"{BASE}vs_polygons.json"))
    points, shapes = {}, {}
    for f in vs["features"]:
        p = f["properties"]
        sid = p["gauge_page"].removesuffix(".php")
        if f["geometry"]["type"] == "Point":
            points[sid] = (p, f["geometry"]["coordinates"])
        else:
            shapes[sid] = f["geometry"]
    print(f"  {len(points)} stations, {len(shapes)} outlines")
    if len(points) < 150:
        print("Too few stations in vs_polygons.json; leaving the data unchanged.", file=sys.stderr)
        return 1

    latest = max(dt.date.fromisoformat(p["date"]) for p, _ in points.values())
    first_year = latest.year - PAST_YEARS
    since = dt.date(first_year, 1, 1)
    window = [latest - dt.timedelta(days=DAYS - 1 - i) for i in range(DAYS)]
    OUT_STATIONS.mkdir(parents=True, exist_ok=True)

    def work(sid):
        try:
            return sid, station_series(sid, since), None
        except Exception as err:  # noqa: BLE001
            return sid, None, err

    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(work, sorted(points)))

    stations, failed = [], []
    for sid, series, err in results:
        p, (lon, lat) = points[sid]
        path = OUT_STATIONS / f"{sid}.json"
        if series is None:
            failed.append(sid)
            print(f"  {sid}: {err}", file=sys.stderr)
            if not path.exists():
                continue
            old = json.loads(path.read_text(encoding="utf-8"))
            mmm, baa_by_day = old.get("mmm"), {}
        else:
            mmm, rows = series
            years = {}
            for day, sst, dhw, _baa in rows:
                y = years.setdefault(str(day.year), {"sst": [None] * (366 if day.year % 4 == 0 else 365), "dhw": None})
                if y["dhw"] is None:
                    y["dhw"] = [None] * len(y["sst"])
                i = day.timetuple().tm_yday - 1
                y["sst"][i] = None if sst is None else round(sst, 2)
                y["dhw"][i] = None if dhw is None else round(dhw, 2)
            for y in years.values():
                last = max((i for i, v in enumerate(y["sst"]) if v is not None), default=-1)
                y["sst"] = y["sst"][: last + 1]
                y["dhw"] = y["dhw"][: last + 1]
            write_json(path, {"id": sid, "name": p["name"], "mmm": mmm, "years": years})
            baa_by_day = {day: baa for day, _s, _d, baa in rows}

        if series is None:
            baa_by_day = previous_baa(sid)
        baa = "".join(str(baa_by_day[d]) if 0 <= baa_by_day.get(d, -1) <= 7 else "-" for d in window)
        region = p.get("ts_fig", "").split(".php")[0]
        stations.append({
            "id": sid,
            "name": p["name"],
            "region": REGIONS.get(region, region.replace("_", " ").title()),
            "lon": round(lon, 3),
            "lat": round(lat, 3),
            "mmm": None if mmm is None else round(mmm, 2),
            "sst": num(p.get("sst", "")),
            "ssta": num(p.get("ssta", "")),
            "hs": num(p.get("hs", "")),
            "dhw": num(p.get("dhw", "")),
            "alert": int(p["alert"]) if str(p.get("alert", "")).isdigit() else None,
            "baa": baa,
        })

    if len(failed) > len(points) // 4:
        print(f"{len(failed)} stations failed; leaving the data unchanged.", file=sys.stderr)
        return 1

    summary = {
        "latest": latest.isoformat(),
        "start": window[0].isoformat(),
        "days": DAYS,
        "firstYear": first_year,
        "source": {
            "name": "NOAA Coral Reef Watch Daily 5km Regional Virtual Stations (v3.1)",
            "url": "https://coralreefwatch.noaa.gov/product/vs/map.php",
        },
        "stations": stations,
    }
    write_json(OUT_SUMMARY, summary)

    features = [
        {"type": "Feature", "properties": {"id": sid}, "geometry": shrink_geometry(g)}
        for sid, g in sorted(shapes.items())
        if sid in points
    ]
    write_json(OUT_SHAPES, {"type": "FeatureCollection", "features": features})
    print(f"Wrote {len(stations)} stations through {latest}; {len(failed)} kept from the last run.")
    return 0


def previous_baa(sid: str) -> dict:
    """Alert levels by day for one station from the last summary, for stations that failed."""
    try:
        old = json.loads(OUT_SUMMARY.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    start = dt.date.fromisoformat(old["start"])
    prev = next((s for s in old["stations"] if s["id"] == sid), None)
    if not prev:
        return {}
    return {start + dt.timedelta(days=i): int(c) for i, c in enumerate(prev["baa"]) if c.isdigit()}


if __name__ == "__main__":
    sys.exit(main())
