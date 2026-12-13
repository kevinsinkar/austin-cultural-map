import { PRESENTER_MODE, WALKTHROUGH } from "../appConfig";
import { YEAR_MIN, YEAR_MAX } from "../data/constants";

const utilityButton = {
  padding: "5px 12px",
  borderRadius: 6,
  border: "1px solid #d6d3cd",
  background: "#fffffe",
  color: "#44403c",
  fontSize: 13,
  fontWeight: 500,
  cursor: "pointer",
  minHeight: 34,
  textDecoration: "none",
  display: "inline-flex",
  alignItems: "center",
};

// Which menu entry is marked for a view that has no entry of its own: a
// story card belongs to the map, the plan page to "Plan & weights".
const MENU_KEY = { card: "map", plan: "weights" };

/**
 * The presenter menu. "Start" first, then the sections in the order a
 * walkthrough takes them (appConfig.js WALKTHROUGH), numbered, in two
 * groups: Explore (what happened) and Decide (what to do about it).
 */
function PresenterNav({ current, onGo }) {
  const groups = [];
  WALKTHROUGH.forEach((item, i) => {
    let group = groups.find((g) => g.name === item.group);
    if (!group) {
      group = { name: item.group, items: [] };
      groups.push(group);
    }
    group.items.push({ ...item, step: i + 1 });
  });

  return (
    <nav aria-label="Sections" className="presenter-nav">
      <div className="presenter-nav-tabs">
        <button
          type="button"
          className={`presenter-nav-tab${current === "home" ? " is-current" : ""}`}
          aria-current={current === "home" ? "page" : undefined}
          onClick={() => onGo("home")}
        >
          Start
        </button>
      </div>
      {groups.map((group) => (
        <div key={group.name} className="presenter-nav-group" role="group" aria-label={group.name}>
          <span className="presenter-nav-caption" aria-hidden="true">{group.name}</span>
          <div className="presenter-nav-tabs">
            {group.items.map((item) => {
              const isCurrent = current === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  className={`presenter-nav-tab${isCurrent ? " is-current" : ""}`}
                  aria-current={isCurrent ? "page" : undefined}
                  aria-label={`${item.step}. ${item.label}`}
                  onClick={() => onGo(item.key)}
                >
                  <span className="presenter-nav-step" aria-hidden="true">{item.step}</span>
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

export default function Header({ viewMode, setViewMode, setShowAbout, onStartTour }) {
  // Presenter mode: title and two utilities on one line, the menu below.
  // The agenda and the feedback form moved to the start page and the footer.
  if (PRESENTER_MODE) {
    return (
      <header className="app-header app-header--presenter" role="banner">
        <div className="app-header-row" style={{ marginTop: 0 }}>
          <div className="presenter-title">
            <h1 className="app-title">Austin's Shifting Ground</h1>
            <p className="app-subtitle">
              Four decades of cultural displacement, {YEAR_MIN} to {YEAR_MAX}
              <span className="presenter-badge" title="This build includes the planning views and private outreach data. It runs on this computer only and must never be uploaded.">
                Presenter mode · this computer only
              </span>
            </p>
          </div>
          <div className="app-header-actions">
            {onStartTour && (
              <button
                type="button"
                onClick={onStartTour}
                style={{ ...utilityButton, border: "1px solid #0f766e", background: "#f0fdfa", color: "#0f766e", fontWeight: 600 }}
                aria-label="Take the guided tour (about 3 minutes)"
              >
                Take the tour
              </button>
            )}
            <button type="button" onClick={() => setShowAbout(true)} style={utilityButton} aria-label="About this map and its data">
              About
            </button>
          </div>
        </div>
        <PresenterNav current={MENU_KEY[viewMode] || viewMode} onGo={setViewMode} />
      </header>
    );
  }

  // Public site: one view, so no menu.
  return (
    <header className="app-header" role="banner">
      <h1 className="app-title">Austin's Shifting Ground</h1>
      <div className="app-header-row">
        <p className="app-subtitle">
          Four decades of cultural displacement, {YEAR_MIN} to {YEAR_MAX}
        </p>
        <div className="app-header-actions">
          <button type="button" onClick={() => setShowAbout(true)} style={utilityButton} aria-label="About this map and its data">
            About
          </button>
          <a
            href="https://forms.gle/r3FojhBqyHPzw4mG7"
            target="_blank"
            rel="noopener noreferrer"
            style={utilityButton}
            aria-label="Leave feedback (opens a form in a new tab)"
          >
            Feedback
          </a>
        </div>
      </div>
    </header>
  );
}
