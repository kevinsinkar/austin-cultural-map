// REGIONS_GEOJSON (~7.6 MB) is NOT barrel-exported;
// only hooks/useAustinMap.js imports it directly for Leaflet rendering.
export { REGION_INDEX } from "./regionIndex";
export { NAME_TO_ID, ID_TO_NAME, toId, toName, VISIBLE_REGIONS, MERGE_LOOKUP, toPrimaryId, getMergedIds } from "./regionLookup";
// REGION_SVGS was previously used for SVG overlays but has been
// deprecated in favor of rendering REGIONS_GEOJSON with Leaflet's
// native styling and event handling (see useAustinMap.js).
export { LEGACY_OPERATING, LEGACY_CLOSED, UNVERIFIED_NOTE, sinceText, closedText, closedPhrase, hereText, LONG_TENURE_YEARS } from "./businesses";
export { DEMOGRAPHICS } from "./interim_demographics";
export { SOCIOECONOMIC } from "./interim_socioeconomic";
export { TIPPING_POINTS } from "./tippingPoints";
export { AUDITED_DVI_LOOKUP } from "./auditedDvi";
export { MUSIC_NIGHTLIFE } from "./musicNightlife";
export { PROPERTY_DATA } from "./interim_property";
export { PROJECT_CONNECT_LINES, LIGHT_RAIL_STATIONS, LIGHT_RAIL_SOURCE } from "./projectConnect";
export { TIMELINE_INFRA } from "./timelineInfra";
export {
  REGION_NAMES,
  TIMELINE_EVENTS,
  SNAP_YEARS,
  PLAY_YEARS,
  DEMO_COLORS,
} from "./constants";
export { PA_ALL, PA_COLORS, PA_LABELS } from "./preservationAustin";
// Neighborhood aggregation (NEIGHBORHOODS_GEOJSON is NOT barrel-exported, same as REGIONS_GEOJSON)
export { NEIGHBORHOODS, TRACT_TO_NEIGHBORHOOD, NEIGHBORHOOD_BY_ID, NEIGHBORHOOD_NAMES } from "./neighborhoods";
