// Builds private/permit_watch.json: open demolition permits that lie close to
// a tracked legacy business or a Preservation Austin listing.
//
//   npm run build:watch       (run `npm run build:permits -- --refresh` first for fresh permits)
//
// PRESENTER MODE ONLY. The output is written to the git-ignored private/
// folder, loaded through the @private/permit-watch alias (vite.config.js), and
// replaced by an empty stand-in in public builds. It holds the work site's
// street address, the permit number and a link to the City's own record, so a
// committee member can open the record. It holds no contractor's or
// applicant's name or phone number: those columns are never requested.
//
// Source: City of Austin, "Issued Construction Permits" (dataset 3syk-w9eu).
//
// What is listed (the choices are this site's own, DATA_METHODOLOGY.md §12.4):
//   - Demolition building permits whose status is Active: approved, not yet
//     closed out or expired.
//   - A permit is listed when its point lies within WATCH_METRES of an
//     operating tracked business, or of a Preservation Austin listing that has
//     a street address. Nearness is not identity: a permit next door is listed
//     too, which is the point of a watch list, and the view says so.
//   - `sameAddress` marks a permit whose street address matches the place's.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CACHE_DIR = join(ROOT, "data", "_cache", "permits");
const OUT = join(ROOT, "private", "permit_watch.json");
const WATCH_METRES = 100;
const EOL = String.fromCharCode(10);
const HEADERS = { "User-Agent": "data-build/1.0" };
const load = async (rel) => import(pathToFileURL(join(ROOT, rel)).href);

// ── Open demolition permits with a point, from the permits cache ──
const cacheFile = join(CACHE_DIR, "building_new_demolition.csv");
if (!existsSync(cacheFile)) throw new Error("No permits cache. Run `npm run build:permits` first.");
const cacheLines = readFileSync(cacheFile, "utf8").split(EOL).filter(Boolean);
const retrieved = (cacheLines[0].match(/retrieved (\d{4}-\d{2}-\d{2})/) || [])[1] || "";
const filled = new Map();
for (const f of ["points_from_download.csv", "points_from_geocoder.csv"]) {
  if (!existsSync(join(CACHE_DIR, f))) continue;
  for (const l of readFileSync(join(CACHE_DIR, f), "utf8").split(EOL).slice(1)) {
    const [num, lat, lng] = l.trim().split(",");
    if (num && Number(lat) && Number(lng) && !filled.has(num)) filled.set(num, [Number(lat), Number(lng)]);
  }
}
// Year the oldest building on the parcel was built (scripts/build_permit_ages.py), where known.
const builtYear = new Map();
if (existsSync(join(CACHE_DIR, "demolition_ages.csv"))) {
  for (const l of readFileSync(join(CACHE_DIR, "demolition_ages.csv"), "utf8").split(EOL).slice(2)) {
    const [num, y] = l.trim().split(",");
    if (Number(y)) builtYear.set(num, Number(y));
  }
}
const open = new Map();
let openTotal = 0;
for (const l of cacheLines.slice(2)) {
  const [num, , date, work, status, , lat, lng] = l.split(",");
  if (work !== "Demolition" || status !== "Active") continue;
  openTotal++;
  const p = Number(lat) && Number(lng) ? [Number(lat), Number(lng)] : filled.get(num);
  if (p) open.set(num, { number: num, issued: date, lat: p[0], lng: p[1], ...(builtYear.has(num) ? { built: builtYear.get(num) } : {}) });
}

// ── Their street address and the City's record, from the City ──
const url = "https://data.austintexas.gov/resource/3syk-w9eu.json?" + new URLSearchParams({
  $select: "permit_number,original_address1,original_zip,link",
  $where: "permit_type_desc='Building Permit' AND work_class='Demolition' AND status_current='Active'",
  $limit: "5000",
});
const res = await fetch(url, { headers: HEADERS });
if (!res.ok) throw new Error(`City data service answered ${res.status}`);
const linkOf = (v) => (typeof v === "string" ? v : v?.url || "");
for (const r of await res.json()) {
  const p = open.get(String(r.permit_number).replace(/,/g, " "));
  if (p) Object.assign(p, { address: (r.original_address1 || "").trim(), zip: (r.original_zip || "").trim(), link: linkOf(r.link) });
}

// ── Tracked places ──
const { LEGACY_OPERATING } = await load("data/businesses.js");
const { PA_ALL } = await load("data/preservationAustin.js");
// A street address starts with a house number. "E 10th St, East Austin" names a
// street, not a building: its pin is approximate, so it is not watched.
const streetAddress = (a) => /^\s*\d+\s/.test(a || "");
const places = [
  ...LEGACY_OPERATING.filter((b) => b.lat && b.lng && streetAddress(b.address)).map((b) => ({ kind: "business", id: b.id, name: b.name, address: b.address, lat: b.lat, lng: b.lng, since: b.sinceHere ?? null, sinceLabel: b.sinceHereLabel ?? null })),
  ...PA_ALL.filter((i) => i.lat && i.lng && streetAddress(i.address)).map((i) => ({ kind: i.type, id: i.id, name: i.name, address: i.address, lat: i.lat, lng: i.lng, year: i.year })),
];

const metres = (a, b) => {
  const dy = (a.lat - b.lat) * 111320;
  const dx = (a.lng - b.lng) * 111320 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dx, dy);
};
// "1104 East 11th Street, Unit B" and "1104 E 11TH ST" both become "1104 E 11TH".
const norm = (a) => String(a || "").toUpperCase().replace(/[.,#]/g, " ")
  .replace(/\b(EAST)\b/g, "E").replace(/\b(WEST)\b/g, "W").replace(/\b(NORTH)\b/g, "N").replace(/\b(SOUTH)\b/g, "S")
  .replace(/\s+(STREET|ST|AVENUE|AVE|ROAD|RD|BOULEVARD|BLVD|DRIVE|DR|LANE|LN|UNIT|BLDG|STE)\b.*$/, "")
  .replace(/\s+/g, " ").trim();

// ── Which tract a permit is in (the shapes the map draws) ──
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
const tractAt = (lng, lat) => {
  for (const f of shapes.features) {
    const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const poly of polys) {
      if (inRing(lng, lat, poly[0]) && !poly.slice(1).some((hole) => inRing(lng, lat, hole))) return f.properties.region_id;
    }
  }
  return null;
};

// ── The list ──
const permits = [];
for (const p of open.values()) {
  const near = places
    .map((pl) => ({ pl, m: metres(p, pl) }))
    .filter((x) => x.m <= WATCH_METRES)
    .sort((a, b) => a.m - b.m)
    .map(({ pl, m }) => ({
      kind: pl.kind, id: pl.id, name: pl.name, address: pl.address,
      metres: Math.round(m),
      sameAddress: !!p.address && norm(p.address) === norm(pl.address),
      ...(pl.since ? { since: pl.since, sinceLabel: pl.sinceLabel || String(pl.since) } : {}),
      ...(pl.year ? { year: pl.year } : {}),
    }));
  if (near.length) permits.push({ ...p, lat: Number(p.lat.toFixed(5)), lng: Number(p.lng.toFixed(5)), region_id: tractAt(p.lng, p.lat), near });
}
permits.sort((a, b) => a.near[0].metres - b.near[0].metres);

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify({
  source: "City of Austin, Issued Construction Permits (data.austintexas.gov)",
  retrieved,
  built: new Date().toISOString().slice(0, 10),
  metres: WATCH_METRES,
  openDemolitions: openTotal,
  openWithPoint: open.size,
  permits,
}, null, 1) + EOL);
console.log(`Wrote private/permit_watch.json: ${permits.length} of ${open.size} open demolition permits lie within ${WATCH_METRES} m of a tracked place (${openTotal} open in all, permits retrieved ${retrieved}).`);
console.log(`  at the same address as a tracked place: ${permits.filter((p) => p.near.some((n) => n.sameAddress)).length}; near a business: ${permits.filter((p) => p.near.some((n) => n.kind === "business")).length}; near a listing: ${permits.filter((p) => p.near.some((n) => n.kind !== "business")).length}`);
