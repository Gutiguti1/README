"""Build Florida disturbance comparisons after forest_loss_stats.py, using its cache."""

import argparse
import gzip
import json
from pathlib import Path
from urllib.parse import urlencode

import geopandas as gpd
import numpy as np
import rasterio
import shapely as shp

import forest_loss_stats as loss


def detail_grid():
    info = json.loads((loss.OUT / "florida.json").read_text())
    grid = np.zeros((loss.HEIGHT, loss.WIDTH), dtype=np.uint8)
    parks = np.frombuffer(gzip.decompress((loss.OUT / "parks.bin").read_bytes()), "<u4")
    ends = info["parks"]["ends"]
    for code, (start, end) in enumerate(zip(ends, ends[1:]), 1):
        grid.flat[parks[start:end]] = code
    return grid, parks


def centers(indices):
    rows, cols = divmod(indices, loss.WIDTH)
    return loss.WEST + (cols + .5) / loss.RES, loss.NORTH - (rows + .5) / loss.RES


def display(geom, tolerance=.00015):
    # All comparisons precede cartographic simplification.
    simple = shp.set_precision(geom.simplify(tolerance), .00001)
    assert simple.is_valid and not simple.is_empty
    return json.loads(shp.to_geojson(simple))


def storms(cache, grid, parks, acres):
    result = {}
    region = shp.box(-88, 23.7, -79, 31.5)
    for name, prefix, year in [("irma", "al112017", 2017), ("michael", "AL142018", 2018)]:
        path = loss.fetch(cache, f"{name}.zip",
                          f"https://www.nhc.noaa.gov/gis/best_track/{prefix.lower()}_best_track.zip")
        wind = gpd.read_file(path, layer=prefix + "_windswath").to_crs(4326)
        track = gpd.read_file(path, layer=prefix + "_lin").to_crs(4326)
        swath = wind[wind.RADII == 64].geometry.make_valid().union_all().intersection(region)
        shp.prepare(swath)

        indices = parks[grid.flat[parks] == year - 2000]
        mask = shp.contains_xy(swath, *centers(indices))
        inside = acres[indices[mask] // loss.WIDTH].sum()
        result[name] = dict(year=year, track=display(track.geometry.union_all().intersection(region)),
                            wind=display(swath, .002),
                            inside=round(inside, 2))
    return result


def mangroves(cache, grid, acres, ever):
    path = loss.fetch(cache, "irma.tif", "https://download.pangaea.de/dataset/920522/files/"
                      "southFlorida_MangroveResilience_Irma.tif")
    with rasterio.open(path) as src:
        assert src.crs.to_epsg() == 4326 and src.nodata == 0
        classes = src.read(1)
        result = {}
        x, y = loss.SNAKE_BIGHT
        window = shp.box(x - .05, y - .05, x + .05, y + .05)
        for name, shape in [("everglades", ever), ("bight", window.intersection(ever))]:
            cells = []
            loss.summarize(grid, shape, acres, cells)
            for year in [2017, 2018]:
                indices = cells[0][grid.flat[cells[0]] == year - 2000]
                rows, cols = rasterio.transform.rowcol(src.transform, *centers(indices))
                valid = (rows >= 0) & (cols >= 0) & (rows < src.height) & (cols < src.width)
                # Class 1 is low resilience, not a count of trees killed by Irma.
                low = indices[valid][classes[rows[valid], cols[valid]] == 1]
                result[f"{name}{year}"] = round(acres[low // loss.WIDTH].sum(), 2)
        return result


def fires(cache, grid, acres, preserve):
    url = ("https://services3.arcgis.com/T4QMspbfLg3qTGWY/ArcGIS/rest/services/"
           "InterAgencyFirePerimeterHistory_All_Years_View/FeatureServer/0/query?")
    params = dict(geometry="-81.52,25.59,-80.82,26.28", geometryType="esriGeometryEnvelope",
                  spatialRel="esriSpatialRelIntersects", inSR=4326, outSR=4326, f="geojson",
                  where="FIRE_YEAR_INT IN (2017,2018)",
                  outFields="INCIDENT,UNIT_ID,FIRE_YEAR_INT,GIS_ACRES,UNQE_FIRE_ID,SOURCE,DATE_CUR")
    frame = gpd.read_file(loss.fetch(cache, "fires.geojson", url + urlencode(params)))
    frame = frame[(frame.UNIT_ID == "FLBCP") & (frame.GIS_ACRES > 1000)]
    result = {}
    for year, records in frame.groupby("FIRE_YEAR_INT"):
        outlines = records.set_index("INCIDENT").geometry.make_valid().intersection(preserve)
        details = {}
        for name, geom in outlines.sort_index().items():
            value = loss.summarize(grid, geom, acres)[year - 2001]
            anchor = max(shp.get_parts(geom), key=lambda p: p.area).representative_point()
            details[name.removesuffix(" WF")] = dict(loss=round(value, 2), shape=display(geom),
                                                     point=[round(anchor.y, 5), round(anchor.x, 5)])
        total = loss.summarize(grid, outlines.union_all(), acres)[year - 2001]
        result[year] = dict(total=round(total, 2), sites=details)
    return result


def main(cache):
    grid, parks = detail_grid()
    acres = loss.pixel_acres()
    boundaries = gpd.read_file(cache / "federal.geojson").set_index("UNIT_CODE").geometry.make_valid()
    events = dict(storms=storms(cache, grid, parks, acres),
                  mangroves=mangroves(cache, grid, acres, boundaries["EVER"]),
                  fires=fires(cache, grid, acres, boundaries["BICY"]))
    (loss.OUT / "events.json").write_text(json.dumps(events, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    main(parser.parse_args().cache)
