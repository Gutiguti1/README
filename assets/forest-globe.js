/* Deforestation globe (portfolio/forest.html). Needs MapLibre GL JS loaded first. */
(() => {
  "use strict";

  const SCRIPT_SRC = document.currentScript.src;
  const DATA_URL = new URL("../portfolio/forest-loss.json?v=20261213a", SCRIPT_SRC).href;
  const SHAPES_URL = new URL("../portfolio/forest-countries.geojson?v=20261213a", SCRIPT_SRC).href;
  const GFW_TILES = "https://tiles.globalforestwatch.org/umd_tree_cover_loss/";
  const IMAGERY = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
  const LABELS = "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}";
  const PRIMARY_FROM = 2002;
  const LOSS_RGB = [236, 64, 140];
  const YEAR_RGB = [255, 214, 10];
  const SPIN_DEG_PER_SEC = 5;

  const $ = (id) => document.getElementById(id);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const el = {
    map: $("forest-map"),
    status: $("forest-status"),
    year: $("forest-year"),
    yearOut: $("forest-year-out"),
    rangeLabel: $("forest-range-label"),
    play: $("forest-play"),
    tour: $("forest-tour"),
    country: $("forest-country"),
    panel: $("forest-panel-body"),
    legendEarlier: $("legend-earlier"),
    legendYear: $("legend-year"),
    caption: $("forest-caption"),
    captionStep: $("forest-caption-step"),
    captionTitle: $("forest-caption-title"),
    captionText: $("forest-caption-text"),
    prev: $("forest-prev"),
    next: $("forest-next"),
    end: $("forest-end"),
    sources: $("forest-sources"),
    headerYear: $("forest-header-year"),
    headerScope: $("forest-header-scope"),
  };

  const state = { data: null, first: 2001, last: 2025, year: 2025, mode: "cumulative", iso: null, playing: false, tour: -1 };
  let map = null;
  let world = null;

  /* ---------- Formatting ---------- */

  const nf = new Intl.NumberFormat("en-US");
  function fmtHa(ha) {
    if (ha >= 1e6) return `${(ha / 1e6).toFixed(ha >= 1e7 ? 1 : 2)} million ha`;
    if (ha >= 1e4) return `${nf.format(Math.round(ha / 100) * 100)} ha`;
    return `${nf.format(Math.round(ha))} ha`;
  }
  function fmtShort(ha) {
    if (ha >= 1e6) return `${(ha / 1e6).toFixed(1)} Mha`;
    if (ha >= 1e3) return `${Math.round(ha / 1e3)} kha`;
    return `${Math.round(ha)} ha`;
  }
  function fmtCo2(mg) {
    if (mg >= 1e9) return `${(mg / 1e9).toFixed(2)} billion t CO₂e`;
    if (mg >= 1e6) return `${(mg / 1e6).toFixed(1)} million t CO₂e`;
    return `${nf.format(Math.round(mg / 1000) * 1000)} t CO₂e`;
  }
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  function range() {
    return state.mode === "single" ? [state.year, state.year] : [state.first, state.year];
  }
  function rangeText([from, to]) {
    return from === to ? `in ${to}` : `${from}–${to}`;
  }
  function sum(arr, from, to) {
    let total = 0;
    for (let y = Math.max(from, state.first); y <= to; y += 1) total += arr[y - state.first] || 0;
    return total;
  }

  /* ---------- Tree cover loss tiles, filtered by year in the browser ---------- */
  // GFW's encoded tiles store loss density in red and (year − 2000) in blue.

  const tileCache = new Map();
  const MAX_TILES = 120;
  const EMPTY_PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVQYV2NgAAIAAAUAAarVyFEAAAAASUVORK5CYII="), (c) => c.charCodeAt(0)).buffer;

  function makeCanvas(w, h) {
    if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }
  function canvasToBuffer(c) {
    if (c.convertToBlob) return c.convertToBlob({ type: "image/png" }).then((b) => b.arrayBuffer());
    return new Promise((resolve) => c.toBlob((b) => resolve(b.arrayBuffer()), "image/png"));
  }

  function encodedTile(z, x, y) {
    const key = `${z}/${x}/${y}`;
    const hit = tileCache.get(key);
    if (hit) {
      tileCache.delete(key);
      tileCache.set(key, hit);
      return hit;
    }
    const version = state.data.sources.loss.version;
    const promise = fetch(`${GFW_TILES}${version}/tcd_${state.data.threshold}/${key}.png`)
      .then((r) => {
        if (r.status === 404 || r.status === 204) return null;
        if (!r.ok) throw new Error(`Tile ${key}: HTTP ${r.status}`);
        return r.blob();
      })
      .then((blob) => (blob ? createImageBitmap(blob) : null))
      .then((bmp) => {
        if (!bmp) return null;
        const c = makeCanvas(bmp.width, bmp.height);
        const ctx = c.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(bmp, 0, 0);
        const rgba = ctx.getImageData(0, 0, bmp.width, bmp.height).data;
        const packed = new Uint8Array(bmp.width * bmp.height * 2);
        let any = false;
        for (let i = 0, j = 0; i < rgba.length; i += 4, j += 2) {
          if (rgba[i + 3] && rgba[i + 2]) {
            packed[j] = rgba[i];
            packed[j + 1] = rgba[i + 2];
            any = true;
          }
        }
        return any ? { w: bmp.width, h: bmp.height, px: packed } : null;
      })
      // GFW answers tiles with no land (open ocean, Antarctica) with an error that lacks CORS headers.
      .catch(() => null);
    tileCache.set(key, promise);
    if (tileCache.size > MAX_TILES) tileCache.delete(tileCache.keys().next().value);
    return promise;
  }

  async function renderLossTile(z, x, y, from, to, highlight) {
    const tile = await encodedTile(z, x, y);
    if (!tile) return EMPTY_PNG;
    const exponent = z < 13 ? Math.max(0.3, 0.3 + (z - 3) / 20) : 1;
    const lut = new Uint8Array(256);
    for (let i = 1; i < 256; i += 1) lut[i] = Math.min(255, Math.round(Math.pow(i / 255, exponent) * 255) + 8);
    const c = makeCanvas(tile.w, tile.h);
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(tile.w, tile.h);
    const d = img.data;
    const px = tile.px;
    const lo = from - 2000;
    const hi = to - 2000;
    const hl = highlight - 2000;
    // Zoomed out, one year's pixels are sparse and faint, so the highlighted year gets a floor.
    const hlFloor = z < 6 ? 200 : z < 9 ? 140 : 0;
    const spread = z < 5 ? 1 : 0;
    const w = tile.w;
    for (let j = 0, i = 0; j < px.length; j += 2, i += 4) {
      const yr = px[j + 1];
      if (!yr || yr < lo || yr > hi) continue;
      const isYear = yr === hl;
      const rgb = isYear ? YEAR_RGB : LOSS_RGB;
      d[i] = rgb[0];
      d[i + 1] = rgb[1];
      d[i + 2] = rgb[2];
      d[i + 3] = isYear ? Math.max(lut[px[j]], hlFloor) : lut[px[j]];
    }
    if (spread) {
      // Grow the highlighted year's pixels so a single year survives the downsampling on the globe.
      const src = new Uint8Array(px.length / 2);
      for (let j = 0, k = 0; j < px.length; j += 2, k += 1) if (px[j + 1] === hl) src[k] = 1;
      for (let k = 0; k < src.length; k += 1) {
        if (!src[k]) continue;
        const x0 = k % w;
        const y0 = (k - x0) / w;
        for (let dy = -spread; dy <= spread; dy += 1) {
          const yy = y0 + dy;
          if (yy < 0 || yy >= tile.h) continue;
          for (let dx = -spread; dx <= spread; dx += 1) {
            const xx = x0 + dx;
            if (xx < 0 || xx >= w) continue;
            const o = (yy * w + xx) * 4;
            d[o] = YEAR_RGB[0];
            d[o + 1] = YEAR_RGB[1];
            d[o + 2] = YEAR_RGB[2];
            d[o + 3] = Math.max(d[o + 3], hlFloor);
          }
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvasToBuffer(c);
  }

  function lossTilesUrl() {
    const [from, to] = range();
    return `gfwloss://{z}/{x}/{y}?from=${from}&to=${to}&hl=${to}`;
  }

  /* ---------- Map ---------- */

  function panelPadding() {
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }

  function initialZoom() {
    const size = Math.min(el.map.clientWidth, el.map.clientHeight) || 500;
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

  function moveTo(camera) {
    stopSpin();
    if (reduceMotion) map.jumpTo(camera);
    else map.flyTo({ ...camera, duration: 5200, curve: 1.6, essential: false });
  }

  function createMap() {
    maplibregl.addProtocol("gfwloss", async (params) => {
      const m = /^gfwloss:\/\/(\d+)\/(\d+)\/(\d+)\?(.*)$/.exec(params.url);
      const q = new URLSearchParams(m[4]);
      const data = await renderLossTile(+m[1], +m[2], +m[3], +q.get("from"), +q.get("to"), +q.get("hl"));
      return { data };
    });

    map = new maplibregl.Map({
      container: el.map,
      style: {
        version: 8,
        projection: { type: "globe" },
        sky: { "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 5, 1, 7, 0] },
        sources: {
          imagery: {
            type: "raster",
            tiles: [IMAGERY],
            tileSize: 256,
            maxzoom: 19,
            attribution: 'Imagery <a href="https://www.esri.com/">Esri</a>, Maxar, Earthstar Geographics, GIS User Community',
          },
          labels: { type: "raster", tiles: [LABELS], tileSize: 256, maxzoom: 19 },
        },
        layers: [
          { id: "space", type: "background", paint: { "background-color": "#071612" } },
          { id: "imagery", type: "raster", source: "imagery" },
          { id: "labels", type: "raster", source: "labels", minzoom: 3.5, paint: { "raster-opacity": 0.85 } },
        ],
      },
      center: [-25, 2],
      zoom: initialZoom(),
      minZoom: 0,
      maxZoom: 15,
      attributionControl: { compact: true },
      cooperativeGestures: false,
    });
    map.setPadding(panelPadding());
    map.on("resize", () => map.setPadding(panelPadding()));
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: false }), "top-right");
    map.keyboard.enable();

    const container = map.getCanvasContainer();
    ["pointerdown", "wheel", "touchstart", "keydown"].forEach((type) => container.addEventListener(type, stopSpin, { passive: true }));
    el.map.addEventListener("keydown", stopSpin);

    map.on("error", (e) => {
      if (e && e.error && /gfwloss|tiles\.globalforestwatch/.test(String(e.error.message || ""))) {
        setStatus("Some tree cover loss tiles did not load. Try zooming or panning.");
      }
    });

    map.once("load", () => {
      if (el.map.clientWidth < 700) {
        const attrib = el.map.querySelector(".maplibregl-ctrl-attrib");
        if (attrib) attrib.classList.remove("maplibregl-compact-show");
      }
    });
    return new Promise((resolve) => map.on("load", resolve));
  }

  function addLayers(shapes) {
    map.addSource("loss", {
      type: "raster",
      tiles: [lossTilesUrl()],
      tileSize: 256,
      maxzoom: 12,
      // Hansen covers 80N to 60S; GFW answers tiles outside it with a redirect that lacks CORS headers.
      bounds: [-180, -60, 180, 80],
      attribution: `Tree cover loss: <a href="https://glad.umd.edu/">Hansen/UMD/Google/USGS/NASA</a> ${esc(state.data.sources.loss.version)} via <a href="https://www.globalforestwatch.org/">Global Forest Watch</a>, CC BY 4.0`,
    });
    map.addLayer({ id: "loss", type: "raster", source: "loss", paint: { "raster-resampling": "nearest", "raster-fade-duration": 250 } }, "labels");

    map.addSource("countries", {
      type: "geojson",
      data: shapes,
      attribution: '<a href="https://www.naturalearthdata.com/">Natural Earth</a>',
    });
    map.addLayer({ id: "country-fill", type: "fill", source: "countries", paint: { "fill-color": "#fff", "fill-opacity": 0 } }, "labels");
    map.addLayer({
      id: "country-line",
      type: "line",
      source: "countries",
      maxzoom: 6,
      paint: { "line-color": "#ffffff", "line-opacity": 0.28, "line-width": 0.7 },
    });
    map.addLayer({
      id: "country-selected",
      type: "line",
      source: "countries",
      filter: ["==", ["get", "iso"], ""],
      paint: { "line-color": "#ffd60a", "line-width": 2.2 },
    });

    map.on("click", "country-fill", (e) => {
      const f = e.features && e.features[0];
      if (f && state.data.countries[f.properties.iso]) selectCountry(f.properties.iso, { fly: false });
    });
    map.on("mouseenter", "country-fill", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "country-fill", () => (map.getCanvas().style.cursor = ""));
  }

  let tileTimer = null;
  function refreshLoss(immediate) {
    clearTimeout(tileTimer);
    const apply = () => {
      const src = map && map.getSource("loss");
      if (src) src.setTiles([lossTilesUrl()]);
    };
    if (immediate) apply();
    else tileTimer = setTimeout(apply, 140);
  }

  function setStatus(text) {
    el.status.textContent = text;
    el.status.hidden = !text;
  }

  /* ---------- Year controls ---------- */

  function syncYearUi() {
    const [from, to] = range();
    el.year.value = String(state.year);
    el.yearOut.textContent = String(state.year);
    el.rangeLabel.textContent = state.mode === "single" ? "Loss in" : `Loss ${state.first} to`;
    el.year.setAttribute("aria-valuetext", state.mode === "single" ? `Loss in ${to}` : `Loss from ${from} to ${to}`);
    if (el.headerYear) el.headerYear.textContent = from === to ? String(to) : `${from}–${to}`;
    el.legendYear.textContent = `Loss in ${to}`;
    const earlier = state.mode === "cumulative" && to > state.first;
    el.legendEarlier.parentElement.hidden = !earlier;
    el.legendEarlier.textContent = to - 1 === from ? `Loss in ${from}` : `Loss ${from}–${to - 1}`;
  }

  function setYear(year, { immediate = false } = {}) {
    state.year = Math.min(state.last, Math.max(state.first, year));
    syncYearUi();
    refreshLoss(immediate);
    renderPanel();
  }

  function setMode(mode) {
    state.mode = mode;
    syncYearUi();
    refreshLoss(true);
    renderPanel();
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
    if (state.year >= state.last) setYear(state.first, { immediate: true });
    const step = () => {
      if (!state.playing) return;
      let waited = false;
      const advance = () => {
        if (waited || !state.playing) return;
        waited = true;
        playTimer = setTimeout(() => {
          if (!state.playing) return;
          if (state.year >= state.last) {
            stopPlay();
            return;
          }
          setYear(state.year + 1, { immediate: true });
          step();
        }, reduceMotion ? 1400 : 650);
      };
      map.once("idle", advance);
      setTimeout(advance, 2500);
    };
    step();
  }

  /* ---------- Panel ---------- */

  function chartSvg(series, label) {
    const n = series.loss.length;
    const W = 320;
    const H = 132;
    const top = 16;
    const bottom = 20;
    const plotH = H - top - bottom;
    const bw = W / n;
    const max = Math.max(...series.loss, 1);
    const [from, to] = range();
    let peak = 0;
    series.loss.forEach((v, i) => {
      if (v > series.loss[peak]) peak = i;
    });
    const bars = series.loss
      .map((v, i) => {
        const year = state.first + i;
        const p = year >= PRIMARY_FROM ? series.primary[i] : 0;
        const h = (v / max) * plotH;
        const hp = (p / max) * plotH;
        const x = i * bw + 1;
        const inRange = year >= from && year <= to;
        const cls = year === to ? "bar is-year" : inRange ? "bar" : "bar is-out";
        const tip = `${year}: ${fmtHa(v)} lost${p ? `, ${fmtHa(p)} of it primary forest` : ""}`;
        return `<g class="${cls}"><title>${esc(tip)}</title><rect class="b-all" x="${x.toFixed(1)}" y="${(top + plotH - h).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${Math.max(h, 0.5).toFixed(1)}"/>${
          hp > 0.4 ? `<rect class="b-pri" x="${x.toFixed(1)}" y="${(top + plotH - hp).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${hp.toFixed(1)}"/>` : ""
        }</g>`;
      })
      .join("");
    const summary = `${label}: tree cover loss by year, ${state.first} to ${state.last}. Highest in ${state.first + peak} at ${fmtHa(series.loss[peak])}; ${state.last}: ${fmtHa(series.loss[n - 1])}.`;
    return `<svg class="fp-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(summary)}">
      <text class="ax" x="0" y="10">${fmtShort(max)}</text>
      <line class="grid" x1="0" x2="${W}" y1="${top}" y2="${top}"/>
      ${bars}
      <line class="base" x1="0" x2="${W}" y1="${top + plotH}" y2="${top + plotH}"/>
      <text class="ax" x="0" y="${H - 4}">${state.first}</text>
      <text class="ax" x="${W}" y="${H - 4}" text-anchor="end">${state.last}</text>
    </svg>
    <p class="fp-key"><span class="k k-all"></span>All tree cover loss <span class="k k-pri"></span>Primary forest <span class="k k-year"></span>${to}</p>`;
  }

  const DRIVER_COLORS = {
    "Permanent agriculture": "#b5532d",
    "Hard commodities": "#6b4e9b",
    "Shifting cultivation": "#e2a33b",
    Logging: "#4f8a5b",
    Wildfire: "#d0402b",
    "Settlements & Infrastructure": "#7a7a7a",
    "Other natural disturbances": "#4a8fb0",
    Unknown: "#c8beb0",
  };

  function driversHtml(drivers) {
    const entries = Object.entries(drivers || {}).filter(([k]) => k !== "Unknown");
    if (!entries.length) return `<p class="fp-note">No driver data for this area.</p>`;
    const all = Object.entries(drivers);
    const bar = all
      .map(([k, v]) => `<span style="width:${(v * 100).toFixed(2)}%;background:${DRIVER_COLORS[k] || "#999"}" title="${esc(k)} ${Math.round(v * 100)}%"></span>`)
      .join("");
    const list = all
      .filter(([, v]) => v >= 0.01)
      .map(([k, v]) => `<li><span class="dot" style="background:${DRIVER_COLORS[k] || "#999"}"></span>${esc(k)}<strong>${Math.round(v * 100)}%</strong></li>`)
      .join("");
    return `<div class="fp-drivers-bar" aria-hidden="true">${bar}</div><ul class="fp-drivers">${list}</ul>`;
  }

  function statsBlock(series, extent, whose) {
    const [from, to] = range();
    const loss = sum(series.loss, from, to);
    const pFrom = Math.max(from, PRIMARY_FROM);
    const prim = pFrom <= to ? sum(series.primary, pFrom, to) : 0;
    const co2 = sum(series.co2e, from, to);
    const share = extent ? (loss / extent) * 100 : 0;
    const shareText = share >= 0.1 ? `${share.toFixed(share >= 10 ? 0 : 1)}% of ${whose} tree cover in 2000` : share > 0 ? `under 0.1% of ${whose} tree cover in 2000` : "";
    return `<dl class="fp-stats">
      <div class="fp-stat fp-main"><dt>Tree cover loss ${rangeText([from, to])}</dt><dd>${fmtHa(loss)}</dd>${shareText ? `<p>${shareText}</p>` : ""}</div>
      <div class="fp-summary">
        <div class="fp-stat"><dt>Primary forest ${pFrom <= to ? rangeText([pFrom, to]) : ""}</dt><dd>${prim >= 1 ? fmtHa(prim) : "None recorded"}</dd></div>
        <div class="fp-stat"><dt>Emissions from loss</dt><dd>${co2 >= 1 ? fmtCo2(co2) : "—"}</dd></div>
      </div>
    </dl>`;
  }

  function renderPanel(focus) {
    if (!state.data) return;
    const iso = state.iso;
    let html;
    if (iso) {
      const c = state.data.countries[iso];
      if (el.headerScope) el.headerScope.textContent = c.name;
      html = `<div class="fp-head">
          <div><p class="fp-eyebrow">Country</p><h3 id="forest-panel-title" tabindex="-1">${esc(c.name)}</h3></div>
          <button type="button" class="fp-close" id="fp-close" aria-label="Close ${esc(c.name)} and show the world">×</button>
        </div>
        ${statsBlock(c, c.extent2000, "its")}
        <div class="fp-section">
          <h4>Loss each year</h4>
          ${chartSvg(c, c.name)}
        </div>
        <div class="fp-section">
          <h4>What drove the loss, ${state.first}–${state.last}</h4>
          ${driversHtml(c.drivers)}
        </div>
        <a class="fp-external" href="https://www.globalforestwatch.org/dashboards/country/${esc(iso)}/" target="_blank" rel="noopener noreferrer">${esc(c.name)} on Global Forest Watch</a>`;
    } else {
      const [from, to] = range();
      if (el.headerScope) el.headerScope.textContent = "Whole world";
      const top = Object.entries(state.data.countries)
        .map(([k, c]) => [k, c.name, sum(c.loss, from, to)])
        .sort((a, b) => b[2] - a[2])
        .slice(0, 6);
      html = `<div class="fp-head"><div><p class="fp-eyebrow">Whole world</p><h3 id="forest-panel-title" tabindex="-1">Global tree cover loss</h3></div></div>
        ${statsBlock(world, world.extent2000, "the world’s")}
        <div class="fp-section">
          <h4>Loss each year</h4>
          ${chartSvg(world, "World")}
        </div>
        <div class="fp-section">
          <h4>Most loss ${rangeText([from, to])}</h4>
          <ol class="fp-top">${top
            .map(([k, name, v]) => `<li><button type="button" data-iso="${esc(k)}">${esc(name)}</button><span>${fmtShort(v)}</span></li>`)
            .join("")}</ol>
          <p class="fp-note">Click a country on the globe, or choose one from the selector above.</p>
        </div>`;
    }
    el.panel.innerHTML = html;
    const close = $("fp-close");
    if (close) close.addEventListener("click", () => selectCountry(null, { focus: true }));
    el.panel.querySelectorAll("[data-iso]").forEach((b) => b.addEventListener("click", () => selectCountry(b.dataset.iso, { fly: true, focus: true })));
    if (focus) $("forest-panel-title").focus({ preventScroll: true });
  }

  function selectCountry(iso, { fly = false, focus = false } = {}) {
    state.iso = iso && state.data.countries[iso] ? iso : null;
    el.country.value = state.iso || "";
    if (map && map.getLayer("country-selected")) map.setFilter("country-selected", ["==", ["get", "iso"], state.iso || ""]);
    renderPanel(focus);
    const c = state.iso && state.data.countries[state.iso];
    if (fly && c && c.bbox && map) {
      stopSpin();
      const narrow = el.map.clientWidth < 700;
      map.fitBounds(
        [
          [c.bbox[0], c.bbox[1]],
          [c.bbox[2], c.bbox[3]],
        ],
        { padding: narrow ? 30 : 50, maxZoom: 7, duration: reduceMotion ? 0 : 3000 }
      );
    }
  }

  /* ---------- Guided tour ---------- */

  function primarySince(iso) {
    const c = state.data.countries[iso];
    return fmtHa(sum(c.primary, PRIMARY_FROM, state.last));
  }

  const TOUR = [
    {
      iso: "BRA",
      title: "The Amazon, Brazil",
      camera: { center: [-62.9, -9.7], zoom: 7.3, pitch: 0, bearing: 0 },
      text: () =>
        `Along the southern edge of the rainforest in Rondônia, roads sprout “fishbone” clearings for cattle pasture and soy. Brazil lost ${primarySince("BRA")} of primary forest from ${PRIMARY_FROM} to ${state.last}, more than any other country.`,
    },
    {
      iso: "COD",
      title: "The Congo Basin, DR Congo",
      camera: { center: [25.0, 0.7], zoom: 7.6, pitch: 0, bearing: 0 },
      text: () =>
        `Around Kisangani, small fields for shifting cultivation and charcoal spread out from the rivers and roads. DR Congo lost ${primarySince("COD")} of primary forest since ${PRIMARY_FROM}, and its yearly loss is now about four times what it was in the early 2000s.`,
    },
    {
      iso: "IDN",
      title: "Sumatra and Borneo, Indonesia",
      camera: { center: [102.4, 0.4], zoom: 7.0, pitch: 0, bearing: 0 },
      text: () =>
        `In Riau, Sumatra, peat swamp forest gave way to oil palm and pulpwood plantations, as it did across the strait in Borneo. Indonesia lost ${primarySince("IDN")} of primary forest since ${PRIMARY_FROM}, though its yearly loss has fallen by about two thirds since a 2016 peak.`,
    },
  ];

  function showStop(i) {
    state.tour = i;
    const stop = TOUR[i];
    el.caption.hidden = false;
    el.captionStep.textContent = `Stop ${i + 1} of ${TOUR.length}`;
    el.captionTitle.textContent = stop.title;
    el.captionText.textContent = stop.text();
    el.prev.disabled = i === 0;
    el.next.textContent = i === TOUR.length - 1 ? "Finish" : "Next";
    selectCountry(stop.iso);
    moveTo(stop.camera);
  }

  function startTour() {
    stopPlay();
    if (state.mode !== "cumulative" || state.year !== state.last) {
      state.mode = "cumulative";
      document.querySelector('input[name="forest-mode"][value="cumulative"]').checked = true;
      setYear(state.last, { immediate: true });
    }
    el.tour.setAttribute("aria-pressed", "true");
    showStop(0);
    el.next.focus({ preventScroll: true });
  }

  function endTour() {
    state.tour = -1;
    el.caption.hidden = true;
    el.tour.setAttribute("aria-pressed", "false");
    el.tour.focus({ preventScroll: true });
  }

  /* ---------- Setup ---------- */

  function buildWorld(countries) {
    const n = state.last - state.first + 1;
    const w = { loss: new Array(n).fill(0), primary: new Array(n).fill(0), co2e: new Array(n).fill(0), extent2000: 0 };
    Object.values(countries).forEach((c) => {
      for (let i = 0; i < n; i += 1) {
        w.loss[i] += c.loss[i] || 0;
        w.primary[i] += c.primary[i] || 0;
        w.co2e[i] += c.co2e[i] || 0;
      }
      w.extent2000 += c.extent2000 || 0;
    });
    return w;
  }

  function renderSources() {
    const s = state.data.sources;
    const items = [
      `<a href="${esc(s.loss.url)}">${esc(s.loss.name)}</a>, version ${esc(s.loss.version)} (${state.first}–${state.last}), Hansen et al. 2013, <i>Science</i> 342: 850–853, CC BY 4.0. Tiles from <a href="https://www.globalforestwatch.org/">Global Forest Watch</a>, updated ${esc(s.loss.updated)}.`,
      `<a href="${esc(s.stats.url)}">${esc(s.stats.name)}</a> (${s.stats.tables.map(esc).join(" and ")}), version ${esc(s.stats.version)}, published ${esc(s.stats.updated)}; tree cover above ${state.data.threshold}% canopy density in 2000.`,
      `<a href="${esc(s.drivers.url)}">${esc(s.drivers.name)}</a>, version ${esc(s.drivers.version)}, updated ${esc(s.drivers.updated)}; one dominant driver per 1 km cell.`,
      `Primary forest: Turubanova et al. 2018, humid tropical primary forest in 2001.`,
      `Country outlines and names: <a href="${esc(s.outlines.url)}">Natural Earth</a>, public domain. Satellite imagery and labels: Esri World Imagery and World Boundaries and Places.`,
      `Statistics rebuilt on ${esc(state.data.generated)} by <a href="https://github.com/Gutiguti1/README/blob/main/scripts/forest_loss_stats.py">scripts/forest_loss_stats.py</a>.`,
    ];
    el.sources.innerHTML = items.map((t) => `<li>${t}</li>`).join("");
  }

  function populateCountries() {
    const collator = new Intl.Collator("en");
    const opts = Object.entries(state.data.countries)
      .sort((a, b) => collator.compare(a[1].name, b[1].name))
      .map(([iso, c]) => `<option value="${esc(iso)}">${esc(c.name)}</option>`)
      .join("");
    el.country.insertAdjacentHTML("beforeend", opts);
  }

  function bindUi() {
    el.year.addEventListener("input", () => {
      if (state.playing) stopPlay();
      setYear(+el.year.value);
    });
    document.querySelectorAll('input[name="forest-mode"]').forEach((r) => r.addEventListener("change", () => r.checked && setMode(r.value)));
    el.play.addEventListener("click", () => (state.playing ? stopPlay() : startPlay()));
    el.tour.addEventListener("click", startTour);
    el.prev.addEventListener("click", () => state.tour > 0 && showStop(state.tour - 1));
    el.next.addEventListener("click", () => (state.tour < TOUR.length - 1 ? showStop(state.tour + 1) : endTour()));
    el.end.addEventListener("click", endTour);
    el.caption.addEventListener("keydown", (e) => {
      if (e.key === "Escape") endTour();
    });
    el.country.addEventListener("change", () => selectCountry(el.country.value || null, { fly: true }));
  }

  async function start() {
    if (!window.maplibregl) {
      setStatus("The map library did not load. Check your connection and reload the page.");
      return;
    }
    try {
      const [data, shapes] = await Promise.all([
        fetch(DATA_URL).then((r) => r.json()),
        fetch(SHAPES_URL).then((r) => r.json()),
      ]);
      state.data = data;
      state.first = data.firstYear;
      state.last = data.lastYear;
      state.year = data.lastYear;
      el.year.min = String(state.first);
      el.year.max = String(state.last);
      world = buildWorld(data.countries);
      syncYearUi();
      populateCountries();
      renderSources();
      renderPanel();
      bindUi();

      await createMap();
      addLayers(shapes);
      setStatus("");
      if (spinning) requestAnimationFrame(spin);
      el.map.dataset.ready = "true";
    } catch (err) {
      console.error(err);
      setStatus("The forest data did not load. Reload the page to try again.");
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
