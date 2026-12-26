"""Check published data offline with the dependencies used by forest_loss_stats.py."""

import gzip
import json
import unittest
from pathlib import Path

import numpy as np
from shapely.geometry import shape

from forest_loss_stats import HEIGHT, WIDTH, pixel_acres

ROOT = Path(__file__).resolve().parents[1] / "portfolio" / "forest-data"
DATA = json.loads((ROOT / "florida.json").read_text())
EVENTS = json.loads((ROOT / "events.json").read_text())
PLACES = {f["properties"]["name"]: f["properties"] for f in DATA["features"]}


class EvergladesAndBigCypressLoss(unittest.TestCase):
    def test_places(self):
        self.assertEqual(len(PLACES), len(DATA["features"]))
        self.assertEqual({name: p["kind"] for name, p in PLACES.items()}, {
            "Everglades National Park": "EVER",
            "Big Cypress National Preserve": "BICY",
            "Snake Bight": "focus",
        })
        self.assertEqual((DATA["first"], DATA["last"]), (2001, 2025))
        for f in DATA["features"]:
            polygon = shape(f["geometry"])
            self.assertTrue(polygon.is_valid and not polygon.is_empty, f["properties"]["name"])
            self.assertEqual(len(f["properties"]["loss"]), DATA["last"] - DATA["first"] + 1)
        sites = [p["loss"] for p in PLACES.values() if p["kind"] != "focus"]
        np.testing.assert_allclose(np.sum(sites, axis=0), DATA["parks"]["loss"], atol=.011, rtol=0)

    def test_stories(self):
        # Guard the independent detection years, not the dates of nearby events.
        cypress = PLACES["Big Cypress National Preserve"]["loss"]
        self.assertEqual([round(x) for x in cypress[15:18]], [30, 3042, 5134])
        bight = PLACES["Snake Bight"]["loss"]
        self.assertEqual((np.argmax(bight) + DATA["first"], round(max(bight))), (2017, 3079))
        self.assertTrue(np.all(np.array(bight) <= PLACES["Everglades National Park"]["loss"]))

    def test_storm_comparisons(self):
        self.assertEqual(set(EVENTS), {"irma", "mangroves", "fires"})
        record = EVENTS["irma"]
        self.assertEqual(record["year"], 2017)
        self.assertEqual(record["inside"], DATA["parks"]["loss"][2017 - DATA["first"]])
        self.assertTrue(shape(record["wind"]).intersects(shape(record["track"])))
        for i, expected in [(16, 44198), (17, 13164)]:
            loss = PLACES["Everglades National Park"]["loss"][i]
            self.assertEqual(round(loss), expected)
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
        self.assertEqual(annual[16:18].round().tolist(), [47240, 18298])


if __name__ == "__main__":
    unittest.main()
