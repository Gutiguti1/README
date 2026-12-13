#!/usr/bin/env python3
"""Collect EU and national climate and sustainability policy updates from official sources.

Writes portfolio/eu-climate-tracker.json for the tracker on portfolio/map.html. Uses only the
Python standard library, so the daily GitHub Action needs no installs and no secrets.

Each run compares itself with the previous data file: an item whose id is new gets a fresh
first_seen, and an item whose content hash changed gets a fresh last_changed. A source that fails
keeps the items it returned last time.

Usage:
  python3 scripts/eu_climate_tracker.py                 # normal daily run
  python3 scripts/eu_climate_tracker.py --as-of 2026-11-13
      # rebuild the file as the sources stood on that date (drops records dated later and stamps
      # first_seen with that date); used once to create a baseline for the first New/Updated diff.
"""

from __future__ import annotations

import argparse
import datetime as dt
import email.utils
import hashlib
import html
import json
import re
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "portfolio" / "eu-climate-tracker.json"
USER_AGENT = "eu-climate-tracker/1.0 (+https://gutiguti1.github.io/README/portfolio/map.html)"
WINDOW_DAYS = 14
SPARQL = "https://publications.europa.eu/webapi/rdf/sparql"
EURLEX = "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:"
COUNTRIES = {"DEU": "DE", "FRA": "FR", "NLD": "NL", "ESP": "ES", "ITA": "IT"}
COUNTRY_NAMES = {"DE": "German", "FR": "French", "NL": "Dutch", "ES": "Spanish", "IT": "Italian"}

FF55 = "Fit for 55"
# (CELEX, short name, topic, tags). The Fit for 55 package is a set of acts, so it is a tag.
TRACKED = [
    ("32022L2464", "Corporate Sustainability Reporting Directive (CSRD)", "reporting", []),
    ("32023R2772", "European Sustainability Reporting Standards (ESRS)", "reporting", []),
    ("32024L1760", "Corporate Sustainability Due Diligence Directive (CSDDD)", "due-diligence", []),
    ("32024R3015", "Forced Labour Regulation", "due-diligence", []),
    ("32020R0852", "EU Taxonomy Regulation", "finance", []),
    ("32021R2139", "EU Taxonomy Climate Delegated Act", "finance", []),
    ("32021R2178", "EU Taxonomy Disclosures Delegated Act", "finance", []),
    ("32019R2088", "Sustainable Finance Disclosure Regulation (SFDR)", "finance", []),
    ("32023R2631", "European Green Bonds Regulation", "finance", []),
    ("32024R3005", "ESG Ratings Regulation", "finance", []),
    ("32003L0087", "EU Emissions Trading System Directive (EU ETS)", "emissions", [FF55]),
    ("32023R0956", "Carbon Border Adjustment Mechanism (CBAM)", "emissions", [FF55]),
    ("32021R1119", "European Climate Law", "emissions", []),
    ("32018R0842", "Effort Sharing Regulation", "emissions", [FF55]),
    ("32018R0841", "LULUCF Regulation", "emissions", [FF55]),
    ("32019R0631", "CO2 standards for cars and vans", "emissions", [FF55]),
    ("32023R0955", "Social Climate Fund", "emissions", [FF55]),
    ("32024R0573", "Fluorinated Gases Regulation", "emissions", []),
    ("32024R1787", "Methane Emissions Regulation", "emissions", []),
    ("32024R3012", "Carbon Removals and Carbon Farming Certification (CRCF)", "emissions", []),
    ("32018L2001", "Renewable Energy Directive (RED)", "energy", [FF55]),
    ("32023L1791", "Energy Efficiency Directive", "energy", [FF55]),
    ("32024L1275", "Energy Performance of Buildings Directive", "energy", []),
    ("32023R2405", "ReFuelEU Aviation", "energy", [FF55]),
    ("32023R1805", "FuelEU Maritime", "energy", [FF55]),
    ("32023R1804", "Alternative Fuels Infrastructure Regulation (AFIR)", "energy", [FF55]),
    ("32003L0096", "Energy Taxation Directive", "energy", [FF55]),
    ("32023R1115", "EU Deforestation Regulation (EUDR)", "deforestation", []),
    ("32024R1991", "Nature Restoration Regulation", "deforestation", []),
    ("32024R1781", "Ecodesign for Sustainable Products Regulation (ESPR)", "circular", []),
    ("32023R1542", "Batteries Regulation", "circular", []),
    ("32025R0040", "Packaging and Packaging Waste Regulation (PPWR)", "circular", []),
    ("32008L0098", "Waste Framework Directive", "circular", []),
    ("32024L0825", "Empowering Consumers for the Green Transition Directive", "circular", []),
]
TRACKED_BY_CELEX = {c: (name, topic, tags) for c, name, topic, tags in TRACKED}

TOPIC_PATTERNS = [
    ("due-diligence", r"due diligence|supply chain|forced labour|sorgfaltspflicht|lieferkette|devoir de vigilance|"
                      r"diligencia debida|gepaste zorgvuldigheid|dovere di diligenza"),
    ("reporting", r"sustainability reporting|sustainability information|\besrs\b|\bcsrd\b|non-financial|disclosure|"
                  r"nachhaltigkeitsbericht|informations en matière de durabilité|rapport de durabilité|"
                  r"información sobre sostenibilidad|información no financiera|duurzaamheidsrapportage|"
                  r"duurzaamheidsverslag|rendicontazione di sostenibilità|vsme"),
    ("finance", r"taxonom|sustainable finance|\bsfdr\b|green bond|esg rating|\besg\b|climate benchmark|"
                r"finance durable|finanzas sostenibles|finanza sostenibile"),
    ("deforestation", r"deforest|\bforests?\b|biodivers|nature restoration|\bhabitats?\b|entwaldung|naturschutz|"
                      r"déforestation|\bforêts?\b|deforestación|ontbossing|deforestazione|\beudr\b"),
    ("circular", r"circular economy|circularity|packaging|\bwaste|ecodesign|batteries|battery|recycl|plastic|"
                 r"end-of-life|right to repair|kreislauf|abfall|verpackung|batterie|déchet|emballage|"
                 r"économie circulaire|residuos|envases|economía circular|afval|circulaire|verpakking|rifiuti|"
                 r"imballagg|economia circolare|greenwashing|environmental claims"),
    ("emissions", r"emission|greenhouse|\bets2?\b|cbam|(?<!hydro)carbon\b|carbon (market|price|removal|leakage)|"
                  r"climate law|climate neutral|\bco2\b|methane|f-gas|fluorinated|effort sharing|lulucf|"
                  r"social climate fund|climate target|climate resilience|climate adaptation|net-zero|"
                  r"treibhausgas|klimaschutz|emissionshandel|klimaneutral|klimaanpassung|"
                  r"gaz à effet de serre|\bbas-carbone\b|émissions|\bclimat(ique)?\b|emisiones|"
                  r"gases de efecto invernadero|cambio climático|broeikasgas|emissiehandel|\bklimaat|"
                  r"emissioni|gas a effetto serra|cambiamenti climatici|\bclima\b|\bklima"),
    ("energy", r"renewable|energy|hydrogen|electricity market|biofuel|heat pump|"
               r"energie|erneuerbar|wasserstoff|gebäudeenergie|wärmeplanung|énergie|renouvelable|hydrogène|"
               r"energía|renovable|hidrógeno|eficiencia energética|hernieuwbare|waterstof|"
               r"\benergia|rinnovabil|idrogeno|efficienza energetica"),
]
NOT_RELEVANT = re.compile(
    r"corrigendum|berichtigung|corrección de errores|rectificatif|restrictive measures|fishing opportunit|"
    r"webinar|newsletter|info day|workshop|recording|open call|call for proposals|calls for proposals|"
    r"funding|grants?\b|horizon europe|re-connect|save the date|\bevent\b|begrotingsstaat|"
    r"mineral oil|foodstuff|in food\b|nuclear|atomic energy|atómica|atomener|existencias mínimas|kernenergie|erdölbevorratung|geltungsbereich", re.I)
TOPIC_RES = [(t, re.compile(p, re.I)) for t, p in TOPIC_PATTERNS]
REGULATORY = re.compile(
    r"regulation|directive|\blaw\b|legislat|\brules\b|\bact\b(?! on)|delegated|implementing|guideline|standard|proposal|"
    r"propos|consultation|call for evidence|amend|simplif|omnibus|framework|requirement|obligation|"
    r"gesetz|verordnung|richtlinie|novelle|loi|décret|ordonnance|règlement|ley\b|real decreto|orden\b|"
    r"\bwet\b|besluit|regeling|decreto|legge|recepimento|esrs|taxonomy|reporting|ets\b|cbam|eudr", re.I)
PROPOSED = re.compile(
    r"proposal|propos|draft|consultation|call for evidence|public feedback|seeks (input|views|feedback)|"
    r"presents|unveils|technical advice|provisional agreement|vorläufige einigung|"
    r"entwurf|referentenentwurf|projet de loi|proposition de loi|proposition de résolution|"
    r"proyecto de|anteproyecto|consulta pública|wetsvoorstel|ontwerp|consultatie|disegno di legge|"
    r"esame preliminare|schema di decreto", re.I)
AMENDED = re.compile(
    r"amend|änderung|ändert|modifiant|modification|modifica|wijziging|wijzigt|por (el|la) que se modifica|"
    r"revision|revised|simplif", re.I)


def log(*args):
    print(*args, file=sys.stderr, flush=True)


def fetch(url, accept=None, data=None, timeout=45, tries=3):
    headers = {"User-Agent": USER_AGENT, "Accept-Language": "en"}
    if accept:
        headers["Accept"] = accept
    body = urllib.parse.urlencode(data).encode() if data else None
    last = None
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, data=body, headers=headers)
            with urllib.request.urlopen(req, timeout=timeout) as res:
                return res.read()
        except Exception as exc:  # network errors, HTTP errors, timeouts
            last = exc
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"{url}: {last}")


def fetch_json(url, **kw):
    return json.loads(fetch(url, accept="application/json", **kw))


def sparql(query):
    raw = fetch(SPARQL, accept="application/sparql-results+json", data={"query": query}, timeout=120)
    rows = json.loads(raw)["results"]["bindings"]
    return [{k: v["value"] for k, v in row.items()} for row in rows]


def rss_items(raw):
    """Parse RSS 2.0 or Atom into dicts with title, link, description, date and categories."""
    text = raw.decode("utf-8", "replace") if isinstance(raw, bytes) else raw
    if text.lstrip().startswith("<?xml"):
        enc = re.match(r"<\?xml[^>]*encoding=['\"]([^'\"]+)", text.lstrip())
        if enc and enc.group(1).lower() not in ("utf-8", "utf8") and isinstance(raw, bytes):
            text = raw.decode(enc.group(1), "replace")
        text = re.sub(r"^\s*<\?xml[^>]*\?>", "", text)
    root = ET.fromstring(text)
    out = []
    for node in root.iter():
        tag = node.tag.split("}")[-1]
        if tag not in ("item", "entry"):
            continue
        rec = {"categories": []}
        for child in node:
            ctag = child.tag.split("}")[-1]
            val = (child.text or "").strip()
            if ctag == "link" and not val:
                val = child.get("href", "")
            if ctag == "category":
                rec["categories"].append(val or child.get("term", ""))
            elif ctag in ("title", "link", "description", "summary", "pubDate", "published", "updated", "date"):
                rec.setdefault(ctag, val)
        rec["description"] = rec.get("description") or rec.get("summary") or ""
        rec["date"] = parse_date(rec.get("pubDate") or rec.get("published") or rec.get("updated") or rec.get("date"))
        out.append(rec)
    return out


def parse_date(value):
    if not value:
        return None
    value = value.strip()
    m = re.match(r"(\d{4})-(\d{2})-(\d{2})", value)
    if m:
        return f"{m.group(1)}-{m.group(2)}-{m.group(3)}"
    m = re.match(r"(\d{4})/(\d{2})/(\d{2})", value)
    if m:
        return f"{m.group(1)}-{m.group(2)}-{m.group(3)}"
    m = re.match(r"(\d{2})\.(\d{2})\.(\d{4})", value)
    if m:
        return f"{m.group(3)}-{m.group(2)}-{m.group(1)}"
    try:
        fixed = re.sub(r",(\d)", r", \1", value)
        return email.utils.parsedate_to_datetime(fixed).date().isoformat()
    except (TypeError, ValueError):
        return None


def clean(text):
    text = html.unescape(re.sub(r"<[^>]+>", " ", text or ""))
    return re.sub(r"\s+", " ", text.replace("\xa0", " ")).strip()


def trim_summary(text, limit=280):
    """First one or two sentences of official text, cut at a word boundary."""
    text = clean(text)
    if not text:
        return ""
    sentences = re.split(r"(?<=[.!?])\s+(?=[A-ZÀ-ÖØ-Þ«“\"])", text)
    out = sentences[0]
    if len(sentences) > 1 and len(out) + len(sentences[1]) + 1 <= limit:
        out += " " + sentences[1]
    if len(out) > limit:
        out = out[: limit - 1].rsplit(" ", 1)[0].rstrip(",;:–-") + "…"
    return out


def topic_for(text, default=None):
    for topic, rx in TOPIC_RES:
        if rx.search(text or ""):
            return topic
    return default


def status_for(text, default="enacted"):
    if PROPOSED.search(text or ""):
        return "proposed"
    if AMENDED.search(text or ""):
        return "amended"
    return default


def subject_clause(title):
    """'Directive (EU) 2024/1760 of ... of 13 June 2024 on X' -> 'on X' (the act's official subject)."""
    t = re.sub(r"\s*\(Text with EEA relevance\)\.?", "", clean(title), flags=re.I)
    m = re.search(r"\bof \d{1,2} \w+ \d{4},?\s+(.*)$", t)
    return (m.group(1) if m else t).rstrip(".")


def act_label(title):
    m = re.match(r"((?:Commission |Council )?(?:Delegated |Implementing )?(?:Regulation|Directive|Decision)"
                 r" \((?:EU|EC|EU, Euratom)\)(?: No)? ?\d+/\d+(?:/\w+)?)", clean(title))
    return m.group(1) if m else None


def fmt_date(iso):
    d = dt.date.fromisoformat(iso)
    return f"{d.day} {d.strftime('%B %Y')}"


def item(**kw):
    kw.setdefault("tags", [])
    kw.setdefault("procedure_url", None)
    kw["title"] = clean(kw["title"])
    kw["summary"] = clean(kw.get("summary", ""))
    return kw


class Ctx:
    def __init__(self, as_of):
        self.as_of = as_of
        self.today = as_of or dt.date.today().isoformat()

    def visible(self, date):
        return bool(date) and date <= self.today


# ---------------------------------------------------------------- EUR-Lex / Cellar

def celex_values(celexes):
    return " ".join(f'"{c}"^^xsd:string' for c in celexes)


PREFIXES = """PREFIX cdm: <http://publications.europa.eu/ontology/cdm#>
PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>
"""
ENG = "<http://publications.europa.eu/resource/authority/language/ENG>"


def eurlex_tracked(ctx):
    vals = celex_values(TRACKED_BY_CELEX)
    acts = sparql(PREFIXES + f"""
SELECT ?celex ?date ?title ?inforce WHERE {{
  VALUES ?celex {{ {vals} }}
  ?work cdm:resource_legal_id_celex ?celex .
  OPTIONAL {{ ?work cdm:work_date_document ?date }}
  OPTIONAL {{ ?work cdm:resource_legal_in-force ?inforce }}
  OPTIONAL {{ ?e cdm:expression_belongs_to_work ?work ; cdm:expression_uses_language {ENG} ; cdm:expression_title ?title }}
}}""")
    amend_rows = sparql(PREFIXES + f"""
SELECT DISTINCT ?celex ?acelex ?adate ?atitle WHERE {{
  VALUES ?celex {{ {vals} }}
  ?work cdm:resource_legal_id_celex ?celex .
  ?a cdm:resource_legal_amends_resource_legal ?work ; cdm:resource_legal_id_celex ?acelex ; cdm:work_date_document ?adate .
  FILTER(STRSTARTS(STR(?acelex), "3") && !CONTAINS(STR(?acelex), "R("))
  OPTIONAL {{ ?e cdm:expression_belongs_to_work ?a ; cdm:expression_uses_language {ENG} ; cdm:expression_title ?atitle }}
}}""")
    info = {}
    for r in acts:
        if r.get("title"):
            info.setdefault(r["celex"], r)
    amendments = {}
    for r in amend_rows:
        if ctx.visible(r["adate"]) and r["acelex"] not in TRACKED_BY_CELEX:
            amendments.setdefault(r["celex"], {})[r["acelex"]] = r
    items = []
    # Amending acts are separate items; an act that amends several tracked acts appears once.
    seen_amenders = {}
    for celex, rows in amendments.items():
        for acelex, r in rows.items():
            seen_amenders.setdefault(acelex, (r, []))[1].append(celex)
    order = list(TRACKED_BY_CELEX)
    for acelex, (r, parents) in seen_amenders.items():
        if r["adate"] < "2021-01-01" or not r.get("atitle"):
            continue
        parents.sort(key=order.index)
        name, topic, tags = TRACKED_BY_CELEX[parents[0]]
        parent_names = " and the ".join(sorted({TRACKED_BY_CELEX[p][0] for p in parents}))
        subject = re.sub(r"^on (?=supplementing|amending)", "", subject_clause(r["atitle"]))
        items.append(item(
            id=f"eurlex:{acelex}", title=act_label(r["atitle"]) or r["atitle"][:140],
            summary=trim_summary(f"{subject[:1].upper()}{subject[1:]}.", 230) + f" Changes the {parent_names}.",
            source="EUR-Lex (Publications Office)", source_url=EURLEX + acelex, date=r["adate"],
            jurisdiction="EU", topic=topic, status="amended", tags=list(tags)))
    for celex, (name, topic, tags) in TRACKED_BY_CELEX.items():
        r = info.get(celex)
        if not r or not ctx.visible(r.get("date")):
            log(f"  tracked act {celex} not found or not yet adopted")
            continue
        amends = sorted(amendments.get(celex, {}).values(), key=lambda a: a["adate"])
        summary = f"{act_label(r['title']) or 'EU act'} {subject_clause(r['title'])}."
        if amends:
            last = amends[-1]
            label = act_label(last.get("atitle") or "") or last["acelex"]
            times = "once" if len(amends) == 1 else "twice" if len(amends) == 2 else f"{len(amends)} times"
            summary += (f" Amended {times}, most recently by "
                        f"{label} of {fmt_date(last['adate'])}.")
        elif r.get("inforce") == "1":
            summary += " In force."
        items.append(item(
            id=f"eurlex:{celex}", title=name, summary=summary, official_title=act_label(r["title"]),
            source="EUR-Lex (Publications Office)", source_url=EURLEX + celex,
            date=max([r["date"]] + [a["adate"] for a in amends]), jurisdiction="EU", topic=topic,
            status="amended" if amends else "enacted", tags=["Key regulation"] + list(tags)))
    return items


def eurlex_proposals(ctx):
    vals = celex_values(TRACKED_BY_CELEX)
    rows = sparql(PREFIXES + f"""
SELECT DISTINCT ?celex ?pcelex ?pdate ?ptitle ?pending ?withdrawn ?adopted ?proc WHERE {{
  VALUES ?celex {{ {vals} }}
  ?work cdm:resource_legal_id_celex ?celex .
  ?p cdm:resource_legal_proposes_to_amend_resource_legal ?work ; cdm:resource_legal_id_celex ?pcelex ;
     cdm:work_date_document ?pdate .
  FILTER(STRSTARTS(STR(?pcelex), "5") && CONTAINS(STR(?pcelex), "PC") && ?pdate >= "2021-01-01"^^xsd:date)
  OPTIONAL {{ ?d cdm:dossier_contains_work ?p ; cdm:dossier_pending-proposal ?pending .
             OPTIONAL {{ ?d cdm:dossier_withdrawn-proposal ?withdrawn }}
             OPTIONAL {{ ?d cdm:dossier_date_adopted ?adopted }}
             OPTIONAL {{ ?d cdm:procedure_code_interinstitutional_reference_procedure ?proc }} }}
  OPTIONAL {{ ?e cdm:expression_belongs_to_work ?p ; cdm:expression_uses_language {ENG} ; cdm:expression_title ?ptitle }}
}}""")
    props = {}
    for r in rows:
        p = props.setdefault(r["pcelex"], {"rows": r, "parents": set(), "adopted": [], "pending": set(),
                                            "withdrawn": set(), "proc": set()})
        p["parents"].add(r["celex"])
        if r.get("adopted"):
            p["adopted"].append(r["adopted"])
        p["pending"].add(r.get("pending"))
        p["withdrawn"].add(r.get("withdrawn"))
        if r.get("proc"):
            p["proc"].add(r["proc"])
    items = []
    for pcelex, p in props.items():
        r = p["rows"]
        if not ctx.visible(r["pdate"]) or not r.get("ptitle") or "1" in p["withdrawn"]:
            continue
        adopted_before = [d for d in p["adopted"] if d <= ctx.today]
        if "1" not in p["pending"] and (adopted_before or not ctx.as_of):
            continue
        parent = sorted(p["parents"])[0]
        name, topic, tags = TRACKED_BY_CELEX[parent]
        num = re.match(r"5(\d{4})PC(\d{4})", pcelex)
        com = f"COM({num.group(1)}) {int(num.group(2))}" if num else pcelex
        proc = sorted(p["proc"])[0] if p["proc"] else None
        subject = re.sub(r"^Proposal for an? [A-Z ]+?(?=amending|on |as regards|laying|establishing)", "",
                         clean(r["ptitle"])).strip()
        parents = ", ".join(sorted({TRACKED_BY_CELEX[x][0] for x in p["parents"]}))
        it = item(
            id=f"eurlex:{pcelex}", title=f"Proposal to amend the {parents}",
            summary=trim_summary(f"Commission proposal {com} {subject}."), official_title=com,
            source="EUR-Lex (Commission proposals)", source_url=EURLEX + pcelex, date=r["pdate"],
            jurisdiction="EU", topic=topic, status="proposed", tags=list(tags))
        if proc:
            ref = re.sub(r"^(\d{4})/(\d{4})/(\w+)$", r"\1/\2(\3)", proc)
            it["procedure"] = ref
            it["procedure_url"] = ("https://oeil.secure.europarl.europa.eu/oeil/en/procedure-file?reference="
                                   + urllib.parse.quote(ref, safe="/()"))
        items.append(it)
    return items


EP_STAGE = {"RDG1": "first reading", "RDG2": "second reading", "RDG3": "third reading",
            "CONCIL": "conciliation", "PROC_END": "procedure completed"}


def ep_procedures(ctx, proposals):
    """Add the Legislative Observatory stage and latest step to pending proposals."""
    done = 0
    for it in proposals:
        ref = it.get("procedure")
        m = re.match(r"(\d{4})/(\d{4})\(", ref or "")
        if not m:
            continue
        url = (f"https://data.europarl.europa.eu/api/v2/procedures/{m.group(1)}-{m.group(2)}"
               "?format=application%2Fld%2Bjson")
        data = json.loads(fetch(url, accept="application/ld+json"))["data"][0]
        steps = [a for a in data.get("consists_of", []) if ctx.visible(a.get("activity_date"))]
        stage = EP_STAGE.get((data.get("current_stage") or "").rsplit("/", 1)[-1])
        bits = []
        if stage:
            bits.append(f"Parliament stage: {stage}")
        if steps:
            last = max(steps, key=lambda a: a["activity_date"])
            kind = (last.get("had_activity_type") or "").rsplit("/", 1)[-1].replace("_", " ").lower()
            bits.append(f"latest step {kind} on {fmt_date(last['activity_date'])}")
            it["date"] = max(it["date"], last["activity_date"])
        if bits:
            it["summary"] = trim_summary(it["summary"], 200) + " " + "; ".join(bits) + "."
        done += 1
    return done


def eurlex_national(ctx):
    directives = [c for c in TRACKED_BY_CELEX if c[5] == "L"]
    countries = " ".join(f"<http://publications.europa.eu/resource/authority/country/{c}>" for c in COUNTRIES)
    rows = sparql(PREFIXES + f"""
SELECT DISTINCT ?celex ?m ?mtitle ?mdate ?country ?oj ?ojnum ?eli WHERE {{
  VALUES ?celex {{ {celex_values(directives)} }}
  VALUES ?country {{ {countries} }}
  ?work cdm:resource_legal_id_celex ?celex .
  ?m cdm:measure_national_implementing_implements_resource_legal ?work ;
     cdm:measure_national_implementing_implemented_by_country ?country ;
     cdm:work_date_document ?mdate .
  FILTER(?mdate >= "2023-01-01"^^xsd:date)
  OPTIONAL {{ ?m cdm:work_title ?mtitle }}
  OPTIONAL {{ ?m cdm:measure_national_implementing_name_official_journal ?oj }}
  OPTIONAL {{ ?m cdm:measure_national_implementing_number_official_journal ?ojnum }}
  OPTIONAL {{ ?m cdm:eli ?eli }}
}}""")
    best = {}
    for r in rows:
        if not ctx.visible(r["mdate"]) or not r.get("mtitle"):
            continue
        cc = COUNTRIES[r["country"].rsplit("/", 1)[-1]]
        key = (r["m"], cc)
        best.setdefault(key, r)
    groups = {}
    for (m, cc), r in best.items():
        groups.setdefault((r["celex"], cc), []).append(r)
    items = []
    for (celex, cc), rs in groups.items():
        name, topic, tags = TRACKED_BY_CELEX[celex]
        # Keep the three most recent measures per directive and country; regional measures can number dozens.
        for r in sorted(rs, key=lambda x: x["mdate"], reverse=True)[:3]:
            oj = clean(re.sub(r"\((?:[^)]*Journal Officiel[^)]*| ?B\.O\.E ?)\)", "", r.get("oj") or "")
                       ) or "the national official journal"
            num = clean(r.get("ojnum") or "")
            title = clean(r["mtitle"])
            summary = (f"{COUNTRY_NAMES[cc]} measure transposing the {name}, published in {oj}"
                       f"{f' ({num})' if num else ''} on {fmt_date(r['mdate'])}.")
            items.append(item(
                id=f"nim:{r['m'].rsplit('/', 1)[-1]}", title=title if len(title) <= 220 else title[:219] + "…",
                summary=summary, source=f"{oj} via EUR-Lex national transposition",
                source_url=r.get("eli") or f"https://eur-lex.europa.eu/legal-content/EN/NIM/?uri=CELEX:{celex}",
                date=r["mdate"], jurisdiction=cc, topic=topic, status=status_for(title, "enacted"),
                tags=["Transposition"] + list(tags)))
    return items


def eurlex_rss(ctx, rss_id, default_status):
    raw = fetch(f"https://eur-lex.europa.eu/EN/display-feed.rss?rssId={rss_id}")
    items = []
    for r in rss_items(raw):
        m = re.match(r"CELEX:(\w+(?:\(\d+\))?):\s*(.+)$", r.get("title", ""), re.S)
        if not m or not ctx.visible(r["date"]):
            continue
        celex, title = m.group(1), clean(m.group(2))
        topic = topic_for(title)
        if not topic or NOT_RELEVANT.search(title) or not act_label(title) and default_status != "proposed":
            continue
        if celex in TRACKED_BY_CELEX:
            continue
        status = "proposed" if default_status == "proposed" else status_for(title, "enacted")
        items.append(item(
            id=f"eurlex:{celex}", title=act_label(title) or trim_summary(title, 140),
            summary=trim_summary(subject_clause(title) if act_label(title) else title),
            source="EUR-Lex (Official Journal feed)", source_url=EURLEX + celex,
            date=r["date"], jurisdiction="EU", topic=topic, status=status))
    return items


# ---------------------------------------------------------------- European Commission

HYS = "https://ec.europa.eu/info/law/better-regulation/brpapi"


def have_your_say(ctx, limit=60):
    """Recent Commission initiatives on climate, environment, energy and sustainable finance."""
    candidates = {}
    for topic_code in ("CLIMA", "ENV", "ENER", "FINANCE"):
        for page in (0, 1):
            data = fetch_json(f"{HYS}/searchInitiatives?topic={topic_code}&size=50&page={page}&language=EN")
            for c in data["initiativeResultDtoPage"]["content"]:
                iid = int(c["id"])
                title = c.get("shortTitle") or ""
                cur = (c.get("currentStatuses") or [{}])[0]
                start = parse_date(cur.get("feedbackStartDate") or "")
                if iid in candidates or c.get("initiativeStatus") != "ACTIVE" or not start or start < "2025-06-01":
                    continue
                if NOT_RELEVANT.search(title) or (topic_code != "CLIMA" and not topic_for(title)):
                    continue
                candidates[iid] = (start, c, cur, topic_code)
    items = []
    for iid, (start, c, cur, topic_code) in sorted(candidates.items(), key=lambda kv: kv[1][0], reverse=True)[:limit]:
        title = c.get("shortTitle") or ""
        detail = fetch_json(f"{HYS}/groupInitiatives/{iid}?language=EN")
        dates = [parse_date(p.get("publishedDate") or "") for p in detail.get("publications", [])]
        dates = [d for d in dates if d and ctx.visible(d)]
        if not dates:
            continue
        act = c.get("foreseenActType") or ""
        adopted = cur.get("frontEndStage") == "ADOPTION_WORKFLOW" and act.startswith(("DEL_", "IMPL_"))
        text = detail.get("dossierSummary") or ""
        text = text if len(clean(text)) > 20 else title
        items.append(item(
            id=f"hys:{iid}", title=title, summary=trim_summary(text),
            source="European Commission · Have Your Say",
            source_url=f"https://ec.europa.eu/info/law/better-regulation/have-your-say/initiatives/{iid}_en",
            date=max(dates), jurisdiction="EU",
            topic=topic_for(title, None) or topic_for(text, "emissions" if topic_code == "CLIMA" else "energy"),
            status="enacted" if adopted else "proposed"))
    return items


def news_item(ctx, rec, prefix, source, jurisdiction, require_regulatory=True, default_status="enacted"):
    title, desc, link = clean(rec.get("title")), clean(rec.get("description")), (rec.get("link") or "").strip()
    desc = re.sub(r"^European Commission (Press release|Statement|Daily News|Speech)\s+[A-Z][\w ]+, \d{1,2} \w+ \d{4}\s*",
                  "", desc)
    text = f"{title} {desc}"
    if not title or not link or not ctx.visible(rec.get("date")) or NOT_RELEVANT.search(text):
        return None
    if re.match(r"\d{1,2}(–\d{1,2})? \w+ \d{4}\b|\d{1,2} \w+ [–-]", title):
        return None
    topic = topic_for(text)
    if not topic or (require_regulatory and not REGULATORY.search(text)):
        return None
    return item(
        id=f"{prefix}:{hashlib.sha1(link.encode()).hexdigest()[:12]}", title=title,
        summary=trim_summary(desc if len(desc) > 40 else title), source=source, source_url=link,
        date=rec["date"], jurisdiction=jurisdiction, topic=topic, status=status_for(text, default_status))


def commission_press(ctx):
    raw = fetch("https://ec.europa.eu/commission/presscorner/api/rss?language=en&pagesize=100")
    out = []
    for rec in rss_items(raw):
        cats = " ".join(rec["categories"])
        if not re.search(r"ENVIRO|CLIMA|ENERGY", cats):
            continue
        it = news_item(ctx, rec, "press", "European Commission · Press corner", "EU")
        if it:
            out.append(it)
    return out


def commission_newsroom(ctx, dg, label):
    raw = fetch(f"https://ec.europa.eu/newsroom/{dg}/feed?orderby=item_date&lang=en")
    out = []
    for rec in rss_items(raw):
        link = rec.get("link") or ""
        host = urllib.parse.urlparse(link).netloc
        if len(clean(rec.get("description"))) < 60 or not host.endswith("ec.europa.eu") or "have-your-say" in link:
            continue
        it = news_item(ctx, rec, f"news-{dg}", label, "EU")
        if it:
            out.append(it)
    return out


# ---------------------------------------------------------------- Supervisors and standard setters

def esma(ctx):
    raw = fetch("https://www.esma.europa.eu/rss.xml")
    out = []
    for rec in rss_items(raw):
        raw_desc = rec.get("description") or ""
        stamp = re.search(r'<time datetime="([^"]+)"', raw_desc)
        intro = re.search(r"field--name-field-news-introduction.*?>(.*)", raw_desc, re.S)
        desc = clean(intro.group(1) if intro else raw_desc)
        rec = dict(rec, description=desc, date=rec.get("date") or (parse_date(stamp.group(1)) if stamp else None))
        if not re.search(r"sustainab|taxonom|esg|climate|green bond|greenwash|sfdr|esrs|transition", desc + rec.get("title", ""), re.I):
            continue
        it = news_item(ctx, rec, "esma", "ESMA", "EU", require_regulatory=False)
        if it:
            it["topic"] = topic_for(it["title"] + " " + desc, "finance")
            out.append(it)
    return out


def efrag(ctx):
    out = []
    for page in (0, 1, 2):
        text = fetch(f"https://www.efrag.org/en/news-and-calendar/news?page={page}").decode("utf-8", "replace")
        for art in re.findall(r"<article class=\"node node--article[^\"]*department--sustainability.*?</article>", text, re.S):
            title_m = re.search(r'<h3 class="node--teaser__title">\s*<a[^>]*href="([^"]+)"[^>]*>(.*?)</a>', art, re.S)
            date_m = re.search(r'<time datetime="([^"]+)"', art)
            teaser_m = re.search(r'field--name-field-teaser-text[^>]*>(.*?)</div>', art, re.S)
            cat_m = re.search(r'field--name-field-category[^>]*>(.*?)</div>', art, re.S)
            if not title_m or not date_m:
                continue
            title = clean(title_m.group(2))
            category = clean(cat_m.group(1)) if cat_m else ""
            if re.search(r"meeting|vacancy|webinar|event", title + " " + category, re.I):
                continue
            rec = {"title": title, "link": urllib.parse.urljoin("https://www.efrag.org", title_m.group(1)),
                   "description": clean(teaser_m.group(1)) if teaser_m else "", "date": parse_date(date_m.group(1))}
            it = news_item(ctx, rec, "efrag", "EFRAG (sustainability reporting)", "EU", require_regulatory=False)
            if it:
                it["topic"] = topic_for(title + " " + rec["description"], "reporting")
                if it["topic"] in ("energy", "emissions"):
                    it["topic"] = "reporting"
                out.append(it)
    return out


# ---------------------------------------------------------------- National governments

DE_KEYS = re.compile(r"klima|treibhausgas|emission|energie|wärme|gebäudeenergie|erneuerbar|wasserstoff|"
                     r"brennstoff|nachhaltigkeit|lieferkette|kreislauf|abfall|verpackung|batterie|entwaldung|"
                     r"naturschutz|biodiversität|co2|kohlendioxid|strom", re.I)


def de_bgbl(ctx):
    raw = fetch("https://www.recht.bund.de/rss/feeds/rss_bgbl-1-2.xml?nn=211452")
    text = raw.decode("utf-8", "replace")
    out = []
    for block in re.findall(r"<item>(.*?)</item>", text, re.S):
        g = lambda k: clean((re.search(rf"<{k}>(.*?)</{k}>", block, re.S) or [None, ""])[1])
        title, link, date = g("title"), g("link"), parse_date(g("pubDate"))
        area, kind, fund = g("meta:sachgebiet"), g("meta:typ"), g("meta:fundstelle")
        if not ctx.visible(date) or not DE_KEYS.search(title) or NOT_RELEVANT.search(title):
            continue
        topic = topic_for(title)
        if not topic:
            continue
        out.append(item(
            id=f"bgbl:{link.rsplit('/bgbl-1/', 1)[-1]}", title=title,
            summary=trim_summary(f"{kind or 'Act'} published in the Federal Law Gazette ({fund})"
                                 f"{f', subject area {area}' if area else ''}."),
            source="Bundesgesetzblatt (Federal Law Gazette)", source_url=link, date=date, jurisdiction="DE",
            topic=topic, status=status_for(title, "enacted")))
    return out


def de_bmukn(ctx):
    raw = fetch("https://www.bundesumweltministerium.de/meldungen.rss")
    return [it for rec in rss_items(raw)
            if (it := news_item(ctx, rec, "bmukn", "German Federal Environment Ministry (BMUKN)", "DE"))]


ES_KEYS = re.compile(r"cambio climático|emisiones|gases de efecto invernadero|carbono|energía|energética|"
                     r"renovable|hidrógeno|eficiencia energética|residuos|envases|economía circular|"
                     r"sostenibilidad|diligencia debida|deforestación|biodiversidad|comercio de derechos", re.I)


def es_boe(ctx, days):
    end = dt.date.fromisoformat(ctx.today)
    out = []
    for back in range(days):
        day = end - dt.timedelta(days=back)
        if day.weekday() == 6:
            continue
        try:
            data = fetch_json(f"https://www.boe.es/datosabiertos/api/boe/sumario/{day:%Y%m%d}", tries=1)
        except RuntimeError:
            continue
        def as_list(value):
            return value if isinstance(value, list) else [value] if isinstance(value, dict) else []

        for diario in as_list(data.get("data", {}).get("sumario", {}).get("diario")):
            for sec in as_list(diario.get("seccion")):
                if sec.get("codigo") != "1":
                    continue
                for dep in as_list(sec.get("departamento")):
                    for ep in as_list(dep.get("epigrafe")):
                        for it in as_list(ep.get("item")):
                            title = clean(it.get("titulo"))
                            if not ES_KEYS.search(title) or NOT_RELEVANT.search(title):
                                continue
                            topic = topic_for(title)
                            if not topic:
                                continue
                            out.append(item(
                                id=f"boe:{it['identificador']}", title=trim_summary(title, 220),
                                summary=trim_summary(f"Published in the Boletín Oficial del Estado on {fmt_date(day.isoformat())} "
                                                     f"by {dep.get('nombre', '').title()}: {title}"),
                                source="Boletín Oficial del Estado (BOE)", source_url=it.get("url_html") or "",
                                date=day.isoformat(), jurisdiction="ES", topic=topic,
                                status=status_for(title, "enacted")))
    return out


def nl_staatsblad(ctx):
    since = (dt.date.fromisoformat(ctx.today) - dt.timedelta(days=540)).isoformat()
    query = ('c.product-area==officielepublicaties and w.publicatienaam==Staatsblad and dt.date>=' + since +
             ' and (dt.title any "klimaat klimaatwet emissiehandel broeikasgas energie energiewet warmte waterstof '
             'duurzaamheidsrapportage duurzaamheidsverslaggeving circulaire verpakkingen afval ontbossing CO2")')
    url = "https://repository.overheid.nl/sru?" + urllib.parse.urlencode(
        {"query": query, "maximumRecords": "60", "httpAccept": "application/xml"})
    text = fetch(url).decode("utf-8", "replace")
    out = []
    for rec in re.findall(r"<sru:record>(.*?)</sru:record>", text, re.S):
        g = lambda k: clean((re.search(rf"<{k}[^>]*>(.*?)</{k}>", rec, re.S) or [None, ""])[1])
        title, date, ident = g("dcterms:title"), parse_date(g("dcterms:date")), g("dcterms:identifier")
        link = g("gzd:preferredUrl")
        if not ctx.visible(date) or re.search(r"slotwet|suppletoire", title, re.I) or NOT_RELEVANT.search(title):
            continue
        topic = topic_for(title)
        if not topic:
            continue
        out.append(item(
            id=f"stb:{ident}", title=trim_summary(title, 220),
            summary=trim_summary(f"Published in the Staatsblad on {fmt_date(date)}: {title}"),
            source="Staatsblad (officielebekendmakingen.nl)", source_url=link, date=date, jurisdiction="NL",
            topic=topic, status=status_for(title, "enacted")))
    return out


def fr_senat(ctx):
    raw = fetch("https://www.senat.fr/rss/textes.rss")
    out = []
    for rec in rss_items(raw):
        rec["link"] = (rec.get("link") or "").replace("http://", "https://")
        it = news_item(ctx, rec, "senat", "Sénat (French Senate)", "FR", default_status="proposed")
        if it:
            out.append(it)
    return out


def it_governo(ctx):
    raw = fetch("https://www.governo.it/feed/rss")
    return [it for rec in rss_items(raw)
            if (it := news_item(ctx, rec, "governo", "Governo italiano (Presidency of the Council)", "IT"))]


# ---------------------------------------------------------------- Run

SOURCES = [
    # key, name, homepage, snapshot (items missing from a successful run are dropped)
    ("eurlex-acts", "EUR-Lex / Cellar SPARQL: key acts and amendments", "https://publications.europa.eu/webapi/rdf/sparql", True),
    ("eurlex-proposals", "EUR-Lex / Cellar SPARQL: pending Commission proposals", "https://publications.europa.eu/webapi/rdf/sparql", True),
    ("ep-oeil", "European Parliament Legislative Observatory (Open Data API)", "https://data.europarl.europa.eu/", False),
    ("eurlex-national", "EUR-Lex national transposition measures (DE, FR, NL, ES, IT)", "https://eur-lex.europa.eu/", True),
    ("eurlex-oj", "EUR-Lex RSS: Parliament and Council legislation", "https://eur-lex.europa.eu/EN/display-feed.rss?rssId=162", False),
    ("eurlex-ojl", "EUR-Lex RSS: Official Journal L acts", "https://eur-lex.europa.eu/EN/display-feed.rss?rssId=165", False),
    ("eurlex-com", "EUR-Lex RSS: Commission proposals", "https://eur-lex.europa.eu/EN/display-feed.rss?rssId=161", False),
    ("hys", "European Commission: Have Your Say", "https://ec.europa.eu/info/law/better-regulation/have-your-say", True),
    ("press", "European Commission: Press corner", "https://ec.europa.eu/commission/presscorner/", False),
    ("news-clima", "European Commission: DG CLIMA newsroom", "https://ec.europa.eu/newsroom/clima/", False),
    ("news-env", "European Commission: DG ENV newsroom", "https://ec.europa.eu/newsroom/env/", False),
    ("esma", "ESMA news", "https://www.esma.europa.eu/rss.xml", False),
    ("efrag", "EFRAG sustainability reporting news", "https://www.efrag.org/en/news-and-calendar/news", False),
    ("de-bgbl", "Germany: Bundesgesetzblatt", "https://www.recht.bund.de/", False),
    ("de-bmukn", "Germany: Federal Environment Ministry", "https://www.bundesumweltministerium.de/", False),
    ("fr-senat", "France: Sénat bills", "https://www.senat.fr/rss/textes.rss", False),
    ("nl-stb", "Netherlands: Staatsblad", "https://zoek.officielebekendmakingen.nl/", False),
    ("es-boe", "Spain: Boletín Oficial del Estado", "https://www.boe.es/", False),
    ("it-governo", "Italy: Presidency of the Council of Ministers", "https://www.governo.it/", False),
]
BLOCKED = [
    {"name": "Légifrance (France)", "url": "https://www.legifrance.gouv.fr/",
     "reason": "Bot protection returns HTTP 403; its API needs PISTE OAuth credentials."},
    {"name": "Vie-publique.fr (France)", "url": "https://www.vie-publique.fr/",
     "reason": "Requires JavaScript and cookies before serving feeds."},
    {"name": "Gazzetta Ufficiale RSS (Italy)", "url": "https://www.gazzettaufficiale.it/",
     "reason": "RSS address serves an HTML page instead of a feed."},
    {"name": "Italian Environment Ministry (MASE)", "url": "https://www.mase.gov.it/",
     "reason": "Returns HTTP 403 to automated requests."},
    {"name": "EUR-Lex document pages", "url": "https://eur-lex.europa.eu/",
     "reason": "HTML pages sit behind a bot challenge, so summaries come from Cellar metadata, not page text."},
]


def content_hash(it):
    keys = ("title", "summary", "status", "date", "source_url", "topic", "jurisdiction", "procedure_url")
    return hashlib.sha256(json.dumps({k: it.get(k) for k in keys}, sort_keys=True).encode()).hexdigest()[:16]


def collect(ctx, boe_days):
    results, status = {}, {}

    def run(key, fn, *args):
        t0 = time.time()
        try:
            items = fn(ctx, *args)
            results[key] = items
            status[key] = {"ok": True, "count": len(items)}
            log(f"{key}: {len(items)} items in {time.time() - t0:.1f}s")
        except Exception as exc:
            status[key] = {"ok": False, "count": 0, "error": str(exc)[:200]}
            log(f"{key}: FAILED {exc}")

    run("eurlex-acts", eurlex_tracked)
    run("eurlex-proposals", eurlex_proposals)
    try:
        n = ep_procedures(ctx, results.get("eurlex-proposals", []))
        status["ep-oeil"] = {"ok": True, "count": n}
    except Exception as exc:
        status["ep-oeil"] = {"ok": False, "count": 0, "error": str(exc)[:200]}
    run("eurlex-national", eurlex_national)
    run("eurlex-oj", eurlex_rss, 162, "enacted")
    run("eurlex-ojl", eurlex_rss, 165, "enacted")
    run("eurlex-com", eurlex_rss, 161, "proposed")
    run("hys", have_your_say)
    run("press", commission_press)
    run("news-clima", commission_newsroom, "clima", "European Commission · DG CLIMA")
    run("news-env", commission_newsroom, "env", "European Commission · DG ENV")
    run("esma", esma)
    run("efrag", efrag)
    run("de-bgbl", de_bgbl)
    run("de-bmukn", de_bmukn)
    run("fr-senat", fr_senat)
    run("nl-stb", nl_staatsblad)
    run("es-boe", es_boe, boe_days)
    run("it-governo", it_governo)
    return results, status


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--as-of", help="rebuild the data as of YYYY-MM-DD")
    ap.add_argument("--boe-days", type=int, default=10, help="days of the Spanish BOE to scan")
    ap.add_argument("--out", default=str(OUT))
    args = ap.parse_args()
    ctx = Ctx(args.as_of)
    out_path = Path(args.out)
    now = (f"{args.as_of}T06:00:00Z" if args.as_of
           else dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"))

    previous, prev_items = {}, None
    if out_path.exists() and not args.as_of:
        prev = json.loads(out_path.read_text())
        prev_items = prev.get("items", [])
        previous = {it["id"]: it for it in prev_items}

    results, status = collect(ctx, args.boe_days)
    snapshot = {k for k, _, _, snap in SOURCES if snap}
    current = {}
    # Earlier sources win on id clashes (a tracked amendment beats the same act seen in an RSS feed).
    for key, *_ in SOURCES:
        for it in results.get(key, []):
            it["source_key"] = key
            current.setdefault(it["id"], it)

    merged = {}
    for iid, it in current.items():
        it["hash"] = content_hash(it)
        old = previous.get(iid)
        if old and old.get("hash") == it["hash"]:
            it["first_seen"], it["last_changed"] = old["first_seen"], old["last_changed"]
        elif old:
            it["first_seen"], it["last_changed"] = old["first_seen"], now
        else:
            it["first_seen"] = it["last_changed"] = now
        merged[iid] = it
    for iid, old in previous.items():
        if iid in merged:
            continue
        key = old.get("source_key")
        if key in snapshot and status.get(key, {}).get("ok"):
            continue
        merged[iid] = old

    cutoff = (dt.datetime.fromisoformat(now.replace("Z", "+00:00")) - dt.timedelta(days=WINDOW_DAYS)).isoformat()
    for it in merged.values():
        first, changed = it["first_seen"], it["last_changed"]
        if previous and first.replace("Z", "+00:00") >= cutoff:
            it["change"] = "new"
        elif changed != first and changed.replace("Z", "+00:00") >= cutoff:
            it["change"] = "updated"
        else:
            it["change"] = None

    items = sorted(merged.values(), key=lambda x: (x["date"], x["id"]), reverse=True)
    order = ["id", "title", "official_title", "summary", "source", "source_url", "date", "jurisdiction", "topic",
             "status", "tags", "procedure", "procedure_url", "first_seen", "last_changed", "change", "hash",
             "source_key"]
    items = [{k: it[k] for k in order if k in it} for it in items]
    sources = [dict(key=k, name=n, url=u, **status.get(k, {"ok": False, "count": 0, "error": "not run"}))
               for k, n, u, _ in SOURCES]
    ok = sum(1 for s in sources if s["ok"])
    # Leave the file untouched when no item changed, so the workflow has nothing to commit.
    if items == prev_items:
        log(f"no item changed; left {out_path} as is ({ok}/{len(sources)} sources ok)")
        return
    data = {"generated_at": now, "as_of": args.as_of, "window_days": WINDOW_DAYS,
            "baseline": not previous, "sources": sources, "blocked": BLOCKED, "items": items}
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n")
    log(f"wrote {len(items)} items to {out_path} ({ok}/{len(sources)} sources ok)")


if __name__ == "__main__":
    main()
