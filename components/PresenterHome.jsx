import { WALKTHROUGH } from "../appConfig";

/**
 * PresenterHome — the page presenter mode opens on.
 *
 * It answers two questions before anything else is on screen: what is this
 * site, and where do I go for the thing I want. The sections are the same
 * ones the menu shows, in the same order and with the same numbers
 * (appConfig.js WALKTHROUGH), each stated as the question it answers.
 */

// What each section answers, in a committee member's words.
const CARDS = {
  map: {
    question: "Where is displacement happening?",
    text: "Every area is colored by its displacement stage. Drag the year from 1990 to today, or search for a neighborhood or an address.",
  },
  history: {
    question: "How did it come to be this way?",
    text: "The events that shaped each community, on a map and a timeline. Compiled with AI assistance and not yet reviewed by Preservation Austin.",
  },
  compare: {
    question: "How did two places fare?",
    text: "Two census tracts side by side: home values, income, who lives there and the pressure score.",
  },
  triage: {
    question: "Which places might need attention?",
    text: "Three ways to sort every census tract by its stage, set beside Preservation Austin's recorded work. A screening aid for discussion, not a ranking.",
  },
  outreach: {
    question: "Where can Preservation Austin show up?",
    text: "Tabling, partnership and listening opportunities, with dates, contacts and your own notes.",
  },
  audit: {
    question: "How well does the work fit the city?",
    text: "The equity audit's areas and which have data ready, with counts from Preservation Austin's own records. Private to this computer.",
  },
  weights: {
    question: "What matters most to Preservation Austin?",
    text: "Weight the pressure score by a strategic-plan objective, and read the plan on a page.",
  },
};

const GROUP_TITLES = {
  Explore: "Explore: what happened",
  Decide: "Decide: what to do about it",
};

// "Where do I find…" — the questions people ask most, each with its answer.
const FINDERS = [
  {
    want: "The numbers for one neighborhood",
    where: "On the map, search for it or select it. Its panel has the headline figures, and “Open the story card” has the rest.",
    go: "map", goLabel: "Go to the map",
  },
  {
    want: "A trend over time",
    where: "On the map, press Play or drag the year. For charts of two places over time, use Compare.",
    go: "compare", goLabel: "Go to Compare",
  },
  {
    want: "The weights",
    where: "Plan & weights. Pick a Preservation Austin objective, or move the sliders yourself.",
    go: "weights", goLabel: "Go to the weights",
  },
  {
    want: "A page to print or share",
    where: "Every place has a story card with its own link, laid out for printing.",
    go: "map", goLabel: "Go to the map",
  },
];

export default function PresenterHome({ onGo, onStartTour, onOpenAbout, onOpenAgenda }) {
  const groups = [];
  WALKTHROUGH.forEach((item, i) => {
    let group = groups.find((g) => g.name === item.group);
    if (!group) {
      group = { name: item.group, items: [] };
      groups.push(group);
    }
    group.items.push({ ...item, step: i + 1, ...CARDS[item.key] });
  });

  return (
    <section className="home" aria-labelledby="home-title" data-view="presenter-home-v1">
      <div className="home-intro">
        <h2 id="home-title" className="home-title">What this site shows, and where to find it</h2>
        <p className="home-lead">
          Austin's Shifting Ground maps how Austin's neighborhoods have changed since 1990: who
          lives there, what housing costs, and which cultural anchors have closed. The seven
          sections below go from what happened to what Preservation Austin might do about it.
          Take them in order, or go straight to the one you need.
        </p>
        <div className="home-actions">
          <button type="button" className="btn-solid" onClick={onStartTour}>
            Take the 3-minute tour
          </button>
          <button type="button" className="btn-plain" onClick={() => onGo("map")}>
            Begin with the map
          </button>
        </div>
      </div>

      {groups.map((group) => (
        <div key={group.name} className="home-group">
          <h3 className="home-group-title">{GROUP_TITLES[group.name] || group.name}</h3>
          <ol className="home-cards" start={group.items[0].step}>
            {group.items.map((item) => (
              <li key={item.key}>
                <button type="button" className="home-card" onClick={() => onGo(item.key)}>
                  <span className="home-card-head">
                    <span className="home-card-step" aria-hidden="true">{item.step}</span>
                    <span className="home-card-name">{item.label}</span>
                  </span>
                  <span className="home-card-question">{item.question}</span>
                  <span className="home-card-text">{item.text}</span>
                  <span className="home-card-go" aria-hidden="true">Open {item.label} →</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      ))}

      <div className="home-group">
        <h3 className="home-group-title">Where do I find…</h3>
        <dl className="home-finders">
          {FINDERS.map((f) => (
            <div key={f.want} className="home-finder">
              <dt>{f.want}</dt>
              <dd>
                {f.where}{" "}
                <button type="button" className="link-button" onClick={() => onGo(f.go)}>{f.goLabel}</button>
              </dd>
            </div>
          ))}
          <div className="home-finder">
            <dt>How a figure was worked out</dt>
            <dd>
              About lists every source and formula.{" "}
              <button type="button" className="link-button" onClick={onOpenAbout}>Open About</button>
            </dd>
          </div>
        </dl>
      </div>

      <p className="home-foot">
        For the person keeping the site:{" "}
        <button type="button" className="link-button" onClick={onOpenAgenda}>the project agenda</button>
        {" · "}
        <a href="https://forms.gle/r3FojhBqyHPzw4mG7" target="_blank" rel="noopener noreferrer">
          the feedback form (opens in a new tab)
        </a>
      </p>
    </section>
  );
}
