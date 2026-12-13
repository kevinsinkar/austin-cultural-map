/**
 * PlanTabs — the two pages under "Plan & weights" in the presenter menu:
 * the weights tool, and Preservation Austin's strategic plan on a page.
 */
const TABS = [
  { key: "weights", label: "Weights by objective" },
  { key: "plan", label: "The strategic plan on a page" },
];

export default function PlanTabs({ current, onGo }) {
  return (
    <nav aria-label="Plan and weights pages" className="plan-tabs">
      {TABS.map((tab) => (
        <button
          key={tab.key}
          type="button"
          className={`plan-tab${current === tab.key ? " is-current" : ""}`}
          aria-current={current === tab.key ? "page" : undefined}
          onClick={() => onGo(tab.key)}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  );
}
