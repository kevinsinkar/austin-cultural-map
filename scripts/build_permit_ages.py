#!/usr/bin/env python3
"""How old is the building a demolition permit is for?

For demolition permits that are still open or were issued in the appraisal
year, this looks up the parcel in the Travis Central Appraisal District's
public export and writes the year the oldest building on it was built.

Usage (the export is not in the repository; run python with -I):
  python -I scripts/build_permit_ages.py path/to/certified_export.zip

  The export is the "Certified Appraisal Export" on traviscad.org/publicinformation
  (about 530 MB). Its year (2026 for the July 2026 file) is read from the file.

Writes  data/_cache/permits/demolition_ages.csv   permit_number,year_built
        (git-ignored; scripts/build_permits.mjs and build_permit_watch.mjs read it)

Sources: City of Austin, Issued Construction Permits (dataset 3syk-w9eu), for
each permit's appraisal-district property ID; Travis Central Appraisal
District, certified appraisal export, for the year built.

PRIVACY. The export's property file carries owners' names and mailing
addresses. This script cuts two fields out of each line by position, the
property ID and the geographic ID, and never reads the rest. From the
improvement file it cuts the property ID and the year built. Nothing else is
read, kept or written.

What the year means (this site's own choices, DATA_METHODOLOGY.md §12.4):
  - The export lists buildings standing on January 1 of its year. A building
    torn down before then is not in it, so only permits still open, or issued
    in the export's year, are looked up.
  - A parcel can hold several buildings. The year written is the earliest
    year built among them: the oldest building on the parcel, which is not
    always the one the permit is for.
  - Travis County parcels only. A permit with no property ID, or one the
    export does not list, gets no year.
"""
import csv
import json
import os
import re
import sys
import urllib.parse
import urllib.request
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "..", "data", "_cache", "permits")
OUT = os.path.join(CACHE, "demolition_ages.csv")
API = "https://data.austintexas.gov/resource/3syk-w9eu.json?"

# Positions from the district's export layout (Legacy 8.0.33), 1-based inclusive.
PROP_ID = (1, 12)
PROP_YEAR = (18, 22)
PROP_GEO_ID = (547, 596)
DET_PROP_ID = (1, 12)
DET_YEAR_BUILT = (86, 89)


def cut(line, span):
    return line[span[0] - 1:span[1]].decode("latin-1").strip()


def key(text):
    return re.sub(r"[^0-9A-Za-z]", "", text or "").upper()


def member(z, short):
    hits = [n for n in z.namelist() if os.path.basename(n).upper() == short]
    if len(hits) != 1:
        sys.exit("Expected one %s in the export, found %d" % (short, len(hits)))
    return hits[0]


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    z = zipfile.ZipFile(sys.argv[1])
    prop_name = member(z, "PROP.TXT")
    det_name = member(z, "IMP_DET.TXT")

    with z.open(prop_name) as f:
        export_year = int(cut(f.readline(), PROP_YEAR) or 0)
    print("export year:", export_year)

    where = ("permit_type_desc='Building Permit' AND work_class='Demolition' "
             "AND (status_current='Active' OR calendar_year_issued='%d')" % export_year)
    url = API + urllib.parse.urlencode({"$select": "permit_number,tcad_id,status_current", "$where": where, "$limit": "20000"})
    req = urllib.request.Request(url, headers={"User-Agent": "data-build/1.0"})
    with urllib.request.urlopen(req, timeout=120) as r:
        permits = json.load(r)
    permits = [p for p in permits if not re.search(r"void|withdrawn|cancel|aborted|pending", p.get("status_current", ""), re.I)]
    wanted = {}
    for p in permits:
        k = key(p.get("tcad_id"))
        if k:
            wanted.setdefault(k, []).append(p["permit_number"].replace(",", " "))
    print("demolition permits looked up:", len(permits), "| with a property ID:", sum(len(v) for v in wanted.values()))

    # Property file: which property IDs carry the geographic IDs we need.
    prop_of = {}
    with z.open(prop_name) as f:
        for line in f:
            geo = key(cut(line, PROP_GEO_ID))
            if geo in wanted:
                prop_of.setdefault(cut(line, PROP_ID), geo)
    print("parcels found in the export:", len(set(prop_of.values())), "of", len(wanted))

    # Improvement detail file: the earliest year built on each of those parcels.
    oldest = {}
    with z.open(det_name) as f:
        for line in f:
            pid = cut(line, DET_PROP_ID)
            if pid not in prop_of:
                continue
            y = cut(line, DET_YEAR_BUILT)
            if y.isdigit() and 1800 <= int(y) <= export_year:
                geo = prop_of[pid]
                if geo not in oldest or int(y) < oldest[geo]:
                    oldest[geo] = int(y)

    os.makedirs(CACHE, exist_ok=True)
    rows = 0
    with open(OUT, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["# appraisal export year %d" % export_year])
        w.writerow(["permit_number", "year_built"])
        for geo, numbers in sorted(wanted.items()):
            for num in numbers:
                if geo in oldest:
                    w.writerow([num, oldest[geo]])
                    rows += 1
    print("permits given a year built:", rows, "| written to data/_cache/permits/demolition_ages.csv")


if __name__ == "__main__":
    main()
