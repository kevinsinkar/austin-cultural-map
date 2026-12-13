import { useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import methodologyText from "../DATA_METHODOLOGY.md?raw";
import glanceRaw from "../METHODOLOGY_AT_A_GLANCE.md?raw";
import { PRESENTER_MODE, isViewAllowed } from "../appConfig";
import { LEGACY_OPERATING, LEGACY_CLOSED, PA_ALL } from "../data";
import { STAGE_CLASSES, STAGE_CHECK } from "../utils/stages";
import { LATEST_YEAR, YEAR_MIN, YEAR_MAX } from "../data/constants";

// Business records for which no published source was found (marked on the map and cards).
const UNVERIFIED_COUNT = [...LEGACY_OPERATING, ...LEGACY_CLOSED].filter((b) => b.unverified).length;

// The at-a-glance page ends with the presenter-only tools; the public site
// shows the part before that marker.
const GLANCE_MARKER = "<!-- presenter-tools -->";
const glanceText = PRESENTER_MODE ? glanceRaw.replace(GLANCE_MARKER, "") : glanceRaw.split(GLANCE_MARKER)[0];

const TITLES = {
  summary: "About This Data",
  glance: "Methodology at a Glance",
  full: "Data Methodology & Sources",
};

export default function AboutModal({ onClose }) {
  // "summary" | "glance" (every formula on one page) | "full" (the whole methodology)
  const [view, setView] = useState("summary");
  const showMethodology = view !== "summary";
  const panelRef = useRef(null);
  const go = (next) => { setView(next); panelRef.current?.scrollTo(0, 0); };

  // Links inside the rendered Markdown: the two methodology files open each
  // other in place, in-page anchors are plain text (the address bar's hash
  // belongs to the app's own state), and anything else opens in a new tab.
  const mdComponents = {
    a({ href = "", children }) {
      if (/DATA_METHODOLOGY\.md/.test(href)) return <button type="button" className="about-link" style={{ display: "inline", fontWeight: "inherit" }} onClick={() => go("full")}>{children}</button>;
      if (/METHODOLOGY_AT_A_GLANCE\.md/.test(href)) return <button type="button" className="about-link" style={{ display: "inline", fontWeight: "inherit" }} onClick={() => go("glance")}>{children}</button>;
      if (href.startsWith("#")) return <span>{children}</span>;
      return <a href={href} target="_blank" rel="noreferrer">{children}</a>;
    },
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,.45)",
        zIndex: 1100,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
      }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="About this data"
    >
      <div
        style={{
          background: "#fffffe",
          borderRadius: 12,
          maxWidth: showMethodology ? 860 : 600,
          width: "100%",
          maxHeight: "85vh",
          overflow: "auto",
          padding: "28px 32px",
          boxShadow: "0 16px 48px rgba(0,0,0,.2)",
          transition: "max-width 0.2s",
        }}
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <h2
            style={{
              fontFamily: "'Newsreader',Georgia,serif",
              fontSize: 22,
              fontWeight: 600,
              color: "#1a1a1a",
              margin: 0,
            }}
          >
            {TITLES[view]}
          </h2>
          <button
            onClick={onClose}
            style={{ background: "none", border: "none", fontSize: 20, color: "var(--muted)", cursor: "pointer", padding: 4, minWidth: 32, minHeight: 32 }}
            aria-label="Close dialog"
          >
            ✕
          </button>
        </div>

        {showMethodology ? (
          <>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 18px", padding: "8px 0 4px" }}>
              <button type="button" className="about-link" onClick={() => go("summary")}>← Back to summary</button>
              {view === "glance"
                ? <button type="button" className="about-link" onClick={() => go("full")}>Full methodology →</button>
                : <button type="button" className="about-link" onClick={() => go("glance")}>Methodology at a glance →</button>}
            </div>
            <div className={`methodology-content${view === "glance" ? " methodology-glance" : ""}`}>
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>
                {view === "glance" ? glanceText : methodologyText}
              </ReactMarkdown>
            </div>
          </>
        ) : (
          <div style={{ fontSize: 14, color: "#44403c", lineHeight: 1.7, marginTop: 16 }}>
            <p style={{ margin: "0 0 12px" }}>
              <strong>Austin's Shifting Ground</strong> maps four decades of cultural displacement
              across 269 census tracts in Austin, Texas. It combines U.S.
              Census and ACS data (2000–{LATEST_YEAR}), city permit records, eviction filings, and
              community-sourced business inventories to reveal where heritage communities are
              under pressure — and where intervention can still make a difference. This is an
              independent research tool built as a potential resource for organizations like
              Preservation Austin.
              {PRESENTER_MODE && (
                <> New here? <strong>Take the tour</strong>, in the header, is a 3-minute guided walkthrough, and <strong>Start</strong> lists every section.</>
              )}
            </p>

            <h3 style={{ fontSize: 14, fontWeight: 700, color: "#1a1a1a", margin: "0 0 6px" }}>
              What You Can Explore
            </h3>
            <p style={{ margin: "0 0 4px" }}>
              <strong>Map</strong> — Every census tract, colored by its displacement stage, with a
              year slider from {YEAR_MIN} to {YEAR_MAX} (census figures start in 2000). Search for a neighborhood or address,
              select any area for a summary, and open its <strong>story card</strong> for the full
              profile on a printable page with its own link. The “Start here” card walks
              through the five ideas the map is built around. Layers add legacy businesses, music
              venues, the 1935 redlining map, the planned light rail line and more.
            </p>
            {isViewAllowed("history") && (
            <p style={{ margin: "0 0 4px" }}>
              <strong>History</strong> — A timeline of 112 events spanning 13,600 years
              of who shaped, and who was displaced from, the land that became Austin — from
              Clovis-era occupation through the 1928 Master Plan and 1935 HOLC redlining to
              today. This is research compiled with AI assistance from public sources and has
              not yet been reviewed by Preservation Austin; each event carries a documentation
              flag showing how well-sourced it is. Events with a location can jump straight
              onto the main map at the year they happened.
            </p>
            )}
            {isViewAllowed("compare") && (
            <p style={{ margin: "0 0 4px" }}>
              <strong>Compare</strong> — Place two census tracts side by side to contrast their
              stages, demographics, home values, and cultural anchors.
            </p>
            )}
            {isViewAllowed("triage") && (
            <p style={{ margin: "0 0 12px" }}>
              <strong>Where to look</strong> — Three questions asked of the map's stages (Trajectory,
              Equity, Matrix). Each lens sorts every census tract into a group by a stated rule
              and shows the measured figures behind it; there is no composite score. The groups
              are a screening aid for committee discussion, not findings about any neighborhood.
            </p>
            )}

            <h3 style={{ fontSize: 14, fontWeight: 700, color: "#1a1a1a", margin: "0 0 6px" }}>
              Displacement stages
            </h3>
            <p style={{ margin: "0 0 4px" }}>
              Every census tract is put through three tests for each census year from 2010 on
              (2010, 2015, 2020 and {LATEST_YEAR}):
            </p>
            <ul style={{ margin: "0 0 4px", paddingLeft: 20 }}>
              <li><strong>Vulnerable residents</strong> — five shares: renters, people of color, lower-income households, children in poverty, and adults without a bachelor's degree. A tract counts as vulnerable when at least three of the five are well above the five-county Austin region.</li>
              <li><strong>Demographic change since 2000</strong> — change in the share of owners, of white non-Hispanic residents and of adults with a bachelor's degree, and in median family income, each compared with the region's own change.</li>
              <li><strong>Housing market</strong> — median home value in 2000 and today, ranked among the tracts on this map: rising fast, already risen, or next to tracts where it has.</li>
            </ul>
            <p style={{ margin: "0 0 4px" }}>
              Together the answers place a tract in a stage:{" "}
              {STAGE_CLASSES.map((c, i) => (
                <span key={c.key}>
                  <strong>{c.label}</strong>{i < STAGE_CLASSES.length - 1 ? ", " : "."}
                </span>
              ))}{" "}
              Tracts whose residents are not vulnerable by these measures have no stage. Tracts
              with very few residents, or where most are college students or live in group
              quarters, are not scored. For 2000 the map shows only the first test, because
              change is measured from that year.
            </p>
            <p style={{ margin: "0 0 4px" }}>
              The tests are those of the University of Texas study “Uprooted” (Way, Mueller
              and Wegmann, 2018), which the City of Austin commissioned; the City publishes its
              own version as its displacement risk map. Worked out here from census tables,
              the result agrees with the City's 2022 map on whether a tract is vulnerable
              for {Math.round((STAGE_CHECK.vAgree / STAGE_CHECK.vBoth) * 100)}% of tracts and on the
              stage for {Math.round((STAGE_CHECK.sAgree / STAGE_CHECK.sBoth) * 100)}%. The two use
              different survey years and a different source for low-income households.
            </p>
            <p style={{ margin: "0 0 12px" }}>
              A stage describes an area as a whole. It is not a verdict on any block or
              household. Census surveys of small areas carry sampling error, so a tract close
              to a line can change stage from one survey to the next.
              {PRESENTER_MODE && " The Compare view also uses a separate 0–100 pressure score (rent burden, renter share, poverty, housing costs; adjustable in the DVI Weights panel). It describes present-day conditions and is not the stage on the map."}
            </p>

            <h3 style={{ fontSize: 14, fontWeight: 700, color: "#1a1a1a", margin: "0 0 6px" }}>
              Cultural &amp; Business Data
            </h3>
            <p style={{ margin: "0 0 12px" }}>
              The map tracks {LEGACY_OPERATING.length} operating and {LEGACY_CLOSED.length} closed
              heritage businesses. Each is placed at its street address where one could be
              confirmed; {UNVERIFIED_COUNT} records for which no published source was found are
              marked unverified. Preservation Austin's
              published grant, award, and advocacy listings ({PA_ALL.length} entries) are linked to
              the places they are near. Music and
              nightlife venue counts draw on the Austin Music Census, SXSW, and Red River
              Cultural District data.
            </p>

            <h3 style={{ fontSize: 14, fontWeight: 700, color: "#1a1a1a", margin: "0 0 6px" }}>
              Policy Context
            </h3>
            <p style={{ margin: "0 0 4px" }}>
              Austin's displacement patterns are rooted in the <strong>1928 Master Plan</strong>, which
              institutionalized racial segregation by creating a designated district in East Austin. The
              construction of I-35 in the 1960s reinforced this divide as a "concrete color line."
            </p>
            <p style={{ margin: "0 0 4px" }}>
              The <strong>Smart Growth Initiative (1997)</strong> directed development toward East Austin
              through $100M+ in bonds and density bonuses, inadvertently engineering "eco-gentrification"
              that displaced low-income minority families. <strong>Chapter 380 megadeals</strong> with
              Apple ($282.5M), Samsung ($17B), and others attracted a high-salaried tech workforce the
              housing supply could not accommodate.
            </p>
            <p style={{ margin: "0 0 12px" }}>
              Recent countermeasures include the <strong>HOME Initiative (2023–24)</strong> allowing 3-unit
              infill housing, the <strong>Agent of Change principle (2024)</strong> requiring new
              developments to soundproof near music venues, and the <strong>Cultural District Framework
              (2024)</strong> enabling tax-increment financing and the Souly Austin program for legacy
              business preservation.
            </p>

            <h3 style={{ fontSize: 14, fontWeight: 700, color: "#1a1a1a", margin: "0 0 6px" }}>
              Data Coverage &amp; Confidence
            </h3>
            <p style={{ margin: "0 0 4px" }}>
              <strong>Demographics:</strong> 246–269 tracts, 2000–{LATEST_YEAR} (Census Decennial + ACS 5-year
              estimates). Pre-2010 boundaries crosswalked via area-weighted proportional assignment.
            </p>
            <p style={{ margin: "0 0 4px" }}>
              <strong>Property &amp; Socioeconomic:</strong> 257–269 tracts, 2010–{LATEST_YEAR} (ACS + City of
              Austin construction permits + BASTA Austin eviction records).
            </p>
            <p style={{ margin: "0 0 4px" }}>
              <strong>High confidence:</strong> Directly from Census/ACS at matching geographies.
            </p>
            <p style={{ margin: "0 0 4px" }}>
              <strong>Medium confidence (ⓘ):</strong> Aggregated from tract-level data with
              boundary approximation, or derived from reliable secondary sources.
            </p>
            <p style={{ margin: "0 0 12px" }}>
              <strong>Pre-2010 note:</strong> Census tract boundaries changed between 2000 and 2010.
              Pre-2010 data is crosswalked from earlier tract definitions and should be treated as
              approximate.
            </p>

            <h3 style={{ fontSize: 14, fontWeight: 700, color: "#1a1a1a", margin: "0 0 6px" }}>
              Neighborhood Aggregation
            </h3>
            <p style={{ margin: "0 0 12px" }}>
              Place names come from City of Austin Neighborhood Planning Areas. A census
              tract carries a neighborhood name only where a planning area covers at least 80%
              of it. Where one covers half or more, or two each cover a quarter or more, the
              tract is titled as that “area” (for example, “Govalle / Holly area”). Every
              other tract, including most suburban ones, is shown by its census tract number.
              In the Neighborhoods view, the tracts inside one planning area are combined and
              their figures weighted by population. For boundary-sensitive analysis, use the
              Census Tracts view, which shows data at its native resolution.
            </p>
            <p style={{ margin: "0 0 12px" }}>
              The area names on the map are the City's own planning areas, combined planning
              areas and named sub-districts. Selecting a name outlines the City's boundary
              and lists the census tracts that overlap it. Census tracts do not follow those
              boundaries, so a neighborhood's figures here describe the tracts that fit it
              best, not the exact area inside the outline.
            </p>

            <h3 style={{ fontSize: 14, fontWeight: 700, color: "#1a1a1a", margin: "0 0 6px" }}>
              Privacy
            </h3>
            <p style={{ margin: "0 0 12px" }}>
              Searching by neighborhood, tract number or cultural anchor happens entirely in
              your browser. A street address has to be looked up: if you choose “Look up … as
              a street address,” the text you typed is sent to OpenStreetMap's Nominatim
              service to find its location. Nothing is sent while you type. Map tiles are also
              loaded from OpenStreetMap, and fonts from Google Fonts.
            </p>

            <h3 style={{ fontSize: 14, fontWeight: 700, color: "#1a1a1a", margin: "0 0 6px" }}>
              Sources
            </h3>
            <p style={{ margin: "0 0 4px" }}>
              U.S. Census Bureau (Decennial Census, ACS 5-year estimates) · NHGIS (historical
              tract crosswalks) · City of Austin Construction Permits (191k residential, 44k
              commercial) · BASTA Austin (eviction filings) · Preservation Austin's published
              listings (grants, awards, Legacy Business Month, advocacy){isViewAllowed("history") && " · historical events research compiled with AI assistance, Sept 2026 (not reviewed by Preservation Austin)"} · Mapping Inequality, University of Richmond (1935 HOLC map) · Austin Music Census · Six Square AACHD
              Cultural Plan · UT Austin "Uprooted" gentrification study · Capital Metro Project
              Connect · Chapter 380 Economic Development Agreements · HOME Amendments
              (AustinTexas.gov) · Community business inventories compiled March 2026.
            </p>
            <div className="about-links">
              <button type="button" className="about-link" onClick={() => go("glance")}>
                Methodology at a glance: every formula and the data behind it →
              </button>
              <button type="button" className="about-link" onClick={() => go("full")}>
                Full Data Methodology &amp; Sources →
              </button>
            </div>
            <p
              style={{ margin: "12px 0 0", fontSize: 13, color: "var(--muted)", fontStyle: "italic" }}
            >
              The data is imperfect. Imperfect data, honestly presented, is more valuable than no data
              at all.
            </p>
            <p
              style={{ margin: "8px 0 0", fontSize: 12, color: "var(--muted)" }}
            >
              Built with Claude by Anthropic.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
