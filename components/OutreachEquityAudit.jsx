import { useMemo } from "react";
import { REGION_INDEX, PA_ALL, PA_LABELS } from "../data";
import { LATEST_YEAR, LATEST_SURVEY } from "../data/constants";
import { PA_EXTRA_DATASETS, EXTRA_TYPE_LABELS } from "../data/equityAudit";
import { COUNCIL_DISTRICTS_GEOJSON } from "../data/councilDistricts";
import { findDistrict } from "../utils/geo";
import { hasPlace } from "../utils/placeData";
import { calcDirectDisplacement } from "../utils/math";
import { STAGE_CLASSES, tractStageClass } from "../utils/stages";
import { StageMix } from "./StageBlock";

// Displacement stages (vulnerable through continued loss), as opposed to
// "no stage" and "not scored".
const IN_DISPLACEMENT_STAGE = new Set(STAGE_CLASSES.map((c) => c.key));

/**
 * OutreachEquityAudit — "a dataset showing how Austin is changing
 * alongside a dataset showing how Preservation Austin is serving and
 * representing the city" (the committee's framing for the Equity Audit).
 *
 * How Austin is changing: per district, tract DVI and the measured shift
 * in Black+Hispanic population share (2000 to the latest survey: direct displacement).
 * How PA is serving: every grant, merit award, legacy business, and
 * advocacy action in the PA activity dataset, plus any extra datasets
 * added to data/equityAudit.js (Homes Tour addresses, Equity Audit rows).
 *
 * East/West split uses the I-35 line (lng −97.735).
 *
 * A listing is counted toward a district and a side of I-35 only when it
 * names a place. Listings filed as citywide or statewide, publications,
 * and the one award with no published location sit in the source data on
 * a generic downtown point (or have no point); they get a row of their
 * own. So does a listing whose point lies outside every council district.
 */

const I35_LNG = -97.735;

// Supports the plan measure "commitments tracked and reported on each
// year": the same tables, exported or screenshotted annually, are the
// report.
export default function OutreachEquityAudit() {
  const { paItems, noPlace, outside } = useMemo(() => {
    const tally = (list) => {
      const out = { items: 0, dollars: 0, byType: {} };
      for (const i of list) {
        out.items++;
        out.dollars += i.amount || 0;
        out.byType[i.type] = (out.byType[i.type] || 0) + 1;
      }
      return out;
    };
    const all = [...PA_ALL, ...PA_EXTRA_DATASETS];
    const placed = all.filter((i) => i.lat != null && i.lng != null && hasPlace(i));
    return {
      paItems: placed,
      noPlace: tally(all.filter((i) => !placed.includes(i))),
      outside: tally(placed.filter((i) => findDistrict(i.lat, i.lng, COUNCIL_DISTRICTS_GEOJSON) == null)),
    };
  }, []);

  // ── East/West I-35 rollup ──
  const eastWest = useMemo(() => {
    const side = (lng) => (lng > I35_LNG ? "east" : "west");
    const out = {
      east: { items: 0, dollars: 0, stagedTracts: 0, tracts: 0 },
      west: { items: 0, dollars: 0, stagedTracts: 0, tracts: 0 },
    };
    for (const i of paItems) {
      const s = out[side(i.lng)];
      s.items++;
      s.dollars += i.amount || 0;
    }
    for (const r of REGION_INDEX) {
      if (r.merge_into || r.lat == null) continue;
      const s = out[side(r.lng)];
      s.tracts++;
      if (IN_DISPLACEMENT_STAGE.has(tractStageClass(r.region_id, LATEST_YEAR).key)) s.stagedTracts++;
    }
    return out;
  }, [paItems]);

  // ── Per-district: PA footprint vs. measured change ──
  const rows = useMemo(() => {
    const byDistrict = new Map();
    for (const f of COUNCIL_DISTRICTS_GEOJSON.features) {
      byDistrict.set(f.properties.district, {
        district: f.properties.district,
        tracts: 0, staged: 0, mix: {},
        bhDeltaSum: 0, bhDeltaN: 0,
        items: 0, dollars: 0, byType: {},
      });
    }
    for (const r of REGION_INDEX) {
      if (r.merge_into || r.lat == null) continue;
      const row = byDistrict.get(findDistrict(r.lat, r.lng, COUNCIL_DISTRICTS_GEOJSON));
      if (!row) continue;
      row.tracts++;
      const key = tractStageClass(r.region_id, LATEST_YEAR).key;
      if (IN_DISPLACEMENT_STAGE.has(key)) {
        row.staged++;
        row.mix[key] = (row.mix[key] || 0) + 1;
      }
      const dd = calcDirectDisplacement(r.region_id);
      if (dd?.bhDelta != null) {
        row.bhDeltaSum += dd.bhDelta;
        row.bhDeltaN++;
      }
    }
    for (const i of paItems) {
      const row = byDistrict.get(findDistrict(i.lat, i.lng, COUNCIL_DISTRICTS_GEOJSON));
      if (!row) continue;
      row.items++;
      row.dollars += i.amount || 0;
      row.byType[i.type] = (row.byType[i.type] || 0) + 1;
    }
    return [...byDistrict.values()].sort((a, b) => a.district - b.district);
  }, [paItems]);

  const totalDollars = eastWest.east.dollars + eastWest.west.dollars;
  const totalItems = eastWest.east.items + eastWest.west.items;
  const eastDollarShare = totalDollars ? (eastWest.east.dollars / totalDollars) * 100 : 0;
  const eastNeedShare = (eastWest.east.stagedTracts + eastWest.west.stagedTracts)
    ? (eastWest.east.stagedTracts / (eastWest.east.stagedTracts + eastWest.west.stagedTracts)) * 100
    : 0;

  const typeLabel = (t) => PA_LABELS?.[t] || EXTRA_TYPE_LABELS[t] || t;

  // Underserved: meaningful need, little PA presence relative to it.
  const underserved = (r) => r.staged >= 3 && r.items / Math.max(r.staged, 1) < 0.5;

  return (
    <div>
      {/* ── East / West of I-35 ── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 10, marginBottom: 6 }}>
        <Tile
          label="PA grant dollars east of I-35"
          value={`${eastDollarShare.toFixed(0)}%`}
          hint={`$${eastWest.east.dollars.toLocaleString()} of $${totalDollars.toLocaleString()} in grants that name a place`}
        />
        <Tile
          label="Tracts in a displacement stage east of I-35"
          value={`${eastNeedShare.toFixed(0)}%`}
          hint={`${eastWest.east.stagedTracts} of ${eastWest.east.stagedTracts + eastWest.west.stagedTracts} (need benchmark)`}
        />
        <Tile
          label="PA activity items east / west"
          value={`${eastWest.east.items} / ${eastWest.west.items}`}
          hint={`${totalItems} listings that name a place. ${noPlace.items} with no place are on neither side`}
        />
        <Tile
          label="Extra datasets loaded"
          value={PA_EXTRA_DATASETS.length}
          hint="Homes Tour + Equity Audit rows (data/equityAudit.js)"
        />
      </div>
      <p style={{ fontSize: 12, color: "#64615b", margin: "0 2px 14px", lineHeight: 1.5, maxWidth: 760 }}>
        Read the first two tiles together: if {eastNeedShare.toFixed(0)}% of the city's
        tracts in a displacement stage are east of I-35 but {eastDollarShare.toFixed(0)}% of grant
        dollars land there, the gap between those numbers is the equity story to report each year.
      </p>

      {/* ── District table ── */}
      <div style={{ background: "#fffffe", border: "1px solid #e8e5e0", borderRadius: 10, overflow: "hidden", marginBottom: 6 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ background: "#f5f0ea", textAlign: "left" }}>
              {["District", `Stages, ${LATEST_SURVEY} survey`, "Tracts in a stage", "Δ Black+Hispanic share", "PA items", "Grant $", "Activity mix"].map((h) => (
                <th key={h} style={{ padding: "8px 10px", fontSize: 12, fontWeight: 700, color: "#64615b", textTransform: "uppercase", letterSpacing: ".05em" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const bhDelta = r.bhDeltaN ? r.bhDeltaSum / r.bhDeltaN : null;
              const flagged = underserved(r);
              return (
                <tr key={r.district} style={{ borderTop: "1px solid #edeae4", background: flagged ? "#fff7ed" : undefined }}>
                  <td style={{ padding: "8px 10px", fontWeight: 700, whiteSpace: "nowrap" }}>
                    D{r.district}
                    {flagged && (
                      <span style={{ marginLeft: 7, fontSize: 12, fontWeight: 700, color: "#9a3412", background: "#ffedd5", padding: "1px 7px", borderRadius: 8 }}>
                        under-served
                      </span>
                    )}
                  </td>
                  <td style={{ padding: "8px 10px", fontSize: 12 }}>
                    <StageMix counts={r.mix} />
                  </td>
                  <td style={{ padding: "8px 10px", fontWeight: 600, color: r.staged > 0 ? "#9a3412" : "#64615b" }}>
                    {r.staged} <span style={{ fontWeight: 400, color: "var(--muted)" }}>/ {r.tracts}</span>
                  </td>
                  <td style={{ padding: "8px 10px", fontWeight: 600, color: bhDelta != null && bhDelta < 0 ? "#b91c1c" : "#15803d" }}>
                    {bhDelta != null ? `${bhDelta > 0 ? "+" : ""}${bhDelta.toFixed(1)} pts` : "—"}
                  </td>
                  <td style={{ padding: "8px 10px" }}>{r.items || "—"}</td>
                  <td style={{ padding: "8px 10px" }}>{r.dollars ? `$${r.dollars.toLocaleString()}` : "—"}</td>
                  <td style={{ padding: "8px 10px", fontSize: 12, color: "#64615b" }}>
                    {Object.entries(r.byType).map(([t, n]) => `${n} ${typeLabel(t)}`).join(" · ") || "—"}
                  </td>
                </tr>
              );
            })}
            {[
              ["Outside the districts", "Its point lies outside every council district.", outside],
              ["No place of its own", "Citywide and statewide work, publications, awards to people, and one award with no published location. Counted toward no district and neither side of I-35.", noPlace],
            ].filter(([, , g]) => g.items > 0).map(([label, why, g]) => (
              <tr key={label} style={{ borderTop: "1px solid #edeae4", background: "#faf9f7" }}>
                <td style={{ padding: "8px 10px", fontWeight: 700 }}>{label}</td>
                <td colSpan={3} style={{ padding: "8px 10px", fontSize: 12, color: "#64615b" }}>{why}</td>
                <td style={{ padding: "8px 10px" }}>{g.items}</td>
                <td style={{ padding: "8px 10px" }}>{g.dollars ? `$${g.dollars.toLocaleString()}` : "—"}</td>
                <td style={{ padding: "8px 10px", fontSize: 12, color: "#64615b" }}>
                  {Object.entries(g.byType).map(([t, n]) => `${n} ${typeLabel(t)}`).join(" · ")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p style={{ fontSize: 12, color: "var(--muted)", margin: "0 2px 14px", lineHeight: 1.5 }}>
        "Δ Black+Hispanic share" is the tract-average change in combined Black + Hispanic population share
        from the earliest reliable census year (2000, else 2010) to the latest ({LATEST_YEAR}) — measured change, not modeled risk.
        Tracts and PA items are assigned to districts by centroid / pin location (see the Coverage view caveat).
        A listing with no place of its own is counted toward no district; the last row holds those.
        <strong> Under-served</strong> = 3+ tracts in a displacement stage with fewer than one PA activity item per two such tracts.
        Stages are from the {LATEST_SURVEY} census survey (vulnerable through continued loss).
      </p>

      {/* ── Pending-data note ── */}
      <div style={{ background: "#f0fdfa", border: "1px solid #ccfbf1", borderRadius: 10, padding: "10px 14px", fontSize: 13, color: "#115e59", lineHeight: 1.55, maxWidth: 820 }}>
        <strong>What this table counts:</strong> Preservation Austin's published grants, awards,
        Legacy Business Month listings and advocacy, as compiled for this site. The audit folder's
        own records are on the first page of this section and are not placed on the map yet. Rows
        with a location (Homes Tour addresses, for example) plug into <code>data/equityAudit.js</code>,
        which documents the row shape; once loaded they appear in the tiles, the district table and
        the east/west split.
      </div>
    </div>
  );
}

function Tile({ label, value, hint }) {
  return (
    <div style={{ background: "#fffffe", border: "1px solid #e8e5e0", borderRadius: 10, padding: "10px 14px" }}>
      <div style={{ fontSize: 24, fontWeight: 700, fontFamily: "'Newsreader',Georgia,serif", color: "#0f766e", lineHeight: 1.1 }}>{value}</div>
      <div style={{ fontSize: 12, fontWeight: 600, color: "#1a1a1a", marginTop: 2 }}>{label}</div>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>{hint}</div>
    </div>
  );
}
