#!/usr/bin/env python3
"""Recover map points for permits the City's live file lists without one.

In December 2026 the City's live "Issued Construction Permits" file listed
about one in seven new-construction and demolition building permits with no
latitude or longitude. An earlier full download of the same file (March 2026)
has a point for most of them. This script reads such a download and writes
the points it finds, for scripts/build_permits.mjs to use.

Usage (the download is not in the repository; run python with -I):
  python -I scripts/permit_points_from_download.py data/Issued_Construction_Permits_YYYYMMDD.csv

Reads   data/_cache/permits/needs_point.csv        (written by build_permits.mjs: permit numbers only)
Writes  data/_cache/permits/points_from_download.csv   permit_number,lat,lng

Only the permit number, latitude and longitude columns of the download are
read. Both files are git-ignored (*.csv).
"""
import csv
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "..", "data", "_cache", "permits")
NEEDS = os.path.join(CACHE, "needs_point.csv")
OUT = os.path.join(CACHE, "points_from_download.csv")


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    with open(NEEDS, newline="", encoding="utf-8") as f:
        wanted = {line.strip() for line in f if line.strip() and not line.startswith("#")}
    print("permits needing a point:", len(wanted))

    csv.field_size_limit(1 << 30)
    found = {}
    with open(sys.argv[1], newline="", encoding="utf-8", errors="replace") as f:
        reader = csv.reader(f)
        head = next(reader)
        col = {name: i for i, name in enumerate(head)}
        c_num, c_lat, c_lng = col["Permit Num"], col["Latitude"], col["Longitude"]
        for row in reader:
            if len(row) <= c_lng:
                continue
            num = row[c_num]
            if num in wanted and num not in found:
                lat, lng = row[c_lat].strip(), row[c_lng].strip()
                if lat and lng:
                    found[num] = (lat, lng)

    with open(OUT, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["permit_number", "lat", "lng"])
        for num in sorted(found):
            w.writerow([num, found[num][0], found[num][1]])
    print("points found in the download:", len(found), "| still without a point:", len(wanted) - len(found))


if __name__ == "__main__":
    main()
