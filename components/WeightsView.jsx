import { useEffect, useMemo, useRef, useState } from "react";
import { computeDviLookup, DEFAULT_DVI_WEIGHTS, AUDITED_DVI_LOOKUP } from "../data/auditedDvi";
import { DVI_BINS, getDviBin } from "../utils/math";
import { cloneDefaultWeights, groupShare } from "../utils/dviWeights";
import { WEIGHT_PRESETS, matchPreset, presetWeights } from "../utils/weightPresets";
import { NAME_TO_ID } from "../data/regionLookup";
import { tractPlace, tractNumber } from "../utils/places";
import { LATEST_YEAR, LATEST_SURVEY } from "../data/constants";
import PlanTabs from "./PlanTabs";

/**
 * WeightsView — "Plan & weights" in the presenter menu.
 *
 * The pressure score's weights, on a page of their own, in three steps:
 *   1. start from a Preservation Austin objective (one click),
 *   2. see what that does to the scores,
 *   3. fine-tune any single weight (closed until asked for).
 *
 * Until December 2026 these controls were a popover on the map, where they
 * changed nothing in view: the map shows displacement stages, which have no
 * weights. The score itself appears in Compare.
 *
 * Changes apply as the sliders move and are saved in this browser
 * (utils/dviWeights.js).
 */

// The score's three parts, in the fixed order every bar on this page uses.
const PARTS = [
  {
    key: "demographic", name: "Demographic vulnerability", color: "#0f766e",
    hint: "Who is exposed if pressure arrives.",
    fields: [
      { key: "rentBurden", label: "Rent burden" },
      { key: "renterShare", label: "Renter share" },
      { key: "foreignBorn", label: "Foreign-born residents" },
    ],
  },
  {
    key: "market", name: "Market pressure", color: "#b7791f",
    hint: "How hard the housing market is pushing.",
    fields: [
      { key: "appreciation", label: "Home-value appreciation" },
      { key: "rentIncome", label: "Rent against income" },
    ],
  },
  {
    key: "socio", name: "Socioeconomic stress", color: "#8b5cf6",
    hint: "How much strain residents are already under.",
    fields: [
      { key: "poverty", label: "Poverty rate" },
      { key: "unemployment", label: "Unemployment" },
      { key: "eviction", label: "Eviction filings" },
    ],
  },
];

// The published weights never change, so their scores are worked out once.
let publishedLookup = null;
const published = () => {
  if (!publishedLookup) publishedLookup = computeDviLookup(DEFAULT_DVI_WEIGHTS);
  return publishedLookup;
};

// Where a score falls: one of the four quarter bands, or capped.
const CAPPED = DVI_BINS.length;
const BAND_NAMES = [...DVI_BINS.map((b) => `${b.band} (${b.range})`), "Affluent, capped at 20"];
const bandOf = (point) => (point.isExcluded ? CAPPED : DVI_BINS.indexOf(getDviBin(point.dvi)));

/** Every tract's latest score under the published weights and under the weights in use. */
function measureEffect() {
  const rows = new Map();
  for (const [id, series] of Object.entries(published())) {
    const before = series.find((p) => p.year === LATEST_YEAR);
    const after = (AUDITED_DVI_LOOKUP[id] || []).find((p) => p.year === LATEST_YEAR);
    if (before && after) rows.set(Number(id), { before, after });
  }
  const counts = BAND_NAMES.map(() => ({ before: 0, after: 0 }));
  const shifts = [];
  let moved = 0;
  for (const { before, after } of rows.values()) {
    const a = bandOf(before);
    const b = bandOf(after);
    counts[a].before += 1;
    counts[b].after += 1;
    if (a !== b) moved += 1;
    shifts.push(Math.abs(after.dvi - before.dvi));
  }
  shifts.sort((x, y) => x - y);
  const typical = shifts.length ? shifts[Math.floor(shifts.length / 2)] : 0;
  return { rows, counts, moved, typical, total: rows.size };
}

function placeLabel(regionId) {
  const place = tractPlace(regionId);
  if (!place) return "";
  return place.subtitle ? `${place.title} (tract ${tractNumber(regionId)})` : place.title;
}

const signed = (n) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(1)}`;

export default function WeightsView({ weights, onApply, dviVersion, compA, compB, onGo }) {
  // The sliders move a draft, so they stay smooth; the scores follow a
  // moment later.
  const [draft, setDraft] = useState(weights);
  const timer = useRef(null);
  const [lastWeights, setLastWeights] = useState(weights);
  if (weights !== lastWeights) {
    setLastWeights(weights);
    setDraft(weights);
  }
  useEffect(() => () => clearTimeout(timer.current), []);

  const applySoon = (next) => {
    setDraft(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onApply(next), 140);
  };
  const applyNow = (next) => {
    clearTimeout(timer.current);
    setDraft(next);
    onApply(next);
  };
  const setWeight = (group, key, value) =>
    applySoon({ ...draft, [group]: { ...draft[group], [key]: value } });

  const active = matchPreset(draft);
  const [fineOpen, setFineOpen] = useState(() => !matchPreset(weights));

  // dviVersion changes each time the scores are worked out again.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const effect = useMemo(() => measureEffect(), [dviVersion]);
  const isPublished = active?.key === "default";
  const biggest = Math.max(1, ...effect.counts.flatMap((c) => [c.before, c.after]));

  const pair = [compA, compB]
    .map((name) => NAME_TO_ID.get(name))
    .filter((id) => id != null && effect.rows.has(id))
    .map((id) => ({ id, label: placeLabel(id), ...effect.rows.get(id) }));

  return (
    <section className="weights" aria-labelledby="weights-title" data-view="weights-v1">
      <PlanTabs current="weights" onGo={onGo} />

      <header className="weights-head">
        <h2 id="weights-title">Weight the pressure score</h2>
        <p>
          The pressure score is one number from 0 to 100 that sums up present-day housing
          conditions in a census tract. It is built from three groups of census figures, and
          you decide how much each one counts.
        </p>
        <p className="weights-scope">
          The weights change the pressure score in Compare. They do not change the map: its
          colors are displacement stages, which come from census tests and have no weights.
        </p>
      </header>

      {/* ── 1. A starting point ── */}
      <div className="weights-step">
        <h3><span className="weights-step-num" aria-hidden="true">1</span> Start from a Preservation Austin objective</h3>
        <ul className="weights-key" aria-label="What the three colors in each bar stand for">
          {PARTS.map((p) => (
            <li key={p.key}><span className="weights-swatch" style={{ background: p.color }} aria-hidden="true" />{p.name}</li>
          ))}
        </ul>
        <div className="weights-presets">
          {WEIGHT_PRESETS.map((preset) => {
            const on = active?.key === preset.key;
            return (
              <button
                key={preset.key}
                type="button"
                className={`weights-preset${on ? " is-on" : ""}`}
                aria-pressed={on}
                onClick={() => applyNow(presetWeights(preset))}
              >
                <span className="weights-preset-title">
                  {preset.title}
                  {on && <span className="weights-on">In use</span>}
                </span>
                <span className="weights-preset-hint">{preset.hint}</span>
                <MixBar sub={preset.weights.sub} />
              </button>
            );
          })}
        </div>
        {active ? (
          active.rationale && (
            <p className="weights-why">
              <strong>Why these weights.</strong> {active.rationale}
            </p>
          )
        ) : (
          <p className="weights-why">
            <strong>Custom weights are in use.</strong> They match none of the starting points
            above. Choose one to replace them, or keep adjusting under step 3.
          </p>
        )}
        <p className="weights-note">
          The objectives are Preservation Austin's. The weights suggested for each were written
          for this site as starting points for committee discussion; they are not part of the
          strategic plan.
        </p>
      </div>

      {/* ── 2. What it does ── */}
      <div className="weights-step">
        <h3><span className="weights-step-num" aria-hidden="true">2</span> See what changes</h3>
        {isPublished ? (
          <p className="weights-effect-lead">
            These are the published weights, so every score is where the methodology puts it.
            Choose another objective and this section shows what moved.
          </p>
        ) : (
          <div className="weights-stats">
            <div className="weights-stat">
              <span className="weights-stat-num">{effect.moved} of {effect.total}</span>
              <span className="weights-stat-label">tracts land in a different band than under the published weights</span>
            </div>
            <div className="weights-stat">
              <span className="weights-stat-num">{effect.typical.toFixed(1)} points</span>
              <span className="weights-stat-label">is how far the typical tract's score moves (the median, up or down)</span>
            </div>
          </div>
        )}

        <div className="weights-effect">
          <div className="weights-bands">
            <h4>Tracts in each band of the score</h4>
            <ul className="weights-legend">
              <li><span className="weights-swatch" style={{ background: "#8a8580" }} aria-hidden="true" />Published weights</li>
              <li><span className="weights-swatch" style={{ background: "#0f766e" }} aria-hidden="true" />Weights in use</li>
            </ul>
            <ul className="weights-band-list">
              {BAND_NAMES.map((name, i) => (
                <li key={name}>
                  <span className="weights-band-name">{name}</span>
                  <span className="weights-band-bars">
                    <BandBar count={effect.counts[i].before} biggest={biggest} color="#8a8580" what="under the published weights" />
                    <BandBar count={effect.counts[i].after} biggest={biggest} color="#0f766e" what="under the weights in use" />
                  </span>
                </li>
              ))}
            </ul>
            <p className="weights-caption">
              {effect.total} census tracts with a score for the {LATEST_SURVEY} census survey. The
              four bands were set as quarters of the scored tracts under the published weights,
              pooled over three surveys, so they are a yardstick, not a judgment.
            </p>
          </div>

          <div className="weights-pair">
            <h4>The two places in Compare</h4>
            {pair.length ? (
              <table className="weights-pair-table">
                <thead>
                  <tr><th scope="col">Place</th><th scope="col">Published</th><th scope="col">In use</th><th scope="col">Change</th></tr>
                </thead>
                <tbody>
                  {pair.map((p) => (
                    <tr key={p.id}>
                      <th scope="row">{p.label}</th>
                      <td>{p.before.dvi.toFixed(1)}</td>
                      <td>{p.after.dvi.toFixed(1)}</td>
                      <td>{signed(p.after.dvi - p.before.dvi)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="weights-caption">Neither place has a score for the {LATEST_SURVEY} survey.</p>
            )}
            <p className="weights-caption">
              Pressure score, {LATEST_SURVEY} census survey. Compare draws the score for these
              two places over time and lets you choose any other pair. Its table lists the
              2020 score, so the figures there differ from these.
            </p>
            <button type="button" className="btn-outline" onClick={() => onGo("compare")}>
              See the score in Compare
            </button>
          </div>
        </div>
      </div>

      {/* ── 3. Every weight ── */}
      <details className="weights-step weights-fine" open={fineOpen} onToggle={(e) => setFineOpen(e.currentTarget.open)}>
        <summary>
          <h3><span className="weights-step-num" aria-hidden="true">3</span> Fine-tune each weight <span className="weights-optional">(optional)</span></h3>
        </summary>
        <p className="weights-fine-lead">
          The first slider in each box sets how much that part counts toward the score. The
          sliders under it set how much each figure counts inside the part. Weights are
          relative: the percentages always add to 100.
        </p>
        <div className="weights-parts">
          {PARTS.map((part) => (
            <div key={part.key} className="weights-part" style={{ borderTopColor: part.color }}>
              <h4>{part.name}</h4>
              <p className="weights-part-hint">{part.hint}</p>
              <Slider
                strong
                label="Share of the score"
                value={draft.sub[part.key]}
                share={groupShare(draft.sub, part.key)}
                name={`${part.name}, share of the score`}
                onChange={(v) => setWeight("sub", part.key, v)}
              />
              <div className="weights-part-fields">
                {part.fields.map((f) => (
                  <Slider
                    key={f.key}
                    label={f.label}
                    value={draft[part.key][f.key]}
                    share={groupShare(draft[part.key], f.key)}
                    name={`${f.label}, weight within ${part.name}`}
                    onChange={(v) => setWeight(part.key, f.key, v)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        <fieldset className="weights-rules">
          <legend>Two rules</legend>
          <label>
            <input
              type="checkbox"
              checked={draft.options.vulnerabilityGate}
              onChange={(e) => applyNow({ ...draft, options: { ...draft.options, vulnerabilityGate: e.target.checked } })}
            />
            <span>
              <strong>Cap affluent tracts.</strong> Where median household income is more than
              one and a half times the city's and more than 75% of homes are owner-occupied, the
              score is held at 20 or under.
            </span>
          </label>
          <label>
            <input
              type="checkbox"
              checked={draft.options.lowConfidenceBoost}
              onChange={(e) => applyNow({ ...draft, options: { ...draft.options, lowConfidenceBoost: e.target.checked } })}
            />
            <span>
              <strong>Lean on stress where the data is thin.</strong> Where the audit rated the
              underlying figures low-confidence, socioeconomic stress gets 10 more points of weight.
            </span>
          </label>
        </fieldset>

        <div className="weights-fine-foot">
          <span>Saved in this browser as you go.</span>
          <button type="button" className="btn-plain" onClick={() => applyNow(cloneDefaultWeights())} disabled={isPublished}>
            Return to the published weights
          </button>
        </div>
      </details>
    </section>
  );
}

/** How much each of the three parts counts, as one bar in the fixed order. */
function MixBar({ sub }) {
  const shares = PARTS.map((p) => ({ ...p, share: groupShare(sub, p.key) }));
  const text = shares.map((p) => `${p.name} ${Math.round(p.share)}%`).join(", ");
  return (
    <span className="mix" role="img" aria-label={text}>
      {shares.filter((p) => p.share > 0).map((p) => (
        <span key={p.key} className="mix-part" style={{ flexGrow: p.share }}>
          <span className="mix-bar" style={{ background: p.color }} />
          <span className="mix-num">{p.share >= 12 ? `${Math.round(p.share)}%` : ""}</span>
        </span>
      ))}
    </span>
  );
}

/** One bar of a pair, with its count; the count is read out with what it counts. */
function BandBar({ count, biggest, color, what }) {
  return (
    <span className="weights-band-row">
      <span className="weights-track" aria-hidden="true">
        <span className="weights-bar" style={{ width: `${(count / biggest) * 100}%`, background: color }} />
      </span>
      <span className="weights-bar-num">
        {count}<span className="visually-hidden"> tracts {what}</span>
      </span>
    </span>
  );
}

function Slider({ label, value, share, name, onChange, strong = false }) {
  return (
    <label className={`weights-slider${strong ? " is-strong" : ""}`}>
      <span className="weights-slider-label">{label}</span>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value, 10))}
        aria-label={name}
        aria-valuetext={`${Math.round(share)} percent`}
      />
      <span className="weights-slider-share">{Math.round(share)}%</span>
    </label>
  );
}
