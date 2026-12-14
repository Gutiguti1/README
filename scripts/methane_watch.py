#!/usr/bin/env python3
"""Build the data for Methane Watch (portfolio/methane.html).

Two independent steps, each run by .github/workflows/methane-watch.yml:

  python3 scripts/methane_watch.py plumes
      Downloads the UNEP IMEO Methane Alert and Response System (MARS) plume and source tables
      (one keyless zip, regenerated nightly) and writes portfolio/methane-plumes.json: compact
      column arrays for every plume and source. Standard library only.

  python3 scripts/methane_watch.py background
      Averages the latest 12 monthly Sentinel-5P TROPOMI methane grids from S5P-PAL (keyless STAC
      catalog), weighted by each cell's observation weight, onto a 0.25 degree grid. Writes a
      color-mapped Web Mercator PNG (portfolio/methane-background.png) and its legend and period
      (portfolio/methane-background.json). Needs numpy, h5py and Pillow.

Both steps fail loudly on a non-200 response or a changed schema, because the MARS blob URL is not
officially documented. MARS data is CC BY-NC-SA 4.0, so the derived files are too; see
portfolio/methane-NOTICE.txt.
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import io
import json
import sys
import tempfile
import time
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_PLUMES = ROOT / "portfolio" / "methane-plumes.json"
OUT_BG_PNG = ROOT / "portfolio" / "methane-background.png"
OUT_BG_META = ROOT / "portfolio" / "methane-background.json"
USER_AGENT = "methane-watch/1.0 (+https://aguti.xyz/portfolio/methane.html)"

MARS_ZIP = "https://unepazeconomyadlsstorage.blob.core.windows.net/public/unep_methanedata_detected_plumes_csv.zip"
PLUME_COLUMNS = {"id_plume", "source_id", "satellite", "plume_date_utc", "lat", "lon", "country", "sector", "ch4_fluxrate", "ch4_fluxrate_std", "notified"}
SOURCE_COLUMNS = {"source_id", "lon", "lat", "country", "sector", "source_type", "persistency", "persistency_category", "emission_status", "n_plumes_detected", "last_plume_date", "notified", "feedback"}
EPOCH = dt.date(2020, 1, 1)

S5P_STAC = "https://data-portal.s5p-pal.com/api/s5p-l3/ch4"
S5P_DOWNLOAD = "https://data-portal.s5p-pal.com/download/s5p-l3/"
BG_MONTHS = 12
BG_RES = 0.25
BG_SIZE = 1440
MAX_LAT = 85.0511287798066
BG_SOUTH, BG_NORTH = -60, 75
# Dark blue to cyan to near-white; kept cool so the warm and green sector colors stand out on top.
BG_STOPS = [(0.0, (22, 40, 92)), (0.3, (35, 96, 160)), (0.6, (52, 170, 196)), (0.85, (150, 222, 224)), (1.0, (240, 250, 246))]


def fetch(url: str, tries: int = 4) -> bytes:
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=300) as resp:
                if resp.status != 200:
                    raise RuntimeError(f"{url}: HTTP {resp.status}")
                return resp.read()
        except Exception as exc:  # noqa: BLE001
            if attempt == tries - 1 or getattr(exc, "code", 500) < 500:
                raise
            print(f"  retry {attempt + 1} after {exc}", file=sys.stderr)
            time.sleep(4 * 2**attempt)
    raise RuntimeError("unreachable")


def fetch_json(url: str):
    return json.loads(fetch(url))


# ---------- Plumes ----------


def read_csv(zf: zipfile.ZipFile, suffix: str, required: set[str]) -> list[dict]:
    names = [n for n in zf.namelist() if n.endswith(suffix)]
    if len(names) != 1:
        raise SystemExit(f"Expected one *{suffix} in the MARS zip, found {zf.namelist()}")
    rows = list(csv.DictReader(io.TextIOWrapper(zf.open(names[0]), encoding="utf-8-sig")))
    missing = required - set(rows[0].keys() if rows else [])
    if missing:
        raise SystemExit(f"MARS {suffix} is missing columns {sorted(missing)}; the schema changed.")
    return rows


def num(value: str) -> float | None:
    try:
        v = float(value)
    except (TypeError, ValueError):
        return None
    return v if v == v else None


def sector_group(sector: str) -> str:
    s = (sector or "").lower()
    if "coal" in s:
        return "Coal"
    if "oil" in s or "gas" in s:
        return "Oil and gas"
    if "waste" in s or "landfill" in s:
        return "Waste"
    return "Other"


def satellite_name(sat: str) -> str:
    return (sat or "Unknown").split(" - ")[0].strip() or "Unknown"


def build_plumes() -> None:
    print("Downloading MARS plumes…")
    raw = fetch(MARS_ZIP)
    with zipfile.ZipFile(io.BytesIO(raw)) as zf:
        plumes = read_csv(zf, "_plumes.csv", PLUME_COLUMNS)
        sources = read_csv(zf, "_sources.csv", SOURCE_COLUMNS)
    if len(plumes) < 1000 or len(sources) < 100:
        raise SystemExit(f"MARS returned only {len(plumes)} plumes and {len(sources)} sources; refusing to overwrite.")

    lookups: dict[str, list[str]] = {"sector": [], "satellite": [], "country": [], "type": [], "persistency": [], "status": []}
    index: dict[str, dict[str, int]] = {k: {} for k in lookups}

    def idx(kind: str, value: str) -> int:
        value = value.strip() or "Unknown"
        if value not in index[kind]:
            index[kind][value] = len(lookups[kind])
            lookups[kind].append(value)
        return index[kind][value]

    for name in ("Oil and gas", "Coal", "Waste", "Other"):
        idx("sector", name)

    plumes = [p for p in plumes if num(p["lat"]) is not None and num(p["lon"]) is not None and p["plume_date_utc"][:10]]
    plumes.sort(key=lambda p: (p["plume_date_utc"], p["id_plume"]))

    source_rows = sorted(sources, key=lambda s: s["source_id"])
    source_index = {s["source_id"]: i for i, s in enumerate(source_rows)}

    cols = {k: [] for k in ("lon", "lat", "day", "rate", "std", "sector", "sat", "country", "source", "notified")}
    for p in plumes:
        day = (dt.date.fromisoformat(p["plume_date_utc"][:10]) - EPOCH).days
        rate = num(p["ch4_fluxrate"])
        std = num(p["ch4_fluxrate_std"])
        cols["lon"].append(round(float(p["lon"]), 4))
        cols["lat"].append(round(float(p["lat"]), 4))
        cols["day"].append(day)
        cols["rate"].append(round(rate) if rate and rate > 0 else -1)
        cols["std"].append(round(std) if std and std > 0 else -1)
        cols["sector"].append(idx("sector", sector_group(p["sector"])))
        cols["sat"].append(idx("satellite", satellite_name(p["satellite"])))
        cols["country"].append(idx("country", p["country"]))
        cols["source"].append(source_index.get(p["source_id"], -1))
        cols["notified"].append(1 if p["notified"].strip().lower() == "true" else 0)

    src = {k: [] for k in ("id", "lon", "lat", "sector", "detail", "type", "country", "persistency", "category", "status", "plumes", "last", "notified", "feedback")}
    for s in source_rows:
        persist = num(s["persistency"])
        last = s["last_plume_date"][:10]
        src["id"].append(s["source_id"])
        src["lon"].append(round(float(s["lon"]), 4))
        src["lat"].append(round(float(s["lat"]), 4))
        src["sector"].append(idx("sector", sector_group(s["sector"])))
        src["detail"].append(s["sector"].strip())
        src["type"].append(idx("type", s["source_type"]))
        src["country"].append(idx("country", s["country"]))
        src["persistency"].append(round(persist, 2) if persist is not None else -1)
        src["category"].append(idx("persistency", s["persistency_category"]))
        src["status"].append(idx("status", s["emission_status"]))
        src["plumes"].append(int(num(s["n_plumes_detected"]) or 0))
        src["last"].append((dt.date.fromisoformat(last) - EPOCH).days if last else -1)
        src["notified"].append(1 if s["notified"].strip().lower() == "yes" else 0)
        src["feedback"].append(s["feedback"].strip())

    first = dt.date.fromisoformat(plumes[0]["plume_date_utc"][:10])
    last = dt.date.fromisoformat(plumes[-1]["plume_date_utc"][:10])
    out = {
        "epoch": EPOCH.isoformat(),
        "firstDate": first.isoformat(),
        "lastDate": last.isoformat(),
        "source": {
            "name": "UNEP IMEO Methane Alert and Response System (MARS)",
            "url": "https://methanedata.unep.org/",
            "download": MARS_ZIP,
            "license": "CC BY-NC-SA 4.0",
            "licenseUrl": "https://creativecommons.org/licenses/by-nc-sa/4.0/",
        },
        "lookups": lookups,
        "plumes": cols,
        "sources": src,
    }
    OUT_PLUMES.write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {len(plumes)} plumes ({first}–{last}) and {len(source_rows)} sources to {OUT_PLUMES.relative_to(ROOT)}")


# ---------- Background ----------


def monthly_items() -> list[dict]:
    items = []
    years = [l["href"] for l in fetch_json(f"{S5P_STAC}/month")["links"] if l["rel"] == "child"]
    for year_url in sorted(years)[-2:]:
        for link in fetch_json(year_url)["links"]:
            if link["rel"] == "item":
                items.append(fetch_json(link["href"]))
    items.sort(key=lambda it: it["properties"]["start_datetime"])
    if len(items) < BG_MONTHS:
        raise SystemExit(f"S5P-PAL listed only {len(items)} monthly CH4 grids.")
    return items[-BG_MONTHS:]


def color_ramp(t):
    import numpy as np

    xs = [s[0] for s in BG_STOPS]
    return np.stack([np.interp(t, xs, [s[1][c] for s in BG_STOPS]) for c in range(3)], axis=-1)


def build_background() -> None:
    import h5py
    import numpy as np
    from PIL import Image

    items = monthly_items()
    nlat, nlon = int(180 / BG_RES), int(360 / BG_RES)
    wsum = np.zeros((nlat, nlon))
    xsum = np.zeros((nlat, nlon))
    names = []
    for it in items:
        props = it["properties"]
        names.append(props["product_name"])
        print(f"  {props['product_name']}")
        with tempfile.NamedTemporaryFile(suffix=".nc") as tmp:
            tmp.write(fetch(S5P_DOWNLOAD + props["uuid"]))
            tmp.flush()
            with h5py.File(tmp.name, "r") as f:
                x = f["CH4_column_volume_mixing_ratio_dry_air"][0].astype("float64")
                w = f["weight"][0].astype("float64")
                lat = f["latitude"][:]
                lon = f["longitude"][:]
        if lat[0] > lat[-1]:
            x, w, lat = x[::-1], w[::-1], lat[::-1]
        ok = np.isfinite(x) & np.isfinite(w) & (w > 0)
        w = np.where(ok, w, 0.0)
        xw = np.where(ok, x * w, 0.0)
        rows = np.searchsorted(lat, np.arange(nlat) * BG_RES - 90)
        cols = np.searchsorted(lon, np.arange(nlon) * BG_RES - 180)
        wsum += np.add.reduceat(np.add.reduceat(w, rows, axis=0), cols, axis=1)
        xsum += np.add.reduceat(np.add.reduceat(xw, rows, axis=0), cols, axis=1)

    with np.errstate(invalid="ignore", divide="ignore"):
        mean = np.where(wsum > 0, xsum / wsum, np.nan)
    # Retrievals over polar ice and the high southern ocean are sparse and biased low; leave them out.
    band = (np.arange(nlat) + 0.5) * BG_RES - 90
    mean[(band < BG_SOUTH) | (band > BG_NORTH)] = np.nan
    valid = np.isfinite(mean)
    lo, hi = np.nanpercentile(mean, [3, 99.5])
    lo, hi = float(np.floor(lo / 10) * 10), float(np.ceil(hi / 10) * 10)

    # Resample the equirectangular grid onto Web Mercator rows so MapLibre can drape it as one image.
    y = (np.arange(BG_SIZE) + 0.5) / BG_SIZE
    merc = np.pi * (1 - 2 * y)
    lats = np.degrees(np.arctan(np.sinh(merc)))
    src_rows = np.clip(((lats + 90) / BG_RES).astype(int), 0, nlat - 1)
    grid = mean[src_rows]
    t = np.nan_to_num(np.clip((grid - lo) / (hi - lo), 0, 1))
    steps = 48
    level = np.where(np.isfinite(grid), np.round(t * (steps - 1)).astype(int) + 1, 0)
    palette = [0, 0, 0] + [int(v) for c in color_ramp(np.linspace(0, 1, steps)) for v in np.round(c)]
    img = Image.fromarray(level.astype("uint8"), mode="P")
    img.putpalette(palette + [0] * (768 - len(palette)))
    img.info["transparency"] = 0
    img.save(OUT_BG_PNG, optimize=True, transparency=0)

    start = items[0]["properties"]["start_datetime"][:10]
    end = (dt.date.fromisoformat(items[-1]["properties"]["end_datetime"][:10]) - dt.timedelta(days=1)).isoformat()
    meta = {
        "start": start,
        "end": end,
        "months": len(items),
        "resolution": BG_RES,
        "minPpb": lo,
        "maxPpb": hi,
        "latitudes": [BG_SOUTH, BG_NORTH],
        "validShare": round(float(valid[int((BG_SOUTH + 90) / BG_RES):int((BG_NORTH + 90) / BG_RES)].mean()), 3),
        "stops": [[s[0], "#%02x%02x%02x" % s[1]] for s in BG_STOPS],
        "bounds": [-180, MAX_LAT, 180, -MAX_LAT],
        "products": names,
        "source": {
            "name": "Sentinel-5P TROPOMI methane, S5P-PAL Level 3 monthly grids",
            "url": "https://data-portal.s5p-pal.com/",
            "credit": f"Contains modified Copernicus Sentinel data {start[:4]}–{end[:4]}, processed by S5P-PAL",
        },
    }
    OUT_BG_META.write_text(json.dumps(meta, indent=1) + "\n", encoding="utf-8")
    print(f"Wrote {OUT_BG_PNG.relative_to(ROOT)} ({OUT_BG_PNG.stat().st_size // 1024} KB), {start} to {end}, {lo:.0f}–{hi:.0f} ppb, {meta['validShare']:.0%} of cells between {BG_SOUTH} and {BG_NORTH} degrees valid")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("step", choices=["plumes", "background", "all"])
    args = parser.parse_args()
    if args.step in ("plumes", "all"):
        build_plumes()
    if args.step in ("background", "all"):
        build_background()


if __name__ == "__main__":
    main()
