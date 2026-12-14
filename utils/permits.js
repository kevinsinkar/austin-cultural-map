// City permits layer: what the map draws from data/permits.json.
//
// The file is built by scripts/build_permits.mjs from the City of Austin's
// "Issued Construction Permits" and holds counts per census tract only: no
// name, phone number, address or point (DATA_METHODOLOGY.md §4.4).

/** The credit shown wherever the counts appear. */
export const PERMIT_SOURCE = "City of Austin, Issued Construction Permits (data.austintexas.gov)";

// One color per measure, fixed. The pair was checked for color-vision
// separation and contrast on the page's light surface.
export const PERMIT_MEASURES = {
  homes: { key: "homes", label: "New homes", color: "#0891b2", sizes: [10, 100, 1000] },
  demos: { key: "demos", label: "Demolitions", color: "#a21caf", sizes: [1, 10, 25] },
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
 *   measure "homes": homes on new-construction permits; "demos": demolition permits.
 *   basis "open": approved and still open on the day the file was fetched;
 *         "year": issued in the year at index `yi`.
 */
export function permitValue(tract, measure, basis, yi) {
  if (!tract) return 0;
  if (basis === "open") return measure === "homes" ? tract.open.homes : tract.open.demos;
  return measure === "homes" ? tract.homes[yi] : tract.demos[yi];
}

/**
 * Circle radius in pixels. Area grows with the count (radius with its square
 * root), so a circle twice as large in area stands for twice as many. The
 * two measures have their own scales: homes run to the thousands, demolition
 * permits to the tens. The smallest circle stays large enough to select.
 */
export function permitRadius(measure, value) {
  if (!value) return 0;
  const r = measure === "homes" ? 0.75 * Math.sqrt(value) : 3.2 * Math.sqrt(value);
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
