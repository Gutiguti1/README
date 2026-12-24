(function () {
  var DATA_URL = new URL("../portfolio/carbon-credits.json", document.currentScript.src).href;
  var FIRST = 8;
  var STEP = 20;
  var PARIS = 2016;

  var REGISTRIES = {
    VCS: { name: "Verra (VCS)", short: "Verra", url: "https://registry.verra.org/" },
    GOLD: { name: "Gold Standard", short: "Gold Std", url: "https://registry.goldstandard.org/" },
    CAR: { name: "Climate Action Reserve", short: "CAR", url: "https://thereserve2.apx.com/" },
    ACR: { name: "ACR", short: "ACR", url: "https://acrcarbon.org/" },
    ART: { name: "ART (TREES)", short: "ART", url: "https://www.artredd.org/" },
    ISO: { name: "Isometric", short: "Isometric", url: "https://registry.isometric.com/" }
  };
  var CREDIT_KIND = { R: "Reduction", I: "Impermanent removal", L: "Long-duration removal", M: "Mixed reduction and removal" };
  var TYPE_LABELS = {
    "Afforestation/Reforestation": "Afforestation / reforestation (ARR)",
    "Improved Forest Management": "Improved forest management (IFM)",
    "Landfill Methane": "Landfill gas",
    "Jurisdictional REDD+": "Jurisdictional REDD+ (JREDD)"
  };
  var CERT_LABELS = {
    ccp: "ICVCM CCP label",
    corsia: "CORSIA eligible",
    ccb: "CCB (Climate, Community & Biodiversity)",
    sdvista: "SD VISta",
    social: "Social Carbon",
    art6: "Article 6 authorization"
  };
  var GRID_RE = /ACM0002|AMS-I\.D|VMR0017|AM0026|AMS-I\.F/i;
  var LEGACY_REDD = /VM0006|VM0007|VM0009|VM0011|VM0015|VM0037/i;
  var MODERN_COOKSTOVE = /Metered|VM0050|CLEAR/i;
  var STATUS_WARN = /late to verify|inactive|withdrawn|on hold|rejected|terminat|suspend|cancel/i;
  var SOIL_TYPES = ["Sustainable Agriculture", "Sustainable Grassland Management", "Avoided Grassland Conversion", "Wetland Restoration"];

  // Rules are kept here, next to their explanations, so the page can publish them verbatim.
  var FLAGS = [
    {
      id: "legacy-redd", level: "caution", label: "Legacy REDD+ baseline",
      rule: "Project-level REDD+ using Verra's VM0006, VM0007, VM0009, VM0011, VM0015 or VM0037 without VM0048.",
      why: "Studies such as West et al. (Science, 2023) found these project-drawn baselines often overstated avoided deforestation; Verra replaced them with VM0048 in 2023, and ICVCM did not approve them.",
      test: function (p) { return p.type === "REDD+" && LEGACY_REDD.test(p.method) && !/VM0048/i.test(p.method); },
      text: function () {
        return "Avoided-deforestation credits under these older Verra methodologies rely on project-drawn counterfactual baselines, which independent studies (e.g. West et al., Science 2023) found often overstated the deforestation that would have happened. Verra replaced them with the consolidated VM0048 methodology in 2023, and the ICVCM did not approve the legacy methods for its Core Carbon Principles label.";
      }
    },
    {
      id: "hydro", level: "caution", label: "Hydropower additionality",
      rule: "Project type is hydropower.",
      why: "Many hydro plants are viable or policy-driven without carbon revenue, so credits may not be additional; large reservoirs can emit methane, and the EU only accepted large-hydro credits meeting World Commission on Dams guidelines.",
      test: function (p) { return p.type === "Hydropower"; },
      text: function () {
        return "Hydropower, and large dams in particular, has long-standing additionality concerns: many plants are financially viable or policy-driven without carbon revenue, and large reservoirs can emit methane and carry social impacts. The dataset doesn't record installed capacity, so this flag applies to all hydro projects; check the project documents for size and the World Commission on Dams safeguards.";
      }
    },
    {
      id: "grid-re", level: "caution", label: "Grid-connected renewables",
      rule: "Non-hydro renewable energy project using a grid-connected methodology (ACM0002, AMS-I.D, AMS-I.F, AM0026, VMR0017), or a centralized wind or solar project.",
      why: "Wind and solar are often profitable without carbon revenue, so credits may not be additional; Verra and Gold Standard stopped registering most new ones outside least developed countries, and ICVCM declined to approve these methodologies in 2024.",
      test: function (p) {
        return p.scope === "Renewable Energy" && p.type !== "Hydropower" &&
          (GRID_RE.test(p.method) || /^(Wind|Solar - Centralized)$/i.test(p.type));
      },
      text: function () {
        return "Wind and solar are now often the cheapest new power, so carbon revenue rarely decides whether a grid-connected plant gets built. In 2024 the ICVCM concluded that the main grid-connected renewable energy methodologies do not meet its additionality requirements, so these credits cannot carry the CCP label.";
      }
    },
    {
      id: "industrial-gas", level: "caution", label: "Industrial gas destruction",
      rule: "HFC-23 destruction or N₂O destruction in adipic acid production.",
      why: "HFC-23 credits created an incentive to produce more of the gas just to destroy it, and the EU banned these credits in 2013; adipic-acid N₂O credits raised similar over-production concerns.",
      test: function (p) { return p.type === "HFC23 Destruction" || p.type === "N2O Destruction in Adipic Acid Production"; },
      text: function () {
        return "HFC-23 and adipic-acid N₂O credits created perverse incentives under the CDM, where crediting could be worth more than the product, encouraging extra production of the waste gas. The EU barred these credits from its Emissions Trading System from 2013.";
      }
    },
    {
      id: "cookstove-method", level: "caution", label: "Cookstove over-crediting risk",
      rule: "Cookstove project not using a metered-usage methodology (Gold Standard Metered & Measured, VM0050 or CLEAR).",
      why: "A 2024 Nature Sustainability study by Gill-Wiehl, Kammen and Haya estimated older cookstove methodologies over-credit about ninefold, mainly through survey-based usage and inflated fuel-savings and non-renewable biomass assumptions.",
      test: function (p) { return p.type === "Cookstoves" && !MODERN_COOKSTOVE.test(p.method); },
      text: function () {
        return "Gill-Wiehl, Kammen and Haya (Nature Sustainability, 2024) estimated that cookstove projects under the main older methodologies were over-credited by roughly nine times on average, mostly through survey-based usage, default fuel-savings and fraction of non-renewable biomass (fNRB) assumptions. Newer metered approaches address several of these issues.";
      }
    },
    {
      id: "old-vintage", level: "caution", label: "Mostly pre-2016 vintages",
      rule: "At least half of issued credits have vintages before 2016.",
      why: "Pre-2016 credits often come from projects that no longer depend on carbon finance and predate the Paris Agreement; they are ineligible for CORSIA, and many buyers' policies exclude older vintages.",
      test: function (p) { return p.issued > 0 && p.preParis / p.issued >= 0.5; },
      text: function (p) {
        return pct(p.preParis / p.issued) + " of this project's issued credits are from vintages before 2016, before the Paris Agreement took effect. These vintages are ineligible for CORSIA (its pilot phase took 2016–2020 vintages and its first phase takes 2021–2026), and many buyers' policies cap vintage age. " +
          (p.preParisLeft > 0 ? fmt(p.preParisLeft) + " pre-2016 credits are still unretired." : "None of them remain unretired.");
      }
    },
    {
      id: "low-retirement", level: "caution", label: "Low retirement ratio",
      rule: "At least 10,000 credits issued, less than 25% retired, and a first vintage at least four years before the data cut-off.",
      why: "A large unretired stock can signal weak buyer demand or doubts about quality, though intermediaries holding inventory can cause it too, so it is a prompt to investigate rather than a verdict.",
      test: function (p, meta) { return p.issued >= 10000 && p.share < 0.25 && p.first && p.first <= meta.year - 4; },
      text: function (p) {
        return "Only " + pct(p.share) + " of the " + fmt(p.issued) + " credits issued have been retired or canceled. A large unretired stock can mean weak demand for the credits, but also intermediaries holding inventory or buyers that haven't retired yet, so treat it as a question rather than a verdict.";
      }
    },
    {
      id: "data-inconsistency", level: "caution", label: "Registry data inconsistency",
      rule: "The source records more credits retired than issued; the retirement share is shown capped at 100% in the table.",
      why: "Real retirements can never exceed issuance, so the mismatch points to a reporting or harmonization error, and either figure may be wrong until checked against the registry.",
      test: function (p) { return p.issued > 0 && p.retired > p.issued; },
      text: function (p) {
        return "The source records " + fmt(p.retired) + " credits retired or canceled against " + fmt(p.issued) + " issued (" + pct(p.retired / p.issued) + "). That can't happen for real credits, so it points to a reporting difference: cancellations or buffer and conversion transactions counted as retirements, issuance and retirement tables that disagree, or quantities attributed to the wrong vintage. The table caps this project's retirement share at 100%; check the registry before relying on either figure.";
      }
    },
    {
      id: "status", level: "caution", label: "Registry status warning",
      rule: "Registry status is late to verify, inactive, withdrawn, on hold, rejected or similar.",
      why: "Registries mark projects late to verify, on hold or withdrawn when monitoring lapses or problems arise, so issuance may stop and existing credits may come under review.",
      test: function (p) { return STATUS_WARN.test(p.status); },
      text: function (p) { return "The registry lists this project as “" + p.status + "”. Check the registry page for notices before relying on its credits."; }
    },
    {
      id: "reversal", level: "caution", label: "Reversal recorded",
      rule: "The registry records reversals, covered by the buffer pool or not.",
      why: "A recorded reversal means stored carbon was actually released, for example by fire or logging, so the project's permanence risk has already materialized at least once.",
      test: function (p) { return p.revBuffer + p.revOther > 0; },
      text: function (p) {
        return "Reversals of " + fmt(p.revBuffer + p.revOther) + " tCO₂e are recorded: " + fmt(p.revBuffer) + " compensated from the buffer pool and " + fmt(p.revOther) + " that had to be replaced from issued credits (usually intentional or avoidable losses).";
      }
    },
    {
      id: "reversal-risk", level: "context", label: "Reversal risk (buffer)",
      rule: "Forestry & land use, soil or wetland project, or credits classed as impermanent removals.",
      why: "Carbon in trees, soils and wetlands can be released by fire, drought or land-use change, and Badgley et al. (2022) found California's forest offset buffer pool undersized for wildfire risk.",
      test: function (p) { return p.scope === "Forestry & Land Use" || p.kind === "I" || SOIL_TYPES.indexOf(p.type) !== -1; },
      text: function (p) {
        var base = "Carbon stored in trees, soils and wetlands can be released by fire, drought, pests, logging or land-use change. Registries insure against this with a pooled buffer of non-tradable credits.";
        if (p.buffer > 0) {
          return base + " This project has deposited " + fmt(p.buffer) + " buffer credits, " + pct(p.buffer / (p.buffer + p.issued)) + " of its issued plus buffered total.";
        }
        return base + (p.issued > 0 ? " No buffer deposits are recorded for this project in the dataset." : "");
      }
    },
    {
      id: "ex-ante", level: "context", label: "Ex-ante credits issued",
      rule: "Gold Standard planned emission reductions (PERs) have been issued.",
      why: "Ex-ante credits are issued before the reductions happen, so they may never materialize; the ICVCM's Core Carbon Principles only cover verified, ex-post credits.",
      test: function (p) { return p.pers > 0; },
      text: function (p) {
        return fmt(p.pers) + " planned emission reductions (PERs) have been issued ahead of the removals they represent. They can't be retired against emissions until verified, and they are not counted in the issuance totals here.";
      }
    },
    {
      id: "compliance", level: "context", label: "Compliance-linked",
      rule: "Also listed under California's (ARB) or Washington's compliance offset program.",
      why: "Compliance surrenders by regulated emitters dominate these projects' retirements, so their retirement totals and timing reflect regulatory deadlines rather than voluntary market demand.",
      test: function (p) { return !!p.arb; },
      text: function (p) {
        return "This project is also part of a compliance program (" + p.arb + "). Its retirements include compliance surrenders by regulated emitters, so its retirement share says little about voluntary demand.";
      }
    },
    {
      id: "ccp", level: "label", label: "CCP label",
      rule: "Registry reports ICVCM Core Carbon Principles (CCP) labeled issuances.",
      why: "The label means the ICVCM, an independent governance body, judged the methodology to meet its integrity thresholds; it is a positive signal about the method, not a check of each project's performance.",
      test: function (p) { return p.certs.indexOf("ccp") !== -1; },
      text: function () {
        return "The registry reports CCP-labeled credits for this project, meaning the methodology was approved by the Integrity Council for the Voluntary Carbon Market. Labels attach to specific issuances, so not every credit from the project necessarily carries one.";
      }
    },
    {
      id: "corsia", level: "label", label: "CORSIA eligible",
      rule: "Registry reports CORSIA eligibility for some issuances.",
      why: "CORSIA eligibility means ICAO approved the program and vintage for airline offsetting, an external quality screen, though first-phase use also needs host-country authorization and corresponding adjustments.",
      test: function (p) { return p.certs.indexOf("corsia") !== -1; },
      text: function () {
        return "The registry reports CORSIA-eligible issuances, usable by airlines under ICAO's offsetting scheme for the phase noted on the registry. First-phase (2024–2026) eligibility also needs a host-country letter of authorization and corresponding adjustment.";
      }
    },
    {
      id: "cobenefit", level: "label", label: "Co-benefit label",
      rule: "Registry reports a CCB, SD VISta or Social Carbon label.",
      why: "These labels audit community and biodiversity safeguards, which help avoid harm to local people and ecosystems, but they don't verify the carbon accounting itself.",
      test: function (p) { return p.certs.some(function (c) { return c === "ccb" || c === "sdvista" || c === "social"; }); },
      text: function (p) {
        return "The registry reports " + p.certs.filter(function (c) { return c === "ccb" || c === "sdvista" || c === "social"; }).map(function (c) { return CERT_LABELS[c]; }).join(", ") + ". These certify community and biodiversity safeguards or benefits, not the carbon accounting.";
      }
    }
  ];
  var FLAG_BY_ID = {};
  FLAGS.forEach(function (f) { FLAG_BY_ID[f.id] = f; });
  var LEVEL_LABELS = { caution: "Caution", context: "Context", label: "Label" };

  var els = {
    through: document.getElementById("cx-through"),
    version: document.getElementById("cx-version"),
    scope: document.getElementById("cx-scope"),
    toggle: document.getElementById("cx-toggle"),
    advanced: document.getElementById("cx-advanced"),
    projectsTitle: document.getElementById("cx-projects-title"),
    stats: document.getElementById("cx-stats"),
    form: document.getElementById("cx-filters"),
    reg: document.getElementById("f-reg"),
    cat: document.getElementById("f-cat"),
    country: document.getElementById("f-country"),
    from: document.getElementById("f-from"),
    to: document.getElementById("f-to"),
    flag: document.getElementById("f-flag"),
    q: document.getElementById("f-q"),
    issuing: document.getElementById("f-issuing"),
    noarb: document.getElementById("f-noarb"),
    reset: document.getElementById("cx-reset"),
    retire: document.getElementById("cx-retire-chart"),
    retireNote: document.getElementById("cx-retire-note"),
    chartTitle: document.getElementById("cx-chart-title"),
    legend: document.getElementById("cx-legend"),
    typesTitle: document.getElementById("cx-types-title"),
    typesCap: document.getElementById("cx-types-cap"),
    modes: document.getElementById("cx-mode"),
    yearBox: document.getElementById("cx-year"),
    yearText: document.getElementById("cx-year-text"),
    yearClear: document.getElementById("cx-year-clear"),
    yearHint: document.getElementById("cx-year-hint"),
    yearHead: document.getElementById("cx-year-head"),
    partialNote: document.getElementById("cx-partial-note"),
    types: document.getElementById("cx-types"),
    count: document.getElementById("cx-count"),
    table: document.getElementById("cx-table"),
    rows: document.getElementById("cx-rows"),
    more: document.getElementById("cx-more"),
    rules: document.getElementById("cx-rules"),
    sources: document.getElementById("cx-sources"),
    dialog: document.getElementById("cx-detail"),
    dBody: document.getElementById("cx-d-body"),
    dClose: document.getElementById("cx-d-close")
  };
  if (!els.rows) return;

  var data = null;
  var meta = null;
  var projects = [];
  var byId = {};
  var years = [];
  var sortKey = "issued";
  var sortDir = -1;
  var shown = FIRST;
  var sortText = "";
  var current = [];
  var tableList = [];
  var selYear = 0;
  var lastTrigger = null;

  var compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
  var overview = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 2 });
  var whole = new Intl.NumberFormat("en");

  function fmt(n) { return whole.format(Math.round(n)); }
  function short(n) { return Math.abs(n) < 1000 ? fmt(n) : compact.format(n); }
  function pct(x) {
    if (!isFinite(x)) return "–";
    var v = x * 100;
    return (v > 0 && v < 1 ? v.toFixed(1) : Math.round(v)) + "%";
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function typeLabel(t) { return TYPE_LABELS[t] || t; }

  function registryLink(p) {
    if (p.link) return p.link;
    var pattern = meta.link_patterns[p.registry];
    if (!pattern) return REGISTRIES[p.registry] ? REGISTRIES[p.registry].url : "";
    var n = (p.id.match(/\d+/g) || [""]).join("").replace(/^0+/, "") || "0";
    return pattern.replace("{id}", encodeURIComponent(p.id)).replace("{n}", n);
  }

  function hydrate(row) {
    var p = {
      id: row[0], name: row[1] || row[0], registry: row[2],
      status: data.statuses[row[3]] || "",
      scope: data.scopes[row[4]] || "", type: data.types[row[5]] || "",
      kind: row[6], method: data.methodologies[row[7]] || "", methodVersion: row[8],
      country: data.countries[row[9]] || "", state: row[10],
      developer: data.developers[row[11]] || "", verifier: data.verifiers[row[12]] || "",
      issued: row[13], retired: row[14], buffer: row[15], revBuffer: row[16], revOther: row[17],
      pers: row[18], arb: row[19], poa: row[20], certs: row[21], link: row[22],
      first: row[23], vIssued: row[24], vRetired: row[25],
      ryStart: row[26].length ? row[26][0] : 0, ryValues: row[26].length ? row[26][1] : [],
      iyStart: row[27] && row[27].length ? row[27][0] : 0, iyValues: row[27] && row[27].length ? row[27][1] : []
    };
    p.last = p.vIssued.length ? p.first + p.vIssued.length - 1 : 0;
    p.share = p.issued > 0 ? Math.min(1, p.retired / p.issued) : NaN;
    p.rawShare = p.issued > 0 ? p.retired / p.issued : NaN;
    p.preParis = 0;
    p.preParisLeft = 0;
    for (var i = 0; i < p.vIssued.length; i++) {
      if (p.first + i < PARIS) {
        p.preParis += p.vIssued[i];
        p.preParisLeft += p.vIssued[i] - (p.vRetired[i] || 0);
      }
    }
    p.search = (p.id + " " + p.name + " " + p.developer + " " + p.method + " " + p.state).toLowerCase();
    return p;
  }

  function computeFlags(p) {
    p.flags = FLAGS.filter(function (f) { return f.test(p, meta); }).map(function (f) { return f.id; });
    p.cautions = p.flags.filter(function (id) { return FLAG_BY_ID[id].level === "caution"; }).length;
  }

  /* ---------- filters & URL state ---------- */

  function state() {
    return {
      reg: els.reg.value, cat: els.cat.value, country: els.country.value,
      from: els.from.value ? +els.from.value : 0, to: els.to.value ? +els.to.value : 0,
      flag: els.flag.value, q: els.q.value.trim().toLowerCase(),
      issuing: els.issuing.checked, noarb: els.noarb.checked
    };
  }

  function readParams() {
    var params = new URLSearchParams(window.location.search);
    function setSelect(select, value) {
      if (value && Array.prototype.some.call(select.options, function (o) { return o.value === value; })) select.value = value;
    }
    setSelect(els.reg, params.get("registry"));
    setSelect(els.cat, params.get("type"));
    setSelect(els.country, params.get("country"));
    setSelect(els.from, params.get("from"));
    setSelect(els.to, params.get("to"));
    setSelect(els.flag, params.get("flag"));
    els.q.value = params.get("q") || "";
    els.issuing.checked = params.get("issuing") === "1";
    els.noarb.checked = params.get("compliance") === "exclude";
    els.advanced.open = !!(els.flag.value || els.q.value || els.issuing.checked || els.noarb.checked);
    var chart = params.get("chart");
    if (Object.keys(MODES).includes(chart)) els.modes.querySelector('input[value="' + chart + '"]').checked = true;
    var sort = params.get("sort");
    var year = parseInt(params.get("year"), 10);
    if (year >= 1990 && year <= 2100) selYear = year;
    sortKey = defaultSort();
    if (sort && /^(name|registry|type|country|vintage|issued|retired|share|flags|yearvol)$/.test(sort)) sortKey = sort;
    if (params.get("dir") === "asc") sortDir = 1;
    else if (params.get("dir") === "desc") sortDir = -1;
    return params.get("project");
  }

  function writeParams(openId) {
    var s = state();
    var params = new URLSearchParams();
    if (s.reg) params.set("registry", s.reg);
    if (s.cat) params.set("type", s.cat);
    if (s.country) params.set("country", s.country);
    if (s.from) params.set("from", s.from);
    if (s.to) params.set("to", s.to);
    if (s.flag) params.set("flag", s.flag);
    if (els.q.value.trim()) params.set("q", els.q.value.trim());
    if (s.issuing) params.set("issuing", "1");
    if (s.noarb) params.set("compliance", "exclude");
    if (chartMode() !== "both") params.set("chart", chartMode());
    if (selYear) params.set("year", selYear);
    if (sortKey !== defaultSort() || sortDir !== -1) {
      params.set("sort", sortKey);
      params.set("dir", sortDir === 1 ? "asc" : "desc");
    }
    if (openId) params.set("project", openId);
    var query = params.toString();
    var url = window.location.pathname + (query ? "?" + query : "") + window.location.hash;
    window.history.replaceState(null, "", url);
  }

  function vintageTotals(p, from, to) {
    if (!from && !to) return { issued: p.issued, retired: p.retired };
    var issued = 0;
    var retired = 0;
    for (var i = 0; i < p.vIssued.length; i++) {
      var y = p.first + i;
      if ((from && y < from) || (to && y > to)) continue;
      issued += p.vIssued[i];
      retired += p.vRetired[i] || 0;
    }
    return { issued: issued, retired: retired };
  }

  function matches(p, s) {
    if (s.reg && p.registry !== s.reg) return false;
    if (s.cat) {
      var kind = s.cat.slice(0, 2);
      var val = s.cat.slice(2);
      if (kind === "s:" && p.scope !== val) return false;
      if (kind === "t:" && p.type !== val) return false;
    }
    if (s.country && p.country !== s.country) return false;
    if (s.flag === "none") {
      if (p.cautions) return false;
    } else if (s.flag && p.flags.indexOf(s.flag) === -1) return false;
    if (s.noarb && p.arb) return false;
    if (s.q && p.search.indexOf(s.q) === -1) return false;
    return true;
  }

  function filtered(s) {
    var ranged = !!(s.from || s.to);
    var out = [];
    projects.forEach(function (p) {
      if (!matches(p, s)) return;
      var t = vintageTotals(p, s.from, s.to);
      if ((ranged || s.issuing) && t.issued <= 0) return;
      p.vIss = t.issued;
      p.vRet = t.retired;
      p.vShare = t.issued > 0 ? Math.min(1, t.retired / t.issued) : NaN;
      out.push(p);
    });
    return out;
  }

  /* ---------- rendering ---------- */

  function stat(key, value, label, note) {
    var card = el("div", "cx-stat is-" + key);
    card.appendChild(el("span", "cx-stat-label", label));
    card.appendChild(el("strong", "cx-stat-value", value));
    if (note) card.appendChild(el("span", "cx-stat-note", note));
    return card;
  }

  function renderStats(list, s) {
    var issued = 0;
    var retired = 0;
    var issuing = 0;
    list.forEach(function (p) {
      issued += p.vIss;
      retired += p.vRet;
      if (p.vIss > 0) issuing++;
    });
    var range = (s.from || s.to) ? " in vintages " + (s.from || years[0]) + "–" + (s.to || years[years.length - 1]) : "";
    els.stats.textContent = "";
    els.stats.appendChild(stat("projects", fmt(list.length), list.length === 1 ? "project" : "projects", fmt(issuing) + " with issuances"));
    els.stats.appendChild(stat("issued", overview.format(issued), "Credits issued", "tCO₂e" + range));
    els.stats.appendChild(stat("retired", overview.format(retired), "Retired or canceled", overview.format(Math.max(0, issued - retired)) + " not yet retired"));
    var share = issued > 0 ? 100 * retired / issued : 0;
    var ratio = stat("share", issued > 0 ? share.toFixed(1) + "%" : "–", "Retirement share");
    ratio.style.setProperty("--share", Math.min(100, share) + "%");
    els.stats.appendChild(ratio);
    var active = Object.values(s).filter(Boolean).length;
    els.toggle.textContent = active ? "Filters (" + active + ")" : "Filters";
    var registry = REGISTRIES[s.reg];
    els.scope.textContent = (registry ? registry.name : s.reg || "All registries") + " · Credits (tCO₂e)";
  }

  function svgEl(tag, attrs) {
    var node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.keys(attrs || {}).forEach(function (k) { if (attrs[k] !== null) node.setAttribute(k, attrs[k]); });
    return node;
  }

  function niceMax(v) {
    if (v <= 0) return 1;
    var mag = Math.pow(10, Math.floor(Math.log10(v)));
    var steps = [1, 2, 2.5, 4, 5, 6, 8, 10];
    for (var i = 0; i < steps.length; i++) if (steps[i] * mag >= v) return steps[i] * mag;
    return 10 * mag;
  }

  // series: [{ year, a, b }] drawn as stacked bars, a (dark) at the bottom and b (light) on top.
  function barChart(container, series, opts) {
    container.textContent = "";
    if (!series.length) {
      container.appendChild(el("p", "cx-empty", opts.empty || "No issuances in this view."));
      return;
    }
    var W = Math.max(280, Math.round(container.clientWidth || opts.width || 640));
    var H = opts.height || 220;
    var m = { t: 10, r: 8, b: 24, l: 44 };
    var max = niceMax(Math.max.apply(null, series.map(function (d) { return d.a + d.b; })));
    var iw = W - m.l - m.r;
    var ih = H - m.t - m.b;
    var bw = iw / series.length;
    var svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, class: "cx-svg", role: "img", "aria-label": opts.label });
    if (series.some(function (d) { return d.partial; })) {
      var defs = svgEl("defs", {});
      var pat = svgEl("pattern", { id: "cx-hatch", width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" });
      pat.appendChild(svgEl("rect", { width: 6, height: 6, class: "cx-hatch-bg" }));
      pat.appendChild(svgEl("line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "cx-hatch-line" }));
      defs.appendChild(pat);
      svg.appendChild(defs);
    }
    for (var g = 0; g <= 4; g++) {
      var gy = m.t + ih - (ih * g) / 4;
      svg.appendChild(svgEl("line", { x1: m.l, x2: W - m.r, y1: gy, y2: gy, class: "cx-grid" }));
      var tl = svgEl("text", { x: m.l - 6, y: gy + 4, class: "cx-axis", "text-anchor": "end" });
      tl.textContent = short((max * g) / 4);
      svg.appendChild(tl);
    }
    var every = Math.max(1, [1, 2, 5, 10].filter(function (n) { return bw * n >= 34; })[0] || 10);
    series.forEach(function (d, i) {
      var x = m.l + i * bw + bw * 0.12;
      var w = Math.max(1, bw * 0.76);
      var ha = (d.a / max) * ih;
      var hb = (d.b / max) * ih;
      var group = svgEl("g", {});
      var title = svgEl("title", {});
      title.textContent = opts.tip(d);
      group.appendChild(title);
      group.appendChild(svgEl("rect", { x: x, y: m.t + ih - ha - hb, width: w, height: hb, class: "cx-bar-b" }));
      group.appendChild(svgEl("rect", { x: x, y: m.t + ih - ha, width: w, height: ha, class: d.partial ? "cx-bar-partial" : "cx-bar-a" }));
      svg.appendChild(group);
      var lastPartial = series[series.length - 1].partial;
      var crowdsPartial = lastPartial && !d.partial && series.length - 1 - i < every;
      if (((d.year % every === 0 || series.length <= 6) && !crowdsPartial) || (d.partial && i === series.length - 1)) {
        var t = svgEl("text", { x: x + w / 2, y: H - 7, class: "cx-axis", "text-anchor": "middle" });
        t.textContent = d.partial ? d.year + "*" : d.year;
        svg.appendChild(t);
      }
    });
    container.appendChild(svg);
  }

  var MODES = {
    retired: { title: "Credits retired per year", types: "Top project types by credits retired", kinds: ["retired"] },
    issued: { title: "Credits issued per year", types: "Top project types by credits issued", kinds: ["issued"] },
    both: { title: "Credits issued and retired per year", types: "Top project types by credits issued and retired", kinds: ["issued", "retired"] }
  };
  var KIND_LABELS = { issued: "Issued", retired: "Retired or canceled" };

  function yearVal(start, values, y) {
    var i = y - start;
    return i >= 0 && i < values.length ? Math.max(0, values[i]) : 0;
  }

  function defaultSort() { return selYear ? "yearvol" : "issued"; }

  function yearMeasure(mode) {
    return mode === "retired" ? "retired" : mode === "issued" ? "issued" : "activity";
  }

  function applyYear() {
    var mode = chartMode();
    if (!selYear) {
      tableList = current.slice();
      return;
    }
    tableList = current.filter(function (p) {
      p.yIss = yearVal(p.iyStart, p.iyValues, selYear);
      p.yRet = yearVal(p.ryStart, p.ryValues, selYear);
      p.yVol = mode === "retired" ? p.yRet : mode === "issued" ? p.yIss : p.yIss + p.yRet;
      return p.yVol > 0;
    });
  }

  function chartMode() {
    var checked = els.modes.querySelector("input:checked");
    return checked && MODES[checked.value] ? checked.value : "both";
  }

  function hatch(id, kind) {
    var pat = svgEl("pattern", { id: id, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" });
    pat.appendChild(svgEl("rect", { width: 6, height: 6, class: "cx-hatch-bg is-" + kind }));
    pat.appendChild(svgEl("line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "cx-hatch-line is-" + kind }));
    return pat;
  }

  // Each year has one hit target, even when the two measures are shown side by side.
  function annualChart(container, rows, kinds, opts) {
    container.textContent = "";
    if (!rows.length) {
      container.appendChild(el("p", "cx-empty", opts.empty));
      return;
    }
    var W = Math.max(280, Math.round(container.clientWidth || 640));
    var H = opts.height;
    var m = { t: 10, r: 16, b: 24, l: 42 };
    var max = niceMax(Math.max.apply(null, rows.map(function (d) {
      return Math.max.apply(null, kinds.map(function (k) { return d[k]; }));
    })));
    var iw = W - m.l - m.r;
    var ih = H - m.t - m.b;
    var bw = iw / rows.length;
    var svg = svgEl("svg", { viewBox: "0 0 " + W + " " + H, class: "cx-svg", role: "group", "aria-label": opts.label });
    var selectedVisible = rows.some(function (row) { return row.year === opts.selected; });
    if (rows.some(function (d) { return d.partial; })) {
      var defs = svgEl("defs", {});
      kinds.forEach(function (k) { defs.appendChild(hatch("cx-hatch-" + k, k)); });
      svg.appendChild(defs);
    }
    for (var g = 0; g <= 4; g++) {
      var gy = m.t + ih - (ih * g) / 4;
      svg.appendChild(svgEl("line", { x1: m.l, x2: W - m.r, y1: gy, y2: gy, class: "cx-grid" }));
      var tl = svgEl("text", { x: m.l - 6, y: gy + 4, class: "cx-axis", "text-anchor": "end" });
      tl.textContent = short((max * g) / 4);
      svg.appendChild(tl);
    }
    var every = Math.max(1, [1, 2, 5, 10].filter(function (n) { return bw * n >= 34; })[0] || 10);
    var lastPartial = rows[rows.length - 1].partial;
    rows.forEach(function (d, i) {
      var x0 = m.l + i * bw + bw * 0.12;
      var span = Math.max(1, bw * 0.76);
      var gap = Math.min(2, span * 0.1);
      var barWidth = (span - gap * (kinds.length - 1)) / kinds.length;
      var sel = opts.selected === d.year;
      var group = svgEl("g", {
        class: "cx-year" + (sel ? " is-sel" : selectedVisible ? " is-dim" : ""),
        role: "button",
        tabindex: (selectedVisible ? sel : i === rows.length - 1) ? "0" : "-1",
        "aria-pressed": sel ? "true" : "false",
        "aria-label": opts.tip(d) + ". " + (sel ? "Selected; press to clear the year filter." : "Press to filter by " + d.year + "."),
        "data-year": d.year
      });
      var title = svgEl("title", {});
      title.textContent = opts.tip(d) + (sel ? " · click to clear" : " · click to filter by this year");
      group.appendChild(title);
      group.appendChild(svgEl("rect", { x: m.l + i * bw, y: m.t, width: bw, height: ih + 2, class: "cx-hit" }));
      kinds.forEach(function (k, j) {
        var h = (d[k] / max) * ih;
        group.appendChild(svgEl("rect", {
          x: x0 + j * (barWidth + gap), y: m.t + ih - h, width: barWidth, height: h,
          class: "cx-bar-" + k + (d.partial ? " is-partial" : "")
        }));
      });
      svg.appendChild(group);
      var crowdsPartial = lastPartial && !d.partial && rows.length - 1 - i < every;
      if (((d.year % every === 0 || rows.length <= 6) && !crowdsPartial) || (d.partial && i === rows.length - 1)) {
        var t = svgEl("text", { x: x0 + span / 2, y: H - 7, class: "cx-axis", "text-anchor": "middle" });
        t.textContent = d.partial ? d.year + "*" : d.year;
        svg.appendChild(t);
      }
    });
    svg.addEventListener("click", function (e) {
      var g = e.target.closest(".cx-year");
      if (g) opts.onSelect(+g.getAttribute("data-year"));
    });
    svg.addEventListener("keydown", function (e) {
      var g = e.target.closest(".cx-year");
      if (!g) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        opts.onSelect(+g.getAttribute("data-year"));
        return;
      }
      var all = Array.prototype.slice.call(svg.querySelectorAll(".cx-year"));
      var idx = all.indexOf(g);
      var next = e.key === "ArrowRight" ? idx + 1 : e.key === "ArrowLeft" ? idx - 1 : e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : -2;
      if (next === -2) return;
      e.preventDefault();
      next = Math.max(0, Math.min(all.length - 1, next));
      all.forEach(function (n) { n.setAttribute("tabindex", "-1"); });
      all[next].setAttribute("tabindex", "0");
      all[next].focus();
    });
    container.appendChild(svg);
  }

  function selectYear(y) {
    var prevDefault = defaultSort();
    selYear = selYear === y ? 0 : y;
    if (sortKey === prevDefault || sortKey === "yearvol") {
      sortKey = defaultSort();
      sortDir = -1;
    }
    update(true);
    var g = els.retire.querySelector('.cx-year[data-year="' + y + '"]');
    if (g) g.focus();
  }

  function addByYear(target, start, values) {
    for (var i = 0; i < values.length; i++) {
      if (values[i] > 0) target[start + i] = (target[start + i] || 0) + values[i];
    }
  }

  function renderAnnualChart(list, s) {
    var mode = chartMode();
    var cfg = MODES[mode];
    var issued = {};
    var retired = {};
    list.forEach(function (p) {
      addByYear(issued, p.iyStart, p.iyValues);
      addByYear(retired, p.ryStart, p.ryValues);
    });
    var ys = [];
    cfg.kinds.forEach(function (k) { ys = ys.concat(Object.keys(k === "issued" ? issued : retired).map(Number)); });
    var rows = [];
    if (ys.length) {
      var hi = Math.max.apply(null, ys);
      for (var y = Math.min.apply(null, ys); y <= hi; y++) {
        rows.push({ year: y, issued: issued[y] || 0, retired: retired[y] || 0, partial: y === meta.year && !meta.fullYear });
      }
    }
    els.chartTitle.textContent = cfg.title;
    els.legend.textContent = "";
    function legendItem(kind, text) {
      var item = el("span");
      item.appendChild(el("i", "is-" + kind));
      item.appendChild(document.createTextNode(text));
      els.legend.appendChild(item);
    }
    cfg.kinds.forEach(function (k) { legendItem(k, KIND_LABELS[k]); });
    if (rows.some(function (row) { return row.partial; })) legendItem("partial", "Partial year");
    var words = mode === "both" ? "issuance and retirement years" : mode === "issued" ? "issuance years" : "retirement years";
    els.retireNote.textContent = (s.from || s.to)
      ? "Berkeley records " + words + " per project, not per vintage, so with a vintage filter this shows every " + (mode === "retired" ? "retirement" : mode === "issued" ? "issuance" : "issuance and retirement") + " by the matching projects."
      : "";
    els.retireNote.hidden = !(s.from || s.to);
    var totals = cfg.kinds.map(function (k) {
      return short(rows.reduce(function (sum, d) { return sum + d[k]; }, 0)) + " " + (k === "issued" ? "issued" : "retired or canceled");
    }).join(" and ");
    renderYearReadout(rows, mode);
    annualChart(els.retire, rows, cfg.kinds, {
      height: Math.max(180, Math.round(els.retire.clientHeight || 270)),
      selected: selYear,
      onSelect: selectYear,
      empty: "No credits " + cfg.kinds.join(" or ") + " in this view.",
      label: "Bar chart: " + cfg.title.toLowerCase() + ". " +
        (rows.length ? totals + " from " + rows[0].year + " to " + rows[rows.length - 1].year +
          (rows[rows.length - 1].partial ? "; " + meta.year + " is partial, through " + meta.through + "." : ".") : ""),
      tip: function (d) {
        var parts = cfg.kinds.map(function (k) { return fmt(d[k]) + (k === "issued" ? " issued" : " retired or canceled"); });
        return d.year + ": " + parts.join(", ") + (d.partial ? " (partial year, through " + meta.through + ")" : "");
      }
    });
  }

  function renderYearReadout(rows, mode) {
    els.yearHint.hidden = !!selYear;
    els.yearBox.hidden = !selYear;
    if (!selYear) return;
    var d = rows.filter(function (row) { return row.year === selYear; })[0] || { issued: 0, retired: 0 };
    var parts = mode === "retired" ? [short(d.retired) + " retired or canceled"]
      : mode === "issued" ? [short(d.issued) + " issued"]
      : [short(d.issued) + " issued", short(d.retired) + " retired or canceled"];
    els.yearText.textContent = selYear + (d.partial ? " (through " + meta.through.replace(/, \d{4}$/, "") + ")" : "") + ": " +
      parts.join(" · ") + " · " + fmt(tableList.length) + (tableList.length === 1 ? " project" : " projects");
  }

  function renderTypes(list, s) {
    var mode = chartMode();
    var kinds = MODES[mode].kinds;
    var key = kinds[0]; // In Both, rank by issuance and show retirements alongside it.
    var gi = selYear ? function (p) { return p.yIss; } : function (p) { return p.vIss; };
    var gr = selYear ? function (p) { return p.yRet; } : function (p) { return p.vRet; };
    var agg = {};
    list.forEach(function (p) {
      if (!selYear && !p.vIss) return;
      var a = agg[p.type] || (agg[p.type] = { type: p.type, issued: 0, retired: 0, n: 0 });
      a.issued += gi(p);
      a.retired += gr(p);
      a.n++;
    });
    var all = Object.keys(agg).map(function (k) { return agg[k]; });
    var total = all.reduce(function (t, r) { return t + r[key]; }, 0);
    var rows = all.filter(function (r) { return r[key] > 0 || (mode === "both" && r.retired > 0); })
      .sort(function (a, b) { return b[key] - a[key] || b.retired - a.retired; }).slice(0, 8);
    var inYear = selYear ? " in " + selYear : "";
    els.typesTitle.textContent = MODES[mode].types + inYear;
    els.typesCap.textContent = "Select a type to filter";
    if (mode === "both") {
      els.typesCap.appendChild(document.createTextNode(" · Ranked by credits issued "));
      var lg = el("span", "cx-legend");
      lg.appendChild(el("i", "is-issued"));
      lg.appendChild(document.createTextNode("Issued "));
      lg.appendChild(el("i", "is-retired"));
      lg.appendChild(document.createTextNode("Retired"));
      els.typesCap.appendChild(lg);
    }
    els.types.textContent = "";
    if (!rows.length) {
      els.types.appendChild(el("li", "cx-empty", "No credits " + kinds.join(" or ") + " in this view."));
      return;
    }
    // Use one scale for both bars; retirements can exceed issuances in a given year.
    var peak = Math.max.apply(null, rows.map(function (r) {
      return mode === "both" ? Math.max(r.issued, r.retired) : r[key];
    }));
    rows.forEach(function (r) {
      var li = el("li");
      var b = el("button", "cx-type is-" + mode);
      b.type = "button";
      var active = s.cat === "t:" + r.type;
      var share = total ? pct(r[key] / total) : "–";
      b.setAttribute("aria-pressed", active ? "true" : "false");
      b.setAttribute("aria-label", typeLabel(r.type) + inYear + ": " +
        (mode === "both" ? fmt(r.issued) + " credits issued (" + share + " of all issued), " + fmt(r.retired) + " retired"
          : fmt(r[key]) + " credits " + mode + ", " + share + " of all credits " + mode) +
        ", " + r.n + " projects. " + (active ? "Remove type filter." : "Filter to this type."));
      b.appendChild(el("span", "cx-type-name", typeLabel(r.type)));
      kinds.forEach(function (kind) {
        var bar = el("span", "cx-type-bar");
        var fill = el("span", "cx-type-fill is-" + kind);
        fill.style.width = 100 * r[kind] / peak + "%";
        bar.appendChild(fill);
        b.appendChild(bar);
        var value = short(r[kind]) + (mode === "both" ? "" : " · " + share);
        b.appendChild(el("span", "cx-type-val is-" + kind, value));
      });
      b.addEventListener("click", function () {
        els.cat.value = active ? "" : "t:" + r.type;
        update(true);
        var first = els.types.querySelector("button");
        if (first) first.focus({ preventScroll: true });
      });
      li.appendChild(b);
      els.types.appendChild(li);
    });
  }

  function sortValue(p, key) {
    switch (key) {
      case "name": return p.name.toLowerCase();
      case "registry": return p.registry;
      case "type": return typeLabel(p.type).toLowerCase();
      case "country": return p.country.toLowerCase();
      case "vintage": return p.first || 9999;
      case "issued": return p.vIss;
      case "retired": return p.vRet;
      case "share": return isNaN(p.vShare) ? -1 : p.vShare;
      case "flags": return p.cautions * 100 + p.flags.length;
      case "yearvol": return p.yVol || 0;
    }
    return 0;
  }

  function sortList(list) {
    var key = sortKey;
    var dir = sortDir;
    list.sort(function (a, b) {
      var va = sortValue(a, key);
      var vb = sortValue(b, key);
      if (va < vb) return -dir;
      if (va > vb) return dir;
      return b.vIss - a.vIss;
    });
    Array.prototype.forEach.call(els.table.querySelectorAll("th[data-key]"), function (th) {
      th.setAttribute("aria-sort", th.dataset.key === key ? (dir === 1 ? "ascending" : "descending") : "none");
    });
  }

  function flagDots(p) {
    var wrap = el("span", "cx-dots");
    var counts = { caution: 0, context: 0, label: 0 };
    p.flags.forEach(function (id) { counts[FLAG_BY_ID[id].level]++; });
    var spoken = [];
    ["caution", "context", "label"].forEach(function (lvl) {
      if (!counts[lvl]) return;
      var d = el("span", "cx-dot is-" + lvl, String(counts[lvl]));
      d.setAttribute("aria-hidden", "true");
      d.title = counts[lvl] + " " + LEVEL_LABELS[lvl].toLowerCase() + " flag" + (counts[lvl] > 1 ? "s" : "");
      wrap.appendChild(d);
      spoken.push(d.title);
    });
    wrap.appendChild(el("span", "sr-only", spoken.length ? spoken.join(", ") : "No flags"));
    return wrap;
  }

  function renderRows() {
    els.rows.textContent = "";
    var frag = document.createDocumentFragment();
    tableList.slice(0, shown).forEach(function (p) {
      var tr = el("tr");
      var tdName = el("td", "cx-name");
      var btn = el("button", "cx-open", p.name);
      btn.type = "button";
      btn.dataset.id = p.id;
      tdName.appendChild(btn);
      var sub = el("span", "cx-sub", p.id + " · " + (REGISTRIES[p.registry] ? REGISTRIES[p.registry].short : p.registry));
      tdName.appendChild(sub);
      var subSm = el("span", "cx-sub cx-show-sm", typeLabel(p.type) + " · " + p.country);
      tdName.appendChild(subSm);
      tr.appendChild(tdName);
      tr.appendChild(el("td", "cx-hide-sm", REGISTRIES[p.registry] ? REGISTRIES[p.registry].short : p.registry));
      tr.appendChild(el("td", "cx-hide-sm", typeLabel(p.type)));
      tr.appendChild(el("td", "cx-hide-sm", p.country));
      tr.appendChild(el("td", "cx-hide-md", p.first ? (p.first === p.last ? String(p.first) : p.first + "–" + p.last) : "–"));
      var tdIss = el("td", "is-num");
      if (p.vIss) {
        tdIss.appendChild(el("span", "cx-hide-sm", fmt(p.vIss)));
        tdIss.appendChild(el("span", "cx-show-sm", short(p.vIss)));
      } else {
        tdIss.textContent = "–";
      }
      tr.appendChild(tdIss);
      tr.appendChild(el("td", "is-num cx-hide-sm", p.vIss ? fmt(p.vRet) : "–"));
      tr.appendChild(el("td", "is-num cx-share", isNaN(p.vShare) ? "–" : pct(p.vShare)));
      var tdYear = el("td", "is-num cx-yearcol");
      if (selYear) {
        tdYear.appendChild(el("span", "cx-hide-sm", fmt(p.yVol)));
        tdYear.appendChild(el("span", "cx-show-sm", short(p.yVol)));
      }
      tr.appendChild(tdYear);
      var tdFlags = el("td");
      tdFlags.appendChild(flagDots(p));
      tr.appendChild(tdFlags);
      frag.appendChild(tr);
    });
    els.rows.appendChild(frag);
    if (!tableList.length) {
      var empty = el("tr");
      var td = el("td", "cx-empty", "No projects match these filters.");
      td.colSpan = 10;
      empty.appendChild(td);
      els.rows.appendChild(empty);
    }
    var visible = Math.min(shown, tableList.length);
    els.count.textContent = (tableList.length ? "Showing " + fmt(visible) + " of " + fmt(tableList.length) : "0") +
      (tableList.length === 1 ? " project" : " projects") + sortText;
    els.more.hidden = tableList.length <= shown;
    els.more.textContent = "Show " + Math.min(STEP, tableList.length - shown) + " more";
  }

  function update(resetPage) {
    var s = state();
    if (s.from && s.to && s.from > s.to) {
      var tmp = els.from.value;
      els.from.value = els.to.value;
      els.to.value = tmp;
      s = state();
    }
    if (resetPage) shown = FIRST;
    current = filtered(s);
    applyYear();
    var measure = yearMeasure(chartMode());
    els.table.classList.toggle("has-year", !!selYear);
    els.yearHead.textContent = selYear ? selYear + " " + measure : "Year";
    if (!selYear && sortKey === "yearvol") sortKey = "issued";
    els.projectsTitle.textContent = sortKey === "issued" && sortDir === -1
      ? "Largest projects by credits issued" : "Carbon credit projects";
    sortList(tableList);
    renderStats(current, s);
    renderAnnualChart(current, s);
    renderTypes(selYear ? tableList : current, s);
    sortText = ((s.from || s.to) ? " with credits in the selected vintages" : "") +
      (selYear ? " with " + (measure === "activity" ? "issuances or retirements" : measure === "issued" ? "issuances" : "retirements") + " in " + selYear : "") + ", sorted by " +
      els.table.querySelector('th[data-key="' + sortKey + '"] button').textContent.replace(/\u00a0/g, " ").toLowerCase() +
      (sortDir === 1 ? " (ascending)" : " (descending)") + ".";
    renderRows();
    writeParams(els.dialog.open ? els.dialog.dataset.id : "");
  }

  /* ---------- project detail ---------- */

  function dlRow(dl, term, value, href) {
    if (!value && value !== 0) return;
    dl.appendChild(el("dt", null, term));
    var dd = el("dd");
    if (href) {
      var a = el("a", null, value);
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener";
      dd.appendChild(a);
    } else {
      dd.textContent = value;
    }
    dl.appendChild(dd);
  }

  function openDetail(id, trigger) {
    var p = byId[id];
    if (!p) return;
    lastTrigger = trigger || null;
    var body = els.dBody;
    body.textContent = "";
    els.dialog.dataset.id = p.id;
    if (!els.dialog.open) {
      if (typeof els.dialog.showModal === "function") els.dialog.showModal();
      else els.dialog.setAttribute("open", "");
    }

    var chips = el("p", "cx-chips");
    chips.appendChild(el("span", "cx-chip is-reg", REGISTRIES[p.registry] ? REGISTRIES[p.registry].name : p.registry));
    chips.appendChild(el("span", "cx-chip", p.id));
    if (p.status) chips.appendChild(el("span", "cx-chip" + (STATUS_WARN.test(p.status) ? " is-warn" : ""), p.status));
    body.appendChild(chips);
    var h = el("h2", "cx-d-title", p.name);
    h.id = "cx-d-title";
    body.appendChild(h);
    var loc = [p.state, p.country].filter(Boolean).join(", ");
    body.appendChild(el("p", "cx-d-sub", typeLabel(p.type) + " · " + loc));

    var link = registryLink(p);
    if (link) {
      var a = el("a", "button cx-d-link", "Open on the " + (REGISTRIES[p.registry] ? REGISTRIES[p.registry].short : "") + " registry");
      a.href = link;
      a.target = "_blank";
      a.rel = "noopener";
      body.appendChild(a);
      if (p.registry === "ACR" || p.registry === "ART") {
        body.appendChild(el("p", "cx-d-hint", "This registry has no stable per-project link; search for " + p.id + " on its project list."));
      }
    }

    var nums = el("div", "cx-d-nums");
    [["Issued", fmt(p.issued)], ["Retired or canceled", fmt(p.retired)], ["Not yet retired", fmt(Math.max(0, p.issued - p.retired))], [p.rawShare > 1 ? "Retirement share (raw; table shows 100%)" : "Retirement share", pct(p.rawShare)]]
      .forEach(function (pair) {
        var d = el("div", "cx-d-num");
        d.appendChild(el("span", "cx-d-num-v", pair[1]));
        d.appendChild(el("span", "cx-d-num-l", pair[0]));
        nums.appendChild(d);
      });
    body.appendChild(nums);

    if (p.vIssued.length) {
      var f1 = el("figure", "cx-chart cx-d-chart");
      var c1 = el("figcaption");
      c1.appendChild(el("span", "cx-chart-title", "Issued vs retired, by vintage"));
      var lg = el("span", "cx-legend");
      lg.innerHTML = '<i class="is-retired"></i>Retired <i class="is-remaining"></i>Not yet retired';
      c1.appendChild(lg);
      f1.appendChild(c1);
      var box1 = el("div");
      f1.appendChild(box1);
      body.appendChild(f1);
      var s1 = p.vIssued.map(function (v, i) {
        var r = Math.min(p.vRetired[i] || 0, v);
        return { year: p.first + i, a: r, b: Math.max(0, v - r) };
      });
      barChart(box1, s1, {
        height: 180,
        label: "Credits issued per vintage for " + p.name + ", split into retired and not yet retired.",
        tip: function (d) { return d.year + " vintage: " + fmt(d.a + d.b) + " issued, " + fmt(d.a) + " retired"; }
      });
    }
    if (p.ryValues.length) {
      var f2 = el("figure", "cx-chart cx-d-chart");
      var c2 = el("figcaption");
      c2.appendChild(el("span", "cx-chart-title", "Retirements and cancellations, by year they happened"));
      f2.appendChild(c2);
      var box2 = el("div");
      f2.appendChild(box2);
      body.appendChild(f2);
      var s2 = p.ryValues.map(function (v, i) { return { year: p.ryStart + i, a: Math.max(0, v), b: 0 }; });
      barChart(box2, s2, {
        height: 160,
        label: "Credits retired or canceled per calendar year for " + p.name + ".",
        tip: function (d) { return d.year + ": " + fmt(d.a) + " retired or canceled"; }
      });
    }

    var flagsHead = el("h3", "cx-d-h", "Quality flags");
    body.appendChild(flagsHead);
    if (p.flags.length) {
      var ul = el("ul", "cx-d-flags");
      ["caution", "context", "label"].forEach(function (lvl) {
        p.flags.forEach(function (id) {
          var f = FLAG_BY_ID[id];
          if (f.level !== lvl) return;
          var li = el("li", "cx-d-flag is-" + lvl);
          var t = el("p", "cx-d-flag-t");
          t.appendChild(el("span", "cx-badge is-" + lvl, LEVEL_LABELS[lvl]));
          t.appendChild(document.createTextNode(" " + f.label));
          li.appendChild(t);
          li.appendChild(el("p", "cx-d-flag-x", f.text(p)));
          ul.appendChild(li);
        });
      });
      body.appendChild(ul);
    } else {
      body.appendChild(el("p", "cx-d-hint", "No rule-based flags apply. That is not an endorsement: the dataset can't speak to baselines, leakage, monitoring or safeguards."));
    }
    body.appendChild(el("p", "cx-d-hint", "Flags are heuristics from registry fields, not ratings."));

    body.appendChild(el("h3", "cx-d-h", "Project facts"));
    var dl = el("dl", "cx-d-facts");
    dlRow(dl, "Methodology", (p.method || "Not recorded") + (p.methodVersion ? " (" + p.methodVersion + ")" : ""));
    dlRow(dl, "Category", p.scope + " › " + typeLabel(p.type));
    dlRow(dl, "Credit type", CREDIT_KIND[p.kind] || p.kind);
    dlRow(dl, "Vintages", p.first ? (p.first === p.last ? String(p.first) : p.first + "–" + p.last) : "No issuances yet");
    dlRow(dl, "Developer", p.developer);
    dlRow(dl, "Verifier", p.verifier);
    dlRow(dl, "Program structure", p.poa);
    dlRow(dl, "Labels", p.certs.map(function (c) { return CERT_LABELS[c] || c; }).join(", "));
    dlRow(dl, "Buffer pool deposits", p.buffer ? fmt(p.buffer) : "");
    dlRow(dl, "Reversals", (p.revBuffer + p.revOther) ? fmt(p.revBuffer + p.revOther) : "");
    dlRow(dl, "Ex-ante PERs issued", p.pers ? fmt(p.pers) : "");
    dlRow(dl, "Compliance program", p.arb);
    body.appendChild(dl);
    body.appendChild(el("p", "cx-d-hint", "Source: Berkeley Carbon Trading Project VROD " + meta.version + ", data through " + meta.through + "."));

    els.dialog.scrollTop = 0;
    els.dClose.focus();
    writeParams(p.id);
  }

  function closeDetail() {
    if (els.dialog.open) {
      if (typeof els.dialog.close === "function") els.dialog.close();
      else els.dialog.removeAttribute("open");
    }
  }

  /* ---------- setup ---------- */

  function fillOptions() {
    var regCounts = {};
    var countryCounts = {};
    var scopeTypes = {};
    var flagCounts = {};
    projects.forEach(function (p) {
      regCounts[p.registry] = (regCounts[p.registry] || 0) + 1;
      countryCounts[p.country] = (countryCounts[p.country] || 0) + 1;
      var st = scopeTypes[p.scope] || (scopeTypes[p.scope] = {});
      st[p.type] = (st[p.type] || 0) + 1;
      p.flags.forEach(function (f) { flagCounts[f] = (flagCounts[f] || 0) + 1; });
    });
    Object.keys(regCounts).sort(function (a, b) { return regCounts[b] - regCounts[a]; }).forEach(function (r) {
      els.reg.appendChild(new Option((REGISTRIES[r] ? REGISTRIES[r].name : r) + " (" + fmt(regCounts[r]) + ")", r));
    });
    Object.keys(scopeTypes).sort().forEach(function (scope) {
      var group = document.createElement("optgroup");
      group.label = scope;
      var total = 0;
      Object.keys(scopeTypes[scope]).forEach(function (t) { total += scopeTypes[scope][t]; });
      group.appendChild(new Option("All " + scope + " (" + fmt(total) + ")", "s:" + scope));
      Object.keys(scopeTypes[scope]).sort(function (a, b) { return typeLabel(a).localeCompare(typeLabel(b)); }).forEach(function (t) {
        group.appendChild(new Option(typeLabel(t) + " (" + fmt(scopeTypes[scope][t]) + ")", "t:" + t));
      });
      els.cat.appendChild(group);
    });
    Object.keys(countryCounts).sort(function (a, b) { return a.localeCompare(b); }).forEach(function (c) {
      els.country.appendChild(new Option(c + " (" + fmt(countryCounts[c]) + ")", c));
    });
    years.forEach(function (y) {
      els.from.appendChild(new Option(String(y), String(y)));
      els.to.appendChild(new Option(String(y), String(y)));
    });
    ["caution", "context", "label"].forEach(function (lvl) {
      var group = document.createElement("optgroup");
      group.label = LEVEL_LABELS[lvl] + " flags";
      FLAGS.forEach(function (f) {
        if (f.level === lvl) group.appendChild(new Option(f.label + " (" + fmt(flagCounts[f.id] || 0) + ")", f.id));
      });
      els.flag.appendChild(group);
    });
    var clean = projects.filter(function (p) { return !p.cautions; }).length;
    var none = new Option("No caution flags (" + fmt(clean) + ")", "none");
    els.flag.insertBefore(none, els.flag.children[1]);
  }

  function renderRules() {
    els.rules.textContent = "";
    FLAGS.forEach(function (f) {
      var dt = el("dt");
      dt.appendChild(el("span", "cx-badge is-" + f.level, LEVEL_LABELS[f.level]));
      dt.appendChild(document.createTextNode(" " + f.label));
      els.rules.appendChild(dt);
      els.rules.appendChild(el("dd", null, "Rule: " + f.rule));
      els.rules.appendChild(el("dd", null, "Why: " + f.why));
    });
  }

  function renderSources() {
    var box = els.sources;
    box.textContent = "";
    var p1 = el("p");
    p1.appendChild(document.createTextNode("Project, issuance, retirement and buffer data come from the "));
    var a = el("a", null, "Voluntary Registry Offsets Database " + meta.version);
    a.href = meta.source_page;
    a.rel = "noopener";
    p1.appendChild(a);
    p1.appendChild(document.createTextNode(" by the Berkeley Carbon Trading Project at UC Berkeley, covering all projects, issuances and retirements through " + meta.through + ". It harmonizes the public records of six registries into common project types, and is released under "));
    var lic = el("a", null, "CC BY 4.0");
    lic.href = "https://creativecommons.org/licenses/by/4.0/";
    lic.rel = "noopener";
    p1.appendChild(lic);
    p1.appendChild(document.createTextNode("."));
    box.appendChild(p1);
    box.appendChild(el("p", "cx-cite", "Citation: " + meta.citation));
    box.appendChild(el("h3", null, "Registries covered"));
    var ul = el("ul", "cx-sources");
    Object.keys(meta.registries).forEach(function (r) {
      var li = el("li");
      var ra = el("a", null, REGISTRIES[r] ? REGISTRIES[r].name : r);
      ra.href = REGISTRIES[r] ? REGISTRIES[r].url : "#";
      ra.rel = "noopener";
      li.appendChild(ra);
      li.appendChild(document.createTextNode(" · " + fmt(meta.registries[r]) + " projects"));
      ul.appendChild(li);
    });
    box.appendChild(ul);
    box.appendChild(el("h3", null, "How it's built"));
    [
      "A Python script (standard library only) checks the Berkeley page every week on GitHub Actions, downloads the newest workbook, and writes a compact JSON file that this page filters in your browser. The file only changes, and is only committed, when Berkeley publishes a new release, which happens every few months.",
      "Issued credits exclude buffer pool contributions and Gold Standard ex-ante PERs, following Berkeley's definitions. “Retired” means retired or canceled. The market overview and standard table columns use vintage totals (retired = issued minus remaining per vintage). The annual chart uses the calendar year of each issuance or retirement, which Berkeley reports for every registry; it isn't split by vintage. Top project types use vintage totals unless you select a calendar year. Selecting a year also filters the table and adds a column for that year's activity. California compliance surrenders cluster in 2014, 2017 and 2020, the end of each compliance period, so exclude compliance projects to see voluntary demand alone.",
      "Verra's and ACR's registries were checked directly: Verra's now runs as a client-side application without a documented public API, and ACR's exports sit behind a login on ICE GreenTrace. Gold Standard's public API works, but mixing raw registry feeds with Berkeley's harmonized categories would double-count or mislabel projects, so this explorer uses one consistent source."
    ].forEach(function (t) { box.appendChild(el("p", null, t)); });
  }

  function init(json) {
    data = json;
    meta = json.meta;
    els.through.textContent = meta.through.replace(/^([A-Za-z]{3})[a-z]+ /, "$1 ");
    els.version.textContent = meta.version;
    var m = /(\d{4})/.exec(meta.through || "");
    meta.year = m ? +m[1] : new Date().getFullYear();
    meta.fullYear = /^December 31/.test(meta.through || "");
    els.partialNote.textContent = (meta.fullYear ? "Data through " : "* " + meta.year + " is partial: data through ") + meta.through +
      ". Source: Berkeley Carbon Trading Project, VROD " + meta.version + " (CC BY 4.0).";
    projects = json.projects.map(hydrate);
    var lo = 9999;
    var hi = 0;
    projects.forEach(function (p) {
      computeFlags(p);
      byId[p.id] = p;
      if (p.first && p.first < lo) lo = p.first;
      if (p.last > hi) hi = p.last;
    });
    for (var y = lo; y <= hi; y++) years.push(y);

    fillOptions();
    renderRules();
    renderSources();
    var openId = readParams();
    update(false);
    if (openId && byId[openId]) openDetail(openId, null);
  }

  var resizeTimer = null;
  var plotSize = "";
  function plotResized() {
    var size = els.retire.clientWidth + "x" + els.retire.clientHeight;
    if (!data || size === plotSize) return;
    plotSize = size;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      var f = document.activeElement;
      var y = f && els.retire.contains(f) ? f.getAttribute("data-year") : null;
      renderAnnualChart(current, state());
      var g = y && els.retire.querySelector('.cx-year[data-year="' + y + '"]');
      if (g) g.focus();
    }, 60);
  }
  if (window.ResizeObserver) new ResizeObserver(plotResized).observe(els.retire);
  else window.addEventListener("resize", plotResized);

  els.modes.addEventListener("change", function () { update(true); });
  els.toggle.addEventListener("click", function () {
    els.toggle.setAttribute("aria-expanded", String(els.toggle.getAttribute("aria-expanded") !== "true"));
  });
  els.yearClear.addEventListener("click", function () {
    if (selYear) selectYear(selYear);
  });

  els.form.addEventListener("submit", function (e) { e.preventDefault(); });
  [els.reg, els.cat, els.country, els.from, els.to, els.flag, els.issuing, els.noarb].forEach(function (node) {
    node.addEventListener("change", function () { update(true); });
  });
  var qTimer = null;
  els.q.addEventListener("input", function () {
    clearTimeout(qTimer);
    qTimer = setTimeout(function () { update(true); }, 180);
  });
  els.reset.addEventListener("click", function () {
    els.form.reset();
    selYear = 0;
    sortKey = "issued";
    sortDir = -1;
    update(true);
  });
  els.more.addEventListener("click", function () {
    var next = els.rows.children.length;
    shown += STEP;
    renderRows();
    var row = els.rows.children[next];
    if (row) row.querySelector("button").focus();
  });
  els.table.querySelector("thead").addEventListener("click", function (e) {
    var th = e.target.closest("th[data-key]");
    if (!th) return;
    var key = th.dataset.key;
    if (key === sortKey) sortDir = -sortDir;
    else {
      sortKey = key;
      sortDir = /^(name|registry|type|country|vintage)$/.test(key) ? 1 : -1;
    }
    update(true);
  });
  els.rows.addEventListener("click", function (e) {
    var b = e.target.closest("button.cx-open");
    if (b) openDetail(b.dataset.id, b);
  });
  els.dClose.addEventListener("click", closeDetail);
  els.dialog.addEventListener("click", function (e) {
    if (e.target === els.dialog) closeDetail();
  });
  els.dialog.addEventListener("close", function () {
    els.dialog.dataset.id = "";
    writeParams("");
    if (lastTrigger && lastTrigger.isConnected) lastTrigger.focus();
  });

  fetch(DATA_URL, { cache: "no-cache" })
    .then(function (res) {
      if (!res.ok) throw new Error(res.status);
      return res.json();
    })
    .then(init)
    .catch(function (err) {
      if (window.console) console.error(err);
      els.through.textContent = "Unavailable";
      els.stats.textContent = "";
      els.stats.appendChild(el("p", "cx-loading", "The registry data could not be loaded. Please try again later."));
    });
})();
