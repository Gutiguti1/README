# Alexander Gutierrez

Personal site published with GitHub Pages from the root of the default branch.

Live site: https://aguti.xyz/

- [Overview](https://aguti.xyz/)
- [Resume](https://aguti.xyz/resume.html)
- [AI Portfolio](https://aguti.xyz/portfolio/)
- [Interests](https://aguti.xyz/interests.html) opens a directory with links to:
  - [Photography](https://aguti.xyz/photography.html)
  - [Books](https://aguti.xyz/books.html)
  - Writing: [LinkedIn Posts](https://aguti.xyz/posts.html)

The photography page links to https://www.instagram.com/alexguti_nature/ and reads follower and like counts from `instagram.json`. A GitHub Action fills that file from the Instagram Graph API when the repository secret `INSTAGRAM_ACCESS_TOKEN` is set. The secret’s value is not stored in this repository. If the secret is absent, the action leaves the site unchanged.

The AI Portfolio opens a directory at `portfolio/index.html`. Each section lists its projects by name, and each project page links back to the directory with **All projects**.

1. Marketing (`portfolio/marketing.html` redirects to Design):
   - [Design](https://aguti.xyz/portfolio/pondwell.html), brand design visuals with a click-to-enlarge lightbox (ocean carbon removal animation, animated rotating diatom graphic, carbon capture poster, painted algae pond visual, Pondwell Carbon liquid mark poster, A new kind of agriculture poster, Algae Carbon Capture poster, Algae Carbon Capture billboard mockup, Reforestation Carbon Credits webinar poster, and Carbon Credit Webinar poster).
   - [Animations](https://aguti.xyz/portfolio/animations.html), featuring Earth Pixel Stretch, Birds of Florida, [Climate Stripes](https://aguti.xyz/portfolio/animations.html#climate-stripes), The Climate Hourglass, and [The CDR Stack](https://aguti.xyz/portfolio/animations.html#cdr-stack), an interactive guide to five carbon dioxide removal pathways.
   - [Videos](https://aguti.xyz/portfolio/videos.html), short campaign videos and brand motion clips, including the Pondwell Carbon algae farm animation and [Particle Whale](https://aguti.xyz/portfolio/videos.html#particle-whale). The 20-second whale loop uses [NOAA Fisheries humpback song](https://www.fisheries.noaa.gov/national/science-data/sounds-ocean-mammals) (Meno-song-NOAA-PAGroup-13) and a [CC0 humpback model from Grab3D](https://grab3d.com/models/animals/humpback-whale/).
2. Business Intelligence:
   - [PortMiami Digital Twin](https://aguti.xyz/portfolio/portmiami.html), an interactive 3D harbor with recent vessel reports, crane availability, cameras, conditions and browser-local replay.
   - [Coral Stress Monitor](https://aguti.xyz/portfolio/coral.html), an interactive globe with 90 days of bleaching alerts and four years of station histories. `.github/workflows/coral-watch.yml` runs `python3 scripts/coral_watch.py` twice daily to refresh [NOAA Coral Reef Watch](https://coralreefwatch.noaa.gov/product/vs/map.php) data.
   - [EU Climate Policy Tracker](https://aguti.xyz/portfolio/map.html), the EU policy tracker.
   - [Carbon Markets Dashboard](https://aguti.xyz/portfolio/carbon.html), the carbon credit tracker, with data rebuilt by `scripts/carbon_credits.py` via `.github/workflows/carbon-credits.yml`.
3. Finance (`portfolio/finance.html` redirects to Carbon Credit Cash Flows):
   - [Carbon Credit Cash Flows](https://aguti.xyz/portfolio/cash-flow.html), an illustrative reforestation model with adjustable assumptions, payback, net present value, break-even pricing, scenario comparisons and CSV export.
   - [Startup Cash Runway](https://aguti.xyz/portfolio/runway.html)
4. Research:
   - [Carbon Removal Frontiers](https://aguti.xyz/portfolio/carbon-removal-frontiers.html), a scientific horizon scan of 18 studies across nine research themes, with the 12-page PDF and evidence workbook in `assets/carbon-removal-frontiers/`.
   - [Looe Key Reef: Before & After Hurricane Irma](https://aguti.xyz/portfolio/research.html), an independent interactive 3D visualization of [Yates et al. (2024)](https://doi.org/10.5194/os-20-661-2024) using USGS seafloor surveys of Looe Key Reef. The standalone viewer and survey data are in `assets/reef/`.
   - [Tree Cover Loss in Florida’s Protected Parks, 2001–2025](https://aguti.xyz/portfolio/forest.html), a satellite-based analysis with hurricane and wildfire case studies.
5. Just For Fun (`portfolio/just-for-fun.html` redirects to Reef Dive Game):
   - [Reef Dive Game](https://aguti.xyz/portfolio/walk.html)
   - [3D Biochar Model](https://aguti.xyz/portfolio/biochar.html)

PortMiami runs on static GitHub Pages under `assets/portmiami/`. The browser requests Open Waters AIS, NOAA observations, alerts, radar and the POMTOC schedule directly. Replay only stores local history on the visitor’s device while the page is visible. Do not publish AIS records or remove the source credits. This is a noncommercial visualization, not a navigation chart; ships, buildings and crane motions are illustrative.

The PortMiami public reports workflow runs every ten minutes, subject to GitHub scheduling delays. It updates only `reports.json` on the `portmiami-data` branch for PMCM crane availability, KMIA weather, NHC storms and Miami AirNow readings. The viewer falls back to the bundled snapshot on outages, retains timestamps and disables crane motion after 15 minutes without a fresh report. To update the bundled fallback run `python3 scripts/portmiami.py assets/portmiami/reports.json`.

The [biochar model](https://aguti.xyz/portfolio/biochar.html) is an interactive 3D scene of the biochar cycle: cropland, processing, the kiln and the return to soil. Every object is built in code, with no downloaded 3D files and no data feeds. The page is `portfolio/biochar.html`, styled by `assets/biochar.css`. The scene lives in `assets/biochar/`: `main.js` sets up the renderer, camera, controls and panel, `stages.js` holds the text and camera position for each stage, `layout.js` holds where things sit on the island, and each file in `world/` builds one part (the island, crops, barn, kiln, tractor and so on), so a part can be replaced without touching the rest. It is drawn with three.js r170 (MIT license); only the files the scene uses are bundled, under `assets/vendor/three/`, and the page's import map points to them. The page picks its own picture quality from how fast the device draws it. Adding `?ao=1` or `?ao=0` to the address forces the soft contact shading on or off, and `?quality=low` thins the grass.

The [EU climate policy tracker](https://aguti.xyz/portfolio/map.html) reads `portfolio/eu-climate-tracker.json`. The GitHub Action in `.github/workflows/eu-climate-tracker.yml` runs `scripts/eu_climate_tracker.py` every day at 05:30 UTC. The script collects climate and sustainability updates from official sources only: EUR-Lex and the Publications Office SPARQL endpoint, the European Parliament’s open data API, the Commission’s Have Your Say, press corner and DG CLIMA/ENV newsrooms, ESMA, EFRAG, and national gazettes and government feeds for Germany, France, the Netherlands, Spain and Italy. It needs no secrets. Each run compares items with the previous file by id and content hash to set the New and Updated badges.

Summaries are trimmed from each source’s own abstract or official title. To add an LLM summarizer later, store an API key as a repository secret, pass it to the workflow step as an environment variable, and rewrite `item["summary"]` in `main()` of the script only for items whose `hash` changed, so each item is summarized once. Keep the original text link and the trimmed official text as a fallback for when the key is missing.

[Tree Cover Loss in Florida’s Protected Parks, 2001–2025](portfolio/forest.html) covers the 179 named Florida state park system records (including trails and managed parcels) and all 11 Florida National Park Service sites. This is not an inventory of every protected area. Loss need not be permanent. The map uses Leaflet, Esri World Imagery and local [Hansen / UMD Global Forest Change v1.13](https://storage.googleapis.com/earthenginepartners-hansen/GFC-2025-v1.13/download.html) detections with >30% canopy in 2000.

`portfolio/forest-data/parks.bin` stores unique 32-bit pixel offsets grouped by detection year. The map uses the original in-park pixel centers at every zoom. Florida and county totals count overlapping parcels once. The Snake Bight study window is clipped to Everglades National Park. Hiding outlines or labels does not change which detections are shown. Serve the site over HTTP without `Content-Encoding: gzip` on the binary file; the browser decompresses it.

“Most acres lost” shows the three parks or counties with the greatest detected loss for the selected year or cumulative period. Select a row to zoom to its boundaries. Pinch or use + and − to zoom. On a trackpad, two-finger scrolling moves the page.

Major Loss Events replaces the Explore controls with three events: Hurricane Irma, Hurricane Michael and Big Cypress fires. Back, Next and the title picker change events. The buttons below the title switch among local comparisons for each event. With reduced motion enabled the map switches views immediately. Explore and Return to Explore restore the previous location, year, time mode and map view.

Each story’s “Related reporting” section links to reporting in a new tab, separate from the data sources for each view. The links are curated in `assets/forest.js` and shared across each story’s close-ups.

The event views compare in-park tree cover loss with [National Hurricane Center tracks and 64-knot wind extents](https://www.nhc.noaa.gov/gis/), [mangrove resilience after Irma](https://doi.org/10.1594/PANGAEA.920522) and [interagency wildfire perimeters](https://www.arcgis.com/home/item.html?id=e02b85c0ea784ce7bd8add7ae3d293d0). `events.json` contains derived comparisons and simplified display geometries, not causal classifications.

To rebuild, install `geopandas numpy pandas pyogrio rasterio shapely pyproj` in a Python environment, then run:

```sh
python3 scripts/forest_loss_stats.py /tmp/florida-sources
python3 scripts/forest_events.py /tmp/florida-sources
python3 scripts/test_forest_loss.py
```

Use the same cache for both builders. The event builder reads the first step’s park boundaries and park pixels. Start with an empty cache to refresh agency data; subsequent runs reuse downloaded files. Tests verify coverage, event figures and agreement between county sums, annual park totals and mapped pixels. Keep the large source GeoTIFFs outside the repository.

The photography gallery shows smaller copies of each original photo. After adding an original under `assets/photos/`, run `python3 scripts/photo_sizes.py assets/photos/macro/new-photo.jpg` and paste the line it prints into `photography.html`.
