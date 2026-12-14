#!/usr/bin/env python3
"""Build portfolio/carbon-credits.json for the carbon credit explorer on portfolio/carbon.html.

Source: the Berkeley Carbon Trading Project's Voluntary Registry Offsets Database (VROD), which
harmonizes project, issuance, retirement and buffer data from Verra (VCS), Gold Standard, ACR,
Climate Action Reserve, ART and Isometric. Released under CC BY 4.0.

The script finds the newest VROD workbook linked from the Berkeley page, downloads it and reads the
PROJECTS sheet with the standard library only (an .xlsx file is zipped XML), so the weekly GitHub
Action needs no installs and no secrets. The output carries no run timestamp, so it only changes
when Berkeley publishes a new version.

Usage:
  python3 scripts/carbon_credits.py                    # find and process the newest release
  python3 scripts/carbon_credits.py --xlsx path.xlsx   # process a local copy of the workbook
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import tempfile
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "portfolio" / "carbon-credits.json"
PAGE = "https://gspp.berkeley.edu/berkeley-carbon-trading-project/offsets-database"
USER_AGENT = "Mozilla/5.0 (compatible; carbon-credit-explorer/1.0; +https://aguti.xyz/portfolio/carbon.html)"
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
RELNS = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"

# Registry links that follow a pattern are dropped from the JSON; the explorer rebuilds them from the ID.
LINK_PATTERNS = {
    "VCS": "https://registry.verra.org/verra/public/program/VCS/projects/{n}",
    "GOLD": "https://registry.goldstandard.org/projects?q={id}",
    "CAR": "https://thereserve2.apx.com/mymodule/reg/prjView.asp?id1={n}",
    "ACR": "https://greentrace.ice.com/acr/projects",
    "ART": "https://greentrace.ice.com/art/projects",
}

CERT_TAGS = [
    ("ccp", re.compile(r"ICVCM CCP", re.I)),
    ("corsia", re.compile(r"CORSIA", re.I)),
    ("ccb", re.compile(r"CCB", re.I)),
    ("sdvista", re.compile(r"SD VISta", re.I)),
    ("social", re.compile(r"Social Carbon", re.I)),
    ("art6", re.compile(r"Article (6|Six)", re.I)),
]


def fetch(url: str, dest: Path | None = None) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=180) as resp:
        if dest is None:
            return resp.read()
        with open(dest, "wb") as fh:
            while chunk := resp.read(1 << 20):
                fh.write(chunk)
    return b""


def newest_release() -> tuple[str, str]:
    page = fetch(PAGE).decode("utf-8", "replace")
    found = {}
    for href in re.findall(r'href="([^"]*Voluntary-Registry-Offsets-Database--v(\d{4}-\d{2})\.xlsx)"', page):
        found[href[1]] = urllib.parse.urljoin(PAGE, href[0])
    if not found:
        sys.exit("No VROD workbook link found on " + PAGE)
    version = max(found)
    return version, found[version]


def col_index(ref: str) -> int:
    n = 0
    for ch in ref:
        if not ch.isalpha():
            break
        n = n * 26 + ord(ch) - 64
    return n - 1


def shared_strings(z: zipfile.ZipFile) -> list[str]:
    out = []
    for _, el in ET.iterparse(z.open("xl/sharedStrings.xml")):
        if el.tag == NS + "si":
            out.append("".join(t.text or "" for t in el.iter(NS + "t")))
            el.clear()
    return out


def sheet_path(z: zipfile.ZipFile, name: str) -> str:
    wb = ET.fromstring(z.read("xl/workbook.xml"))
    rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
    targets = {r.get("Id"): r.get("Target") for r in rels}
    for sheet in wb.iter(NS + "sheet"):
        if sheet.get("name", "").strip().upper() == name:
            target = targets[sheet.get(RELNS + "id")].lstrip("/")
            return target if target.startswith("xl/") else "xl/" + target
    sys.exit(f"Sheet {name} not found")


def sheet_rows(z: zipfile.ZipFile, path: str, strings: list[str]):
    for _, el in ET.iterparse(z.open(path)):
        if el.tag != NS + "row":
            continue
        row = {}
        for c in el.findall(NS + "c"):
            kind = c.get("t")
            if kind == "inlineStr":
                row[col_index(c.get("r"))] = "".join(t.text or "" for t in c.iter(NS + "t"))
                continue
            v = c.find(NS + "v")
            if v is None or v.text is None:
                continue
            row[col_index(c.get("r"))] = strings[int(v.text)] if kind == "s" else v.text
        yield row
        el.clear()


def num(value) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return 0.0


def clean(value) -> str:
    return re.sub(r"\s+", " ", str(value or "")).strip()


def sparse(values: list[int], start: int) -> list | None:
    nz = [i for i, v in enumerate(values) if v]
    if not nz:
        return None
    return [start + nz[0], values[nz[0]:nz[-1] + 1]]


class Lookup:
    def __init__(self):
        self.items: list = []
        self.index: dict = {}

    def __call__(self, value):
        if value not in self.index:
            self.index[value] = len(self.items)
            self.items.append(value)
        return self.index[value]


def read_meta(z: zipfile.ZipFile, strings: list[str]) -> dict:
    meta = {"through": "", "citation": ""}
    for row in sheet_rows(z, sheet_path(z, "READ FIRST"), strings):
        text = clean(row.get(0, ""))
        m = re.search(r"through ([A-Z][a-z]+ \d{1,2}, \d{4})", text)
        if m and not meta["through"]:
            meta["through"] = m.group(1)
        if text.startswith(("Pamela", "Barbara")) and "Retrieved from" in text and not meta["citation"]:
            meta["citation"] = text
    return meta


def build(xlsx: Path, version: str, url: str) -> dict:
    z = zipfile.ZipFile(xlsx)
    strings = shared_strings(z)
    meta = read_meta(z, strings)

    header = None
    cols: dict[str, int] = {}
    year_groups: list[list[tuple[int, int]]] = []
    records = []
    for row in sheet_rows(z, sheet_path(z, "PROJECTS"), strings):
        if header is None:
            if clean(row.get(0)) == "Project ID":
                header = row
                group: list[tuple[int, int]] = []
                for i in sorted(row):
                    name = clean(row[i])
                    if re.fullmatch(r"(19|20)\d\d", name):
                        if group and int(name) <= group[-1][1]:
                            year_groups.append(group)
                            group = []
                        group.append((i, int(name)))
                        continue
                    if group:
                        year_groups.append(group)
                        group = []
                    cols.setdefault(name.lower(), i)
                if group:
                    year_groups.append(group)
            continue
        if clean(row.get(0)):
            records.append(row)

    need = ["project id", "project name", "voluntary registry", "arb / wa project", "voluntary status",
            "scope", "type", "reduction / removal", "methodology / protocol", "methodology version",
            "country", "state", "project developer", "total credits issued", "total credits retired",
            "total buffer pool deposits", "reversals covered by buffer pool",
            "reversals not covered by buffer", "first year of project (vintage)", "verifier", "pers",
            "certifications", "registry documents", "poa / vpa status"]
    missing = [n for n in need if n not in cols]
    if missing or len(year_groups) < 4:
        sys.exit(f"Unexpected PROJECTS layout; missing columns {missing}, year groups {len(year_groups)}")
    issued_v, retired_y, remaining_v, issued_y = year_groups[:4]
    years = [y for _, y in issued_v]
    if years != [y for _, y in remaining_v]:
        sys.exit("Vintage columns for issued and remaining credits do not line up")
    y0 = years[0]
    ry0 = retired_y[0][1]
    iy0 = issued_y[0][1]

    def g(row, name):
        return row.get(cols[name])

    statuses, scopes, types, methods, countries, devs, verifiers = (Lookup() for _ in range(7))
    registries: dict[str, int] = {}
    projects = []
    for row in records:
        pid = clean(g(row, "project id"))
        reg = clean(g(row, "voluntary registry"))
        registries[reg] = registries.get(reg, 0) + 1
        scope = clean(g(row, "scope"))
        ptype = clean(g(row, "type"))
        issued = [round(num(row.get(i))) for i, _ in issued_v]
        remaining = [round(num(row.get(i))) for i, _ in remaining_v]
        retired = [max(0, a - b) for a, b in zip(issued, remaining)]
        retired_by_year = [round(num(row.get(i))) for i, _ in retired_y]
        issued_by_year = [round(num(row.get(i))) for i, _ in issued_y]
        certs_raw = clean(g(row, "certifications"))
        certs = [tag for tag, rx in CERT_TAGS if rx.search(certs_raw)]
        link = clean(g(row, "registry documents"))
        n = re.sub(r"\D", "", pid)
        pattern = LINK_PATTERNS.get(reg)
        if pattern and link == pattern.format(id=pid, n=n.lstrip("0") or "0"):
            link = ""
        elif pattern and reg in ("ACR", "ART") and link == pattern:
            link = ""
        vint = sparse(issued, y0)
        rvint = None
        if vint:
            start = vint[0] - y0
            rvint = retired[start:start + len(vint[1])]
        arb = clean(g(row, "arb / wa project"))
        projects.append([
            pid,
            clean(g(row, "project name")),
            reg,
            statuses(clean(g(row, "voluntary status"))),
            scopes(scope),
            types(ptype),
            clean(g(row, "reduction / removal")),
            methods(clean(g(row, "methodology / protocol"))),
            clean(g(row, "methodology version")),
            countries(clean(g(row, "country")) or "Unknown"),
            clean(g(row, "state")).title(),
            devs(clean(g(row, "project developer"))),
            verifiers(clean(g(row, "verifier"))),
            round(num(g(row, "total credits issued"))),
            round(num(g(row, "total credits retired"))),
            round(num(g(row, "total buffer pool deposits"))),
            round(num(g(row, "reversals covered by buffer pool"))),
            round(num(g(row, "reversals not covered by buffer"))),
            round(num(g(row, "pers"))),
            "" if arb == "No" else arb,
            clean(g(row, "poa / vpa status")),
            certs,
            link,
            vint[0] if vint else 0,
            vint[1] if vint else [],
            rvint or [],
            sparse(retired_by_year, ry0) or [],
            sparse(issued_by_year, iy0) or [],
        ])

    rr = {"Reduction": "R", "Impermanent Removal": "I", "Long-Duration Removal": "L", "Mixed": "M"}
    for p in projects:
        p[6] = rr.get(p[6], p[6])

    return {
        "meta": {
            "dataset": "Voluntary Registry Offsets Database",
            "publisher": "Berkeley Carbon Trading Project, UC Berkeley",
            "version": "v" + version,
            "through": meta["through"],
            "source_page": PAGE,
            "file": url,
            "license": "CC BY 4.0",
            "citation": meta["citation"],
            "registries": dict(sorted(registries.items(), key=lambda kv: -kv[1])),
            "link_patterns": LINK_PATTERNS,
            "fields": ["id", "name", "registry", "status", "scope", "type", "reduction_removal",
                       "methodology", "methodology_version", "country", "state", "developer",
                       "verifier", "issued", "retired", "buffer", "reversals_buffer",
                       "reversals_uncovered", "pers", "arb_wa", "poa", "certifications",
                       "link_override", "first_vintage", "issued_by_vintage",
                       "retired_by_vintage", "retired_by_year", "issued_by_year"],
        },
        "statuses": statuses.items,
        "scopes": scopes.items,
        "types": types.items,
        "methodologies": methods.items,
        "countries": countries.items,
        "developers": devs.items,
        "verifiers": verifiers.items,
        "projects": projects,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--xlsx", type=Path)
    parser.add_argument("--version", help="VROD version label for --xlsx, e.g. 2026-10")
    args = parser.parse_args()

    if args.xlsx:
        m = re.search(r"v(\d{4}-\d{2})", args.xlsx.name)
        version = args.version or (m.group(1) if m else "unknown")
        url = urllib.parse.urljoin(PAGE, f"/assets/uploads/page/Voluntary-Registry-Offsets-Database--v{version}.xlsx")
        data = build(args.xlsx, version, url)
    else:
        version, url = newest_release()
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "vrod.xlsx"
            print(f"Downloading VROD v{version} from {url}")
            fetch(url, path)
            data = build(path, version, url)

    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"Wrote {OUT.relative_to(ROOT)}: {len(data['projects'])} projects, VROD {data['meta']['version']}")


if __name__ == "__main__":
    main()
