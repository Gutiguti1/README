/* Everglades and Big Cypress. The map and figures use the same clipped Hansen grid. */
(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const dataURL = new URL("../portfolio/forest-data/", document.currentScript.src);
  const version = new URL(document.currentScript.src).search;
  const colors = { EVER: "#36ead1", BICY: "#c39aff", focus: "#ffffff" };
  const cypress = "Big Cypress National Preserve";
  const everglades = "Everglades National Park";
  // Reference labels only: cities are not selectable study areas.
  const cities = [
    { name: "Miami", point: [25.7617, -80.1918] },
    { name: "Fort Lauderdale", point: [26.1224, -80.1373] },
    { name: "Naples", point: [26.1420, -81.7948] },
    { name: "Fort Myers", point: [26.6406, -81.8723] },
  ];
  const stories = {};
  // Only the first view of each story is a tour stop. Local comparisons
  // can change the map, year and chart without advancing the tour.
  const tour = [
    {
      name: "Hurricane Irma",
      views: { irma: "Overview", bight: "Snake Bight", ever: "Aftermath" },
      articles: [
        ["FIU News · 2021", "Why Everglades mangroves died after Irma", "https://news.fiu.edu/2021/mangroves-take-a-wallop-from-hurricane-irma"],
        ["WUSF · 2022", "How Irma and Ian affected Florida Bay differently", "https://www.wusf.org/environment/2022-10-16/hurricane-ian-everglades-not-mangroves-killer-like-irma"],
      ],
    },
    {
      name: "Big Cypress Fires",
      views: { fire17: "2017 fires", fire18: "2018 fires", cypress: "2016 baseline" },
      articles: [
        ["WINK News · 2017", "Crews contain 75% of the Cowbell fire", "https://www.winknews.com/news/collier/cowbell-fire-75-percent-contained/article_ce9dbd71-943d-58d1-991e-716b15e1c91b.html"],
        ["WINK News · 2018", "The Buzzard fire and the Avian Complex", "https://www.winknews.com/news/collier/avian-complex-fire-burns-82k-acres-35-percent-contained/article_75b82d97-f005-5c3e-898f-38a74dddc048.html"],
      ],
    },
  ];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
  const format = acres => acres > 0 && acres < 1 ? "<1" : number.format(acres);
  const both = "Both sites";
  const mapBounds = [[23.7, -83.5], [27.4, -78.5]];
  const places = new Map();
  const sites = [];
  let map, data, selected, year, timer, active, overlay, cumulative = false;
  const eventLabels = [];

  function buildStories({ irma, fires, mangroves }) {
    const studies = {
      "Mangrove study": "https://www.nature.com/articles/s41467-021-24253-y",
      "Study map": "https://doi.org/10.1594/PANGAEA.920522",
    };
    stories.irma = {
      name: both, year: irma.year, date: "September 10, 2017",
      metric: `${format(irma.inside)} acres`,
      caption: "Tree cover loss across both sites inside Irma’s estimated hurricane-force wind zone in 2017",
      storm: irma, bounds: [[24.45, -82.25], [26.7, -80.2]],
      text: `The wind zone covered all the loss detected at both sites in 2017, including ${format(places.get(everglades).loss[irma.year - data.first])} acres in the Everglades. Some loss in Big Cypress also fell within wildfire perimeters. Overlap alone doesn’t establish the cause.`,
      sources: { "NOAA report": "https://www.nhc.noaa.gov/data/tcr/AL112017_Irma.pdf", "Mangrove study": studies["Mangrove study"] },
    };
    stories.bight = {
      name: "Snake Bight", year: 2017, date: "2017 · Everglades",
      caption: "Tree cover loss around Snake Bight in 2017",
      text: `The dashed window includes the bay and nearby shores. Of the loss here, ${format(mangroves.bight2017)} acres fell in mangroves that recovered poorly after Irma. Water trapped in low areas prolonged flooding. Another 869 acres of loss appeared in 2018.`,
      sources: studies,
    };
    stories.ever = {
      name: everglades, year: 2018, date: "2018 · South Florida",
      text: `A year after Irma, ${format(mangroves.everglades2018)} acres of loss in the Everglades overlapped mangroves that recovered poorly, compared with ${format(mangroves.everglades2017)} in 2017. Satellites can detect damage months after it happens.`,
      sources: studies,
    };
    stories.cypress = {
      name: cypress, year: 2016, date: "2016 · Big Cypress",
      text: "The preserve recorded prescribed burns and wildfires in 2016, but little canopy loss. Compare that with 3,042 acres of loss in 2017 and 5,134 in 2018. Burned area and canopy loss are different measures.",
      sources: { "Fire report": "https://irma.nps.gov/DataStore/FileSource/Get/2237737?filename=2016+Big+Cypress+NP+Fire+Ecology+Annual+Report.pdf" },
    };
    for (const date of [2017, 2018]) {
      const first = date === 2017;
      const fire = fires[date];
      const acres = name => format(fire.sites[name].loss);
      const explanation = first
        ? `Lightning started Cowbell (${acres("Cowbell")} acres of loss). The Park Service suspects human ignition at Parliament (${acres("Parliament")}).`
        : `Most of that overlap was at Buzzard (${acres("Buzzard")} acres) and Flamingo (${acres("Flamingo")}).`;
      stories[first ? "fire17" : "fire18"] = {
        name: cypress, year: date, date: `${date} · Big Cypress`, fire,
        metric: `${format(fire.total)} acres`,
        caption: `Tree cover loss inside ${Object.keys(fire.sites).length} large wildfire perimeters in Big Cypress in ${date}`,
        text: `About 80% of the preserve’s tree cover loss fell within these perimeters. ${explanation} Not every tree inside a perimeter burned.`,
        sources: { "Fire perimeters": "https://www.arcgis.com/home/item.html?id=e02b85c0ea784ce7bd8add7ae3d293d0",
          "Park report": first ? "https://www.nps.gov/articles/swflcar-collaboration.htm?fullweb=1" : "https://irma.nps.gov/DataStore/Reference/Profile/2259565" },
      };
    }
  }

  async function load(file) {
    const response = await fetch(new URL(file + version, dataURL));
    if (!response.ok) throw new Error(`${file}: ${response.status}`);
    return response;
  }

  async function loadParkPixels() {
    const response = await load("parks.bin");
    const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
    return new Uint32Array(await new Response(stream).arrayBuffer());
  }

  // Keep the original in-park pixel centers at every zoom level.
  function drawParkLoss(ctx, pixels) {
    const { width, ends } = data.parks;
    const { resolution, west, north } = data.grid;
    const index = year - data.first;
    const bounds = map.getBounds();
    const origin = map.project(bounds.getNorthWest());
    const x = map.project([north, west]).x - origin.x;
    const dx = map.options.crs.scale(map.getZoom()) / 360 / resolution;
    const size = Math.max(1.6, dx);
    const minRow = Math.floor((north - bounds.getNorth()) * resolution);
    const maxRow = Math.ceil((north - bounds.getSouth()) * resolution);
    const minCol = Math.floor((bounds.getWest() - west) * resolution);
    const maxCol = Math.ceil((bounds.getEast() - west) * resolution);
    let lastRow, y, height;
    ctx.globalAlpha = .95;
    ctx.fillStyle = "#ff7185";
    for (let i = cumulative ? 0 : ends[index]; i < ends[index + 1]; i++) {
      if (i === ends[index]) ctx.fillStyle = "#ffd352";
      const row = Math.floor(pixels[i] / width);
      const col = pixels[i] % width;
      if (row < minRow || row >= maxRow || col < minCol || col >= maxCol) continue;
      if (row !== lastRow) {
        const top = map.project([north - row / resolution, west]).y;
        const bottom = map.project([north - (row + 1) / resolution, west]).y;
        height = Math.max(1.6, bottom - top);
        y = (top + bottom - height) / 2 - origin.y;
        lastRow = row;
      }
      ctx.fillRect(x + (col + .5) * dx - size / 2, y, size, height);
    }
  }

  let canvas, parkPixels;
  function status(text = "") {
    $("status").textContent = text;
    $("status").hidden = !text;
  }

  function drawLoss() {
    if ($("map").classList.contains("flying")) return;
    const size = map.getSize();
    const ratio = Math.min(window.devicePixelRatio, 2);
    L.DomUtil.setPosition(canvas, map.containerPointToLayerPoint([0, 0]));
    const width = Math.round(size.x * ratio), height = Math.round(size.y * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    canvas.style.width = `${size.x}px`;
    canvas.style.height = `${size.y}px`;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, size.x, size.y);
    drawParkLoss(ctx, parkPixels);
    status();
  }

  const labelGroup = new Set();
  function visible(p) {
    return p.kind === "focus" ? p === selected : $(p.kind).checked;
  }

  function style(p) {
    const active = p === selected;
    return {
      color: colors[p.kind], fillColor: colors[p.kind],
      weight: active ? 2.5 : 1.5,
      opacity: active ? 1 : .95,
      fillOpacity: p.kind === "focus" ? 0 : active ? .16 : .1,
      dashArray: p.kind === "focus" ? "7 5" : null,
      smoothFactor: .5,
    };
  }

  function updateBoundaries() {
    for (const p of places.values()) {
      if (!p.layer) continue;
      if (visible(p)) p.layer.setStyle(style(p)).addTo(map);
      else p.layer.remove();
    }
    if (selected.layer && visible(selected)) selected.layer.bringToFront();
    drawLabels();
  }

  function drawEvent() {
    overlay.clearLayers();
    eventLabels.length = 0;
    const key = $("event-key");
    key.hidden = true;
    if (!active) return;
    const { storm, fire } = active;
    const color = storm ? "#7fcaff" : "#ff936d";
    function outline(geom, style = {}) {
      const layer = L.geoJSON(geom, { pane: "events", interactive: false,
        style: { color, weight: 2, fillOpacity: .05, ...style } });
      if ($("evidence").checked) overlay.addLayer(layer);
      return layer.getBounds();
    }
    let legend;
    if (storm) {
      legend = "Hurricane-force winds · dashed track";
      outline(storm.wind, { fillOpacity: .12 });
      outline(storm.track, { color: "#fff", dashArray: "8 6", weight: 2.5 });
    } else if (fire) {
      legend = "Wildfire perimeters";
      active.bounds = L.latLngBounds();
      for (const [name, site] of Object.entries(fire.sites).sort((a, b) => b[1].loss - a[1].loss)) {
        active.bounds.extend(outline(site.shape));
        eventLabels.push({ name, point: site.point, color, priority: 50, kind: "event" });
      }
    } else return;
    key.hidden = false;
    key.style.setProperty("--event-color", color);
    key.querySelector("span").textContent = legend;
  }

  function shortName(p) {
    return p.name.replace(/ National (Park|Preserve)$/, "");
  }

  function drawLabels() {
    labelGroup.forEach(node => node.remove());
    labelGroup.clear();
    if (!$("labels").checked) return;
    const size = map.getSize();
    const blocked = [[size.x - 120, 0, size.x, 52], [0, 0, 49, 89]];
    const candidates = [...places.values()].filter(p => p.layer && visible(p) && map.getBounds().contains(p.point));
    if ($("evidence").checked) candidates.push(...eventLabels.filter(p => map.getBounds().contains(p.point)));
    const priority = p => p === selected ? 100 : p.priority || 0;
    candidates.sort((a, b) => priority(b) - priority(a));
    candidates.push(...cities.filter(city => map.getBounds().contains(city.point)));
    const zoom = map.getZoom();
    for (const p of candidates) {
      const active = p === selected;
      const point = map.latLngToContainerPoint(p.point);
      const event = p.kind === "event";
      const city = cities.includes(p);
      const interactive = sites.includes(p);
      const node = document.createElement(interactive ? "button" : "span");
      node.className = "park-label" + (active ? " active" : "");
      if (city) node.classList.add("city-label");
      else node.style.setProperty("--color", p.color || colors[p.kind]);
      node.title = p.name;
      node.setAttribute("aria-label", p.name);
      node.textContent = active || zoom >= 10 ? p.name : shortName(p);
      map.getPane("parkNames").append(node);
      const w = node.offsetWidth, h = node.offsetHeight;
      const gap = zoom < 8 && !active && !city ? 10 : 5;
      // Try either side of the anchor; keep text out of map controls and other labels.
      const leftFirst = city ? point.x < size.x / 2 : point.x > size.x * .66;
      let placed = false;
      const sides = [leftFirst, !leftFirst];
      // Keep the marker in place if a nearby site label crowds the text.
      const positions = sides.map(left => [left, 0]);
      if (event || city) for (const dy of [-20, 20]) sides.forEach(left => positions.push([left, dy]));
      for (const [left, dy] of positions) {
        const x = Math.round(point.x - (left ? w : 0));
        const y = Math.round(point.y - h / 2 + dy);
        if (x < 4 || x + w > size.x - 4 || y < 4 || y + h > size.y - 22 ||
            blocked.some(([l, t, r, b]) => x < r + gap && x + w > l - gap && y < b + gap && y + h > t - gap)) continue;
        if (left) node.classList.add("left");
        if (dy) {
          node.classList.add("offset");
          node.style.setProperty("--offset", `${-dy}px`);
        }
        L.DomUtil.setPosition(node, map.containerPointToLayerPoint([x, y]));
        blocked.push([x, y, x + w, y + h]);
        placed = true;
        break;
      }
      if (!placed && active) {
        const x = Math.round(point.x - w / 2);
        const y = Math.round(point.y - h);
        node.classList.add("above");
        L.DomUtil.setPosition(node, map.containerPointToLayerPoint([x, y]));
        blocked.push([x, y, x + w, y + h]);
        placed = true;
      }
      if (!placed) {
        node.remove();
        continue;
      }
      if (!interactive) node.style.pointerEvents = "none";
      else {
        L.DomEvent.disableClickPropagation(node);
        node.addEventListener("click", () => choose(p));
      }
      labelGroup.add(node);
    }
  }

  function fit(animate = false) {
    let bounds = active?.bounds || selected.layer?.getBounds();
    const options = { padding: selected.layer ? [28, 39] : [15, 21], maxZoom: 16 };
    if (!bounds) {
      bounds = L.latLngBounds(sites.map(p => p.layer.getBounds()));
      cities.forEach(city => bounds.extend(city.point));
      // Keep Fort Myers clear of the zoom controls on narrow screens.
      options.paddingTopLeft = [60, 21];
    }
    // The loss canvas is projected for a single zoom. Don't display old
    // pixels over a moving basemap. Leaflet cancels the previous flight.
    if (animate && !reduceMotion.matches && L.Browser.any3d) {
      status();
      map.flyToBounds(bounds, { ...options, duration: 1.1 });
      $("map").classList.add("flying");
    } else {
      $("map").classList.remove("flying");
      map.fitBounds(bounds, { ...options, animate: false });
      if (!map.options.maxBounds) map.setMaxBounds(mapBounds);
    }
  }

  function enableTrackpadPinch() {
    const container = map.getContainer();
    const snap = map.options.zoomSnap;
    let remainder = 0, lastWheel = -Infinity, gestureStart;

    function zoomAt(event, target) {
      // Snap before calculating the center so the point under the cursor stays put.
      const limited = Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), target));
      const zoom = Math.round(limited / snap) * snap;
      if (zoom !== map.getZoom()) {
        const anchor = Number.isFinite(event.clientX) && Number.isFinite(event.clientY)
          ? map.mouseEventToContainerPoint(event) : map.getSize().divideBy(2);
        map.setZoomAround(anchor, zoom);
      }
      return limited - zoom;
    }

    // Chromium and Firefox send a pinch as Ctrl+wheel. Leave ordinary scrolling to the page.
    container.addEventListener("wheel", event => {
      if (!event.deltaY || !(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      if (gestureStart !== undefined) return;
      if (event.timeStamp - lastWheel > 300) remainder = 0;
      lastWheel = event.timeStamp;
      const pixels = event.deltaY * (event.deltaMode === 0 ? 1 : 16);
      const delta = Math.max(-1, Math.min(1, pixels / 48));
      remainder = zoomAt(event, map.getZoom() + remainder - delta);
    }, { capture: true, passive: false });

    // Desktop Safari reports a scale relative to gesturestart. Leaflet already
    // handles two-finger touch events on phones and tablets.
    if (L.Browser.mobile) return;
    // Keep listening through the end even if the cursor moves off the map.
    container.addEventListener("gesturestart", event => {
      event.preventDefault();
      gestureStart = map.getZoom();
    }, { capture: true, passive: false });
    window.addEventListener("gesturechange", event => {
      if (gestureStart === undefined || !(event.scale > 0)) return;
      event.preventDefault();
      zoomAt(event, gestureStart + Math.log2(event.scale));
    }, { capture: true, passive: false });
    const endGesture = () => { gestureStart = undefined; };
    window.addEventListener("gestureend", endGesture, true);
    window.addEventListener("gesturecancel", endGesture, true);
    window.addEventListener("blur", endGesture);
  }

  function makeMap() {
    map = L.map("map", {
      maxBounds: mapBounds, maxBoundsViscosity: 1,
      minZoom: 7, maxZoom: 17, zoomSnap: .125, zoomAnimation: false,
      scrollWheelZoom: false, attributionControl: false, fadeAnimation: false,
    });
    for (const feature of data.features) {
      const p = feature.properties;
      p.layer = L.geoJSON(feature, { style: style(p), interactive: p.kind !== "focus" });
      if (p.kind !== "focus") p.layer.on("click", () => choose(p));
    }
    fit();
    enableTrackpadPinch();
    L.control.attribution({ prefix: false }).addTo(map);
    L.control.scale({ imperial: true, metric: false, maxWidth: 80 }).addTo(map);
    // A non-animated setZoomAround normally discards every tile, even between
    // fractional steps. Let GridLayer scale and prune the old tiles as the
    // replacements arrive, as it does during touch zoom.
    const Imagery = L.TileLayer.extend({
      getEvents() {
        const events = L.TileLayer.prototype.getEvents.call(this);
        delete events.viewprereset;
        return events;
      },
    });
    new Imagery("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
      attribution: "Imagery © Esri &amp; contributors", className: "forest-imagery", noWrap: true,
    }).addTo(map);
    const pane = map.createPane("loss");
    pane.style.zIndex = 410;
    pane.style.pointerEvents = "none";
    canvas = L.DomUtil.create("canvas", "loss-grid", pane);
    map.createPane("events").style.zIndex = 420;
    overlay = L.layerGroup().addTo(map);
    map.createPane("parkNames").style.zIndex = 550;
    map.on("zoom", event => {
      if (event.pinch) drawLoss();
    });
    map.on("moveend", () => {
      if ($("map").classList.contains("flying")) {
        $("map").classList.remove("flying");
        map.setMaxBounds(mapBounds);
      }
      drawLoss();
      drawLabels();
    });
    let previousWidth = map.getSize().x;
    new ResizeObserver(() => {
      map.invalidateSize();
      const width = map.getSize().x;
      if (width !== previousWidth) fit();
      previousWidth = width;
    }).observe($("map"));
    document.fonts.ready.then(drawLabels);
    updateBoundaries();
  }

  function total(p) {
    const i = year - data.first;
    const loss = p.loss;
    return cumulative ? loss.slice(0, i + 1).reduce((a, b) => a + b, 0) : loss[i];
  }

  function chart() {
    const loss = selected.loss;
    const max = Math.max(...loss);
    const peak = data.first + loss.indexOf(max);
    $("peak").disabled = !max;
    $("peak").textContent = max ? `Peak: ${peak} · ${format(max)} acres ↗` : "No detections";
    $("peak").onclick = () => singleYear(peak);
    $("bars").replaceChildren(...loss.map((value, i) => {
      const button = document.createElement("button");
      button.style.setProperty("--height", `${max ? value / max * 100 : 0}%`);
      button.title = `${data.first + i}: ${format(value)} acres`;
      button.setAttribute("aria-label", button.title);
      button.addEventListener("click", () => singleYear(data.first + i));
      return button;
    }));
  }

  function rank() {
    $("ranking").replaceChildren(...sites.map(p => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      const value = document.createElement("strong");
      value.textContent = format(total(p));
      button.append(p.name, value);
      button.addEventListener("click", () => choose(p));
      item.append(button);
      return item;
    }));
  }

  function mediaCoverage(stop) {
    $("media-articles").replaceChildren(...stop.articles.map(([outlet, topic, url]) => {
      const link = document.createElement("a");
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      const byline = document.createElement("span");
      byline.textContent = outlet;
      link.append(byline, topic + " ↗");
      return link;
    }));
  }

  function eventCard(story) {
    active = story;
    $("event-card").hidden = !active;
    document.querySelector(".forest-workspace").classList.toggle("touring", !!active);
    $("explore").setAttribute("aria-pressed", !active);
    $("start-tour").setAttribute("aria-pressed", !!active);
    if (active) {
      const step = tour.findIndex(stop => Object.keys(stop.views).some(key => stories[key] === active));
      $("events").selectedIndex = step;
      $("tour-step").textContent = `Event ${step + 1} of ${tour.length}`;
      $("tour-nav").style.setProperty("--progress", `${(step + 1) / tour.length * 100}%`);
      $("prev-event").disabled = step === 0;
      $("next-event").textContent = tour[step + 1] ? `Next: ${tour[step + 1].name} →` : "Return to Explore →";
      const views = Object.entries(tour[step].views);
      $("event-views").hidden = views.length === 1;
      if ($("event-views").dataset.step !== String(step)) {
        mediaCoverage(tour[step]);
        $("event-views").dataset.step = step;
        $("event-views").replaceChildren(...views.map(([key, label]) => {
          const button = document.createElement("button");
          button.textContent = label;
          button.dataset.view = key;
          button.onclick = () => visit(step, key);
          return button;
        }));
      }
      for (const button of $("event-views").children) {
        button.setAttribute("aria-pressed", stories[button.dataset.view] === active);
      }
      $("evidence").checked = true;
      $("event-date").textContent = active.date;
      $("event-title").textContent = tour[step].name;
      $("story-metric").textContent = active.metric || `${format(total(selected))} acres`;
      $("story-caption").textContent = active.caption || `Tree cover loss in ${selected.name} in ${year}`;
      $("event-text").textContent = active.text;
      $("event-sources").replaceChildren(...Object.entries(active.sources).map(([title, url]) => {
        const link = document.createElement("a");
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = title + " ↗";
        return link;
      }));
      $("story-body").scrollTop = 0;
    }
    drawEvent();
  }

  function context() {
    $("context").hidden = false;
    if (!cumulative && year > data.first) {
      const previous = selected.loss[year - data.first - 1];
      const current = total(selected);
      $("context").textContent = `Tree cover loss ${current > previous ? "rose" : "fell"} from ${format(previous)} acres in ${year - 1} to ${format(current)} acres in ${year}.`;
    } else if (selected.name === both) {
      $("context").textContent = "Select the Everglades or Big Cypress to see its annual record.";
    } else {
      $("context").textContent = "The chart covers this site only. The map shows loss in both sites.";
    }
  }

  function render() {
    $("loss-key").textContent = `${year} loss`;
    $("past-key").hidden = !cumulative || year === data.first;
    if (active) return;
    context();
    $("year").value = year;
    $("year").style.setProperty("--progress", `${(year - data.first) / (data.last - data.first) * 100}%`);
    $("year-label").value = year;
    $("annual").setAttribute("aria-pressed", !cumulative);
    $("cumulative").setAttribute("aria-pressed", cumulative);
    $("earlier").disabled = year === data.first;
    $("later").disabled = year === data.last;
    $("place").textContent = selected.name;
    $("total").textContent = format(total(selected));
    $("period").textContent = `Tree cover loss · ${cumulative && year !== data.first ? `${data.first}–` : ""}${year}`;
    [...$("bars").children].forEach((bar, i) => {
      bar.setAttribute("aria-pressed", i === year - data.first);
      bar.classList.toggle("past", cumulative && i < year - data.first);
    });
    rank();
    drawLoss();
  }

  function play(running) {
    window.clearInterval(timer);
    timer = null;
    if (running) {
      if (year === data.last) { year = data.first; render(); }
      timer = window.setInterval(() => {
        year++;
        render();
        if (year === data.last) play(false);
      }, 1250);
    }
    $("play").setAttribute("aria-pressed", running);
    $("play").setAttribute("aria-label", running ? "Pause playback" : "Play years");
    $("play").querySelector("span").textContent = running ? "Pause" : "Play";
  }

  function singleYear(value) {
    play(false);
    cumulative = false;
    year = value;
    render();
  }

  let priorView;
  const layerControls = ["EVER", "BICY", "labels"];
  function exitTour() {
    if (!active) return;
    year = priorView.year;
    cumulative = priorView.cumulative;
    layerControls.forEach((id, i) => { $(id).checked = priorView.layers[i]; });
    choose(priorView.place, null, priorView);
    $("explore").focus({ preventScroll: true });
  }

  function visit(step, view) {
    if (!tour[step]) return exitTour();
    if (!active) {
      priorView = {
        place: selected, year, cumulative, center: map.getCenter(), zoom: map.getZoom(),
        layers: layerControls.map(id => $(id).checked),
      };
      layerControls.forEach(id => { $(id).checked = true; });
    }
    const story = stories[view || Object.keys(tour[step].views)[0]];
    choose(places.get(story.name), story);
    if (document.activeElement === document.body || (!step && document.activeElement === $("prev-event"))) {
      $("next-event").focus({ preventScroll: true });
    }
  }

  function choose(place, story, restore) {
    play(false);
    const wasTour = !!active;
    selected = place;
    $("area").value = place.name;
    if (sites.includes(place) && !restore) $(place.kind).checked = true;
    if (story) {
      cumulative = false;
      year = story.year;
    }
    eventCard(story);
    if (!story) chart();
    render();
    // Reflowing the card can trigger a corrective pan at the old zoom.
    // Keep it from canceling the flight; restore limits on arrival.
    if (story || wasTour) {
      $("map").classList.remove("flying");
      map.setMaxBounds(null);
      map.stop();
    }
    map.invalidateSize({ animate: false });
    updateBoundaries();
    if (restore) {
      map.setView(restore.center, restore.zoom, { animate: false });
      map.setMaxBounds(mapBounds);
    } else {
      fit(!!story);
    }
    if (story || wasTour) {
      const top = $("monitor").getBoundingClientRect().top;
      if (top < 0 || top > 90) $("monitor").scrollIntoView({ behavior: reduceMotion.matches ? "instant" : "smooth" });
    } else if ($("map").getBoundingClientRect().top < -100) $("monitor").scrollIntoView();
  }

  function controls() {
    $("area").replaceChildren(new Option(both, both), ...sites.map(p => new Option(p.name, p.name)));
    $("area").disabled = false;
    $("area").onchange = () => choose(places.get($("area").value));
    $("reset").onclick = () => choose(places.get(both));
    $("year").oninput = () => { play(false); year = +$("year").value; render(); };
    $("earlier").onclick = () => { play(false); year--; render(); };
    $("later").onclick = () => { play(false); year++; render(); };
    $("play").onclick = () => play(!timer);
    $("annual").onclick = () => singleYear(year);
    $("cumulative").onclick = () => { play(false); cumulative = true; render(); };
    layerControls.forEach(id => { $(id).onchange = updateBoundaries; });
    tour.forEach(stop => $("events").append(new Option(stop.name, Object.keys(stop.views)[0])));
    $("start-tour").disabled = false;
    $("start-tour").onclick = () => { if (!active) visit(0); };
    $("explore").onclick = exitTour;
    $("events").onchange = () => visit($("events").selectedIndex);
    $("prev-event").onclick = () => visit($("events").selectedIndex - 1);
    $("next-event").onclick = () => visit($("events").selectedIndex + 1);
    $("evidence").onchange = () => { drawEvent(); drawLabels(); };
  }

  async function init() {
    const [areas, events, pixels] = await Promise.all([
      load("florida.json").then(response => response.json()),
      load("events.json").then(response => response.json()),
      loadParkPixels(),
    ]);
    data = areas;
    if (pixels.length !== data.parks.ends.at(-1)) throw new Error("Incomplete park layer");
    parkPixels = pixels;
    selected = { name: both, loss: data.parks.loss };
    places.set(both, selected);
    for (const { properties } of data.features) {
      places.set(properties.name, properties);
      if (properties.kind !== "focus") sites.push(properties);
    }
    buildStories(events);
    year = data.first + selected.loss.indexOf(Math.max(...selected.loss));
    makeMap();
    controls();
    chart();
    render();
  }

  init().catch(error => {
    console.error(error);
    status("The map could not load. Check your connection and refresh.");
  });
})();
