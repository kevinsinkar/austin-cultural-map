// Builds data/permits.json: for each census tract and year, how many homes
// the City approved on new-construction building permits and how many
// demolition permits it issued, plus what is still open today.
//
//   npm run build:permits                use the cached rows, or fetch if there are none
//   npm run build:permits -- --refresh   fetch the City's file again
//   npm run build:permits -- --geocode   look up permits that still have no point (see below)
//
// Source: City of Austin, "Issued Construction Permits"
// (data.austintexas.gov, dataset 3syk-w9eu; public domain).
//
// PRIVACY. The City's file carries contractors' and applicants' names, phone
// numbers and addresses. This script never asks for those columns. It selects
// nine (permit number, class, work class, status, issue date and year, housing
// units, latitude, longitude) and writes counts per tract. With --geocode it
// also reads the street address of the work site, for permits with no point
// only, and sends those addresses to the Census Bureau's geocoder; they are
// held in memory and written nowhere. No name, phone number, address or point
// reaches data/permits.json.
//
// What is counted (DATA_METHODOLOGY.md §4.4; the choices are this site's own):
//   - Building permits only, work class "New" or "Demolition".
//   - A permit that never authorized work is left out: status void,
//     withdrawn, cancelled, aborted or pending.
//   - "Homes" is the City's housing-units figure summed over new-construction
//     permits. Apartment buildings are filed as commercial permits, so no
//     class is left out.
//   - "Home remodels" are residential building permits whose work class is
//     Remodel, Addition, or Addition and Remodel.
//   - "Open" means the status is Active on the day the rows were fetched:
//     approved, and not yet closed out or expired.
//   - A permit counts toward the tract its point falls in (the shapes the map
//     draws, data/shapes/tracts.min.json).
//
// Points. In December 2026 the City's live file listed about one in seven of
// these permits with no latitude or longitude. Two fills, in this order:
//   1. An earlier full download of the same file, which has the City's own
//      point for most of them: scripts/permit_points_from_download.py.
//   2. --geocode: the Census Bureau's geocoder, from the work site's street
//      address. It misses addresses on streets newer than its files.
// A permit still without a point is counted in `unplaced` and nowhere else,
// and `placedShare` gives, for each year, the share of permits on the map.

import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CACHE_DIR = join(ROOT, "data", "_cache", "permits"); // every file in it is a .csv, which git ignores
const CACHE = join(CACHE_DIR, "building_new_demolition.csv");
const CACHE_REMODEL = join(CACHE_DIR, "building_home_remodels.csv");
const NEEDS = join(CACHE_DIR, "needs_point.csv");
const FILL_DOWNLOAD = join(CACHE_DIR, "points_from_download.csv");
const FILL_GEOCODER = join(CACHE_DIR, "points_from_geocoder.csv");
const OUT = join(ROOT, "data", "permits.json");
const REFRESH = process.argv.includes("--refresh");
const GEOCODE = process.argv.includes("--geocode");

const DATASET = "3syk-w9eu";
const API = `https://data.austintexas.gov/resource/${DATASET}.json`;
const SOURCE = "City of Austin, Issued Construction Permits (data.austintexas.gov, dataset 3syk-w9eu)";
const WHERE = "permit_type_desc='Building Permit' AND work_class in ('New','Demolition')";
// Home remodels and additions: residential building permits only. A commercial
// remodel is most often a tenant fitting out an office or a shop, which says
// little about homes.
const WHERE_REMODEL = "permit_type_desc='Building Permit' AND work_class in ('Remodel','Addition','Addition and Remodel') AND permit_class_mapped='Residential' AND calendar_year_issued >= '1990'";
const FIRST_YEAR = 1990; // the map's slider starts here
const PAGE = 50000;
const COLUMNS = ["permit_number", "permit_class_mapped", "work_class", "status_current", "issue_date", "calendar_year_issued", "housing_units", "latitude", "longitude"];
const NEVER_AUTHORIZED = /void|withdrawn|cancel|aborted|pending/i;
const EOL = String.fromCharCode(10);
const HEADERS = { "User-Agent": "data-build/1.0" };
const today = () => new Date().toISOString().slice(0, 10);
const permitNumber = (r) => String(r.permit_number).replace(/,/g, " ");

async function cityRows(select, where) {
  const out = [];
  for (let offset = 0; ; offset += PAGE) {
    const url = `${API}?` + new URLSearchParams({ $select: select, $where: where, $order: ":id", $limit: String(PAGE), $offset: String(offset) });
    const res = await fetch(url, { headers: HEADERS });
    if (!res.ok) throw new Error(`City data service answered ${res.status} at offset ${offset}`);
    const page = await res.json();
    out.push(...page);
    console.log(`  fetched ${out.length} rows`);
    if (page.length < PAGE) return out;
  }
}

// ── Rows: from the cache, or from the City ──
async function loadSet(cacheFile, where, label) {
  if (!REFRESH && existsSync(cacheFile)) {
    const lines = readFileSync(cacheFile, "utf8").split(EOL).filter(Boolean);
    const got = (lines[0].match(/retrieved (\d{4}-\d{2}-\d{2})/) || [])[1] || statSync(cacheFile).mtime.toISOString().slice(0, 10);
    const set = lines.slice(2).map((l) => {
      const [num, year, date, work, status, units, lat, lng] = l.split(",");
      return { num, year: Number(year) || null, date, work, status, units: Number(units) || 0, lat: Number(lat) || null, lng: Number(lng) || null };
    });
    console.log(`Using ${set.length} cached ${label}, retrieved ${got}. Pass --refresh to fetch again.`);
    return { rows: set, retrieved: got };
  }
  console.log(`Fetching ${label} from the City...`);
  const seen = new Set();
  const set = [];
  for (const r of await cityRows(COLUMNS.join(","), where)) {
    if (seen.has(r.permit_number)) continue;
    seen.add(r.permit_number);
    set.push({
      num: permitNumber(r),
      year: Number(r.calendar_year_issued) || Number(String(r.issue_date || "").slice(0, 4)) || null,
      date: String(r.issue_date || "").slice(0, 10),
      work: r.work_class,
      status: (r.status_current || "").replace(/,/g, " "),
      units: Number(String(r.housing_units ?? "").replace(/,/g, "")) || 0,
      lat: Number(r.latitude) || null,
      lng: Number(r.longitude) || null,
    });
  }
  const got = today();
  mkdirSync(CACHE_DIR, { recursive: true });
  const lines = [`# retrieved ${got}`, "num,year,date,work,status,units,lat,lng"];
  for (const r of set) lines.push([r.num, r.year ?? "", r.date, r.work, r.status, r.units, r.lat ?? "", r.lng ?? ""].join(","));
  writeFileSync(cacheFile, lines.join(EOL) + EOL);
  return { rows: set, retrieved: got };
}
const builtSet = await loadSet(CACHE, WHERE, "new-construction and demolition building permits");
const remodelSet = await loadSet(CACHE_REMODEL, WHERE_REMODEL, "home remodel and addition permits");
const rows = [...builtSet.rows, ...remodelSet.rows];
const retrieved = builtSet.retrieved < remodelSet.retrieved ? builtSet.retrieved : remodelSet.retrieved;

// ── Points the City's live file lacks ──
const readPoints = (file) => new Map(!existsSync(file) ? [] : readFileSync(file, "utf8").split(EOL).slice(1).map((l) => l.trim()).filter(Boolean).map((l) => {
  const [num, lat, lng] = l.split(",");
  return [num, [Number(lat), Number(lng)]];
}));
const needing = rows.filter((r) => (r.lat == null || r.lng == null) && !NEVER_AUTHORIZED.test(r.status));
writeFileSync(NEEDS, needing.map((r) => r.num).join(EOL) + EOL);
const fill = (file) => {
  const points = readPoints(file);
  let n = 0;
  for (const r of needing) {
    if (r.lat != null && r.lng != null) continue;
    const p = points.get(r.num);
    if (p && p[0] && p[1]) { [r.lat, r.lng] = p; n++; }
  }
  return n;
};
const fromDownload = fill(FILL_DOWNLOAD);

if (GEOCODE) {
  const left = needing.filter((r) => r.lat == null || r.lng == null);
  const known = readPoints(FILL_GEOCODER);
  const ask = new Set(left.map((r) => r.num));
  console.log(`Geocoding: ${left.length} permits still have no point.`);
  if (ask.size) {
    const siteColumns = "permit_number,original_address1,original_city,original_state,original_zip";
    const sites = [...(await cityRows(siteColumns, `${WHERE} AND latitude IS NULL`)), ...(await cityRows(siteColumns, `${WHERE_REMODEL} AND latitude IS NULL`))]
      .filter((r) => ask.has(permitNumber(r)) && r.original_address1);
    const clean = (s) => String(s || "").replace(/[",\r\n]/g, " ").trim();
    const found = new Map(known);
    for (let i = 0; i < sites.length; i += 5000) {
      const batch = sites.slice(i, i + 5000);
      // The geocoder matches a street address, not a unit: "13220 MORRIS RD UNIT 2601" is asked as "13220 MORRIS RD".
      const street = (a) => clean(a).replace(/\s+(UNIT|BLDG|BUILDING|STE|SUITE|APT|LOT|#)\b.*$/i, "");
      const file = batch.map((r, k) => [i + k, street(r.original_address1), clean(r.original_city) || "AUSTIN", clean(r.original_state) || "TX", clean(r.original_zip)].join(",")).join(EOL) + EOL;
      const body = new FormData();
      body.append("addressFile", new Blob([file], { type: "text/csv" }), "sites.csv");
      body.append("benchmark", "Public_AR_Current");
      const res = await fetch("https://geocoding.geo.census.gov/geocoder/locations/addressbatch", { method: "POST", body, headers: HEADERS });
      if (!res.ok) throw new Error(`Census geocoder answered ${res.status}`);
      let matched = 0;
      const answer = await res.text();
      const tally = (word) => answer.split(`,"${word}"`).length - 1;
      console.log(`  geocoder answered ${answer.split(EOL).filter(Boolean).length} lines: ${tally("Match")} match, ${tally("No_Match")} no match, ${tally("Tie")} tie`);
      for (const line of answer.split(EOL)) {
        // "id","address given","Match","Exact","address matched","lng,lat",...
        const m = line.match(/^"(\d+)".*?,"Match","[^"]*","[^"]*","(-?[\d.]+),(-?[\d.]+)"/);
        const site = m && sites[Number(m[1])];
        if (site) { found.set(permitNumber(site), [Number(m[3]), Number(m[2])]); matched++; }
      }
      console.log(`  geocoder: ${matched} of ${batch.length} addresses matched`);
    }
    writeFileSync(FILL_GEOCODER, ["permit_number,lat,lng", ...[...found.entries()].map(([num, p]) => [num, p[0], p[1]].join(","))].join(EOL) + EOL);
  }
}
const fromGeocoder = fill(FILL_GEOCODER);
console.log(`${needing.length} authorized permits have no point in the City's live file: ${fromDownload} filled from an earlier download, ${fromGeocoder} from the Census geocoder.`);

// ── How old the building is, for demolition permits still open or issued in the appraisal year ──
// scripts/build_permit_ages.py writes the year the oldest building on the
// parcel was built, from the Travis Central Appraisal District's export. The
// public file gets counts only: how many such permits have a known year, and
// how many of those are OLD_YEARS old or more.
const AGES = join(CACHE_DIR, "demolition_ages.csv");
const OLD_YEARS = 50;
const builtYear = new Map();
let appraisalYear = null;
if (existsSync(AGES)) {
  const ageLines = readFileSync(AGES, "utf8").split(EOL).map((l) => l.trim()).filter(Boolean);
  appraisalYear = Number((ageLines[0].match(/year (\d{4})/) || [])[1]) || null;
  for (const l of ageLines.slice(2)) {
    const [num, y] = l.split(",");
    if (Number(y)) builtYear.set(num, Number(y));
  }
}
const ageTotals = { issued: { permits: 0, known: 0, old: 0 }, open: { permits: 0, known: 0, old: 0 } };

// ── Tracts: which one holds a point ──
const shapes = JSON.parse(readFileSync(join(ROOT, "data", "shapes", "tracts.min.json"), "utf8"));
const inRing = (x, y, ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const tracts = shapes.features.map((f) => {
  const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const poly of polys) for (const [x, y] of poly[0]) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { id: f.properties.region_id, polys, minX, minY, maxX, maxY };
});
const tractAt = (lng, lat) => {
  for (const t of tracts) {
    if (lng < t.minX || lng > t.maxX || lat < t.minY || lat > t.maxY) continue;
    for (const poly of t.polys) {
      if (inRing(lng, lat, poly[0]) && !poly.slice(1).some((hole) => inRing(lng, lat, hole))) return t.id;
    }
  }
  return null;
};

// ── Count ──
const lastYear = rows.reduce((m, r) => (r.year > m ? r.year : m), 0);
const years = [];
for (let y = FIRST_YEAR; y <= lastYear; y++) years.push(y);
const blank = () => years.map(() => 0);
const byTract = new Map();
const tractRow = (id) => {
  if (!byTract.has(id)) byTract.set(id, { homes: blank(), newPermits: blank(), demos: blank(), demosDone: blank(), remodels: blank(), open: { homes: 0, newPermits: 0, demos: 0, remodels: 0 }, age: { issuedKnown: 0, issuedOld: 0, openKnown: 0, openOld: 0 } });
  return byTract.get(id);
};
const unplaced = { neverAuthorized: 0, noPoint: 0, outsideTracts: 0, pointsFromEarlierDownload: fromDownload, pointsFromGeocoder: fromGeocoder };
const totals = { homes: blank(), newPermits: blank(), demos: blank(), remodels: blank() };
const open = { homes: 0, newPermits: 0, demos: 0, remodels: 0 };
const openUnplaced = { newPermits: 0, demos: 0, remodels: 0 };
const noPointByYear = { homes: {}, demos: {}, remodels: {} };
const authorizedByYear = { homes: {}, demos: {}, remodels: {} };
let latestIssue = "";

for (const r of rows) {
  if (NEVER_AUTHORIZED.test(r.status)) { unplaced.neverAuthorized++; continue; }
  if (r.date > latestIssue) latestIssue = r.date;
  const isNew = r.work === "New";
  const kind = isNew ? "homes" : r.work === "Demolition" ? "demos" : "remodels";
  authorizedByYear[kind][r.year] = (authorizedByYear[kind][r.year] || 0) + 1;
  const isOpen = r.status === "Active";
  if (r.lat == null || r.lng == null) {
    unplaced.noPoint++;
    noPointByYear[kind][r.year] = (noPointByYear[kind][r.year] || 0) + 1;
    if (isOpen) openUnplaced[isNew ? "newPermits" : kind]++;
    continue;
  }
  const id = tractAt(r.lng, r.lat);
  if (id == null) { unplaced.outsideTracts++; continue; }
  const t = tractRow(id);
  if (kind === "demos" && appraisalYear) {
    const built = builtYear.get(r.num);
    const old = built ? appraisalYear - built >= OLD_YEARS : false;
    for (const [on, k] of [[r.year === appraisalYear, "issued"], [isOpen, "open"]]) {
      if (!on) continue;
      ageTotals[k].permits++;
      if (!built) continue;
      ageTotals[k].known++;
      t.age[k + "Known"]++;
      if (old) { ageTotals[k].old++; t.age[k + "Old"]++; }
    }
  }
  if (isOpen) {
    if (isNew) { t.open.newPermits++; t.open.homes += r.units; open.newPermits++; open.homes += r.units; }
    else { t.open[kind]++; open[kind]++; }
  }
  const i = r.year - FIRST_YEAR;
  if (!(i >= 0 && i < years.length)) continue;
  if (isNew) {
    t.newPermits[i]++; t.homes[i] += r.units;
    totals.newPermits[i]++; totals.homes[i] += r.units;
  } else if (kind === "demos") {
    t.demos[i]++; totals.demos[i]++;
    if (r.status === "Final" || r.status === "Closed") t.demosDone[i]++;
  } else {
    t.remodels[i]++; totals.remodels[i]++;
  }
}

// The share of each year's authorized permits that could be placed on the map,
// for new construction ("homes") and for demolitions: the two differ, because a
// demolition is at an address that already exists.
const shareOf = (kind) => years.map((y) => (authorizedByYear[kind][y] ? Number((1 - (noPointByYear[kind][y] || 0) / authorizedByYear[kind][y]).toFixed(3)) : 1));
const placedShare = { homes: shareOf("homes"), demos: shareOf("demos"), remodels: shareOf("remodels") };

const out = {
  source: SOURCE,
  retrieved,
  latestIssue,
  years,
  placedShare,
  open,
  openUnplaced,
  unplaced,
  ages: appraisalYear ? { appraisalYear, oldYears: OLD_YEARS, source: `Travis Central Appraisal District, ${appraisalYear} certified appraisal export`, ...ageTotals } : null,
  tracts: Object.fromEntries([...byTract.entries()].sort((a, b) => a[0] - b[0])),
};

// Nothing but numbers may sit under `tracts`: a guard against a future edit
// that adds a text column from the City's file.
const onlyNumbers = (o) => (typeof o === "number" ? true : Array.isArray(o) ? o.every(onlyNumbers) : o && typeof o === "object" ? Object.values(o).every(onlyNumbers) : false);
if (!onlyNumbers(out.tracts)) throw new Error("data/permits.json would hold something other than counts");

writeFileSync(OUT, JSON.stringify(out) + EOL);
const kb = (statSync(OUT).size / 1024).toFixed(0);
const at = (arr, y) => arr[y - FIRST_YEAR];
console.log(`Wrote data/permits.json (${kb} KB): ${byTract.size} of ${tracts.length} tracts have a permit, years ${FIRST_YEAR}-${lastYear}, latest issue date ${latestIssue}.`);
console.log(`Left out: ${unplaced.neverAuthorized} never authorized, ${unplaced.noPoint} with no point, ${unplaced.outsideTracts} outside the mapped tracts.`);
for (const kind of ["homes", "demos", "remodels"]) console.log(`Share placed (${kind === "homes" ? "new construction" : kind === "demos" ? "demolition" : "home remodels"}), last five years: ${years.slice(-5).map((y, i) => `${y} ${(placedShare[kind][years.length - 5 + i] * 100).toFixed(0)}%`).join(", ")}.`);
console.log(`Open on ${retrieved}: ${open.newPermits} new-construction permits (${open.homes} homes), ${open.demos} demolition permits, ${open.remodels} home remodel permits; not placed: ${openUnplaced.newPermits}, ${openUnplaced.demos} and ${openUnplaced.remodels}.`);
if (appraisalYear) console.log(`Building age (oldest on the parcel, ${OLD_YEARS} years or more): ${ageTotals.issued.old} of ${ageTotals.issued.known} known among ${ageTotals.issued.permits} demolition permits issued in ${appraisalYear}; ${ageTotals.open.old} of ${ageTotals.open.known} known among ${ageTotals.open.permits} still open.`);
for (const y of [2000, 2010, 2020, lastYear - 1, lastYear]) console.log(`  ${y}: ${at(totals.newPermits, y)} new-construction permits, ${at(totals.homes, y)} homes, ${at(totals.demos, y)} demolitions, ${at(totals.remodels, y)} home remodels`);
