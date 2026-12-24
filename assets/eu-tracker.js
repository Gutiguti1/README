(function () {
  var DATA_URL = new URL("../portfolio/eu-climate-tracker.json", document.currentScript.src).href;
  var FIRST = 5;
  var STEP = 10;

  var JURISDICTIONS = {
    EU: "European Union",
    DE: "Germany",
    FR: "France",
    NL: "Netherlands",
    ES: "Spain",
    IT: "Italy"
  };
  var TOPICS = {
    emissions: "Emissions & ETS",
    reporting: "Reporting & disclosure",
    finance: "Taxonomy & finance",
    energy: "Energy",
    deforestation: "Deforestation & biodiversity",
    circular: "Circular economy",
    "due-diligence": "Due diligence"
  };
  var STATUSES = { proposed: "Proposed", enacted: "Enacted", amended: "Amended" };

  var els = {
    date: document.getElementById("tracker-date"),
    meta: document.getElementById("tracker-meta"),
    stats: document.getElementById("tracker-stats"),
    form: document.getElementById("tracker-filters"),
    country: document.getElementById("f-country"),
    topic: document.getElementById("f-topic"),
    status: document.querySelector(".tracker-mode"),
    q: document.getElementById("f-q"),
    changed: document.getElementById("f-changed"),
    reset: document.getElementById("tracker-reset"),
    count: document.getElementById("tracker-count"),
    list: document.getElementById("tracker-list"),
    more: document.getElementById("tracker-more"),
    sources: document.getElementById("tracker-sources"),
    blocked: document.getElementById("tracker-blocked")
  };
  if (!els.list) return;

  var FF55 = "Fit for 55";
  var items = [];
  var shown = FIRST;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function formatDate(iso) {
    var parts = (iso || "").slice(0, 10).split("-");
    if (parts.length !== 3) return iso || "";
    var d = new Date(Date.UTC(+parts[0], +parts[1] - 1, +parts[2]));
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  }

  function fillSelect(select, labels, counts) {
    Object.keys(labels).forEach(function (key) {
      if (!counts[key]) return;
      var opt = el("option", "", labels[key] + " (" + counts[key] + ")");
      opt.value = key;
      select.appendChild(opt);
    });
  }

  function readParams() {
    var params = new URLSearchParams(window.location.search);
    function pick(select, value) {
      if (!value) return "";
      return Array.prototype.some.call(select.options, function (o) { return o.value === value; }) ? value : "";
    }
    els.country.value = pick(els.country, params.get("country"));
    els.topic.value = pick(els.topic, params.get("topic"));
    setStatus(params.get("status"));
    els.q.value = params.get("q") || "";
    els.changed.checked = params.get("changed") === "1";
  }

  function setStatus(value) {
    // RadioNodeList.value won't select the empty-valued "All statuses" option in Chrome.
    var key = Object.keys(STATUSES).includes(value) ? value : "";
    els.status.querySelector('input[value="' + key + '"]').checked = true;
  }

  function state() {
    return {
      country: els.country.value,
      topic: els.topic.value,
      status: els.form.elements.status.value,
      q: els.q.value.trim(),
      changed: els.changed.checked
    };
  }

  function writeParams(s) {
    var params = new URLSearchParams();
    if (s.country) params.set("country", s.country);
    if (s.topic) params.set("topic", s.topic);
    if (s.status) params.set("status", s.status);
    if (s.q) params.set("q", s.q);
    if (s.changed) params.set("changed", "1");
    var query = params.toString();
    var url = window.location.pathname + (query ? "?" + query : "");
    window.history.replaceState(null, "", url);
  }

  function haystack(item) {
    return [item.title, item.official_title, item.summary, item.source, (item.tags || []).join(" "),
      JURISDICTIONS[item.jurisdiction], TOPICS[item.topic]].join(" ").toLowerCase();
  }

  function matches(item, s) {
    if (s.country && item.jurisdiction !== s.country) return false;
    if (s.topic && item.topic !== s.topic) return false;
    if (s.status && item.status !== s.status) return false;
    if (s.changed && !item.change) return false;
    if (s.q) {
      var text = item._text || (item._text = haystack(item));
      var words = s.q.toLowerCase().split(/\s+/);
      for (var i = 0; i < words.length; i++) {
        if (text.indexOf(words[i]) === -1) return false;
      }
    }
    return true;
  }

  // Keep the same buttons across updates so changing a filter preserves keyboard focus.
  function addStat(key, label) {
    var button = el("button", "tracker-stat is-" + key);
    button.type = "button";
    button.appendChild(el("span", "", label));
    if (STATUSES[key]) button.appendChild(el("span", "tracker-meter"));
    button.appendChild(el("strong", "tracker-stat-value"));
    if (key === "changed") button.appendChild(el("span", "tracker-stat-note"));
    button.addEventListener("click", function () {
      if (key === "all") {
        setStatus("");
        els.changed.checked = false;
      } else if (key === "changed") {
        els.changed.checked = !els.changed.checked;
      } else {
        setStatus(els.form.elements.status.value === key ? "" : key);
      }
      update();
    });
    els.stats.appendChild(button);
  }

  function renderStats(s) {
    function setStat(key, value, active) {
      var button = els.stats.querySelector(".is-" + key);
      button.setAttribute("aria-pressed", String(active));
      button.querySelector(".tracker-stat-value").textContent = value.toLocaleString("en-US");
      return button;
    }
    var scope = { country: s.country, topic: s.topic, q: s.q };
    var all = items.filter(function (item) { return matches(item, scope); });
    var changed = all.filter(function (item) { return !!item.change; });
    var base = s.changed ? changed : all;
    setStat("all", all.length, !s.status && !s.changed);
    Object.keys(STATUSES).forEach(function (key) {
      var count = base.filter(function (item) { return item.status === key; }).length;
      var button = setStat(key, count, s.status === key);
      button.style.setProperty("--share", (base.length ? 100 * count / base.length : 0) + "%");
    });
    var fresh = changed.filter(function (item) { return item.change === "new"; }).length;
    setStat("changed", changed.length, s.changed).querySelector(".tracker-stat-note").textContent =
      fresh + " new · " + (changed.length - fresh) + " updated";
  }

  function renderItem(item) {
    var li = el("li", "tracker-item");
    var top = el("div", "tracker-item-top");
    if (item.change) {
      top.appendChild(el("span", "tracker-badge is-" + item.change, item.change === "new" ? "New" : "Updated"));
    }
    top.appendChild(el("span", "tracker-chip is-status is-" + item.status, STATUSES[item.status] || item.status));
    var j = el("span", "tracker-chip is-place", item.jurisdiction);
    j.title = JURISDICTIONS[item.jurisdiction] || item.jurisdiction;
    top.appendChild(j);
    top.appendChild(el("span", "tracker-chip", TOPICS[item.topic] || item.topic));
    (item.tags || []).forEach(function (tag) {
      if (tag === "Key regulation" || tag === FF55) top.appendChild(el("span", "tracker-chip is-tag", tag));
    });
    var time = el("time", "", formatDate(item.date));
    time.dateTime = item.date;
    top.appendChild(time);
    li.appendChild(top);

    var h = el("h4", "tracker-item-title");
    var a = el("a", "", item.title);
    a.href = item.source_url;
    a.rel = "noopener";
    a.target = "_blank";
    h.appendChild(a);
    li.appendChild(h);
    if (item.official_title && item.official_title !== item.title) {
      li.appendChild(el("p", "tracker-item-official", item.official_title));
    }
    if (item.summary) li.appendChild(el("p", "tracker-item-summary", item.summary));

    var foot = el("p", "tracker-item-foot");
    foot.appendChild(el("span", "", item.source));
    var link = el("a", "", "Original text");
    link.href = item.source_url;
    link.rel = "noopener";
    link.target = "_blank";
    link.setAttribute("aria-label", "Original text: " + item.title);
    foot.appendChild(link);
    if (item.procedure_url) {
      var proc = el("a", "", "Procedure " + (item.procedure || "file"));
      proc.href = item.procedure_url;
      proc.rel = "noopener";
      proc.target = "_blank";
      foot.appendChild(proc);
    }
    li.appendChild(foot);
    return li;
  }

  function renderCount(rows) {
    var visible = Math.min(shown, rows.length);
    els.count.textContent = rows.length ? "Showing " + visible + " of " + rows.length + " · Newest first" : "No matching policies";
    var left = rows.length - visible;
    els.more.hidden = left <= 0;
    els.more.textContent = "Show " + Math.min(STEP, left) + " more (" + left + " left)";
  }

  function renderList(s) {
    var rows = items.filter(function (item) { return matches(item, s); });
    els.list.parentElement.scrollTop = 0;
    els.list.replaceChildren();
    if (!rows.length) {
      els.list.appendChild(el("li", "tracker-empty", "Nothing matches these filters. Try clearing one."));
    }
    rows.slice(0, shown).forEach(function (item) { els.list.appendChild(renderItem(item)); });
    renderCount(rows);
  }

  function showMore() {
    var s = state();
    var rows = items.filter(function (item) { return matches(item, s); });
    var from = shown;
    shown += STEP;
    rows.slice(from, shown).forEach(function (item) { els.list.appendChild(renderItem(item)); });
    renderCount(rows);
    // Move focus to the first newly revealed policy so keyboard users continue from there.
    var first = els.list.children[from];
    var link = first && first.querySelector(".tracker-item-title a");
    if (link) link.focus();
  }

  function update() {
    shown = FIRST;
    var s = state();
    writeParams(s);
    renderStats(s);
    renderList(s);
  }

  function renderSources(data) {
    (data.sources || []).forEach(function (src) {
      var li = el("li", src.ok ? "is-ok" : "is-failed");
      var a = el("a", "", src.name);
      a.href = src.url;
      a.rel = "noopener";
      a.target = "_blank";
      li.appendChild(a);
      li.appendChild(el("span", "", src.ok ? " · " + src.count + " items this run" : " · unavailable on the last run"));
      els.sources.appendChild(li);
    });
    (data.blocked || []).forEach(function (src) {
      var li = el("li", "is-blocked");
      var a = el("a", "", src.name);
      a.href = src.url;
      a.rel = "noopener";
      a.target = "_blank";
      li.appendChild(a);
      li.appendChild(el("span", "", " · " + src.reason));
      els.blocked.appendChild(li);
    });
  }

  function init(data) {
    items = (data.items || []).filter(function (item) { return item && item.id && item.title; });
    var byPlace = {};
    var byTopic = {};
    items.forEach(function (item) {
      byPlace[item.jurisdiction] = (byPlace[item.jurisdiction] || 0) + 1;
      byTopic[item.topic] = (byTopic[item.topic] || 0) + 1;
    });
    fillSelect(els.country, JURISDICTIONS, byPlace);
    fillSelect(els.topic, TOPICS, byTopic);
    addStat("all", "Tracked items");
    Object.keys(STATUSES).forEach(function (key) { addStat(key, STATUSES[key]); });
    addStat("changed", "New or updated");
    var okSources = (data.sources || []).filter(function (src) { return src.ok; }).length;
    els.date.textContent = formatDate(data.generated_at);
    els.meta.textContent = okSources + " official sources · Refreshed daily";
    els.changed.nextElementSibling.textContent = "New & updated (" + (data.window_days || 14) + " days)";
    renderSources(data);
    readParams();
    bindFilters();
    update();
  }

  function bindFilters() {
    els.form.addEventListener("submit", function (event) { event.preventDefault(); });
    [els.country, els.topic, els.status, els.changed].forEach(function (input) {
      input.addEventListener("change", update);
    });
    var typing;
    els.q.addEventListener("input", function () {
      clearTimeout(typing);
      typing = setTimeout(update, 150);
    });
    els.reset.addEventListener("click", function () {
      els.form.reset();
      update();
    });
    els.more.addEventListener("click", showMore);
  }

  fetch(DATA_URL, { cache: "no-cache" })
    .then(function (res) {
      if (!res.ok) throw new Error(res.status);
      return res.json();
    })
    .then(init)
    .catch(function () {
      els.date.textContent = "Unavailable";
      els.count.textContent = "The tracker data could not be loaded. Please try again later.";
    });
})();
