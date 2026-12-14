/* Coral bleaching watch (portfolio/coral.html). Needs MapLibre GL JS loaded first. */
(() => {
  "use strict";

  const SCRIPT_SRC = document.currentScript.src;
  const DATA_URL = new URL("../portfolio/coral-watch.json", SCRIPT_SRC).href;
  const SHAPES_URL = new URL("../portfolio/coral-reefs.geojson", SCRIPT_SRC).href;
  const STATION_URL = new URL("../portfolio/coral-stations/", SCRIPT_SRC).href;
  const IMAGERY = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
  const LABELS = "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}";
  const SPIN_DEG_PER_SEC = 4;
  const ALERT1 = 3;

  // NOAA CRW's Bleaching Alert Area scale, version 3.1.
  const LEVELS = [
    { name: "No Stress", short: "No stress", color: "#c8fafa", ink: "#1c1915", stress: "No HotSpot", effect: "—" },
    { name: "Bleaching Watch", short: "Watch", color: "#fff000", ink: "#1c1915", stress: "HotSpot above 0 and below 1 °C", effect: "Low-level heat stress" },
    { name: "Bleaching Warning", short: "Warning", color: "#faaa0a", ink: "#1c1915", stress: "HotSpot ≥ 1 °C, DHW above 0 and below 4", effect: "Possible bleaching" },
    { name: "Alert Level 1", short: "Alert 1", color: "#f00000", ink: "#fff", stress: "DHW 4 to 8 °C-weeks", effect: "Significant bleaching likely" },
    { name: "Alert Level 2", short: "Alert 2", color: "#960000", ink: "#fff", stress: "DHW 8 to 12 °C-weeks", effect: "Severe bleaching and significant mortality likely" },
    { name: "Alert Level 3", short: "Alert 3", color: "#b4783c", ink: "#fff", stress: "DHW 12 to 16 °C-weeks", effect: "Multi-species mortality likely" },
    { name: "Alert Level 4", short: "Alert 4", color: "#f08cc8", ink: "#1c1915", stress: "DHW 16 to 20 °C-weeks", effect: "Severe multi-species mortality likely (over 50% of corals)" },
    { name: "Alert Level 5", short: "Alert 5", color: "#5a0a78", ink: "#fff", stress: "DHW 20 °C-weeks or more", effect: "Near-complete mortality likely (over 80% of corals)" },
  ];
  const NO_DATA = "#8a8a8a";
  const YEAR_COLORS = ["#7aa6b8", "#d29b4c", "#8f6bb0", "#a33b24"];

  const $ = (id) => document.getElementById(id);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const el = {
    map: $("coral-map"),
    status: $("coral-status"),
    day: $("coral-day"),
    dayOut: $("coral-day-out"),
    play: $("coral-play"),
    station: $("coral-station"),
    stats: $("coral-stats"),
    levels: $("coral-levels"),
    panel: $("coral-panel-body"),
    rows: $("coral-level-rows"),
    sources: $("coral-sources"),
  };

  const state = { data: null, day: 89, id: null, metric: "dhw", playing: false };
  const byId = new Map();
  const stationCache = new Map();
  let map = null;

  /* ---------- Formatting ---------- */

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const fmtDate = (d, opts = { day: "numeric", month: "short", year: "numeric" }) => d.toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });
  const fmt1 = (v) => (v == null ? "—" : v.toFixed(1));
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function dateAt(i) {
    const d = new Date(`${state.data.start}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + i);
    return d;
  }
  function levelAt(s, i) {
    const c = s.baa[i];
    return c >= "0" && c <= "7" ? +c : null;
  }
  function chip(level) {
    if (level == null) return `<span class="coral-chip" style="--c:${NO_DATA};--i:#fff">No data</span>`;
    const L = LEVELS[level];
    return `<span class="coral-chip" style="--c:${L.color};--i:${L.ink}">${esc(L.name)}</span>`;
  }

  /* ---------- Stats and level counts ---------- */

  function counts(i) {
    const n = new Array(LEVELS.length).fill(0);
    let valid = 0;
    state.data.stations.forEach((s) => {
      const l = levelAt(s, i);
      if (l == null) return;
      n[l] += 1;
      valid += 1;
    });
    return { n, valid };
  }

  function renderStats() {
    const i = state.day;
    const { n, valid } = counts(i);
    const alert = n.slice(ALERT1).reduce((a, b) => a + b, 0);
    const severe = n.slice(ALERT1 + 1).reduce((a, b) => a + b, 0);
    const share = valid ? (alert / valid) * 100 : 0;
    const day = fmtDate(dateAt(i), { day: "numeric", month: "short" });
    const latest = new Date(`${state.data.latest}T00:00:00Z`);
    const cards = [
      { value: `${share.toFixed(share < 10 ? 1 : 0)}%`, label: "of stations at bleaching-level heat stress", note: `${alert} of ${valid} at Alert Level 1 or higher, ${day}`, tone: "hot" },
      { value: String(severe), label: "stations at Alert Level 2 or higher", note: "Severe bleaching and mortality likely" },
      { value: String(n[1] + n[2]), label: "on Bleaching Watch or Warning", note: "Heat building, below Alert Level 1" },
      { value: fmtDate(latest, { day: "numeric", month: "short" }), label: "latest NOAA data", note: `${latest.getUTCFullYear()} · 7-day maximum alert` },
    ];
    el.stats.innerHTML = cards
      .map((c) => `<div class="coral-stat${c.tone ? ` is-${c.tone}` : ""}"><span class="coral-stat-value">${esc(c.value)}</span><span class="coral-stat-label">${esc(c.label)}</span><span class="coral-stat-note">${esc(c.note)}</span></div>`)
      .join("");
    el.levels.innerHTML = LEVELS.map(
      (L, k) =>
        `<li><span class="sw" style="background:${L.color}" aria-hidden="true"></span><span class="coral-level-name"><span aria-hidden="true">${esc(L.short)}</span><span class="sr-only">${esc(L.name)}</span></span><strong>${n[k]}</strong></li>`
    ).join("");
  }

  /* ---------- Map ---------- */

  function panelPadding() {
    return el.map.clientWidth > 900 ? { top: 0, bottom: 0, left: 0, right: 380 } : { top: 0, bottom: 0, left: 0, right: 0 };
  }
  function initialZoom() {
    const width = el.map.clientWidth - panelPadding().right;
    const size = Math.min(width, el.map.clientHeight) || 500;
    return Math.max(0.2, Math.log2((size * (width < 600 ? 0.95 : 0.82) * Math.PI) / 512));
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
  const stopSpin = () => (spinning = false);

  const colorExpr = (key) => {
    const expr = ["match", ["coalesce", ["feature-state", key], -1]];
    LEVELS.forEach((L, k) => expr.push(k, L.color));
    expr.push(NO_DATA);
    return expr;
  };

  function createMap() {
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
          { id: "space", type: "background", paint: { "background-color": "#0b1d24" } },
          { id: "imagery", type: "raster", source: "imagery", paint: { "raster-saturation": -0.35, "raster-brightness-max": 0.85 } },
          { id: "labels", type: "raster", source: "labels", minzoom: 3.5, paint: { "raster-opacity": 0.8 } },
        ],
      },
      center: [-170, -6],
      zoom: initialZoom(),
      minZoom: 0,
      maxZoom: 10,
      attributionControl: { compact: true },
    });
    map.setPadding(panelPadding());
    map.on("resize", () => map.setPadding(panelPadding()));
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: false }), "top-left");
    map.keyboard.enable();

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

  function addLayers(shapes) {
    const attribution = 'Heat stress: <a href="https://coralreefwatch.noaa.gov/">NOAA Coral Reef Watch</a>';
    map.addSource("reefs", { type: "geojson", data: shapes, promoteId: "id", attribution });
    map.addLayer({ id: "reef-fill", type: "fill", source: "reefs", paint: { "fill-color": colorExpr("baa"), "fill-opacity": 0.55 } }, "labels");
    map.addLayer({
      id: "reef-line",
      type: "line",
      source: "reefs",
      minzoom: 3,
      paint: { "line-color": colorExpr("baa"), "line-width": ["case", ["boolean", ["feature-state", "selected"], false], 2.5, 0.8] },
    });

    const points = {
      type: "FeatureCollection",
      features: state.data.stations.map((s) => ({ type: "Feature", properties: { id: s.id, name: s.name }, geometry: { type: "Point", coordinates: [s.lon, s.lat] } })),
    };
    map.addSource("stations", { type: "geojson", data: points, promoteId: "id" });
    map.addLayer({
      id: "station-halo",
      type: "circle",
      source: "stations",
      filter: ["==", ["get", "id"], ""],
      paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 0, 9, 6, 14], "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": "#ffffff", "circle-stroke-width": 2.5 },
    });
    map.addLayer({
      id: "station-dot",
      type: "circle",
      source: "stations",
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 0, 3.6, 3, 5, 6, 8],
        "circle-color": colorExpr("baa"),
        "circle-stroke-color": "rgba(10, 20, 24, 0.85)",
        "circle-stroke-width": 1,
      },
    });

    const pick = (e) => {
      const f = e.features && e.features[0];
      if (f) selectStation(f.properties.id || f.id, { fly: false });
    };
    map.on("click", "station-dot", pick);
    map.on("click", "reef-fill", (e) => {
      if (map.queryRenderedFeatures(e.point, { layers: ["station-dot"] }).length) return;
      pick(e);
    });
    ["station-dot", "reef-fill"].forEach((layer) => {
      map.on("mouseenter", layer, () => (map.getCanvas().style.cursor = "pointer"));
      map.on("mouseleave", layer, () => (map.getCanvas().style.cursor = ""));
    });

    const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: "coral-pop", offset: 10 });
    map.on("mousemove", "station-dot", (e) => {
      const f = e.features[0];
      const s = byId.get(f.properties.id);
      popup.setLngLat(f.geometry.coordinates).setHTML(`<strong>${esc(s.name)}</strong><br>${esc(levelName(levelAt(s, state.day)))}`).addTo(map);
    });
    map.on("mouseleave", "station-dot", () => popup.remove());
  }

  const levelName = (l) => (l == null ? "No data" : LEVELS[l].name);

  function paintDay() {
    if (!map || !map.getSource("stations")) return;
    state.data.stations.forEach((s) => {
      const baa = levelAt(s, state.day);
      map.setFeatureState({ source: "stations", id: s.id }, { baa: baa == null ? -1 : baa });
      map.setFeatureState({ source: "reefs", id: s.id }, { baa: baa == null ? -1 : baa });
    });
  }

  function setStatus(text) {
    el.status.textContent = text;
    el.status.hidden = !text;
  }

  /* ---------- Day slider ---------- */

  function setDay(i) {
    state.day = Math.max(0, Math.min(state.data.days - 1, i));
    el.day.value = String(state.day);
    const d = dateAt(state.day);
    el.dayOut.textContent = fmtDate(d);
    el.day.setAttribute("aria-valuetext", `${fmtDate(d)}${state.day === state.data.days - 1 ? ", latest day" : ""}`);
    paintDay();
    renderStats();
    renderPanel();
  }

  let playTimer = null;
  function stopPlay() {
    state.playing = false;
    clearTimeout(playTimer);
    el.play.setAttribute("aria-pressed", "false");
    el.play.querySelector("span").textContent = "Play 90 days";
  }
  function startPlay() {
    state.playing = true;
    el.play.setAttribute("aria-pressed", "true");
    el.play.querySelector("span").textContent = "Pause";
    if (state.day >= state.data.days - 1) setDay(0);
    const tick = () => {
      if (!state.playing) return;
      if (state.day >= state.data.days - 1) {
        stopPlay();
        return;
      }
      setDay(state.day + 1);
      playTimer = setTimeout(tick, reduceMotion ? 700 : 180);
    };
    playTimer = setTimeout(tick, reduceMotion ? 700 : 180);
  }

  /* ---------- Panel ---------- */

  function loadStation(id) {
    if (!stationCache.has(id)) {
      const p = fetch(`${STATION_URL}${encodeURIComponent(id)}.json?v=${state.data.latest}`).then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      });
      p.catch(() => stationCache.delete(id));
      stationCache.set(id, p);
    }
    return stationCache.get(id);
  }

  function chartSvg(st, metric, s) {
    const W = 320;
    const H = 170;
    const top = 12;
    const bottom = 20;
    const left = 26;
    const plotW = W - left - 4;
    const plotH = H - top - bottom;
    const years = Object.keys(st.years).sort();
    const thr = st.mmm != null ? st.mmm + 1 : null;
    let lo = Infinity;
    let hi = -Infinity;
    years.forEach((y) =>
      st.years[y][metric].forEach((v) => {
        if (v == null) return;
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      })
    );
    if (metric === "dhw") {
      lo = 0;
      hi = Math.max(hi, 8.5);
    } else {
      if (thr != null) hi = Math.max(hi, thr + 0.3);
      lo = Math.floor(lo);
      hi = Math.ceil(hi);
    }
    const x = (i) => left + (i / 365) * plotW;
    const y = (v) => top + plotH - ((v - lo) / (hi - lo || 1)) * plotH;
    const step = metric === "dhw" ? (hi > 20 ? 8 : 4) : hi - lo > 6 ? 2 : 1;
    let grid = "";
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) {
      grid += `<line class="grid" x1="${left}" x2="${W - 4}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text class="ax" x="${left - 4}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end">${v}</text>`;
    }
    const thresholds = [];
    if (metric === "dhw") {
      [4, 8, 12, 16, 20].forEach((v, k) => v <= hi && thresholds.push([v, LEVELS[ALERT1 + k].short]));
    } else if (thr != null) {
      thresholds.push([thr, "Bleaching threshold"]);
    }
    const thrSvg = thresholds
      .map(([v, label]) => `<line class="thr" x1="${left}" x2="${W - 4}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text class="thr-t" x="${W - 6}" y="${(y(v) - 3).toFixed(1)}" text-anchor="end">${esc(label)}</text>`)
      .join("");
    const lines = years
      .map((yr, k) => {
        const arr = st.years[yr][metric];
        let d = "";
        let pen = false;
        arr.forEach((v, i) => {
          if (v == null) {
            pen = false;
            return;
          }
          d += `${pen ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`;
          pen = true;
        });
        const current = k === years.length - 1;
        return `<path class="ln${current ? " is-now" : ""}" d="${d}" stroke="${YEAR_COLORS[(k + YEAR_COLORS.length - years.length) % YEAR_COLORS.length]}"/>`;
      })
      .join("");
    const sel = dateAt(state.day);
    const selYear = String(sel.getUTCFullYear());
    const doy = Math.round((sel - Date.UTC(sel.getUTCFullYear(), 0, 1)) / 864e5);
    const selV = st.years[selYear] && st.years[selYear][metric][doy];
    const marker =
      selV != null
        ? `<line class="now" x1="${x(doy).toFixed(1)}" x2="${x(doy).toFixed(1)}" y1="${top}" y2="${top + plotH}"/><circle class="now-dot" cx="${x(doy).toFixed(1)}" cy="${y(selV).toFixed(1)}" r="3.5"/>`
        : "";
    const months = MONTHS.map((m, i) => (i % 3 === 0 ? `<text class="ax" x="${x(i * 30.4).toFixed(1)}" y="${H - 5}">${m}</text>` : "")).join("");
    const unit = metric === "dhw" ? "°C-weeks" : "°C";
    const peaks = years.map((yr) => {
      const arr = st.years[yr][metric].filter((v) => v != null);
      return `${yr}${yr === years[years.length - 1] ? " so far" : ""} peak ${arr.length ? Math.max(...arr).toFixed(1) : "—"} ${unit}`;
    });
    const what = metric === "dhw" ? "Degree Heating Weeks" : "sea surface temperature";
    const summary = `${s.name}: ${what} by day of year, ${years[0]} to ${years[years.length - 1]}. ${peaks.join("; ")}.`;
    const key = years
      .map((yr, k) => `<span class="cp-key-item"><span class="k" style="background:${YEAR_COLORS[(k + YEAR_COLORS.length - years.length) % YEAR_COLORS.length]}"></span>${yr}</span>`)
      .join("");
    return `<svg class="cp-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(summary)}">
      ${grid}${thrSvg}${lines}${marker}
      <line class="base" x1="${left}" x2="${W - 4}" y1="${top + plotH}" y2="${top + plotH}"/>
      ${months}
    </svg>
    <p class="cp-key">${key}<span class="cp-key-item"><span class="k k-thr"></span>${metric === "dhw" ? "Alert thresholds" : "Bleaching threshold (max monthly mean + 1 °C)"}</span></p>
    <ul class="cp-peaks">${peaks.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>`;
  }

  function worldPanel() {
    const i = state.day;
    const hot = state.data.stations
      .map((s) => [s, levelAt(s, i)])
      .filter(([, l]) => l != null && l >= ALERT1)
      .sort((a, b) => b[1] - a[1] || (b[0].dhw || 0) - (a[0].dhw || 0))
      .slice(0, 8);
    const list = hot.length
      ? `<ol class="cp-top">${hot
          .map(([s, l]) => `<li><span class="sw" style="background:${LEVELS[l].color}" aria-hidden="true"></span><button type="button" data-id="${esc(s.id)}">${esc(s.name)}</button><span>${esc(LEVELS[l].short)}</span></li>`)
          .join("")}</ol>`
      : `<p class="cp-note">No station is at Alert Level 1 or higher on this day.</p>`;
    return `<div class="cp-head"><div><p class="kicker">${esc(fmtDate(dateAt(i)))}</p><h3 id="coral-panel-title" tabindex="-1">Highest heat stress</h3></div></div>
      ${list}
      <p class="cp-note">Click a station on the globe, or choose one from the list above the map, to see its heat stress this year against the last three.</p>`;
  }

  async function renderPanel(focus) {
    if (!state.data) return;
    const s = state.id && byId.get(state.id);
    if (!s) {
      el.panel.innerHTML = worldPanel();
      el.panel.querySelectorAll("[data-id]").forEach((b) => b.addEventListener("click", () => selectStation(b.dataset.id, { fly: true, focus: true })));
      if (focus) $("coral-panel-title").focus({ preventScroll: true });
      return;
    }
    const l = levelAt(s, state.day);
    const head = `<div class="cp-head">
        <div><p class="kicker">${esc(s.region)}</p><h3 id="coral-panel-title" tabindex="-1">${esc(s.name)}</h3></div>
        <button type="button" class="cp-close" id="cp-close" aria-label="Close ${esc(s.name)} and show the highest heat stress">×</button>
      </div>
      <p class="cp-level">${chip(l)} <span>on ${esc(fmtDate(dateAt(state.day)))}</span></p>
      <dl class="cp-stats">
        <div><dt>Degree Heating Weeks</dt><dd>${fmt1(s.dhw)} <small>°C-weeks</small></dd></div>
        <div><dt>Sea surface temperature</dt><dd>${fmt1(s.sst)} <small>°C</small></dd></div>
        <div><dt>Anomaly</dt><dd>${s.ssta == null ? "—" : `${s.ssta > 0 ? "+" : ""}${s.ssta.toFixed(1)}`} <small>°C</small></dd></div>
        <div><dt>Bleaching threshold</dt><dd>${s.mmm == null ? "—" : (s.mmm + 1).toFixed(1)} <small>°C</small></dd></div>
      </dl>
      <p class="cp-note cp-asof">Values for ${esc(fmtDate(new Date(`${state.data.latest}T00:00:00Z`)))}, the latest day.</p>
      <fieldset class="cp-metric">
        <legend class="sr-only">Chart</legend>
        <label><input type="radio" name="cp-metric" value="dhw"${state.metric === "dhw" ? " checked" : ""}><span>Heat stress (DHW)</span></label>
        <label><input type="radio" name="cp-metric" value="sst"${state.metric === "sst" ? " checked" : ""}><span>Temperature</span></label>
      </fieldset>`;
    const foot = `<p class="cp-link"><a href="https://coralreefwatch.noaa.gov/product/vs/gauges/${encodeURIComponent(s.id)}.php">${esc(s.name)} on NOAA Coral Reef Watch</a></p>`;
    el.panel.innerHTML = `${head}<div class="cp-chart-wrap" id="cp-chart"><p class="cp-note">Loading the chart…</p></div>${foot}`;
    bindPanel();
    if (focus) $("coral-panel-title").focus({ preventScroll: true });
    try {
      const st = await loadStation(s.id);
      if (state.id !== s.id) return;
      const wrap = $("cp-chart");
      if (wrap) wrap.innerHTML = chartSvg(st, state.metric, s);
    } catch (err) {
      const wrap = $("cp-chart");
      if (wrap) wrap.innerHTML = `<p class="cp-note">The chart did not load. Try again in a moment.</p>`;
    }
  }

  function bindPanel() {
    const close = $("cp-close");
    if (close) close.addEventListener("click", () => selectStation(null, { focus: true }));
    el.panel.querySelectorAll('input[name="cp-metric"]').forEach((r) =>
      r.addEventListener("change", async () => {
        if (!r.checked) return;
        state.metric = r.value;
        const s = byId.get(state.id);
        const st = await loadStation(s.id);
        const wrap = $("cp-chart");
        if (wrap && state.id === s.id) wrap.innerHTML = chartSvg(st, state.metric, s);
      })
    );
  }

  function selectStation(id, { fly = false, focus = false } = {}) {
    const prev = state.id;
    state.id = id && byId.has(id) ? id : null;
    el.station.value = state.id || "";
    if (map && map.getSource("reefs")) {
      if (prev) map.setFeatureState({ source: "reefs", id: prev }, { selected: false });
      if (state.id) map.setFeatureState({ source: "reefs", id: state.id }, { selected: true });
      map.setFilter("station-halo", ["==", ["get", "id"], state.id || ""]);
    }
    renderPanel(focus);
    const s = state.id && byId.get(state.id);
    if (fly && s && map) {
      stopSpin();
      const camera = { center: [s.lon, s.lat], zoom: Math.max(map.getZoom(), 4.2) };
      if (reduceMotion) map.jumpTo(camera);
      else map.flyTo({ ...camera, duration: 2600, essential: false });
    }
  }

  /* ---------- Setup ---------- */

  function renderStatic() {
    el.rows.innerHTML = LEVELS.map(
      (L) => `<tr><th scope="row"><span class="coral-chip" style="--c:${L.color};--i:${L.ink}">${esc(L.name)}</span></th><td>${esc(L.stress)}</td><td>${esc(L.effect)}</td></tr>`
    ).join("");
    const d = state.data;
    el.sources.innerHTML = [
      `<a href="${esc(d.source.url)}">${esc(d.source.name)}</a>: ${d.stations.length} reef regions, daily since 1985; latest day ${esc(d.latest)}.`,
      `Alert levels: the 7-day maximum <a href="https://coralreefwatch.noaa.gov/product/5km/index_5km_baa-max-7d.php">Bleaching Alert Area</a>, from the 5km <a href="https://coralreefwatch.noaa.gov/product/5km/index_5km_dhw.php">Degree Heating Week</a> and <a href="https://coralreefwatch.noaa.gov/product/5km/index_5km_hs.php">HotSpot</a> products.`,
      `NOAA Coral Reef Watch. 2018, updated daily. NOAA Coral Reef Watch Version 3.1 Daily 5km Satellite Regional Virtual Station Time Series Data. College Park, Maryland, USA: NOAA Coral Reef Watch. <a href="https://coralreefwatch.noaa.gov/product/vs/data.php">Data</a>.`,
      `Global bleaching figures: <a href="https://coralreefwatch.noaa.gov/satellite/research/coral_bleaching_report.php">NOAA CRW Current Global Bleaching status update</a>, 2 June 2026.`,
      `Satellite imagery and labels: Esri World Imagery and World Boundaries and Places.`,
    ]
      .map((t) => `<li>${t}</li>`)
      .join("");
  }

  function populateStations() {
    const groups = new Map();
    state.data.stations.forEach((s) => {
      if (!groups.has(s.region)) groups.set(s.region, []);
      groups.get(s.region).push(s);
    });
    const collator = new Intl.Collator("en");
    el.station.insertAdjacentHTML(
      "beforeend",
      [...groups.entries()]
        .sort((a, b) => collator.compare(a[0], b[0]))
        .map(
          ([region, list]) =>
            `<optgroup label="${esc(region)}">${list
              .sort((a, b) => collator.compare(a.name, b.name))
              .map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`)
              .join("")}</optgroup>`
        )
        .join("")
    );
  }

  function bindUi() {
    el.day.addEventListener("input", () => {
      if (state.playing) stopPlay();
      setDay(+el.day.value);
    });
    el.play.addEventListener("click", () => (state.playing ? stopPlay() : startPlay()));
    el.station.addEventListener("change", () => selectStation(el.station.value || null, { fly: true }));
  }

  async function start() {
    try {
      const [data, shapes] = await Promise.all([
        fetch(DATA_URL, { cache: "no-cache" }).then((r) => r.json()),
        fetch(`${SHAPES_URL}?v=${new Date().toISOString().slice(0, 10)}`).then((r) => r.json()),
      ]);
      state.data = data;
      data.stations.forEach((s) => byId.set(s.id, s));
      el.day.max = String(data.days - 1);
      populateStations();
      renderStatic();
      bindUi();
      setDay(data.days - 1);
      if (!window.maplibregl) {
        setStatus("The map library did not load. Check your connection and reload the page.");
        return;
      }
      await createMap();
      addLayers(shapes);
      paintDay();
      setStatus("");
      if (spinning) requestAnimationFrame(spin);
      el.map.dataset.ready = "true";
    } catch (err) {
      console.error(err);
      setStatus("The coral data did not load. Reload the page to try again.");
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
