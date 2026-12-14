// City permits layer: what the map draws from data/permits.json.
//
// The file is built by scripts/build_permits.mjs from the City of Austin's
// "Issued Construction Permits" and holds counts per census tract only: no
// name, phone number, address or point (DATA_METHODOLOGY.md §4.4).

import { AUDITED_PROP_BY_ID } from "../data/auditedData";
import { LATEST_YEAR } from "../data/constants";

/** The credit shown wherever the counts appear. */
export const PERMIT_SOURCE = "City of Austin, Issued Construction Permits (data.austintexas.gov)";

// One color per measure, fixed. The pair was checked for color-vision
// separation and contrast on the page's light surface.
export const PERMIT_MEASURES = {
  homes: { key: "homes", label: "New homes", color: "#0891b2", sizes: [10, 100, 1000] },
  demos: { key: "demos", label: "Demolitions", color: "#a21caf", sizes: [1, 10, 25] },
  remodels: { key: "remodels", label: "Home remodels", color: "#4d7c0f", sizes: [5, 25, 100] },
};

let loading;
/** The counts, fetched once, the first time the layer is switched on. */
export function loadPermits() {
  loading ||= import("../data/permits.json").then((m) => m.default);
  return loading;
}

/** Position of a slider year in the file's years, held inside their range. */
export function permitYearIndex(data, year) {
  const first = data.years[0];
  return Math.min(Math.max(year, first), data.years[data.years.length - 1]) - first;
}

/**
 * The number a tract's circle stands for.
 *   measure "homes": homes on new-construction permits; "demos": demolition
 *   permits; "remodels": home remodel and addition permits.
 *   basis "open": approved and still open on the day the file was fetched;
 *         "year": issued in the year at index `yi`.
 */
export function permitValue(tract, measure, basis, yi) {
  if (!tract) return 0;
  if (basis === "open") return tract.open[measure] || 0;
  return (tract[measure] || [])[yi] || 0;
}

/**
 * Circle radius in pixels. Area grows with the count (radius with its square
 * root), so a circle twice as large in area stands for twice as many. The
 * measures have their own scales: homes run to the thousands, remodel permits
 * to the low hundreds, demolition permits to the tens. The smallest circle
 * stays large enough to select.
 */
export function permitRadius(measure, value) {
  if (!value) return 0;
  const r = (measure === "homes" ? 0.75 : measure === "remodels" ? 2.4 : 3.2) * Math.sqrt(value);
  return Math.max(4, Math.min(28, r));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-12-13" -> "Dec 13, 2026". */
export function permitDate(iso) {
  const [y, m, d] = String(iso || "").split("-").map(Number);
  return y && m && d ? `${MONTHS[m - 1]} ${d}, ${y}` : "";
}

/** Plural helper for the cards: plural(1, "home") -> "1 home". */
export const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? "" : "s"}`;

// ── Demolition permits per 1,000 homes (place panel) ──
// The count is demolition permits issued in the five calendar years before
// the file's last year, which is still filling in. The homes are the census
// count for the latest survey (housing units, ACS). Both choices are this
// site's own (DATA_METHODOLOGY.md §4.4 and §12.4).

/** A tract with fewer homes than this gets a count but no rate: a handful of permits would swing it. */
const MIN_HOMES_FOR_RATE = 100;

const homesIn = (id) => {
  const row = (AUDITED_PROP_BY_ID.get(Number(id)) || []).find((r) => r.year === LATEST_YEAR);
  return row && row.residential_units > 0 ? row.residential_units : null;
};

/** The five full years the figure covers: { from, to, first, last } (years, then positions). */
export function demolitionWindow(data) {
  const last = data.years.length - 2;
  const first = last - 4;
  return { from: data.years[first], to: data.years[last], first, last };
}

/**
 * Permits of one kind in the window for one tract or several (a neighborhood):
 * { permits, homes, per1000, from, to }, per1000 null where the homes count is
 * too small. `field` is "demos" (demolition permits) or "remodels" (home
 * remodel and addition permits). Null when the City has no permit on record
 * for any of the tracts.
 */
export function permitRate(data, tractIds, field) {
  const w = demolitionWindow(data);
  let permits = 0;
  let homes = 0;
  let found = 0;
  for (const id of tractIds) {
    const t = data.tracts[id];
    if (!t) continue;
    found++;
    for (let i = w.first; i <= w.last; i++) permits += (t[field] || [])[i] || 0;
    homes += homesIn(id) || 0;
  }
  if (!found) return null;
  return { permits, homes, per1000: homes >= MIN_HOMES_FOR_RATE ? (permits / homes) * 1000 : null, from: w.from, to: w.to };
}

const middles = {};
/** The middle rate among single tracts that have one: half are above it, half below. */
export function permitRateMiddle(data, field) {
  if (middles[field] == null) {
    const rates = Object.keys(data.tracts).map((id) => permitRate(data, [id], field)?.per1000).filter((r) => r != null).sort((a, b) => a - b);
    middles[field] = rates.length ? (rates[Math.floor((rates.length - 1) / 2)] + rates[Math.ceil((rates.length - 1) / 2)]) / 2 : 0;
  }
  return middles[field];
}
