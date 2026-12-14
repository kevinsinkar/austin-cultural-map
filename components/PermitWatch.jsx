import WATCH from "@private/permit-watch";
import { tractPlace } from "../utils/places";
import { permitDate } from "../utils/permits";

/**
 * PermitWatch — open demolition permits that lie close to a tracked legacy
 * business or a Preservation Austin listing. Presenter mode only.
 *
 * It reads private/permit_watch.json (scripts/build_permit_watch.mjs); public
 * builds get an empty stand-in and never load this component. The list is a
 * prompt to look, not a finding: a permit near a place is not a permit for
 * that place, and the committee decides what, if anything, to do.
 */

const KIND = { business: "Tracked business", grant: "Grant", merit_award: "Merit award", legacy_business: "Legacy Business Month", advocacy: "Advocacy" };
const cell = { padding: "8px 10px", verticalAlign: "top" };
const THIS_YEAR = new Date().getFullYear();

export default function PermitWatch() {
  const permits = WATCH?.permits || [];
  const asOf = permitDate(WATCH?.retrieved);
  return (
    <details className="triage-method permit-watch" data-view="permit-watch-v1">
      <summary>
        Demolition permits near tracked places{WATCH?.permits ? ` (${permits.length})` : ""}
      </summary>
      <div className="permit-watch-body">
        {!WATCH?.permits ? (
          <p className="triage-note">
            No list has been built on this computer. Run <code>npm run build:permits</code> and
            then <code>npm run build:watch</code>.
          </p>
        ) : (
          <>
            <p className="triage-note">
              Of {WATCH.openDemolitions.toLocaleString()} demolition permits the City had approved and not closed out
              on {asOf}, {permits.length} lie within {WATCH.metres} m of an operating tracked business or of a
              Preservation Austin listing with a street address. <strong>Near is not the same as at:</strong> the
              permit may be for the building next door. Open the City's record before drawing any conclusion. A
              permit is an approval, not proof that a building came down.
            </p>
            {permits.length > 0 && (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ textAlign: "left", borderBottom: "2px solid #e8e5e0" }}>
                      {["Permit site", "Issued", "Where", "Tracked places within " + WATCH.metres + " m"].map((h) => (
                        <th key={h} style={{ ...cell, fontSize: 12, color: "#64615b", textTransform: "uppercase", letterSpacing: ".05em" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {permits.map((p) => {
                      const place = p.region_id != null ? tractPlace(p.region_id) : null;
                      return (
                        <tr key={p.number} style={{ borderTop: "1px solid #edeae4" }}>
                          <td style={cell}>
                            <strong>{p.address || "Address not listed"}</strong>
                            <br />
                            {p.built ? <>Oldest building on the parcel: {p.built}<br /></> : null}
                            {p.link ? <a href={p.link} target="_blank" rel="noreferrer">City record {p.number}</a> : p.number}
                          </td>
                          <td style={{ ...cell, whiteSpace: "nowrap" }}>{permitDate(p.issued)}</td>
                          <td style={cell}>{place ? place.title : "Outside the mapped tracts"}</td>
                          <td style={cell}>
                            {p.near.map((n) => (
                              <div key={n.id} style={{ marginBottom: 4 }}>
                                <strong>{n.name}</strong>, {n.address}
                                <span style={{ color: "#64615b" }}>
                                  {" "}· {KIND[n.kind] || n.kind}{n.year ? ` ${n.year}` : ""} · {n.sameAddress ? "same street address" : `${n.metres} m away`}
                                  {n.since ? ` · at this address since ${n.sinceLabel || n.since}${THIS_YEAR - n.since >= 25 ? "; 25 years or more" : ""}` : ""}
                                </span>
                              </div>
                            ))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="triage-note">
              Source: {WATCH.source}, as of {asOf}. Year built: Travis Central Appraisal District, certified appraisal export. The list is kept on this computer only and is not on the public
              site. It names no contractor or applicant.
            </p>
          </>
        )}
      </div>
    </details>
  );
}
