// ── Pressure-score weight presets (presenter mode only) ──
// One preset per strategic-plan objective that has suggested weights, plus
// the published weights. The Plan & weights page, the Strategic Plan cards
// and the Compare view all read this list, so the three never disagree.
//
// Imported only by presenter views (which load on demand), so the plan text
// it pulls in never reaches a public build.

import { DVI_OBJECTIVE_PRESETS, OBJECTIVES } from "../data/strategicPlan";
import { cloneDefaultWeights } from "./dviWeights";

const rationaleFor = (objectiveTitle) =>
  OBJECTIVES.find((o) => o.title === objectiveTitle)?.dviWeights?.rationale || null;

// The published weights are also the suggested setting for this objective.
const DEFAULT_OBJECTIVE = "Tell a Clear, Consistent Story";

export const WEIGHT_PRESETS = [
  {
    key: "default",
    title: "Published weights",
    short: "Published weights",
    objective: DEFAULT_OBJECTIVE,
    hint: `The weights in the methodology. Also the setting for “${DEFAULT_OBJECTIVE}”.`,
    rationale: rationaleFor(DEFAULT_OBJECTIVE),
    weights: cloneDefaultWeights(),
  },
  ...DVI_OBJECTIVE_PRESETS.map((p) => ({
    key: p.key,
    title: p.objective,
    short: p.label,
    objective: p.objective,
    hint: p.hint,
    rationale: rationaleFor(p.objective),
    weights: p.weights,
  })),
];

const GROUPS = ["sub", "demographic", "market", "socio", "options"];

/** True when two weight sets are the same, whatever order their keys are in. */
export function sameWeights(a, b) {
  if (!a || !b) return false;
  return GROUPS.every((g) => {
    const keys = new Set([...Object.keys(a[g] || {}), ...Object.keys(b[g] || {})]);
    return [...keys].every((k) => a[g]?.[k] === b[g]?.[k]);
  });
}

/** The preset a weight set matches, or null when the weights are custom. */
export function matchPreset(weights) {
  return WEIGHT_PRESETS.find((p) => sameWeights(p.weights, weights)) || null;
}

/** A preset's weights as a fresh object, safe to hand to the sliders. */
export function presetWeights(preset) {
  return JSON.parse(JSON.stringify(preset.weights));
}

/** The preset suggested for a strategic-plan objective, if it has one. */
export function presetForObjective(objectiveTitle) {
  return WEIGHT_PRESETS.find((p) => p.objective === objectiveTitle) || null;
}

/** How to name a weight set in a sentence: the preset's name, or "custom weights". */
export function weightsName(weights) {
  const preset = matchPreset(weights);
  if (!preset) return "custom weights";
  return preset.key === "default" ? "the published weights" : `the “${preset.title}” weights`;
}
