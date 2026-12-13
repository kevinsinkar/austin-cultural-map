#!/usr/bin/env python3
"""
Build private/equity_audit.json from Preservation Austin's equity audit folder.

The folder is a Google Drive export kept in the project root and ignored by
git ("01_Equity Audit*/"). It holds the committee's planning notes, the
tracker of audit areas, survey reports and four spreadsheets. This script
reads the tracker and the spreadsheets and writes a summary that presenter
mode shows on its Equity audit page (components/EquityAuditView.jsx).

What it keeps, and what it leaves out:
  - Audit areas: the tracker as written (area, reviewer, staff, data, status).
  - Files: the name, folder and size of every file, so the page can list
    what is on hand. No file contents.
  - Grants: one row per application WITHOUT the applicant's name or street
    address (cycle, type, ZIP, district, the two equity columns, outcome,
    dollars).
  - Advocacy letters and Legacy Business Month: the rows as written; both
    are things Preservation Austin has published.
  - Members: COUNTS ONLY, by year and five-digit ZIP code. No names.

Nothing here is read by a public build: the output goes to the git-ignored
private/ folder and loads only under `npm run present` (vite.config.js).

Usage:  python scripts/build_equity_audit.py        (no third-party packages)
"""

import datetime
import glob
import json
import os
import re
import sys
import zipfile
from xml.etree import ElementTree as ET

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.join(ROOT, "private", "equity_audit.json")

NS = {
    "m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    "p": "http://schemas.openxmlformats.org/package/2006/relationships",
}
M = "{%s}" % NS["m"]


# ── Reading .xlsx with the standard library ──────────────────────────────

def _col(ref):
    n = 0
    for ch in re.match(r"[A-Z]+", ref).group(0):
        n = n * 26 + (ord(ch) - 64)
    return n - 1


def read_workbook(path):
    """[(sheet name, [row, ...])]; each row a list of strings, '' where empty."""
    sheets = []
    with zipfile.ZipFile(path) as z:
        shared = []
        if "xl/sharedStrings.xml" in z.namelist():
            for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", NS):
                shared.append("".join(t.text or "" for t in si.iter(M + "t")))
        book = ET.fromstring(z.read("xl/workbook.xml"))
        rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
        target = {r.get("Id"): r.get("Target") for r in rels.findall("p:Relationship", NS)}
        for sheet in book.find("m:sheets", NS):
            t = target[sheet.get("{%s}id" % NS["r"])]
            member = t.lstrip("/") if t.startswith("/") else "xl/" + t
            rows = []
            for row in ET.fromstring(z.read(member)).iter(M + "row"):
                cells = {}
                for c in row.findall("m:c", NS):
                    v = c.find("m:v", NS)
                    kind = c.get("t")
                    if kind == "s" and v is not None:
                        val = shared[int(v.text)]
                    elif kind == "inlineStr":
                        val = "".join(t.text or "" for t in c.iter(M + "t"))
                    else:
                        val = v.text if v is not None else ""
                    if val and str(val).strip():
                        cells[_col(c.get("r"))] = str(val).strip()
                if cells:
                    rows.append([cells.get(i, "") for i in range(max(cells) + 1)])
            sheets.append((sheet.get("name"), rows))
    return sheets


def cell(row, i):
    return row[i] if i is not None and i < len(row) else ""


def whole(text):
    """'2026.0' -> '2026'; anything else unchanged."""
    return re.sub(r"\.0$", "", text) if re.fullmatch(r"\d+\.0", text or "") else (text or "")


def number(text):
    try:
        return round(float(text), 2)
    except (TypeError, ValueError):
        return None


def zip5(text):
    m = re.match(r"\s*(\d{5})", whole(text))
    return m.group(1) if m else None


def find_one(folder, pattern):
    hits = sorted(glob.glob(os.path.join(folder, "**", pattern), recursive=True))
    return hits[0] if hits else None


def header_index(rows, wanted):
    """Find the heading row; return (its position, {wanted name: column})."""
    for at, row in enumerate(rows):
        low = [c.strip().lower() for c in row]
        if all(any(w in c for c in low) for w in wanted.values()):
            return at, {k: next(i for i, c in enumerate(low) if w in c) for k, w in wanted.items()}
    return None, {}


# ── The pieces ───────────────────────────────────────────────────────────

def read_tracker(path):
    rows = read_workbook(path)[0][1]
    areas, references, period = [], [], None
    category, in_refs = None, False
    for row in rows:
        first = cell(row, 0)
        if first.lower().startswith("review period"):
            period = first.split(":", 1)[-1].strip()
        elif first.lower().startswith("other references"):
            in_refs = True
        elif in_refs:
            references.append(" ".join(c for c in row if c))
        elif cell(row, 1).lower().startswith("responsible for review"):
            category = first
        elif category:
            areas.append({
                "category": category, "area": first,
                "reviewer": cell(row, 1), "staff": cell(row, 2),
                "data": cell(row, 3), "status": cell(row, 4),
            })
    return {"period": period, "areas": areas, "references": references}


def list_files(folder):
    files = []
    for base, _, names in os.walk(folder):
        for name in sorted(names):
            full = os.path.join(base, name)
            rel = os.path.relpath(base, folder).replace("\\", "/")
            files.append({
                "folder": "" if rel == "." else rel,
                "name": name,
                "kind": os.path.splitext(name)[1].lstrip(".").lower(),
                "bytes": os.path.getsize(full),
            })
    return sorted(files, key=lambda f: (f["folder"], f["name"]))


def read_grants(path):
    rows = read_workbook(path)[0][1]
    at, col = header_index(rows, {
        "n": "#", "cycle": "cycle", "type": "type of project", "zip": "zip", "district": "council district",
        "team": "applicant /project team", "heritage": "underrepresented heritage",
        "funded": "funded", "requested": "amount requested", "awarded": "amount awarded", "paid": "amount paid",
    })
    if at is None:
        raise SystemExit("grants: heading row not found")
    out = []
    for row in rows[at + 1:]:
        # Applications are numbered; the unnumbered rows under them are the
        # spreadsheet's own totals.
        if number(cell(row, col["n"])) is None or not cell(row, col["cycle"]):
            continue
        out.append({
            "cycle": cell(row, col["cycle"]),
            "type": cell(row, col["type"]),
            "zip": zip5(cell(row, col["zip"])),
            "district": whole(cell(row, col["district"])) or None,
            "team": cell(row, col["team"]) or None,
            "heritage": cell(row, col["heritage"]) or None,
            "funded": cell(row, col["funded"]) or None,
            "requested": number(cell(row, col["requested"])),
            "awarded": number(cell(row, col["awarded"])),
            "paid": number(cell(row, col["paid"])),
        })
    return out


def fiscal_year(date_text):
    """Preservation Austin's year runs September to August (tracker: FY22 = Sep 2021-Aug 2022)."""
    m = re.match(r"(\d{4})\.(\d{1,2})", date_text or "")
    if not m:
        return None
    year, month = int(m.group(1)), int(m.group(2))
    return year + 1 if month >= 9 else year


def read_letters(path):
    rows = read_workbook(path)[0][1]
    at, col = header_index(rows, {"date": "date", "subject": "subject", "uh": "uh", "notes": "notes"})
    if at is None:
        raise SystemExit("letters: heading row not found")
    out = []
    for row in rows[at + 1:]:
        if not cell(row, col["subject"]):
            continue
        out.append({
            "date": cell(row, col["date"]),
            "fy": fiscal_year(cell(row, col["date"])),
            "subject": cell(row, col["subject"]),
            "uh": whole(cell(row, col["uh"])) == "1",
            "notes": cell(row, col["notes"]) or None,
        })
    return out


def read_businesses(path):
    rows = read_workbook(path)[0][1]
    at, col = header_index(rows, {"year": "year featured", "business": "business", "district": "council district", "uh": "uh", "notes": "notes"})
    if at is None:
        raise SystemExit("legacy businesses: heading row not found")
    out, year = [], None
    for row in rows[at + 1:]:
        if cell(row, col["year"]):
            year = whole(cell(row, col["year"]))  # the year is written once, on the first row of each group
        if not cell(row, col["business"]):
            continue
        out.append({
            "year": int(year) if year and year.isdigit() else None,
            "business": cell(row, col["business"]),
            "district": cell(row, col["district"]) or None,
            "uh": whole(cell(row, col["uh"])) == "1",
            "notes": cell(row, col["notes"]) or None,
        })
    return out


def read_members(path):
    """Counts only. Names in the spreadsheet are never copied out."""
    years = {}
    for name, rows in read_workbook(path):
        at, col = header_index(rows, {"zip": "zip"})
        if at is None:
            continue
        low = [c.strip().lower() for c in rows[at]]
        kind_col = next((i for i, c in enumerate(low) if "account type" in c), None)
        zips, kinds, total, no_zip = {}, {}, 0, 0
        for row in rows[at + 1:]:
            total += 1
            z = zip5(cell(row, col["zip"]))
            if z:
                zips[z] = zips.get(z, 0) + 1
            else:
                no_zip += 1
            if kind_col is not None:
                k = cell(row, kind_col) or "Not stated"
                kinds[k] = kinds.get(k, 0) + 1
        years[name] = {"total": total, "noZip": no_zip, "types": kinds or None, "zips": dict(sorted(zips.items()))}
    return years


def main():
    exports = sorted(glob.glob(os.path.join(ROOT, "01_Equity Audit*")))
    exports = [e for e in exports if os.path.isdir(e)]
    if not exports:
        raise SystemExit("No '01_Equity Audit*' folder in the project root. Nothing written.")
    export = exports[-1]
    inner = os.path.join(export, "01_Equity Audit")
    folder = inner if os.path.isdir(inner) else export

    def need(pattern):
        path = find_one(folder, pattern)
        if not path:
            print(f"  (not found: {pattern})")
        return path

    tracker = need("*Audit Areas*tracker*.xlsx")
    grants = need("*State of the Grant Program*.xlsx")
    letters = need("Advocacy Letters*.xlsx")
    businesses = need("Business List*.xlsx")
    members = need("Members zip codes*.xlsx")

    out = {
        "source": {"folder": os.path.basename(export), "built": datetime.date.today().isoformat()},
        "tracker": read_tracker(tracker) if tracker else None,
        "files": list_files(folder),
        "grants": read_grants(grants) if grants else None,
        "letters": read_letters(letters) if letters else None,
        "businesses": read_businesses(businesses) if businesses else None,
        "members": read_members(members) if members else None,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(out, fh, indent=1, ensure_ascii=False)
        fh.write("\n")

    t = out["tracker"] or {"areas": []}
    print(f"Wrote {os.path.relpath(OUT, ROOT)} from '{out['source']['folder']}'")
    print(f"  audit areas: {len(t['areas'])} ({sum(1 for a in t['areas'] if a['status'])} with a status)")
    print(f"  files: {len(out['files'])} ({sum(1 for f in out['files'] if f['bytes'] == 0)} empty)")
    print(f"  grant applications: {len(out['grants'] or [])}")
    print(f"  advocacy letters: {len(out['letters'] or [])}")
    print(f"  legacy businesses: {len(out['businesses'] or [])}")
    for year, m in (out["members"] or {}).items():
        print(f"  members {year}: {m['total']} ({len(m['zips'])} ZIP codes, {m['noZip']} without one)")


if __name__ == "__main__":
    sys.exit(main())
