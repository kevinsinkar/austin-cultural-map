import { useMemo, useState } from "react";
import AUDIT from "@private/equity-audit";
import OutreachEquityAudit from "./OutreachEquityAudit";

/**
 * EquityAuditView — "Equity audit" in the presenter menu.
 *
 * Page one reads the summary that scripts/build_equity_audit.py builds from
 * Preservation Austin's equity audit folder: the audit's areas and which of
 * them have data ready, then plain counts from the four spreadsheets in it
 * (grants, Legacy Business Month, advocacy letters, membership).
 *
 * Page two is the table that used to sit under Outreach: Preservation
 * Austin's published work by council district, beside each district's
 * displacement stages.
 *
 * PRIVATE: the folder and the summary are git-ignored and load only in
 * presenter mode ("@private/equity-audit" in vite.config.js). Everything
 * specific to the audit (names, dates, statuses, figures) comes from that
 * file; none of it is written in this component. Member names are never in
 * the summary, only counts by year and ZIP code.
 */

const PAGES = [
  { key: "audit", label: "The audit and its data" },
  { key: "district", label: "Published work by council district" },
];

const money = (n) => `$${Math.round(n || 0).toLocaleString()}`;
const sum = (rows, f) => rows.reduce((s, r) => s + (f(r) || 0), 0);
const tally = (rows, f) => {
  const out = new Map();
  for (const r of rows) {
    const k = f(r);
    if (k == null || k === "") continue;
    out.set(k, (out.get(k) || 0) + 1);
  }
  return [...out.entries()].map(([label, count]) => ({ label: String(label), count }));
};
const byCount = (a, b) => b.count - a.count || a.label.localeCompare(b.label, undefined, { numeric: true });
const byLabel = (a, b) => a.label.localeCompare(b.label, undefined, { numeric: true });

export default function EquityAuditView() {
  const [page, setPage] = useState("audit");
  const has = AUDIT && AUDIT.tracker;

  return (
    <section className="audit" aria-labelledby="audit-title" data-view="equity-audit-v1">
      <nav aria-label="Equity audit pages" className="plan-tabs">
        {PAGES.map((p) => (
          <button
            key={p.key}
            type="button"
            className={`plan-tab${page === p.key ? " is-current" : ""}`}
            aria-current={page === p.key ? "page" : undefined}
            onClick={() => setPage(p.key)}
          >
            {p.label}
          </button>
        ))}
      </nav>

      {page === "district" ? (
        <OutreachEquityAudit />
      ) : has ? (
        <AuditPage data={AUDIT} />
      ) : (
        <div className="audit-empty" role="status">
          <h2 id="audit-title">The equity audit</h2>
          <p>
            No audit summary was found. Put the equity audit folder in the project root (its name
            begins “01_Equity Audit”), run <code>python scripts/build_equity_audit.py</code>, and
            start presenter mode again.
          </p>
        </div>
      )}
    </section>
  );
}

function AuditPage({ data }) {
  const { tracker, files, grants, letters, businesses, members, source } = data;
  const areas = useMemo(() => tracker.areas || [], [tracker]);
  const ready = areas.filter((a) => a.status);
  const categories = useMemo(() => {
    const out = [];
    for (const a of areas) {
      let c = out.find((x) => x.name === a.category);
      if (!c) out.push((c = { name: a.category, areas: [] }));
      c.areas.push(a);
    }
    return out;
  }, [areas]);

  const emptyFiles = (files || []).filter((f) => f.bytes === 0);
  const fileGroups = useMemo(() => {
    const out = new Map();
    for (const f of files || []) {
      const key = f.folder || "(top of the folder)";
      if (!out.has(key)) out.set(key, []);
      out.get(key).push(f);
    }
    return [...out.entries()];
  }, [files]);

  return (
    <>
      <header className="audit-head">
        <h2 id="audit-title">The equity audit</h2>
        <p>
          What the audit covers, which areas have data ready, and what Preservation Austin's own
          records show so far. Everything here is read from the audit folder on this computer
          {tracker.period ? <>; the review period is {tracker.period}</> : null}.
        </p>
        <p className="audit-private">
          Private to presenter mode. These are counts of Preservation Austin's spreadsheets as
          they were written, not findings. Member names are not copied into this site.
        </p>
      </header>

      {/* ── The areas ── */}
      <div className="audit-card">
        <h3>Audit areas</h3>
        <p className="audit-stat">
          <strong>{ready.length} of {areas.length}</strong> areas are marked ready in the tracker.
        </p>
        <div className="audit-table-wrap">
          <table className="audit-table">
            <thead>
              <tr>
                <th scope="col">Area</th>
                <th scope="col">Reviewer</th>
                <th scope="col">Staff</th>
                <th scope="col">Data and notes</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            {categories.map((c) => (
              <tbody key={c.name}>
                <tr className="audit-category"><th scope="rowgroup" colSpan={5}>{c.name}</th></tr>
                {c.areas.map((a) => (
                  <tr key={a.area}>
                    <th scope="row">{a.area}</th>
                    <td>{a.reviewer || <span className="audit-none">Not assigned</span>}</td>
                    <td>{a.staff || <span className="audit-none">Not assigned</span>}</td>
                    <td className="audit-notes">{a.data}</td>
                    <td>{a.status ? <span className="audit-ready">{a.status}</span> : <span className="audit-none">Not yet</span>}</td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
        {tracker.references?.length > 0 && (
          <p className="audit-caption">
            Other references the tracker lists: {tracker.references.join("; ")}.
          </p>
        )}
      </div>

      {/* ── What the ready data shows ── */}
      <h3 className="audit-section">What the ready data shows</h3>
      <div className="audit-grid">
        {grants && <GrantsCard rows={grants} />}
        {businesses && <BusinessCard rows={businesses} />}
        {letters && <LettersCard rows={letters} />}
        {members && <MembersCard years={members} />}
      </div>

      {/* ── Files ── */}
      <details className="audit-card audit-files">
        <summary><h3>Files in the folder ({(files || []).length})</h3></summary>
        {emptyFiles.length > 0 && (
          <p className="audit-warn">
            {emptyFiles.length} {emptyFiles.length === 1 ? "file is" : "files are"} empty (0 bytes) and
            probably did not download: {emptyFiles.map((f) => f.name).join("; ")}.
          </p>
        )}
        {fileGroups.map(([folder, list]) => (
          <div key={folder} className="audit-file-group">
            <h4>{folder} <span>({list.length})</span></h4>
            <ul>
              {list.map((f) => (
                <li key={f.name} className={f.bytes === 0 ? "is-empty" : undefined}>
                  {f.name}{f.bytes === 0 ? " (empty)" : ""}
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="audit-caption">
          Only the tracker and the four spreadsheets are read. The survey reports and planning
          notes are listed, not summarized.
        </p>
      </details>

      <p className="audit-caption">
        Built on {source?.built} from “{source?.folder}” by scripts/build_equity_audit.py. Run it
        again after the folder changes.
      </p>
    </>
  );
}

// ── The four cards ──

function GrantsCard({ rows }) {
  const funded = rows.filter((r) => r.funded === "Yes");
  const outcomes = tally(rows, (r) => r.funded || "Not stated").sort(byCount);
  const types = tally(rows, (r) => r.type).sort(byCount);
  const heritageFunded = funded.filter((r) => r.heritage === "Yes");
  const team = rows.filter((r) => r.team === "Yes");
  const zips = tally(rows, (r) => r.zip).sort(byCount);
  const noDistrict = rows.filter((r) => !r.district).length;
  return (
    <div className="audit-card">
      <h4>Grants</h4>
      <p className="audit-stat"><strong>{rows.length}</strong> applications, <strong>{funded.length}</strong> funded</p>
      <ul className="audit-facts">
        <li>{money(sum(rows, (r) => r.awarded))} awarded and {money(sum(rows, (r) => r.paid))} paid, against {money(sum(rows, (r) => r.requested))} requested.</li>
        <li>{heritageFunded.length} of the {funded.length} funded grants are marked “Underrepresented Heritage”, with {money(sum(heritageFunded, (r) => r.awarded))} awarded.</li>
        <li>{team.length} of {rows.length} applications are marked “LGBTQ/BIPOC applicant or project team”.</li>
      </ul>
      <Bars title="Outcome" items={outcomes} />
      <Bars title="Type of project" items={types} />
      <Bars title="ZIP code of the project (most common)" items={zips.slice(0, 6)} />
      <p className="audit-caption">
        {zips.length} ZIP codes in all; {rows.length - sum(zips, (z) => z.count)} applications have none.
        {noDistrict === rows.length ? " The council district column is empty for every application." : ` ${noDistrict} applications have no council district.`}
        {" "}Applicant names and street addresses are not copied into this site.
      </p>
    </div>
  );
}

function BusinessCard({ rows }) {
  const years = tally(rows, (r) => r.year).sort(byLabel);
  const districts = tally(rows, (r) => r.district).sort(byCount);
  const uh = rows.filter((r) => r.uh).length;
  return (
    <div className="audit-card">
      <h4>Legacy Business Month</h4>
      <p className="audit-stat"><strong>{rows.length}</strong> businesses featured{years.length ? `, ${years[0].label} to ${years[years.length - 1].label}` : ""}</p>
      <ul className="audit-facts">
        <li>{uh} of {rows.length} are marked “UH” (underrepresented heritage) in the list.</li>
      </ul>
      <Bars title="Council district" items={districts} />
      <Bars title="Year featured" items={years} />
    </div>
  );
}

function LettersCard({ rows }) {
  const years = tally(rows, (r) => (r.fy ? `FY${String(r.fy).slice(2)}` : null)).sort(byLabel);
  const uh = rows.filter((r) => r.uh).length;
  const communities = tally(
    rows.flatMap((r) => (r.notes || "").split(",").map((s) => s.trim()).filter(Boolean)),
    (s) => s
  ).sort(byCount);
  return (
    <div className="audit-card">
      <h4>Advocacy letters</h4>
      <p className="audit-stat"><strong>{rows.length}</strong> letters of support</p>
      <ul className="audit-facts">
        <li>{uh} of {rows.length} are marked “UH” (underrepresented heritage) in the list.</li>
      </ul>
      <Bars title="Fiscal year (September to August)" items={years} />
      {communities.length > 0 && <Bars title="Communities named in the notes" items={communities.slice(0, 8)} />}
      {communities.length > 0 && (
        <p className="audit-caption">A letter can name more than one community, so these add to more than the number of letters marked.</p>
      )}
    </div>
  );
}

function MembersCard({ years }) {
  const list = Object.entries(years).map(([year, m]) => ({ year, ...m })).sort((a, b) => a.year.localeCompare(b.year));
  const latest = list[list.length - 1];
  const zips = Object.entries(latest.zips).map(([label, count]) => ({ label, count })).sort(byCount);
  const austin = sum(zips.filter((z) => z.label.startsWith("787")), (z) => z.count);
  const withZip = sum(zips, (z) => z.count);
  const types = latest.types ? Object.entries(latest.types).map(([label, count]) => ({ label, count })).sort(byCount) : [];
  return (
    <div className="audit-card">
      <h4>Membership</h4>
      <p className="audit-stat"><strong>{latest.total}</strong> member records in {latest.year}</p>
      <ul className="audit-facts">
        <li>{austin} of the {withZip} with a ZIP code have one beginning 787 (Austin); {zips.length} ZIP codes in all.</li>
        {types.length > 0 && <li>{types.map((t) => `${t.count} ${t.label.toLowerCase()}`).join(", ")}.</li>}
      </ul>
      <Bars title="Member records by year" items={list.map((m) => ({ label: m.year, count: m.total }))} />
      <Bars title={`Most common ZIP codes, ${latest.year}`} items={zips.slice(0, 8)} />
      <p className="audit-caption">Counts of rows in the membership spreadsheet. No names are copied into this site.</p>
    </div>
  );
}

/** A small bar list: one series, the count written at the end of each bar. */
function Bars({ title, items }) {
  const biggest = Math.max(1, ...items.map((i) => i.count));
  return (
    <div className="audit-bars">
      <h5>{title}</h5>
      <ul>
        {items.map((i) => (
          <li key={i.label}>
            <span className="audit-bar-label">{i.label}</span>
            <span className="audit-bar-track" aria-hidden="true">
              <span className="audit-bar" style={{ width: `${(i.count / biggest) * 100}%` }} />
            </span>
            <span className="audit-bar-num">{i.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
