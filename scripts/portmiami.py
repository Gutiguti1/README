"""Refresh only the public reports that need a server or a regional subset."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta
import html
import json
from pathlib import Path
import re
import subprocess
import sys
import time


def get(url):
    return subprocess.check_output([
        "curl", "-q", "-fsSL", "--proto", "=https", "--max-time", "25",
        "--user-agent", "PortMiamiDigitalTwin/1.0 (https://aguti.xyz/portfolio/portmiami.html)", url
    ]).decode("utf-8", "replace")


def cranes():
    doc = get("https://www.cranemgt.com/")
    text = " ".join(html.unescape(re.sub("<[^>]+>", " ", doc)).split())
    lines = re.findall(r"\bC(\d+) Wharf (\d) · (.{1,140}?)(?= C\d+ Wharf | Shutdown schedule| Live vessel activity)", text)
    records = {int(i): dict(id=int(i), wharf=int(w), report=state) for i, w, state in lines}
    if set(records) != set(range(4, 17)):
        raise ValueError("Incomplete crane inventory")
    return list(records.values())


def sky():
    obs = json.loads(get("https://aviationweather.gov/api/data/metar?ids=KMIA&format=json"))[0]
    return {k: obs.get(k) for k in ("obsTime", "visib", "cover", "wxString")}


def storms():
    rows = json.loads(get("https://www.nhc.noaa.gov/CurrentStorms.json"))["activeStorms"]
    if not isinstance(rows, list):
        raise ValueError("Missing advisory list")
    fields = ("id", "name", "classification", "latitudeNumeric", "longitudeNumeric", "latitude", "longitude")
    return [{k: s[k] for k in fields if k in s} for s in rows
            if s.get("basin") == "AL" or str(s.get("id", "")).lower().startswith("al")]


def air_quality():
    rows = []
    for line in get("https://files.airnowtech.org/airnow/today/reportingarea.dat").splitlines():
        r = line.split("|")
        if len(r) < 14 or r[7:9] != ["Miami", "FL"] or r[5] != "O" or not r[12].isdigit():
            continue
        if r[3] not in ("EST", "EDT"):
            continue
        stamp = datetime.strptime(r[1]+" "+r[2], "%m/%d/%y %H:%M")
        stamp = stamp.replace(tzinfo=timezone(timedelta(hours=-5 if r[3] == "EST" else -4)))
        rows.append(dict(observed=stamp.isoformat(), pollutant=r[11], aqi=int(r[12]), category=r[13]))
    if not rows:
        raise ValueError("No Miami air observations")
    return sorted(rows, key=lambda row: row["aqi"], reverse=True)


def refresh(path):
    reports = json.loads(path.read_text()) if path.exists() else {}
    sources = {"cranes": cranes, "sky": sky, "storms": storms, "aqi": air_quality}
    with ThreadPoolExecutor(max_workers=4) as pool:
        jobs = {key: pool.submit(load) for key, load in sources.items()}
        errors = []
        for key, job in jobs.items():
            try:
                reports[key] = dict(data=job.result(), fetched=int(time.time()))
            except (subprocess.SubprocessError, OSError, KeyError, IndexError, ValueError, TypeError) as error:
                # Keep the old timestamp so stale reports cannot trigger a lift.
                print(f"::warning::{key} unavailable: {type(error).__name__}")
                errors.append(key)
    if len(errors) == len(sources):
        raise SystemExit("All providers unavailable")
    path.write_text(json.dumps(reports, allow_nan=False, indent=2) + "\n")


if __name__ == "__main__":
    refresh(Path(sys.argv[1]))
