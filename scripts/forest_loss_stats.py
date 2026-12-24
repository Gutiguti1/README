#!/usr/bin/env python3
"""Rebuild the Florida monitor: python3 scripts/forest_loss_stats.py /path/to/cache

Requires geopandas, numpy, pyogrio, rasterio and shapely. Cache the source files
outside the site. Only derived Florida data goes in the public directory.
"""

import argparse
import gzip
import json
import math
import urllib.parse
import urllib.request
from pathlib import Path

import geopandas as gpd
import numpy as np
import rasterio
from pyproj import Geod
from rasterio.features import rasterize
from rasterio.transform import from_origin
from rasterio.windows import Window
from shapely import get_parts, make_valid, set_precision, to_geojson, union_all
from shapely.geometry import box

OUT = Path(__file__).resolve().parents[1] / "portfolio" / "forest-data"
GFC = "GFC-2025-v1.13"
FDEP = "https://ca.dep.state.fl.us/arcgis/rest/services/OpenData/PARKS_BOUNDARIES/MapServer/0"
NPS = ("https://services1.arcgis.com/fBc8EJBxQRMcHlei/arcgis/rest/services/"
       "NPS_Land_Resources_Division_Boundary_and_Tract_Data_Service/FeatureServer/2")
NPS_CODES = set("BICY BISC CANA CASA DESO DRTO EVER FOCA FOMA GUIS TIMU".split())
WEST, NORTH = -88, 31.5
RES = 4000  # Hansen source pixels per degree
SIDE = RES // 2
WIDTH, HEIGHT = 17 * SIDE, 15 * SIDE
YEARS = 25
SNAKE_BIGHT = (-80.8541494, 25.1691811)  # USGS GNIS 291280


def fetch(cache, filename, url):
    path = cache / filename
    if not path.exists():
        print("Downloading", filename, flush=True)
        temp = path.with_suffix(".part")
        urllib.request.urlretrieve(url, temp)
        temp.replace(path)
    return path


def parks(cache, florida):
    result = []
    for kind, endpoint, fields, where in [
        ("state", FDEP, "UNIT_ID,SITE_NAME,URL", "1=1"),
        # FL-MS (Gulf Islands) and FL with footnotes (Big Cypress, Everglades).
        ("federal", NPS, "UNIT_CODE,UNIT_NAME,STATE", "STATE LIKE '%FL%'"),
    ]:
        query = urllib.parse.urlencode(dict(where=where, outFields=fields, outSR=4326, f="geojson"))
        path = fetch(cache, f"{kind}.geojson", f"{endpoint}/query?{query}")
        frame = gpd.read_file(path).to_crs(4326)
        if kind == "state":
            # Several separately named sites share a UNIT_ID. Keep all of them.
            assert frame.SITE_NAME.nunique() == len(frame) == 179
        else:
            assert set(frame.UNIT_CODE) == NPS_CODES and len(frame) == len(NPS_CODES)
        for row in frame.itertuples():
            name = row.SITE_NAME if kind == "state" else row.UNIT_NAME
            shape = row.geometry
            if not shape.is_valid:
                parts = get_parts(get_parts(make_valid(shape)))
                shape = union_all([p for p in parts if p.geom_type == "Polygon"])
            shape = shape.intersection(florida)
            assert shape.is_valid and shape.area > 0, name
            result.append((kind, name, shape))
    return sorted(result, key=lambda item: item[1])


def read_grid(cache):
    """Join the three source windows that intersect Florida, filtering as we go."""
    grid = np.zeros((HEIGHT, WIDTH), dtype=np.uint8)
    for lat, lon in [(40, -90), (30, -90), (30, -80)]:
        for layer in ["lossyear", "treecover2000"]:
            file = f"Hansen_{GFC}_{layer}_{lat}N_{-lon:03}W.tif"
            url = f"https://storage.googleapis.com/earthenginepartners-hansen/{GFC}/{file}"
            with rasterio.open(fetch(cache, file, url)) as src:
                assert src.transform == from_origin(lon, lat, 1 / RES, 1 / RES)
                x, y = int((lon - WEST) * RES), int((NORTH - lat) * RES)
                x0, y0 = max(0, x), max(0, y)
                x1, y1 = min(WIDTH, x + src.width), min(HEIGHT, y + src.height)
                for start in range(y0, y1, SIDE):
                    end = min(start + SIDE, y1)
                    view = grid[start:end, x0:x1]
                    data = src.read(1, window=Window(x0 - x, start - y, x1 - x0, end - start))
                    if layer == "lossyear":
                        view[:] = data
                    else:
                        view[data <= 30] = 0
    assert grid.max() == YEARS
    return grid


def write_grid(filename, data):
    # A non-.gz extension prevents a server from decoding the stream itself.
    (OUT / filename).write_bytes(gzip.compress(data.tobytes(), compresslevel=6, mtime=0))


def pixel_acres():
    # Area varies with latitude. All pixels within a row have equal area.
    earth = Geod(ellps="WGS84")
    area = []
    for y in range(HEIGHT):
        top, bottom = NORTH - y / RES, NORTH - (y + 1) / RES
        meters, _ = earth.polygon_area_perimeter(
            [0, 1 / RES, 1 / RES, 0], [bottom, bottom, top, top])
        area.append(meters / 4046.8564224)
    return np.array(area)


def summarize(grid, shape, acres, collect=None):
    west, south, east, north = shape.bounds
    x = math.floor((west - WEST) * RES)
    y = math.floor((NORTH - north) * RES)
    data = grid[y:math.ceil((NORTH - south) * RES), x:math.ceil((east - WEST) * RES)]
    transform = from_origin(WEST + x / RES, NORTH - y / RES, 1 / RES, 1 / RES)
    mask = rasterize([shape], out_shape=data.shape, transform=transform, dtype="uint8")
    rows, cols = np.nonzero(data * mask)
    if collect is not None:
        collect.append(((rows + y) * WIDTH + cols + x).astype("<u4"))
    return np.bincount(data[rows, cols], weights=acres[rows + y], minlength=YEARS + 1)[1:]


def park_layer(grid, cells, acres):
    """Keep only park detections in the grid, counting overlapping parcels once."""
    indices = np.unique(np.concatenate(cells))
    codes = grid.flat[indices]
    grid.fill(0)
    grid.flat[indices] = codes
    loss = np.bincount(codes, weights=acres[indices // WIDTH], minlength=YEARS + 1)
    # Sorted pixel offsets are small enough to use exact locations even when zoomed out.
    write_grid("parks.bin", indices[np.argsort(codes, kind="stable")])
    return dict(width=WIDTH, loss=loss[1:].round(2).tolist(),
                ends=np.bincount(codes, minlength=YEARS + 1).cumsum().tolist())


def feature(kind, name, shape, loss):
    # Simplify only for display, after calculating statistics.
    tolerance = 0.001 if kind == "county" else 0.00015
    outline = set_precision(shape.simplify(tolerance), 0.00001)
    assert not outline.is_empty, name
    anchor = max(get_parts(outline), key=lambda p: p.area).representative_point()
    props = dict(kind=kind, name=name, loss=loss.round(2).tolist(),
                 point=[round(anchor.y, 5), round(anchor.x, 5)])
    return dict(type="Feature", properties=props, geometry=json.loads(to_geojson(outline)))


def main(cache):
    OUT.mkdir(exist_ok=True)
    cache.mkdir(parents=True, exist_ok=True)
    filename = "tl_2025_us_county.zip"
    path = fetch(cache, filename, "https://www2.census.gov/geo/tiger/TIGER2025/COUNTY/" + filename)
    counties = gpd.read_file(path, where="STATEFP='12'").to_crs(4326).sort_values("NAME")
    assert len(counties) == 67
    areas = parks(cache, counties.geometry.union_all())
    lng, lat = SNAKE_BIGHT
    ever = next(shape for _, name, shape in areas if name == "Everglades National Park")
    window = box(lng - .05, lat - .05, lng + .05, lat + .05)
    areas.append(("focus", "Snake Bight", window.intersection(ever)))

    grid = read_grid(cache)
    acres = pixel_acres()
    park_features = []
    park_cells = []
    for kind, name, shape in areas:
        loss = summarize(grid, shape, acres, park_cells if kind in {"state", "federal"} else None)
        park_features.append(feature(kind, name, shape, loss))
        if kind != "state" or loss.max() > 200:
            print(name, loss.round().astype(int), flush=True)

    # Mask before computing any county statistics. Never publish non-park loss.
    park_data = park_layer(grid, park_cells, acres)
    # Leaflet draws features in order. Put the clickable parks above the counties.
    features = []
    for row in counties.itertuples():
        loss = summarize(grid, row.geometry, acres)
        features.append(feature("county", row.NAMELSAD, row.geometry, loss))
    features.extend(park_features)
    data = dict(first=2001, last=2000 + YEARS, parks=park_data,
                grid=dict(west=WEST, north=NORTH, resolution=RES), features=features)
    (OUT / "florida.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print("Done:", len(features), "areas,", park_data["ends"][-1], "park detections")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    with rasterio.Env(GDAL_CACHEMAX=128 * 1024**2):
        main(parser.parse_args().cache)
