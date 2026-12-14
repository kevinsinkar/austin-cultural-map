import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { REGION_INDEX } from "../data";
import { tractPlace, tractNumber } from "../utils/places";
import {
  PERMIT_MEASURES, PERMIT_SOURCE, loadPermits, permitYearIndex, permitValue, permitRadius, permitDate, plural,
} from "../utils/permits";

const CENTER = new Map(REGION_INDEX.filter((r) => !r.merge_into && r.lat != null).map((r) => [r.region_id, r]));
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/**
 * usePermitsLayer — one circle per census tract for the City permits layer.
 *
 * The circle sits on the tract's center point and its area stands for a
 * count: homes on new-construction permits, or demolition permits, either
 * still open or issued in the slider's year. Circles draw under the pins and
 * are see-through, so the stage colors and the pins stay readable. Hovering
 * gives the number; selecting a circle gives every count for that tract.
 *
 * The counts load the first time the layer is switched on.
 */
export default function usePermitsLayer({ leafletMapRef, show, year, measure, basis }) {
  const [permits, setPermits] = useState(null);
  const [failed, setFailed] = useState(false);
  const groupRef = useRef(null);

  useEffect(() => {
    if (!show || permits || failed) return;
    let live = true;
    loadPermits().then((d) => live && setPermits(d)).catch(() => live && setFailed(true));
    return () => { live = false; };
  }, [show, permits, failed]);

  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map) return;
    if (!groupRef.current || groupRef.current.__map !== map) {
      if (!map.getPane("permitsPane")) map.createPane("permitsPane").style.zIndex = 430; // above the shapes, below the pins
      groupRef.current = L.layerGroup().addTo(map);
      groupRef.current.__map = map;
    }
    const group = groupRef.current;
    group.clearLayers();
    if (!show || !permits) return;

    const yi = permitYearIndex(permits, year);
    const shownYear = permits.years[yi];
    const m = PERMIT_MEASURES[measure];
    const asOf = permitDate(permits.retrieved);
    const what = measure === "homes"
      ? (n) => `${plural(n, "home")} on new-construction permits`
      : measure === "remodels" ? (n) => plural(n, "home remodel or addition permit") : (n) => plural(n, "demolition permit");
    const when = basis === "open" ? `still open on ${asOf}` : `issued in ${shownYear}`;

    Object.entries(permits.tracts)
      .map(([id, t]) => ({ id: Number(id), t, value: permitValue(t, measure, basis, yi) }))
      .filter((d) => d.value > 0 && CENTER.has(d.id))
      .sort((a, b) => b.value - a.value) // large first, so a small circle is never buried
      .forEach(({ id, t, value }) => {
        const c = CENTER.get(id);
        const place = tractPlace(id);
        const name = place ? esc(place.title) : `Census tract ${esc(tractNumber(id))}`;
        const marker = L.circleMarker([c.lat, c.lng], {
          pane: "permitsPane",
          radius: permitRadius(measure, value),
          fillColor: m.color,
          fillOpacity: 0.55,
          color: "#fffffe",
          weight: 2,
        }).addTo(group);
        marker.bindTooltip(`<strong>${name}</strong><br/>${what(value)}, ${when}`, { direction: "top", sticky: true });
        const done = t.demosDone[yi];
        // Building age is known only for the appraisal year's permits and for open ones.
        const ages = permits.ages;
        const ageLine = (known, old) => (ages && known ? `<br/><span class="permit-card-sub">${old} of ${known} with a known age are on a parcel whose oldest building is ${ages.oldYears} years old or more</span>` : "");
        marker.bindPopup(
          `<div class="permit-card"><strong>${name}</strong><br/><span class="permit-card-sub">Census tract ${esc(tractNumber(id))} · City permits</span>` +
          `<div class="permit-card-row"><em>Still open on ${asOf}</em><br/>${plural(t.open.newPermits, "new-construction permit")} (${plural(t.open.homes, "home")})<br/>${plural(t.open.demos, "demolition permit")}${ageLine(t.age?.openKnown, t.age?.openOld)}<br/>${plural(t.open.remodels || 0, "home remodel or addition permit")}</div>` +
          `<div class="permit-card-row"><em>Issued in ${shownYear}</em><br/>${plural(t.newPermits[yi], "new-construction permit")} (${plural(t.homes[yi], "home")})<br/>${plural(t.demos[yi], "demolition permit")}${t.demos[yi] ? `, ${done} closed out as done` : ""}${ages && shownYear === ages.appraisalYear ? ageLine(t.age?.issuedKnown, t.age?.issuedOld) : ""}<br/>${plural((t.remodels || [])[yi] || 0, "home remodel or addition permit")}</div>` +
          `<div class="permit-card-note">A permit is the City's approval to build or demolish, not proof that the work happened. Source: ${esc(PERMIT_SOURCE)}, as of ${asOf}${ages ? `; building age from the ${esc(ages.source)}` : ""}.</div></div>`,
          { maxWidth: 270, autoPanPaddingTopLeft: [10, 84] }
        );
      });
  }, [leafletMapRef, show, permits, year, measure, basis]);

  return { permits, permitsFailed: failed };
}
