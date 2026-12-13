// ── Build modes ──
// PUBLIC (the default): what `npm run dev`, `npm run build`, and the
// GitHub Pages deploy produce. It carries the map only — no outreach
// planning data, no organizer contacts, no ranking or planning views.
//
// PRESENTER: `npm run present`. Runs on this machine only (the dev server
// listens on localhost) and unlocks every view plus the private datasets.
// Nothing built in this mode should ever be uploaded.
//
// The switch is Vite's build mode, so it is fixed at build time: a public
// bundle cannot be flipped into presenter mode from the browser. The
// private data swap itself happens in vite.config.js.
export const PRESENTER_MODE = import.meta.env.MODE === "presenter";

// A public build can route to the map and to a place's story card ("card",
// the one-page profile at its own address) and nothing else — the other
// views are unreachable (including by direct URL) and, because
// PRESENTER_MODE is a build-time constant, their code and data are left out
// of the bundle.
//
// To publish another view later, add its key to PUBLIC_VIEWS *and* remove
// the PRESENTER_MODE gate on its render in index.jsx. Keep "outreach"
// (planning data, organizer contacts) and "triage" (lists of neighborhoods
// grouped for screening; the project has decided not to publish anything
// that reads as a ranking of neighborhoods by risk) out of it.
const PUBLIC_VIEWS = ["map", "card"];

// "home" is the presenter start page, "weights" the pressure-score weights
// page and "audit" the equity audit page; all exist only in presenter mode.
const ALL_VIEWS = ["home", "map", "card", "outreach", "audit", "plan", "weights", "history", "compare", "triage", "timeline"];

export const ALLOWED_VIEWS = PRESENTER_MODE ? ALL_VIEWS : PUBLIC_VIEWS;

export const isViewAllowed = (view) => ALLOWED_VIEWS.includes(view);

// Where the site opens when the address names no view: the start page in
// presenter mode, the map on the public site.
export const HOME_VIEW = PRESENTER_MODE ? "home" : "map";

// The presenter walkthrough, in the order the menu shows it. The numbers on
// the menu, the start page and the "next" link under each view all come
// from this list (components/Header.jsx, PresenterHome.jsx, WalkthroughBar.jsx).
export const WALKTHROUGH = [
  { key: "map", label: "Map", group: "Explore" },
  { key: "history", label: "History", group: "Explore" },
  { key: "compare", label: "Compare", group: "Explore" },
  { key: "triage", label: "Where to look", group: "Decide" },
  { key: "outreach", label: "Outreach", group: "Decide" },
  { key: "audit", label: "Equity audit", group: "Decide" },
  { key: "weights", label: "Plan & weights", group: "Decide" },
];
