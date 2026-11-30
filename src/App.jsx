import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  profile,
  filters,
  projects,
  skills,
  timeline,
  stats,
  ticker,
  now,
  stages,
  papers,
  beyond,
  offClock,
} from "./data";
import ThreeHero from "./ThreeHero";
import Journey from "./lab/Journey";
import WaveField from "./lab/WaveField";
import ReactionField from "./lab/ReactionField";
import BlackHole from "./lab/BlackHole";
import Embedding from "./lab/Embedding";
import Graph from "./lab/Graph";
import Collage from "./Collage";

const sections = [
  { id: "journey", n: "01", label: "Journey" },
  { id: "field", n: "02", label: "Field" },
  { id: "space", n: "03", label: "Space" },
  { id: "graph", n: "04", label: "Graph" },
  { id: "work", n: "05", label: "Work" },
  { id: "papers", n: "06", label: "Papers" },
  { id: "beyond", n: "07", label: "Beyond" },
  { id: "about", n: "08", label: "About" },
  { id: "life", n: "09", label: "Photos" },
  { id: "contact", n: "10", label: "Contact" },
];

const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------------- hooks ---------------- */

function useReveal() {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reducedMotion()) return setShown(true);

    // already on screen at mount, or deep-linked straight to this section
    if (el.getBoundingClientRect().top < window.innerHeight) setShown(true);

    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -80px" },
    );
    io.observe(el);

    // safety net: never leave content invisible if the observer never fires
    const fallback = setTimeout(() => setShown(true), 2500);

    return () => {
      io.disconnect();
      clearTimeout(fallback);
    };
  }, []);
  return [ref, shown];
}

function useActiveSection() {
  const [active, setActive] = useState("");
  useEffect(() => {
    const onScroll = () => {
      let cur = "";
      for (const s of sections) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top < 220) cur = s.id;
      }
      setActive(cur);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return active;
}

/*
  Each 3D scene owns a WebGL context, and browsers cap how many can exist at
  once. Mount a scene only once its section is within a screen of the viewport,
  and keep it mounted afterwards so scrolling back is instant.
*/
function Lazy({ children, minHeight }) {
  const ref = useRef(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 1.6) {
      setOn(true);
      return;
    }
    const near = () => el.getBoundingClientRect().top < window.innerHeight * 1.6;
    const arm = () => {
      setOn(true);
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) arm();
      },
      { rootMargin: "60% 0px" },
    );
    io.observe(el);
    // belt and braces: if the observer never fires, scrolling still mounts it
    const onScroll = () => {
      if (near()) arm();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);
  return (
    <div ref={ref} style={on ? undefined : { minHeight }}>
      {on ? children : null}
    </div>
  );
}

/* ---------------- pieces ---------------- */

function ScrollProgress() {
  const bar = useRef(null);
  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar.current)
        bar.current.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return <div className="progress" ref={bar} aria-hidden="true" />;
}

const phrases = [
  "physics-informed neural networks",
  "patient representation models",
  "leakage-proof ML benchmarks",
  "investment-intelligence pipelines",
  "things that survive real users",
];

function Typewriter() {
  const reduced = useMemo(reducedMotion, []);
  const [pi, setPi] = useState(0);
  const [len, setLen] = useState(0);
  const [del, setDel] = useState(false);

  useEffect(() => {
    if (reduced) return;
    const full = phrases[pi];
    let t;
    if (!del && len === full.length) t = setTimeout(() => setDel(true), 1900);
    else if (del && len === 0) {
      setDel(false);
      setPi((pi + 1) % phrases.length);
    } else t = setTimeout(() => setLen(len + (del ? -1 : 1)), del ? 18 : 44);
    return () => clearTimeout(t);
  }, [len, del, pi, reduced]);

  return (
    <p className="type">
      <span className="type-key" translate="no">
        building
      </span>
      <span className="type-val">
        {reduced ? phrases[0] : phrases[pi].slice(0, len)}
        {!reduced && <span className="caret" aria-hidden="true" />}
      </span>
    </p>
  );
}

function Ticker() {
  const row = [...ticker, ...ticker];
  return (
    <div className="ticker" aria-hidden="true">
      <div className="ticker-row">
        {row.map((t, i) => (
          <span key={`${t}-${i}`}>
            {t}
            <i>◇</i>
          </span>
        ))}
      </div>
    </div>
  );
}

function ProjectCard({ project, index }) {
  const [open, setOpen] = useState(false);
  const bodyId = `proj-${index}`;
  return (
    <article className={`card ${open ? "is-open" : ""}`}>
      <button
        type="button"
        className="card-head"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={bodyId}
      >
        <span className="card-idx" aria-hidden="true">
          {String(index + 1).padStart(2, "0")}
        </span>
        <span className="card-main">
          <span className="card-meta" translate="no">
            {project.kicker}
          </span>
          <span className="card-title">{project.title}</span>
          <span className="card-summary">{project.summary}</span>
        </span>
        <span className="card-metric">
          <b translate="no">{project.metric}</b>
          <i>{project.metricLabel}</i>
        </span>
        <span className="card-chev" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16">
            <path
              d="M6 9l6 6 6-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        </span>
      </button>

      <div className="card-body" id={bodyId} hidden={!open}>
        <p>{project.detail}</p>
        <div className="card-foot">
          <span className="tags">
            {project.tags.map((t) => (
              <span className="tag" key={t} translate="no">
                {t}
              </span>
            ))}
          </span>
          {project.links.map((l) => (
            <a key={l.href} href={l.href} target="_blank" rel="noreferrer">
              {l.label}
              <span aria-hidden="true"> ↗</span>
            </a>
          ))}
        </div>
      </div>
    </article>
  );
}

function Section({ id, n, title, lead, children }) {
  const [ref, shown] = useReveal();
  return (
    <section id={id} ref={ref} className={`section ${shown ? "in" : ""}`}>
      <header className="sec-head">
        <p className="sec-n" aria-hidden="true">
          {n}
        </p>
        <h2>{title}</h2>
        {lead && <p className="sec-lead">{lead}</p>}
      </header>
      {children}
    </section>
  );
}

/* ---------------- page ---------------- */

export default function App() {
  const active = useActiveSection();

  /*
    On a phone the section list is a strip you swipe rather than a full row, so
    scroll the current section back into view as the page moves. Scrolling the
    strip itself (not the link) keeps the page from jumping.
  */
  const navRef = useRef(null);
  useEffect(() => {
    const box = navRef.current;
    const on = box?.querySelector("a.on");
    if (!box || !on || box.scrollWidth <= box.clientWidth + 1) return;
    box.scrollTo({
      left: on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2,
      behavior: "smooth",
    });
  }, [active]);

  /*
    The hero cloud drifts through physics → computation → AI on its own and is
    also pushed along by scrolling, so it never sits still. `stage` is what the
    scene reports back; clicking a word sends it a request to jump there.
  */
  const [stage, setStage] = useState(0);
  const [req, setReq] = useState({ i: 0, n: 0 });

  /* which solver the surface section is showing */
  const [solver, setSolver] = useState("ripples");

  const [filter, setFilter] = useState(() => {
    const q = new URLSearchParams(window.location.search).get("focus");
    return filters.some((f) => f.id === q) ? q : "all";
  });

  // keep the filter in the URL so a filtered view can be linked
  const pick = useCallback((id) => {
    setFilter(id);
    const url = new URL(window.location.href);
    if (id === "all") url.searchParams.delete("focus");
    else url.searchParams.set("focus", id);
    window.history.replaceState(null, "", url);
  }, []);

  const visible =
    filter === "all" ? projects : projects.filter((p) => p.groups.includes(filter));

  const counts = useMemo(() => {
    const c = { all: projects.length };
    for (const f of filters)
      if (f.id !== "all")
        c[f.id] = projects.filter((p) => p.groups.includes(f.id)).length;
    return c;
  }, []);

  return (
    <>
      <ScrollProgress />
      <a className="skip" href="#work">
        Skip to the work
      </a>

      <header className="nav">
        <a className="nav-mark" href="#top" aria-label="Back to top">
          <span translate="no">HB</span>
        </a>
        <nav className="nav-links" ref={navRef} aria-label="Sections">
          {sections.map((s) => (
            <a key={s.id} href={`#${s.id}`} className={active === s.id ? "on" : ""}>
              <span aria-hidden="true">{s.n}</span>
              {s.label}
            </a>
          ))}
        </nav>
      </header>

      <main id="top">
        {/* ---------- hero ---------- */}
        <section className="hero">
          <div className="hero-inner">
            <p className="loc" translate="no">
              <span className="dot" aria-hidden="true" />
              Munich · 48.1°N 11.6°E
            </p>

            <h1>
              <span>Harshul</span>
              <span className="outline">Bhatt</span>
            </h1>

            <div className="chain" role="group" aria-label="Change the visualisation">
              {profile.tagline.map((t, i) => (
                <span key={t}>
                  <button
                    type="button"
                    className={stage === i ? "on" : ""}
                    aria-pressed={stage === i}
                    onClick={() => {
                      // update the label straight away, the scene reports back
                      // as it drifts, so this never depends on WebGL running
                      setStage(i);
                      setReq((r) => ({ i, n: r.n + 1 }));
                    }}
                  >
                    {t}
                  </button>
                  {i < profile.tagline.length - 1 && <em aria-hidden="true">→</em>}
                </span>
              ))}
            </div>

            <p className="stage-note" key={stage}>
              {stages[stage].note}
            </p>

            <Typewriter />
            <p className="lede">{profile.blurb}</p>

            <div className="cta">
              <a className="btn btn-primary" href={`mailto:${profile.links.email}`}>
                Get in Touch
              </a>
              <a
                className="btn"
                href={profile.links.github}
                target="_blank"
                rel="noreferrer"
              >
                GitHub
              </a>
            </div>
          </div>

          <div className="hero-webgl">
            <ThreeHero request={req} onStage={setStage} />
          </div>
        </section>

        <Ticker />

        {/* ---------- 01 journey ---------- */}
        <Section
          id="journey"
          n="01"
          title="On The Map"
          lead="Where I grew up, studied, worked, and travelled. Spin the globe with your cursor, or pick a city."
        >
          <Lazy minHeight="470px">
            <Journey />
          </Lazy>
        </Section>

        {/* ---------- 02 two solvers on one surface ---------- */}
        <Section
          id="field"
          n="02"
          title="Solved In Front Of You"
          lead="Three equations, none of them drawn. Ripples are the wave equation reflecting off the walls. Patterns are two chemicals feeding on each other, where every spot and stripe falls out of two numbers. Starlight is a black hole, where each pixel asks where its light came from and general relativity answers. All three are being solved as you look at them."
        >
          <div className="solvers">
            {[
              ["ripples", "Ripples", "wave equation"],
              ["patterns", "Patterns", "reaction–diffusion"],
              ["light", "Starlight", "photon geodesics"],
            ].map(([id, label, sub]) => (
              <button
                type="button"
                key={id}
                className={`solver ${solver === id ? "on" : ""}`}
                aria-pressed={solver === id}
                onClick={() => setSolver(id)}
              >
                {label}
                <em translate="no">{sub}</em>
              </button>
            ))}
          </div>

          <Lazy minHeight="560px">
            {solver === "ripples" ? (
              <WaveField />
            ) : solver === "patterns" ? (
              <ReactionField />
            ) : (
              <BlackHole />
            )}
          </Lazy>
        </Section>

        {/* ---------- 03 embedding space ---------- */}
        <Section
          id="space"
          n="03"
          title="Build A Person"
          lead="My lab project turns people into points in a space where similar people sit close together. Move the sliders and watch someone get placed, then see who their nearest neighbours turn out to be."
        >
          <Lazy minHeight="470px">
            <Embedding />
          </Lazy>
        </Section>

        {/* ---------- 04 knowledge graph ---------- */}
        <Section
          id="graph"
          n="04"
          title="Pull The Graph Apart"
          lead="At the venture fund I build the layer that turns recorded calls into facts you can query, under one rule: nothing floats unattributed. Grab a node and pull to see what that rule buys you."
        >
          <Lazy minHeight="520px">
            <Graph />
          </Lazy>
        </Section>

        {/* ---------- 05 selected work ---------- */}
        <Section
          id="work"
          n="05"
          title="Selected Work"
          lead="Three research projects, an applied ML build, a production system, a prototype and a 48-hour hackathon build. Open any of them for the honest version, including where it stops."
        >
          <div className="filters" role="group" aria-label="Filter projects">
            {filters.map((f) => (
              <button
                type="button"
                key={f.id}
                className={`pill ${filter === f.id ? "on" : ""}`}
                onClick={() => pick(f.id)}
                aria-pressed={filter === f.id}
              >
                {f.label}
                <span aria-hidden="true">{counts[f.id]}</span>
              </button>
            ))}
          </div>
          <div className="cards">
            {visible.map((p, i) => (
              <ProjectCard key={p.title} project={p} index={i} />
            ))}
          </div>
        </Section>

        {/* ---------- 06 papers ---------- */}
        <Section
          id="papers"
          n="06"
          title="Papers"
          lead="One preprint out, one manuscript under review."
        >
          <ol className="papers">
            {papers.map((p) => (
              <li key={p.title}>
                <p className="paper-meta" translate="no">
                  <span>{p.venue}</span>
                  {p.year}
                </p>
                <h3>
                  {p.href ? (
                    <a href={p.href} target="_blank" rel="noreferrer">
                      {p.title}
                      <span aria-hidden="true"> ↗</span>
                    </a>
                  ) : (
                    p.title
                  )}
                </h3>
                <p className="paper-authors">{p.authors}</p>
                <p className="paper-note">{p.note}</p>
                {p.hrefLabel && (
                  <p className="paper-id" translate="no">
                    {p.hrefLabel}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </Section>

        {/* ---------- 07 beyond ---------- */}
        <Section
          id="beyond"
          n="07"
          title="Beyond The Lab"
          lead="Four things that are neither a paper nor a job description, and probably say more about how I work than either."
        >
          <div className="beyond">
            {beyond.map((b) => (
              <article key={b.title}>
                <p className="kicker">{b.kicker}</p>
                <h3>{b.title}</h3>
                <p className="beyond-where" translate="no">
                  {b.where}
                </p>
                <p className="beyond-body">{b.body}</p>
                <p className="beyond-stat" translate="no">
                  {b.stat}
                </p>
              </article>
            ))}
          </div>
        </Section>

        {/* ---------- 08 about ---------- */}
        <Section id="about" n="08" title="The Long Version">
          <div className="about-grid">
            <div className="about-copy">
              {profile.about.map((p) => (
                <p key={p.slice(0, 20)}>{p}</p>
              ))}
              <dl className="stats">
                {stats.map((s) => (
                  <div key={s.label}>
                    <dt>{s.label}</dt>
                    <dd translate="no">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <aside className="about-side">
              <img
                src="/harsh.jpg"
                alt="Harshul Bhatt"
                width="720"
                height="720"
                loading="lazy"
                className="portrait"
              />
              <div className="now">
                <p className="now-h">Right now</p>
                <ul>
                  {now.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              </div>
            </aside>
          </div>

          <ol className="track">
            {timeline.map((r) => (
              <li key={r.what + r.when}>
                <span className="track-when" translate="no">
                  {r.when}
                </span>
                <span className="track-what">
                  {r.what}
                  <em>{r.where}</em>
                </span>
              </li>
            ))}
          </ol>

          <div className="kit">
            {skills.map((s) => (
              <div key={s.group}>
                <p className="kit-h">{s.group}</p>
                <p className="kit-list" translate="no">
                  {s.items.join("  ·  ")}
                </p>
              </div>
            ))}
          </div>
        </Section>

        {/* ---------- 09 off the clock ---------- */}
        <Section
          id="life"
          n="09"
          title="Off The Clock"
          lead="What I do when I am not doing any of the above, and a wall of photographs from the archive. Open any one of them: it flies out of the wall and comes apart into particles you can push around, with the story beside it."
        >
          <div className="off">
            {offClock.map((o) => (
              <article key={o.kicker}>
                <p className="kicker">{o.kicker}</p>
                <h3>{o.title}</h3>
                <p>{o.body}</p>
              </article>
            ))}
          </div>

          <Collage />
        </Section>

        {/* ---------- 10 contact ---------- */}
        <Section id="contact" n="10" title="Say Hello">
          <p className="sec-lead big">
            I am looking for research collaborations and roles where scientific
            computing and machine learning actually meet. If the physics matters in
            what you are building, I would like to hear about it.
          </p>
          <div className="cta">
            <a className="btn btn-primary" href={`mailto:${profile.links.email}`}>
              {profile.links.email}
            </a>
            <a
              className="btn"
              href={profile.links.github}
              target="_blank"
              rel="noreferrer"
            >
              GitHub
            </a>
            <a
              className="btn"
              href={profile.links.linkedin}
              target="_blank"
              rel="noreferrer"
            >
              LinkedIn
            </a>
          </div>
        </Section>

        <footer className="foot">
          <span translate="no">© {new Date().getFullYear()} Harshul Bhatt</span>
          <span translate="no">Munich</span>
        </footer>
      </main>
    </>
  );
}
