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

  var ICONS = {
    all: '<path d="M4 3.5h8l4 4v9h-12z M12 3.5v4h4 M7 11h6 M7 14h4" />',
    key: '<path d="M10 2.8l2.1 4.4 4.8.6-3.5 3.3.9 4.8-4.3-2.4-4.3 2.4.9-4.8-3.5-3.3 4.8-.6z" />',
    proposed: '<path d="M4 15.5l1-3.6 8.2-8.2a1.8 1.8 0 0 1 2.6 2.6l-8.2 8.2z M11.8 5.2l2.6 2.6" />',
    enacted: '<path d="M10 2.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15z M6.6 10.2l2.3 2.3 4.6-4.8" />',
    amended: '<path d="M15.5 8a5.6 5.6 0 0 0-10.3-2 M4.5 3v3.2h3.2 M4.5 12a5.6 5.6 0 0 0 10.3 2 M15.5 17v-3.2h-3.2" />',
    changed: '<path d="M10 2.5v3 M10 14.5v3 M2.5 10h3 M14.5 10h3 M4.7 4.7l2.1 2.1 M13.2 13.2l2.1 2.1 M4.7 15.3l2.1-2.1 M13.2 6.8l2.1-2.1" />'
  };

  var els = {
    meta: document.getElementById("tracker-meta"),
    stats: document.getElementById("tracker-stats"),
    form: document.getElementById("tracker-filters"),
    country: document.getElementById("f-country"),
    topic: document.getElementById("f-topic"),
    status: document.getElementById("f-status"),
    q: document.getElementById("f-q"),
    changed: document.getElementById("f-changed"),
    reset: document.getElementById("tracker-reset"),
    count: document.getElementById("tracker-count"),
    list: document.getElementById("tracker-list"),
    more: document.getElementById("tracker-more"),
    save: document.getElementById("tracker-save"),
    sources: document.getElementById("tracker-sources"),
    blocked: document.getElementById("tracker-blocked")
  };
  if (!els.list) return;

  var FF55 = "Fit for 55";
  var items = [];
  var shown = FIRST;
  var keyOnly = false;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function icon(name) {
    var span = el("span", "tracker-icon is-" + name);
    span.setAttribute("aria-hidden", "true");
    span.innerHTML = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" ' +
      'stroke-linecap="round" stroke-linejoin="round">' + ICONS[name] + "</svg>";
    return span;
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
    els.status.value = pick(els.status, params.get("status"));
    els.q.value = params.get("q") || "";
    els.changed.checked = params.get("changed") === "1";
    keyOnly = params.get("key") === "1";
  }

  function state() {
    return {
      country: els.country.value,
      topic: els.topic.value,
      status: els.status.value,
      q: els.q.value.trim(),
      changed: els.changed.checked,
      key: keyOnly
    };
  }

  function writeParams(s) {
    var params = new URLSearchParams();
    if (s.country) params.set("country", s.country);
    if (s.topic) params.set("topic", s.topic);
    if (s.status) params.set("status", s.status);
    if (s.q) params.set("q", s.q);
    if (s.changed) params.set("changed", "1");
    if (s.key) params.set("key", "1");
    var query = params.toString();
    var url = window.location.pathname + (query ? "?" + query : "");
    window.history.replaceState(null, "", url);
    return window.location.origin + url;
  }

  function haystack(item) {
    return [item.title, item.official_title, item.summary, item.source, (item.tags || []).join(" "),
      JURISDICTIONS[item.jurisdiction], TOPICS[item.topic]].join(" ").toLowerCase();
  }

  function matches(item, s, ignoreStatus) {
    if (s.country && item.jurisdiction !== s.country) return false;
    if (s.topic && item.topic !== s.topic) return false;
    if (!ignoreStatus && s.status && item.status !== s.status) return false;
    if (s.changed && !item.change) return false;
    if (s.key && (item.tags || []).indexOf("Key regulation") === -1) return false;
    if (s.q) {
      var text = item._text || (item._text = haystack(item));
      var words = s.q.toLowerCase().split(/\s+/);
      for (var i = 0; i < words.length; i++) {
        if (text.indexOf(words[i]) === -1) return false;
      }
    }
    return true;
  }

  function renderStats(s) {
    var base = items.filter(function (item) { return matches(item, s, true); });
    var unscoped = items.filter(function (item) {
      return matches(item, { country: s.country, topic: s.topic, q: s.q }, true);
    });
    var count = function (fn) { return base.filter(fn).length; };
    var cards = [
      { key: "all", label: "Tracked items", value: unscoped.length },
      { key: "key", label: "Key regulations", value: unscoped.filter(function (i) { return (i.tags || []).indexOf("Key regulation") !== -1; }).length },
      { key: "proposed", label: "Proposed", value: count(function (i) { return i.status === "proposed"; }), status: "proposed" },
      { key: "enacted", label: "Enacted", value: count(function (i) { return i.status === "enacted"; }), status: "enacted" },
      { key: "amended", label: "Amended", value: count(function (i) { return i.status === "amended"; }), status: "amended" },
      {
        key: "changed", label: "New or updated", value: count(function (i) { return !!i.change; }), changed: true,
        note: count(function (i) { return i.change === "new"; }) + " new · " + count(function (i) { return i.change === "updated"; }) + " updated"
      }
    ];
    els.stats.replaceChildren();
    cards.forEach(function (card) {
      var button = el("button", "tracker-stat");
      button.type = "button";
      var active = card.key === "all" ? !s.status && !s.changed && !s.key
        : card.key === "key" ? s.key
        : card.changed ? s.changed
        : s.status === card.status;
      button.setAttribute("aria-pressed", active ? "true" : "false");
      button.appendChild(icon(card.key));
      var text = el("span", "tracker-stat-text");
      text.appendChild(el("span", "tracker-stat-value", card.value.toLocaleString("en-US")));
      text.appendChild(el("span", "tracker-stat-label", card.label));
      if (card.note) text.appendChild(el("span", "tracker-stat-note", card.note));
      button.appendChild(text);
      button.addEventListener("click", function () {
        if (card.key === "all") {
          els.status.value = "";
          els.changed.checked = false;
          keyOnly = false;
        } else if (card.key === "key") {
          keyOnly = !keyOnly;
        } else if (card.changed) {
          els.changed.checked = !els.changed.checked;
        } else {
          els.status.value = els.status.value === card.status ? "" : card.status;
        }
        update(true);
      });
      els.stats.appendChild(button);
    });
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
    li.appendChild(top);

    var h = el("h3", "tracker-item-title");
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
    var time = el("time", "", formatDate(item.date));
    time.dateTime = item.date;
    foot.appendChild(time);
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
    var text = "Showing " + visible + " of " + rows.length;
    if (rows.length !== items.length) text += " matching (" + items.length + " tracked)";
    els.count.textContent = rows.length ? text + ", newest first." : "";
    var left = rows.length - visible;
    els.more.hidden = left <= 0;
    els.more.textContent = "Show " + Math.min(STEP, left) + " more (" + left + " left)";
  }

  function renderList(s) {
    var rows = items.filter(function (item) { return matches(item, s, false); });
    els.list.replaceChildren();
    if (!rows.length) {
      els.list.appendChild(el("li", "tracker-empty", "Nothing matches these filters. Try clearing one."));
    }
    rows.slice(0, shown).forEach(function (item) { els.list.appendChild(renderItem(item)); });
    renderCount(rows);
  }

  function showMore() {
    var rows = items.filter(function (item) { return matches(item, state(), false); });
    var from = shown;
    shown += STEP;
    rows.slice(from, shown).forEach(function (item) { els.list.appendChild(renderItem(item)); });
    renderCount(rows);
    // Move focus to the first newly revealed policy so keyboard users continue from there.
    var first = els.list.children[from];
    var link = first && first.querySelector(".tracker-item-title a");
    if (link) link.focus();
  }

  function update(resetPage) {
    if (resetPage) shown = FIRST;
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
    var okSources = (data.sources || []).filter(function (src) { return src.ok; }).length;
    els.meta.textContent = "Updated " + formatDate(data.generated_at) + " from " + okSources +
      " official sources · refreshed daily · New and Updated cover the last " + (data.window_days || 14) + " days";
    renderSources(data);
    readParams();
    update(true);
  }

  els.form.addEventListener("submit", function (event) { event.preventDefault(); });
  [els.country, els.topic, els.status, els.changed].forEach(function (input) {
    input.addEventListener("change", function () { update(true); });
  });
  var typing;
  els.q.addEventListener("input", function () {
    clearTimeout(typing);
    typing = setTimeout(function () { update(true); }, 150);
  });
  els.reset.addEventListener("click", function () {
    els.country.value = "";
    els.topic.value = "";
    els.status.value = "";
    els.q.value = "";
    els.changed.checked = false;
    keyOnly = false;
    update(true);
  });
  els.more.addEventListener("click", showMore);
  els.save.addEventListener("click", function () {
    var url = writeParams(state());
    var label = els.save.querySelector("span");
    function done(text) {
      label.textContent = text;
      setTimeout(function () { label.textContent = "Save view"; }, 2200);
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(url).then(function () { done("Link copied"); }, function () { done("Copy the address bar"); });
    } else {
      done("Copy the address bar");
    }
  });

  fetch(DATA_URL, { cache: "no-cache" })
    .then(function (res) {
      if (!res.ok) throw new Error(res.status);
      return res.json();
    })
    .then(init)
    .catch(function () {
      els.meta.textContent = "The tracker data could not be loaded. Please try again later.";
    });
})();
