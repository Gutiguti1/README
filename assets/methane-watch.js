/* Methane Watch (portfolio/methane.html). Needs MapLibre GL JS loaded first. */
(() => {
  "use strict";

  const SCRIPT_SRC = document.currentScript.src;
  const DATA_URL = new URL("../portfolio/methane-plumes.json?v=20261214a", SCRIPT_SRC).href;
  const BG_META_URL = new URL("../portfolio/methane-background.json?v=20261214a", SCRIPT_SRC).href;
  const BG_PNG_URL = new URL("../portfolio/methane-background.png?v=20261214a", SCRIPT_SRC).href;
  const DARK = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}";
  const DARK_LABELS = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}";
  const IMAGERY = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
  const SECTOR_COLORS = { "Oil and gas": "#ff8a1e", Coal: "#c38bff", Waste: "#5fd36c", Other: "#e6e1d6" };
  const SPIN_DEG_PER_SEC = 5;
  const DAY_MS = 86400000;

  const $ = (id) => document.getElementById(id);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const el = {
    map: $("methane-map"),
    status: $("methane-status"),
    year: $("methane-year"),
    yearOut: $("methane-year-out"),
    rangeLabel: $("methane-range-label"),
    play: $("methane-play"),
    sectors: $("methane-sectors"),
    bg: $("methane-bg"),
    bgLegend: $("methane-bg-legend"),
    sizes: $("methane-sizes"),
    panel: $("methane-panel-body"),
    sources: $("methane-sources"),
  };

  const state = {
    data: null,
    bg: null,
    first: 2020,
    last: 2026,
    year: 2026,
    mode: "cumulative",
    view: "plumes",
    sectors: new Set([0, 1, 2, 3]),
    selected: null,
    playing: false,
  };
  let map = null;
  let plumes = [];
  let sources = [];

  /* ---------- Formatting ---------- */

  const nf = new Intl.NumberFormat("en-US");
  const dateFmt = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const fmtRate = (r) => (r >= 0 ? `${nf.format(r >= 1000 ? Math.round(r / 10) * 10 : Math.round(r))} kg/h` : "Not quantified");
  const fmtShortRate = (r) => (r >= 1000 ? `${(r / 1000).toFixed(r >= 10000 ? 0 : 1)} t/h` : `${Math.round(r)} kg/h`);
  let epoch = 0;
  const dayToDate = (d) => new Date(epoch + d * DAY_MS);
  const fmtDay = (d) => (d >= 0 ? dateFmt.format(dayToDate(d)) : "Unknown");
  const sectorName = (i) => state.data.lookups.sector[i];
  const sectorColor = (i) => SECTOR_COLORS[sectorName(i)] || "#ccc";

  function range() {
    return state.mode === "single" ? [state.year, state.year] : [state.first, state.year];
  }
  function rangeText([from, to]) {
    return from === to ? `in ${to}` : `${from}–${to}`;
  }

  /* ---------- Data ---------- */

  function unpack(data) {
    epoch = Date.parse(`${data.epoch}T00:00:00Z`);
    const p = data.plumes;
    plumes = p.lon.map((lon, i) => ({
      i,
      lon,
      lat: p.lat[i],
      day: p.day[i],
      year: dayToDate(p.day[i]).getUTCFullYear(),
      rate: p.rate[i],
      std: p.std[i],
      sector: p.sector[i],
      sat: p.sat[i],
      country: p.country[i],
      source: p.source[i],
      notified: p.notified[i],
    }));
    const s = data.sources;
    sources = s.id.map((id, i) => ({
      i,
      id,
      lon: s.lon[i],
      lat: s.lat[i],
      sector: s.sector[i],
      detail: s.detail[i],
      type: s.type[i],
      country: s.country[i],
      persistency: s.persistency[i],
      category: s.category[i],
      status: s.status[i],
      plumeCount: s.plumes[i],
      last: s.last[i],
      notified: s.notified[i],
      feedback: s.feedback[i],
      plumes: [],
    }));
    plumes.forEach((pl) => {
      if (pl.source >= 0) sources[pl.source].plumes.push(pl);
    });
    sources.forEach((src) => {
      const rated = src.plumes.filter((pl) => pl.rate >= 0);
      src.meanRate = rated.length ? rated.reduce((a, pl) => a + pl.rate, 0) / rated.length : -1;
      const years = src.plumes.map((pl) => pl.year);
      src.firstYear = years.length ? Math.min(...years) : 0;
      src.lastYear = years.length ? Math.max(...years) : 0;
    });
    state.first = plumes.reduce((m, pl) => Math.min(m, pl.year), 9999);
    state.last = plumes.reduce((m, pl) => Math.max(m, pl.year), 0);
    state.year = state.last;
  }

  function visiblePlumes() {
    const [from, to] = range();
    return plumes.filter((pl) => pl.year >= from && pl.year <= to && state.sectors.has(pl.sector));
  }

  function geojson() {
    return {
      plumes: {
        type: "FeatureCollection",
        features: plumes.map((pl) => ({
          type: "Feature",
          id: pl.i,
          properties: { i: pl.i, r: pl.rate, s: pl.sector, y: pl.year },
          geometry: { type: "Point", coordinates: [pl.lon, pl.lat] },
        })),
      },
      sources: {
        type: "FeatureCollection",
        features: sources
          .filter((src) => src.plumes.length)
          .map((src) => ({
            type: "Feature",
            id: src.i,
            properties: { i: src.i, r: Math.round(src.meanRate), s: src.sector, y0: src.firstYear, y1: src.lastYear, n: src.plumes.length },
            geometry: { type: "Point", coordinates: [src.lon, src.lat] },
          })),
      },
    };
  }

  /* ---------- Map ---------- */

  const RATE_RADIUS = ["interpolate", ["linear"], ["ln", ["max", ["get", "r"], 100]], 4.6, 2.2, 6.9, 3.6, 9.2, 6.5, 11.5, 11, 13.8, 17];
  const radius = (scale, extra = 0) => [
    "interpolate",
    ["linear"],
    ["zoom"],
    1,
    ["+", extra, ["*", 0.8 * scale, RATE_RADIUS]],
    6,
    ["+", extra, ["*", 1.25 * scale, RATE_RADIUS]],
    12,
    ["+", extra, ["*", 2 * scale, RATE_RADIUS]],
  ];
  const colorExpr = () => ["match", ["get", "s"], ...state.data.lookups.sector.flatMap((name, i) => [i, SECTOR_COLORS[name] || "#ccc"]), "#ccc"];

  function panelPadding() {
    return el.map.clientWidth > 900 ? { top: 0, bottom: 0, left: 0, right: 380 } : { top: 0, bottom: 0, left: 0, right: 0 };
  }

  function initialZoom() {
    const width = el.map.clientWidth - panelPadding().right;
    const size = Math.min(width, el.map.clientHeight) || 500;
    return Math.max(0.2, Math.log2((size * 0.82 * Math.PI) / 512));
  }

  let spinning = !reduceMotion;
  let lastFrame = null;
  function spin(t) {
    if (!spinning || !map) return;
    if (lastFrame !== null && !map.isMoving()) {
      const c = map.getCenter();
      c.lng -= (Math.min(t - lastFrame, 100) / 1000) * SPIN_DEG_PER_SEC;
      map.jumpTo({ center: c });
    }
    lastFrame = t;
    requestAnimationFrame(spin);
  }
  function stopSpin() {
    spinning = false;
  }

  // The background is one Web Mercator image; cut it into XYZ tiles so it drapes over the globe.
  let bgImage = null;
  function loadBackgroundImage() {
    if (!bgImage) {
      bgImage = new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Methane background image did not load"));
        img.src = BG_PNG_URL;
      });
    }
    return bgImage;
  }

  async function backgroundTile(z, x, y) {
    const img = await loadBackgroundImage();
    const n = 2 ** z;
    const span = img.naturalWidth / n;
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = z < 3;
    ctx.drawImage(img, x * span, y * span, span, span, 0, 0, 256, 256);
    const blob = await new Promise((resolve) => c.toBlob(resolve, "image/png"));
    return blob.arrayBuffer();
  }

  function createMap() {
    maplibregl.addProtocol("ch4bg", async (params) => {
      const m = /^ch4bg:\/\/(\d+)\/(\d+)\/(\d+)/.exec(params.url);
      return { data: await backgroundTile(+m[1], +m[2], +m[3]) };
    });
    map = new maplibregl.Map({
      container: el.map,
      style: {
        version: 8,
        projection: { type: "globe" },
        sky: { "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 5, 1, 7, 0] },
        sources: {
          dark: {
            type: "raster",
            tiles: [DARK],
            tileSize: 256,
            maxzoom: 16,
            attribution: '<a href="https://www.esri.com/">Esri</a>, HERE, Garmin, Maxar, © OpenStreetMap contributors',
          },
          imagery: { type: "raster", tiles: [IMAGERY], tileSize: 256, maxzoom: 19 },
          labels: { type: "raster", tiles: [DARK_LABELS], tileSize: 256, maxzoom: 16 },
        },
        layers: [
          { id: "space", type: "background", paint: { "background-color": "#0d1f19" } },
          { id: "dark", type: "raster", source: "dark" },
          { id: "imagery", type: "raster", source: "imagery", minzoom: 7, paint: { "raster-opacity": ["interpolate", ["linear"], ["zoom"], 7, 0, 9, 1] } },
          { id: "labels", type: "raster", source: "labels", minzoom: 2.5 },
        ],
      },
      center: [45, 30],
      zoom: initialZoom(),
      maxZoom: 16,
      attributionControl: { compact: true },
    });
    map.setPadding(panelPadding());
    map.on("resize", () => map.setPadding(panelPadding()));
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: false }), "top-left");

    const container = map.getCanvasContainer();
    ["pointerdown", "wheel", "touchstart", "keydown"].forEach((type) => container.addEventListener(type, stopSpin, { passive: true }));
    el.map.addEventListener("keydown", stopSpin);

    map.once("load", () => {
      if (el.map.clientWidth < 700) {
        const attrib = el.map.querySelector(".maplibregl-ctrl-attrib");
        if (attrib) attrib.classList.remove("maplibregl-compact-show");
      }
    });
    return new Promise((resolve) => map.on("load", resolve));
  }

  function addLayers() {
    const gj = geojson();
    if (state.bg) {
      map.addSource("background", { type: "raster", tiles: ["ch4bg://{z}/{x}/{y}"], tileSize: 256, maxzoom: 4 });
      map.addLayer(
        { id: "background", type: "raster", source: "background", paint: { "raster-opacity": ["interpolate", ["linear"], ["zoom"], 3, 0.5, 7, 0.3, 9, 0] } },
        "labels"
      );
    }

    map.addSource("plumes", {
      type: "geojson",
      data: gj.plumes,
      attribution: `Plumes <a href="https://methanedata.unep.org/">UNEP IMEO</a> (CC BY-NC-SA 4.0, modified)${state.bg ? ` | ${esc(state.bg.source.credit)}` : ""}`,
    });
    map.addSource("sources", { type: "geojson", data: gj.sources });

    const circlePaint = (scale) => ({
      "circle-radius": radius(scale),
      "circle-color": colorExpr(),
      "circle-opacity": ["case", ["<", ["get", "r"], 0], 0.25, 0.72],
      "circle-stroke-color": ["case", ["<", ["get", "r"], 0], colorExpr(), "rgba(10, 20, 16, 0.55)"],
      "circle-stroke-width": ["case", ["<", ["get", "r"], 0], 1, 0.6],
    });
    map.addLayer({ id: "plumes", type: "circle", source: "plumes", layout: { "circle-sort-key": ["-", 0, ["get", "r"]] }, paint: circlePaint(1) });
    map.addLayer({
      id: "sources",
      type: "circle",
      source: "sources",
      layout: { visibility: "none", "circle-sort-key": ["-", 0, ["get", "r"]] },
      paint: { ...circlePaint(1.1), "circle-stroke-color": "#fffaf2", "circle-stroke-width": ["interpolate", ["linear"], ["get", "n"], 1, 0.5, 10, 2.2] },
    });
    map.addLayer({
      id: "selected",
      type: "circle",
      source: "plumes",
      filter: ["==", ["get", "i"], -1],
      paint: { "circle-radius": radius(1, 4), "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": "#ffd60a", "circle-stroke-width": 2.5 },
    });
    map.addLayer({
      id: "selected-source",
      type: "circle",
      source: "sources",
      filter: ["==", ["get", "i"], -1],
      paint: { "circle-radius": radius(1.1, 5), "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": "#ffd60a", "circle-stroke-width": 2.5 },
    });

    ["plumes", "sources"].forEach((id) => {
      map.on("click", id, (e) => {
        const f = e.features && e.features[0];
        if (!f) return;
        stopSpin();
        select({ kind: id === "plumes" ? "plume" : "source", i: f.properties.i });
      });
      map.on("mouseenter", id, () => (map.getCanvas().style.cursor = "pointer"));
      map.on("mouseleave", id, () => (map.getCanvas().style.cursor = ""));
    });
    applyFilters();
  }

  function applyFilters() {
    if (!map || !map.getLayer("plumes")) return;
    const [from, to] = range();
    const sectors = ["in", ["get", "s"], ["literal", [...state.sectors]]];
    map.setFilter("plumes", ["all", [">=", ["get", "y"], from], ["<=", ["get", "y"], to], sectors]);
    map.setFilter("sources", ["all", ["<=", ["get", "y0"], to], [">=", ["get", "y1"], from], sectors]);
    map.setLayoutProperty("plumes", "visibility", state.view === "plumes" ? "visible" : "none");
    map.setLayoutProperty("sources", "visibility", state.view === "sources" ? "visible" : "none");
    const sel = state.selected;
    map.setFilter("selected", ["==", ["get", "i"], sel && sel.kind === "plume" ? sel.i : -1]);
    map.setFilter("selected-source", ["==", ["get", "i"], sel && sel.kind === "source" ? sel.i : -1]);
  }

  function flyTo(lon, lat, zoom) {
    stopSpin();
    const camera = { center: [lon, lat], zoom };
    if (reduceMotion) map.jumpTo(camera);
    else map.flyTo({ ...camera, duration: 3500, curve: 1.5, essential: false });
  }

  function setStatus(text) {
    el.status.textContent = text;
    el.status.hidden = !text;
  }

  /* ---------- Controls ---------- */

  function syncYearUi() {
    const [from, to] = range();
    el.year.value = String(state.year);
    el.yearOut.textContent = String(state.year);
    el.rangeLabel.textContent = state.mode === "single" ? "Plumes in" : "Plumes through";
    el.year.setAttribute("aria-valuetext", state.mode === "single" ? `Plumes in ${to}` : `Plumes from ${from} to ${to}`);
  }

  function update() {
    syncYearUi();
    applyFilters();
    renderPanel();
  }

  function setYear(year) {
    state.year = Math.min(state.last, Math.max(state.first, year));
    update();
  }

  let playTimer = null;
  function stopPlay() {
    state.playing = false;
    clearTimeout(playTimer);
    el.play.setAttribute("aria-pressed", "false");
    el.play.querySelector("span").textContent = "Play years";
  }
  function startPlay() {
    state.playing = true;
    el.play.setAttribute("aria-pressed", "true");
    el.play.querySelector("span").textContent = "Pause";
    if (state.year >= state.last) setYear(state.first);
    const step = () => {
      playTimer = setTimeout(() => {
        if (!state.playing) return;
        if (state.year >= state.last) {
          stopPlay();
          return;
        }
        setYear(state.year + 1);
        step();
      }, reduceMotion ? 1600 : 1100);
    };
    step();
  }

  function buildSectorToggles() {
    const counts = new Map();
    plumes.forEach((pl) => counts.set(pl.sector, (counts.get(pl.sector) || 0) + 1));
    el.sectors.insertAdjacentHTML(
      "beforeend",
      state.data.lookups.sector
        .map((name, i) =>
          counts.get(i)
            ? `<label class="ms-toggle"><input type="checkbox" value="${i}" checked><span><i style="background:${SECTOR_COLORS[name] || "#ccc"}"></i>${esc(name)}</span></label>`
            : ""
        )
        .join("")
    );
    el.sectors.querySelectorAll("input").forEach((cb) =>
      cb.addEventListener("change", () => {
        if (cb.checked) state.sectors.add(+cb.value);
        else state.sectors.delete(+cb.value);
        update();
      })
    );
  }

  function buildLegend() {
    el.sizes.innerHTML = [500, 5000, 50000]
      .map((r) => {
        const rad = interpRadius(r) * 1.25;
        return `<span class="ml-size"><svg width="${Math.ceil(rad * 2 + 2)}" height="${Math.ceil(rad * 2 + 2)}" aria-hidden="true"><circle cx="${rad + 1}" cy="${rad + 1}" r="${rad}"/></svg>${esc(fmtShortRate(r))}</span>`;
      })
      .join("");
    if (state.bg) {
      const ramp = state.bg.stops.map(([t, c]) => `${c} ${Math.round(t * 100)}%`).join(", ");
      $("methane-ramp").style.background = `linear-gradient(90deg, ${ramp})`;
      $("methane-bg-min").textContent = `${nf.format(state.bg.minPpb)} ppb`;
      $("methane-bg-max").textContent = `${nf.format(state.bg.maxPpb)} ppb`;
      $("methane-bg-period").textContent = `${fmtMonth(state.bg.start)} to ${fmtMonth(state.bg.end)}`;
    } else {
      el.bgLegend.hidden = true;
      el.bg.closest("label").hidden = true;
    }
  }

  function interpRadius(r) {
    const x = Math.log(Math.max(r, 100));
    const xs = [4.6, 6.9, 9.2, 11.5, 13.8];
    const ys = [2.2, 3.6, 6.5, 11, 17];
    for (let k = 1; k < xs.length; k += 1) if (x <= xs[k]) return ys[k - 1] + ((x - xs[k - 1]) / (xs[k] - xs[k - 1])) * (ys[k] - ys[k - 1]);
    return ys[ys.length - 1];
  }

  const fmtMonth = (iso) => new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

  /* ---------- Panel ---------- */

  function yearChart(list, label) {
    const years = [];
    for (let y = state.first; y <= state.last; y += 1) years.push(y);
    const sectorsUsed = state.data.lookups.sector.map((_, i) => i);
    const counts = years.map((y) => sectorsUsed.map((s) => list.filter((pl) => pl.year === y && pl.sector === s).length));
    const totals = counts.map((c) => c.reduce((a, b) => a + b, 0));
    const max = Math.max(...totals, 1);
    const W = 320;
    const H = 128;
    const top = 16;
    const bottom = 20;
    const plotH = H - top - bottom;
    const bw = W / years.length;
    const [from, to] = range();
    const bars = years
      .map((y, k) => {
        let yy = top + plotH;
        const x = k * bw + 3;
        const out = y < from || y > to ? " is-out" : "";
        const rects = counts[k]
          .map((c, s) => {
            if (!c) return "";
            const h = (c / max) * plotH;
            yy -= h;
            return `<rect x="${x.toFixed(1)}" y="${yy.toFixed(1)}" width="${(bw - 6).toFixed(1)}" height="${h.toFixed(1)}" fill="${sectorColor(s)}"/>`;
          })
          .join("");
        return `<g class="bar${out}"><title>${y}: ${nf.format(totals[k])} plumes</title>${rects}</g><text class="ax" x="${(x + (bw - 6) / 2).toFixed(1)}" y="${H - 4}" text-anchor="middle">${String(y).slice(2)}</text>`;
      })
      .join("");
    const peak = totals.indexOf(Math.max(...totals));
    const summary = `${label}: plumes detected each year from ${state.first} to ${state.last}, most in ${years[peak]} with ${nf.format(totals[peak])}.`;
    return `<svg class="mp-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(summary)}">
      <text class="ax" x="0" y="10">${nf.format(max)}</text>
      <line class="grid" x1="0" x2="${W}" y1="${top}" y2="${top}"/>
      ${bars}
      <line class="base" x1="0" x2="${W}" y1="${top + plotH}" y2="${top + plotH}"/>
    </svg>`;
  }

  function rateChart(list, label) {
    const rated = list.filter((pl) => pl.rate >= 0).sort((a, b) => a.day - b.day);
    if (rated.length < 2) return "";
    const W = 320;
    const H = 110;
    const top = 14;
    const bottom = 18;
    const left = 4;
    const plotH = H - top - bottom;
    const d0 = rated[0].day;
    const d1 = Math.max(rated[rated.length - 1].day, d0 + 30);
    const max = Math.max(...rated.map((pl) => pl.rate), 1);
    const x = (d) => left + ((d - d0) / (d1 - d0)) * (W - 2 * left - 4);
    const y = (r) => top + plotH - (r / max) * plotH;
    const sel = state.selected && state.selected.kind === "plume" ? state.selected.i : -1;
    const dots = rated
      .map((pl) => `<circle cx="${x(pl.day).toFixed(1)}" cy="${y(pl.rate).toFixed(1)}" r="${pl.i === sel ? 5 : 3.2}" class="${pl.i === sel ? "is-sel" : ""}" fill="${sectorColor(pl.sector)}"><title>${esc(fmtDay(pl.day))}: ${esc(fmtRate(pl.rate))}</title></circle>`)
      .join("");
    const summary = `${label}: ${rated.length} quantified plumes between ${fmtDay(d0)} and ${fmtDay(rated[rated.length - 1].day)}, largest ${fmtRate(max)}.`;
    return `<h4>Every quantified plume from this source</h4>
      <svg class="mp-chart mp-rates" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(summary)}">
        <text class="ax" x="0" y="10">${esc(fmtShortRate(max))}</text>
        <line class="grid" x1="0" x2="${W}" y1="${top}" y2="${top}"/>
        <line class="base" x1="0" x2="${W}" y1="${top + plotH}" y2="${top + plotH}"/>
        ${dots}
        <text class="ax" x="0" y="${H - 3}">${esc(fmtDay(d0))}</text>
        <text class="ax" x="${W}" y="${H - 3}" text-anchor="end">${esc(fmtDay(rated[rated.length - 1].day))}</text>
      </svg>`;
  }

  function sourceDetails(src) {
    const L = state.data.lookups;
    const rows = [
      ["Source", `${esc(src.id)}, ${esc(L.type[src.type])}`],
      ["Sector", esc(src.detail || sectorName(src.sector))],
      ["Plumes detected", nf.format(src.plumeCount)],
      ["Last plume", fmtDay(src.last)],
      ["How often it emits", src.persistency >= 0 ? `${esc(L.persistency[src.category])}, seen in ${Math.round(src.persistency * 100)}% of clear looks` : esc(L.persistency[src.category])],
      ["Status", esc(L.status[src.status])],
      ["Government notified", src.notified ? "Yes" : "No"],
    ];
    if (src.feedback && src.feedback !== "Not Applicable") rows.push(["Feedback received", esc(src.feedback)]);
    return `<dl class="mp-facts">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
  }

  function placeLinks(lon, lat) {
    return `<div class="mp-actions">
      <button type="button" class="button secondary" data-zoom="${lon},${lat}">Zoom to site</button>
      <p class="mp-link"><a href="https://methanedata.unep.org/">UNEP Eye on Methane</a> · <a href="https://www.openstreetmap.org/?mlat=${lat}&amp;mlon=${lon}#map=13/${lat}/${lon}">OpenStreetMap</a></p>
    </div>`;
  }

  function plumePanel(pl) {
    const L = state.data.lookups;
    const src = pl.source >= 0 ? sources[pl.source] : null;
    return `<div class="mp-head">
        <div><p class="kicker" style="color:${sectorColor(pl.sector)}">● ${esc(sectorName(pl.sector))} plume</p><h3 id="methane-panel-title" tabindex="-1">${esc(L.country[pl.country])}</h3></div>
        <button type="button" class="mp-close" id="mp-close" aria-label="Close plume details and show the overview">×</button>
      </div>
      <dl class="mp-stats">
        <div class="mp-stat mp-main"><dt>Emission rate</dt><dd>${esc(fmtRate(pl.rate))}</dd>${pl.rate >= 0 && pl.std > 0 ? `<p>± ${esc(fmtRate(pl.std))} uncertainty</p>` : ""}</div>
        <div class="mp-stat"><dt>Detected</dt><dd>${esc(fmtDay(pl.day))}</dd></div>
        <div class="mp-stat"><dt>Satellite</dt><dd>${esc(L.satellite[pl.sat])}</dd></div>
        <div class="mp-stat"><dt>Location</dt><dd class="mp-small">${pl.lat.toFixed(4)}, ${pl.lon.toFixed(4)}</dd></div>
      </dl>
      ${placeLinks(pl.lon, pl.lat)}
      ${src ? `<h4>The source behind it</h4>${sourceDetails(src)}${rateChart(src.plumes, `Source ${src.id}`)}<p class="mp-link"><button type="button" class="mp-text-btn" data-source="${src.i}">Open source ${esc(src.id)}</button></p>` : `<p class="mp-note">MARS has not tied this plume to a named source yet. Plumes from TROPOMI, whose pixels are 7 km wide, often aren’t.</p>`}`;
  }

  function sourcePanel(src) {
    const L = state.data.lookups;
    const latest = [...src.plumes].sort((a, b) => b.day - a.day).slice(0, 5);
    return `<div class="mp-head">
        <div><p class="kicker" style="color:${sectorColor(src.sector)}">● ${esc(sectorName(src.sector))} source</p><h3 id="methane-panel-title" tabindex="-1">${esc(L.country[src.country])}</h3></div>
        <button type="button" class="mp-close" id="mp-close" aria-label="Close source details and show the overview">×</button>
      </div>
      <dl class="mp-stats">
        <div class="mp-stat mp-main"><dt>Average emission rate</dt><dd>${esc(fmtRate(Math.round(src.meanRate)))}</dd><p>across its ${nf.format(src.plumes.filter((pl) => pl.rate >= 0).length)} quantified plumes</p></div>
      </dl>
      ${placeLinks(src.lon, src.lat)}
      ${sourceDetails(src)}
      ${rateChart(src.plumes, `Source ${src.id}`)}
      <h4>Latest plumes</h4>
      <ol class="mp-top">${latest.map((pl) => `<li><button type="button" data-plume="${pl.i}">${esc(fmtDay(pl.day))}, ${esc(L.satellite[pl.sat])}</button><span>${esc(pl.rate >= 0 ? fmtShortRate(pl.rate) : "—")}</span></li>`).join("")}</ol>`;
  }

  function overviewPanel() {
    const L = state.data.lookups;
    const list = visiblePlumes();
    const [from, to] = range();
    const countries = new Map();
    list.forEach((pl) => countries.set(pl.country, (countries.get(pl.country) || 0) + 1));
    const topCountries = [...countries.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const biggest = list.filter((pl) => pl.rate >= 0).sort((a, b) => b.rate - a.rate).slice(0, 5);
    const rated = list.filter((pl) => pl.rate >= 0).map((pl) => pl.rate).sort((a, b) => a - b);
    const median = rated.length ? rated[Math.floor(rated.length / 2)] : -1;
    const bySector = L.sector.map((_, s) => list.filter((pl) => pl.sector === s).length);
    const bar = bySector
      .map((c, s) => (c ? `<span style="width:${((c / Math.max(list.length, 1)) * 100).toFixed(2)}%;background:${sectorColor(s)}" title="${esc(sectorName(s))}"></span>` : ""))
      .join("");
    const sectorList = bySector
      .map((c, s) => (c ? `<li><span class="dot" style="background:${sectorColor(s)}"></span>${esc(sectorName(s))}<strong>${nf.format(c)}</strong></li>` : ""))
      .join("");
    return `<div class="mp-head"><div><p class="kicker">Whole world</p><h3 id="methane-panel-title" tabindex="-1">Plumes ${esc(rangeText([from, to]))}</h3></div></div>
      <dl class="mp-stats">
        <div class="mp-stat mp-main"><dt>Plumes detected</dt><dd>${nf.format(list.length)}</dd><p>in ${nf.format(countries.size)} countries${median >= 0 ? `; the typical one released ${esc(fmtRate(median))}` : ""}</p></div>
      </dl>
      <div class="mp-drivers-bar" aria-hidden="true">${bar}</div>
      <ul class="mp-drivers">${sectorList}</ul>
      <h4>Plumes each year</h4>
      ${yearChart(plumes.filter((pl) => state.sectors.has(pl.sector)), "World")}
      <h4>Largest plumes ${esc(rangeText([from, to]))}</h4>
      <ol class="mp-top">${biggest.map((pl) => `<li><button type="button" data-plume="${pl.i}">${esc(L.country[pl.country])}, ${esc(fmtDay(pl.day))}</button><span>${esc(fmtShortRate(pl.rate))}</span></li>`).join("")}</ol>
      <h4>Most plumes ${esc(rangeText([from, to]))}</h4>
      <ol class="mp-top">${topCountries.map(([c, n]) => `<li><button type="button" data-country="${c}">${esc(L.country[c])}</button><span>${nf.format(n)}</span></li>`).join("")}</ol>
      <p class="mp-note">Click a dot on the globe for its details. Rates are snapshots in kilograms of methane per hour.</p>`;
  }

  function renderPanel(focus) {
    if (!state.data) return;
    const sel = state.selected;
    el.panel.innerHTML = sel ? (sel.kind === "plume" ? plumePanel(plumes[sel.i]) : sourcePanel(sources[sel.i])) : overviewPanel();
    const close = $("mp-close");
    if (close) close.addEventListener("click", () => select(null, { focus: true }));
    el.panel.querySelectorAll("[data-plume]").forEach((b) =>
      b.addEventListener("click", () => {
        const pl = plumes[+b.dataset.plume];
        select({ kind: "plume", i: pl.i }, { focus: true, fly: true });
      })
    );
    el.panel.querySelectorAll("[data-source]").forEach((b) => b.addEventListener("click", () => select({ kind: "source", i: +b.dataset.source }, { focus: true })));
    el.panel.querySelectorAll("[data-country]").forEach((b) => b.addEventListener("click", () => flyToCountry(+b.dataset.country)));
    el.panel.querySelectorAll("[data-zoom]").forEach((b) =>
      b.addEventListener("click", () => {
        const [lon, lat] = b.dataset.zoom.split(",").map(Number);
        flyTo(lon, lat, 13);
      })
    );
    if (focus) $("methane-panel-title").focus({ preventScroll: true });
  }

  function select(sel, { focus = false, fly = false } = {}) {
    state.selected = sel;
    if (sel && sel.kind === "plume") {
      const pl = plumes[sel.i];
      if (!state.sectors.has(pl.sector) || pl.year > state.year || (state.mode === "single" && pl.year !== state.year)) {
        state.sectors.add(pl.sector);
        el.sectors.querySelectorAll("input").forEach((cb) => (cb.checked = state.sectors.has(+cb.value)));
        state.mode = "cumulative";
        document.querySelector('input[name="methane-mode"][value="cumulative"]').checked = true;
        state.year = state.last;
      }
      if (state.view !== "plumes") setView("plumes");
      if (fly) flyTo(pl.lon, pl.lat, Math.max(map.getZoom(), 6));
    } else if (sel && sel.kind === "source") {
      if (state.view !== "sources") setView("sources");
      const src = sources[sel.i];
      if (fly) flyTo(src.lon, src.lat, Math.max(map.getZoom(), 6));
    }
    update();
    if (focus) $("methane-panel-title").focus({ preventScroll: true });
  }

  function setView(view) {
    state.view = view;
    document.querySelector(`input[name="methane-view"][value="${view}"]`).checked = true;
  }

  function flyToCountry(c) {
    const pts = visiblePlumes().filter((pl) => pl.country === c);
    if (!pts.length) return;
    stopSpin();
    const lons = pts.map((pl) => pl.lon).sort((a, b) => a - b);
    const lats = pts.map((pl) => pl.lat).sort((a, b) => a - b);
    const q = (arr, f) => arr[Math.min(arr.length - 1, Math.floor(f * arr.length))];
    map.fitBounds(
      [
        [q(lons, 0.02) - 0.5, q(lats, 0.02) - 0.5],
        [q(lons, 0.98) + 0.5, q(lats, 0.98) + 0.5],
      ],
      { padding: 40, maxZoom: 8, duration: reduceMotion ? 0 : 3000 }
    );
  }

  /* ---------- Setup ---------- */

  function renderSources() {
    const s = state.data.source;
    const items = [
      `Plumes and sources: <a href="${esc(s.url)}">${esc(s.name)}</a>, credit UNEP IMEO, ${nf.format(plumes.length)} plumes from ${esc(fmtDay(0 + plumes[0].day))} to ${esc(fmtDay(plumes[plumes.length - 1].day))}. Licensed <a href="${esc(s.licenseUrl)}">${esc(s.license)}</a>; the copy on this site is modified (columns selected, values rounded, sectors grouped) and shared under the same license.`,
    ];
    if (state.bg) {
      items.push(
        `Background: <a href="${esc(state.bg.source.url)}">${esc(state.bg.source.name)}</a>, ${state.bg.months} months from ${esc(fmtMonth(state.bg.start))} to ${esc(fmtMonth(state.bg.end))}, averaged by observation weight onto a ${state.bg.resolution}° grid between ${Math.abs(state.bg.latitudes[0])}°S and ${state.bg.latitudes[1]}°N. ${esc(state.bg.source.credit)}.`
      );
    }
    items.push(`Basemaps: Esri World Dark Gray Canvas and, when zoomed in, Esri World Imagery.`);
    items.push(
      `Rebuilt by <a href="https://github.com/Gutiguti1/README/blob/main/scripts/methane_watch.py">scripts/methane_watch.py</a>; see <a href="${new URL("../portfolio/methane-NOTICE.txt", SCRIPT_SRC).href}">the data notice</a>.`
    );
    el.sources.innerHTML = items.map((t) => `<li>${t}</li>`).join("");
  }

  function bindUi() {
    el.year.addEventListener("input", () => {
      if (state.playing) stopPlay();
      setYear(+el.year.value);
    });
    document.querySelectorAll('input[name="methane-mode"]').forEach((r) =>
      r.addEventListener("change", () => {
        if (!r.checked) return;
        state.mode = r.value;
        update();
      })
    );
    document.querySelectorAll('input[name="methane-view"]').forEach((r) =>
      r.addEventListener("change", () => {
        if (!r.checked) return;
        state.view = r.value;
        if (state.selected) state.selected = null;
        update();
      })
    );
    el.play.addEventListener("click", () => (state.playing ? stopPlay() : startPlay()));
    el.bg.addEventListener("change", () => {
      el.bgLegend.hidden = !el.bg.checked;
      if (map && map.getLayer("background")) map.setLayoutProperty("background", "visibility", el.bg.checked ? "visible" : "none");
    });
  }

  async function start() {
    if (!window.maplibregl) {
      setStatus("The map library did not load. Check your connection and reload the page.");
      return;
    }
    try {
      const [data, bg] = await Promise.all([
        fetch(DATA_URL).then((r) => r.json()),
        fetch(BG_META_URL)
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);
      state.data = data;
      state.bg = bg;
      unpack(data);
      el.year.min = String(state.first);
      el.year.max = String(state.last);
      syncYearUi();
      buildSectorToggles();
      buildLegend();
      renderSources();
      renderPanel();
      bindUi();

      await createMap();
      addLayers();
      setStatus("");
      if (spinning) requestAnimationFrame(spin);
      el.map.dataset.ready = "true";
    } catch (err) {
      console.error(err);
      setStatus("The methane data did not load. Reload the page to try again.");
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
