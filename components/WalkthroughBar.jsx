import { WALKTHROUGH } from "../appConfig";

// The plan page shares a step with the weights page.
const STEP_KEY = { plan: "weights" };

/**
 * WalkthroughBar — under each presenter view: where this view sits in the
 * walkthrough, with a link back and a link on. It follows the same
 * list as the menu (appConfig.js WALKTHROUGH), so the two cannot disagree.
 */
export default function WalkthroughBar({ viewMode, onGo }) {
  const index = WALKTHROUGH.findIndex((s) => s.key === (STEP_KEY[viewMode] || viewMode));
  if (index < 0) return null;
  const here = WALKTHROUGH[index];
  const prev = WALKTHROUGH[index - 1];
  const next = WALKTHROUGH[index + 1];

  return (
    <nav aria-label="Walkthrough" className="walkthrough">
      <button type="button" className="btn-plain" onClick={() => onGo(prev ? prev.key : "home")}>
        ← {prev ? `${index}. ${prev.label}` : "Start"}
      </button>
      <span className="walkthrough-here">
        Step {index + 1} of {WALKTHROUGH.length} · {here.label}
      </span>
      <button type="button" className="btn-solid" onClick={() => onGo(next ? next.key : "home")}>
        {next ? `Next: ${index + 2}. ${next.label}` : "Back to Start"} →
      </button>
    </nav>
  );
}
