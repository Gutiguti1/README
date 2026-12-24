"""Check published data offline with the dependencies used by forest_loss_stats.py."""

import gzip
import json
import unittest
from collections import Counter
from pathlib import Path

import numpy as np
from shapely.geometry import shape

from forest_loss_stats import HEIGHT, WIDTH, pixel_acres

ROOT = Path(__file__).resolve().parents[1] / "portfolio" / "forest-data"
DATA = json.loads((ROOT / "florida.json").read_text())
EVENTS = json.loads((ROOT / "events.json").read_text())
PLACES = {f["properties"]["name"]: f["properties"] for f in DATA["features"]}


class FloridaLoss(unittest.TestCase):
    def test_places(self):
        self.assertEqual(len(PLACES), len(DATA["features"]))
        self.assertEqual(Counter(p["kind"] for p in PLACES.values()),
                         {"state": 179, "federal": 11, "county": 67, "focus": 1})
        for f in DATA["features"]:
            polygon = shape(f["geometry"])
            self.assertTrue(polygon.is_valid and not polygon.is_empty, f["properties"]["name"])
            self.assertGreaterEqual(polygon.bounds[0], -87.64)  # no Mississippi
            self.assertEqual(len(f["properties"]["loss"]), DATA["last"] - DATA["first"] + 1)
        counties = np.array([p["loss"] for p in PLACES.values() if p["kind"] == "county"])
        np.testing.assert_allclose(counties.sum(axis=0), DATA["parks"]["loss"], atol=.34, rtol=0)

    def test_stories(self):
        # Guard the independent detection years, not the dates of nearby events.
        cypress = PLACES["Big Cypress National Preserve"]["loss"]
        self.assertEqual([round(x) for x in cypress[15:18]], [30, 3042, 5134])
        bight = PLACES["Snake Bight"]["loss"]
        self.assertEqual((np.argmax(bight) + DATA["first"], round(max(bight))), (2017, 3079))
        self.assertTrue(np.all(np.array(bight) <= PLACES["Everglades National Park"]["loss"]))
        caverns = PLACES["Florida Caverns State Park"]["loss"]
        self.assertEqual([round(x) for x in caverns[17:19]], [232, 510])

    def test_storm_comparisons(self):
        for name, year, inside in [("irma", 2017, 48633), ("michael", 2018, 2650)]:
            record = EVENTS["storms"][name]
            self.assertEqual(record["year"], year)
            self.assertEqual(round(record["inside"]), inside)
            self.assertTrue(shape(record["wind"]).intersects(shape(record["track"])))
            self.assertLessEqual(inside, DATA["parks"]["loss"][year - DATA["first"]])
        for i, percent in [(16, 83), (17, 53)]:
            loss = PLACES["Everglades National Park"]["loss"][i]
            self.assertEqual(round(loss / DATA["parks"]["loss"][i] * 100), percent)
            low = EVENTS["mangroves"][f"everglades{i + DATA['first']}"]
            local = EVENTS["mangroves"][f"bight{i + DATA['first']}"]
            self.assertTrue(0 < local < low < loss)
            self.assertLessEqual(local, PLACES["Snake Bight"]["loss"][i])

    def test_fires(self):
        for year, count, acres in [(2017, 2, 2427), (2018, 5, 4127)]:
            fire = EVENTS["fires"][str(year)]
            self.assertEqual(len(fire["sites"]), count)
            self.assertEqual(round(fire["total"]), acres)
            total = PLACES["Big Cypress National Preserve"]["loss"][year - DATA["first"]]
            self.assertEqual(round(100 * fire["total"] / total), 80)
            for site in fire["sites"].values():
                self.assertTrue(shape(site["shape"]).is_valid)
                self.assertLessEqual(site["loss"], fire["total"])

    def test_park_union(self):
        parks = DATA["parks"]
        cells = np.frombuffer(gzip.decompress((ROOT / "parks.bin").read_bytes()), dtype="<u4")
        self.assertEqual(len(cells), len(np.unique(cells)))
        self.assertEqual(parks["ends"][0], 0)
        self.assertEqual(parks["ends"][-1], len(cells))
        self.assertTrue(np.all(np.diff(parks["ends"]) > 0))
        for kind in ("state", "federal"):
            records = [p["loss"] for p in PLACES.values() if p["kind"] == kind]
            self.assertTrue(np.all(np.max(records, axis=0) <= parks["loss"]))

    def test_map_matches_park_totals(self):
        self.assertNotIn("statewide", DATA)
        self.assertNotIn("logging", EVENTS)
        self.assertEqual(list(ROOT.glob("*.bin")), [ROOT / "parks.bin"])
        cells = np.frombuffer(gzip.decompress((ROOT / "parks.bin").read_bytes()), "<u4")
        self.assertEqual(DATA["parks"]["width"], WIDTH)
        self.assertLess(int(cells.max()), HEIGHT * WIDTH)
        ends = DATA["parks"]["ends"]
        annual = np.add.reduceat(pixel_acres()[cells // WIDTH], ends[:-1])
        np.testing.assert_allclose(annual, DATA["parks"]["loss"], atol=.005, rtol=0)
        self.assertEqual(annual[16:18].round().tolist(), [53093, 24663])


if __name__ == "__main__":
    unittest.main()
