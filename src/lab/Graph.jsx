import { useEffect, useRef, useState } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";

/*
  A force-directed knowledge graph, simulated live. Grab a node and pull.

  This is the shape of the system I build at the venture fund: calls are anchored
  to a company, every extracted fact is anchored to the call it came from, and
  nothing is allowed to float unattributed. Pull any node and the springs drag
  its evidence along with it, which is the whole point of anchoring.

  Physics per frame: Hooke springs along the edges, inverse-square repulsion
  between every pair, a weak pull toward the origin, and velocity damping.
  Small enough (35 nodes) that the O(n²) repulsion is free.

  The structure is real. The contents are invented: no portfolio company, person
  or number here is from the actual data.
*/

/* physics steps per real second, so refresh rate does not change the feel */
const HZ = 120;
const MAX_CATCHUP = 6;

/*
  The simulation settles into a roughly round blob (in fact slightly taller than
  wide), which leaves a landscape panel looking half empty. Fighting that with an
  anisotropic centring force does not work: the springs win. So the physics stays
  isotropic and honest, and the result is stretched on the way to the screen to
  match the panel's aspect. Dragging divides by the same factors, so the pointer
  still lands where you expect.
*/
const SX = 1.45;
const SY = 0.88;
const SZ = 1;

const TYPES = {
  fund: { color: "#ffb45c", size: 0.24, label: "Fund" },
  company: { color: "#4fb8ff", size: 0.18, label: "Company" },
  person: { color: "#ff7a9c", size: 0.115, label: "Person" },
  call: { color: "#7ef2c4", size: 0.115, label: "Call" },
  fact: { color: "#8b93ff", size: 0.08, label: "Extracted fact" },
};

/*
  The one description of the graph, used by both the simulation and the text
  listing. Companies have founders, calls have attendees, and facts hang off the
  call they were said in. The people edges are what make it a graph rather than a
  tree: the same person shows up across several calls.
*/
const COMPANIES = [
  {
    name: "Company A",
    people: ["CEO", "CTO"],
    calls: [
      { name: "Intro call", present: [0], facts: ["pre-seed round", "team of 9"] },
      { name: "Deep dive", present: [0, 1], facts: ["B2B logistics", "two pilots signed"] },
    ],
  },
  {
    name: "Company B",
    people: ["CEO", "Head of Sales"],
    calls: [
      { name: "Partner meeting", present: [0], facts: ["€1.2M ARR", "churn 4%"] },
      { name: "Deep dive", present: [0, 1], facts: ["net retention 118%", "sales-led shift"] },
    ],
  },
  {
    name: "Company C",
    people: ["Co-founder", "Co-founder"],
    calls: [
      { name: "Intro call", present: [0, 1], facts: ["two ex-operators", "bootstrapped"] },
      { name: "Follow-up", present: [0], facts: ["hiring 3 engineers", "SOC 2 underway"] },
    ],
  },
  {
    name: "Company D",
    people: ["CEO"],
    calls: [
      { name: "Deep dive", present: [0], facts: ["EU expansion", "18 months runway"] },
      { name: "Reference call", present: [], facts: ["customer would re-buy"] },
    ],
  },
];

export const GRAPH_TEXT = COMPANIES;

/* structure in, positions out */
function buildGraph() {
  const nodes = [];
  const edges = [];
  const add = (type, label) => {
    nodes.push({ type, label });
    return nodes.length - 1;
  };

  const fund = add("fund", "The fund");

  for (const co of COMPANIES) {
    const c = add("company", co.name);
    edges.push([fund, c, "invested_in"]);

    const people = (co.people || []).map((role) =>
      add("person", `${role} · ${co.name}`),
    );
    for (const pi of people) edges.push([c, pi, "works_at"]);

    for (const call of co.calls) {
      const t = add("call", `${call.name} · ${co.name}`);
      edges.push([c, t, "about"]);
      for (const idx of call.present || []) {
        if (people[idx] !== undefined) edges.push([t, people[idx], "attended"]);
      }
      for (const f of call.facts) {
        const fi = add("fact", f);
        edges.push([t, fi, "stated_in"]);
      }
    }
  }

  /*
    Start them on a sphere so the simulation has something to relax from, but
    scatter which sphere point each node gets. Seeding in insertion order put
    every company's subtree in its own narrow band of latitude, and the springs
    preserved that: the settled graph came out twice as tall as it was wide
    (ratio 0.52). A coprime stride breaks the banding and it settles round (0.83).
  */
  const N = nodes.length;
  nodes.forEach((n, i) => {
    const k = (i * 37) % N;
    const gr = Math.PI * (3 - Math.sqrt(5));
    const y = 1 - (k / Math.max(1, N - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const th = gr * k;
    n.p = new Vector3(Math.cos(th) * r * 4.2, y * 4.2, Math.sin(th) * r * 4.2);
    n.v = new Vector3();
    n.pinned = false;
  });

  return { nodes, edges };
}

export default function Graph() {
  const hostRef = useRef(null);
  const tipRef = useRef(null);
  const tagRefs = useRef([]);
  const cmd = useRef({ shake: false, reset: false, release: false });
  const [hover, setHover] = useState(null);
  const [counts] = useState(() => {
    const g = buildGraph();
    const c = {};
    g.nodes.forEach((n) => (c[n.type] = (c[n.type] || 0) + 1));
    return { ...c, edges: g.edges.length };
  });

  useEffect(() => {
    const host = hostRef.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const { nodes, edges } = buildGraph();

    const renderer = new WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.appendChild(renderer.domElement);

    const scene = new Scene();
    const camera = new PerspectiveCamera(46, 1, 0.1, 100);

    /* one mesh per node: a few dozen draw calls is nothing, and raycasting stays simple */
    const geoCache = {};
    const meshes = nodes.map((n) => {
      const t = TYPES[n.type] || TYPES.fact; // never let an unknown type crash the scene
      geoCache[n.type] ||= new SphereGeometry(t.size, 18, 14);
      const m = new Mesh(
        geoCache[n.type],
        new MeshBasicMaterial({ color: new Color(t.color) }),
      );
      m.position.copy(n.p);
      scene.add(m);
      return m;
    });

    const linkGeo = new BufferGeometry();
    linkGeo.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(edges.length * 6), 3),
    );
    linkGeo.setAttribute(
      "color",
      new BufferAttribute(new Float32Array(edges.length * 6), 3),
    );
    const linkMat = new LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.6,
      blending: AdditiveBlending,
    });
    scene.add(new LineSegments(linkGeo, linkMat));

    /* camera orbits; node positions stay in world space so dragging is direct */
    let baseTheta = 0; // what the user has orbited to
    let theta = 0; // baseTheta plus the idle sway
    let swayOn = true; // switched off for good on first orbit
    let phi = 1.46;
    let radius = 13.5;
    let sway = 0; // seconds, drives a small left-right sway
    const place = () => {
      camera.position.set(
        radius * Math.sin(phi) * Math.sin(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.cos(theta),
      );
      camera.lookAt(0, 0, 0);
    };

    const resize = () => {
      const r = host.getBoundingClientRect();
      renderer.setSize(Math.max(1, r.width), Math.max(1, r.height), false);
      camera.aspect = Math.max(0.3, r.width / Math.max(1, r.height));
      radius = r.width < 620 ? 17 : 13.5;
      camera.updateProjectionMatrix();
      place();
    };
    resize();

    const ray = new Raycaster();
    const ndc = new Vector2();
    const plane = new Plane();
    const hit = new Vector3();

    let held = -1; // node being dragged
    let orbiting = false;
    let px = 0;
    let py = 0;

    const pick = (e) => {
      const r = host.getBoundingClientRect();
      ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      ray.setFromCamera(ndc, camera);
      const [h] = ray.intersectObjects(meshes, false);
      return h ? meshes.indexOf(h.object) : -1;
    };

    const onDown = (e) => {
      px = e.clientX;
      py = e.clientY;
      const i = pick(e);
      if (i >= 0) {
        held = i;
        nodes[i].pinned = true;
        setHover(null); // or the tooltip stays behind where the drag started
        // drag in the plane facing the camera through that node
        plane.setFromNormalAndCoplanarPoint(
          camera.getWorldDirection(new Vector3()).negate(),
          meshes[i].position,
        );
      } else {
        orbiting = true;
      }
      host.setPointerCapture?.(e.pointerId);
    };

    const onMove = (e) => {
      if (held >= 0) {
        const r = host.getBoundingClientRect();
        ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
        ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
        ray.setFromCamera(ndc, camera);
        if (ray.ray.intersectPlane(plane, hit)) {
          // back out of the display stretch so the physics sees a real position
          nodes[held].p.set(hit.x / SX, hit.y / SY, hit.z / SZ);
          nodes[held].v.set(0, 0, 0);
        }
        return;
      }
      if (orbiting) {
        swayOn = false; // stop the idle sway fighting the user
        baseTheta -= (e.clientX - px) * 0.007;
        theta = baseTheta;
        phi = Math.max(0.35, Math.min(2.79, phi - (e.clientY - py) * 0.006));
        px = e.clientX;
        py = e.clientY;
        place();
        return;
      }
      /* not dragging: hover feedback */
      const i = pick(e);
      setHover(i >= 0 ? { i, label: nodes[i].label, type: nodes[i].type } : null);
      if (i >= 0 && tipRef.current) {
        const r = host.getBoundingClientRect();
        tipRef.current.style.transform = `translate3d(${e.clientX - r.left}px, ${
          e.clientY - r.top
        }px, 0)`;
      }
    };

    const onUp = () => {
      /*
        Deliberately does NOT unpin. Letting go used to hand the node straight
        back to the springs, which shot it home and made the whole thing feel
        like it was fighting you. A node you move stays where you put it, and
        the rest of the graph relaxes around it.
      */
      held = -1;
      orbiting = false;
    };

    /* double-click a pinned node to hand it back to the simulation */
    const onDouble = (e) => {
      const i = pick(e);
      if (i >= 0) nodes[i].pinned = false;
    };

    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(host);

    /* one physics step */
    /* longer springs and a weaker centring force make the graph occupy the
       frame instead of huddling into a ball in the middle */
    const REST = {
      invested_in: 3.6,
      works_at: 1.6,
      about: 2.0,
      attended: 1.7,
      stated_in: 1.05,
    };
    const d = new Vector3();
    const step = (dt) => {
      // repulsion, every pair
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          d.subVectors(nodes[i].p, nodes[j].p);
          let len = d.length();
          if (len < 0.001) {
            d.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
            len = 0.5;
          }
          const f = 1.7 / (len * len);
          d.multiplyScalar(f / len);
          nodes[i].v.addScaledVector(d, dt);
          nodes[j].v.addScaledVector(d, -dt);
        }
      }
      // springs
      for (const [a, b, kind] of edges) {
        d.subVectors(nodes[b].p, nodes[a].p);
        const len = Math.max(0.001, d.length());
        const rest = REST[kind] || 1.2;
        const f = (len - rest) * 4.4;
        d.multiplyScalar(f / len);
        nodes[a].v.addScaledVector(d, dt);
        nodes[b].v.addScaledVector(d, -dt);
      }
      // weak centring, damping, integrate
      for (const n of nodes) {
        n.v.addScaledVector(n.p, -0.32 * dt);
        n.v.multiplyScalar(0.9);
        if (!n.pinned) n.p.addScaledVector(n.v, dt);
      }
    };

    /* remember each node's own colour, plus a brighter one for when it is pinned */
    const baseCol = nodes.map((n) => new Color((TYPES[n.type] || TYPES.fact).color));
    const pinCol = baseCol.map((c) => c.clone().lerp(new Color("#ffffff"), 0.55));
    const wasPinned = nodes.map(() => false);

    const colA = new Color();
    const colB = new Color();
    const paint = () => {
      const pos = linkGeo.getAttribute("position");
      const col = linkGeo.getAttribute("color");
      edges.forEach(([a, b], k) => {
        pos.array[k * 6] = nodes[a].p.x * SX;
        pos.array[k * 6 + 1] = nodes[a].p.y * SY;
        pos.array[k * 6 + 2] = nodes[a].p.z * SZ;
        pos.array[k * 6 + 3] = nodes[b].p.x * SX;
        pos.array[k * 6 + 4] = nodes[b].p.y * SY;
        pos.array[k * 6 + 5] = nodes[b].p.z * SZ;
        colA.set(TYPES[nodes[a].type].color);
        colB.set(TYPES[nodes[b].type].color);
        col.array[k * 6] = colA.r;
        col.array[k * 6 + 1] = colA.g;
        col.array[k * 6 + 2] = colA.b;
        col.array[k * 6 + 3] = colB.r;
        col.array[k * 6 + 4] = colB.g;
        col.array[k * 6 + 5] = colB.b;
      });
      pos.needsUpdate = true;
      col.needsUpdate = true;
      meshes.forEach((m, i) => {
        m.position.set(nodes[i].p.x * SX, nodes[i].p.y * SY, nodes[i].p.z * SZ);
        if (nodes[i].pinned !== wasPinned[i]) {
          wasPinned[i] = nodes[i].pinned;
          m.material.color.copy(nodes[i].pinned ? pinCol[i] : baseCol[i]);
          m.scale.setScalar(nodes[i].pinned ? 1.35 : 1);
        }
      });
    };

    /* the fund and the companies carry a permanent label; nodes are created in
       the same order the label elements are rendered (fund, then each company) */
    const named = nodes
      .map((n, i) => ({ i, type: n.type }))
      .filter((n) => n.type === "fund" || n.type === "company");
    const tagPos = new Vector3();

    /* let it settle before the first frame is shown */
    for (let i = 0; i < 900; i++) step(1 / HZ);
    paint();
    renderer.render(scene, camera);

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      if (!visible) return;

      if (cmd.current.release) {
        cmd.current.release = false;
        for (const n of nodes) n.pinned = false;
      }
      if (cmd.current.shake) {
        cmd.current.shake = false;
        for (const n of nodes)
          n.v.add(
            new Vector3(
              (Math.random() - 0.5) * 9,
              (Math.random() - 0.5) * 9,
              (Math.random() - 0.5) * 9,
            ),
          );
      }
      if (cmd.current.reset) {
        cmd.current.reset = false;
        const fresh = buildGraph();
        nodes.forEach((n, i) => {
          n.p.copy(fresh.nodes[i].p);
          n.v.set(0, 0, 0);
          n.pinned = false; // a pinned node is skipped by the integrator
        });
        for (let i = 0; i < 700; i++) step(1 / HZ);
      }

      acc += dt;
      let n = 0;
      while (acc >= 1 / HZ && n < MAX_CATCHUP) {
        step(1 / HZ);
        acc -= 1 / HZ;
        n++;
      }
      if (acc > MAX_CATCHUP / HZ) acc = 0;
      paint();

      /* an idle sway, as an offset from wherever the user left it, and only
         until they take over. A full orbit would turn the flat layout edge-on */
      if (swayOn && !orbiting && held < 0 && !reduced) {
        sway += dt;
        theta = baseTheta + Math.sin(sway * 0.22) * 0.16;
        place();
      }
      renderer.render(scene, camera);

      /* keep the permanent labels over their nodes */
      const rect = host.getBoundingClientRect();
      named.forEach(({ i }, k) => {
        const el = tagRefs.current[k];
        if (!el) return;
        tagPos.copy(meshes[i].position).project(camera);
        el.style.transform = `translate3d(${((tagPos.x + 1) / 2) * rect.width}px, ${
          ((1 - tagPos.y) / 2) * rect.height
        }px, 0)`;
        el.style.opacity = tagPos.z > 1 ? "0" : "0.9";
      });
    };
    raf = requestAnimationFrame(frame);

    /*
      A ResizeObserver, not just window.resize: the element can change size
      without the window doing so (a CSS change, a font landing, this scene
      being mounted lazily). When that happened the renderer kept a stale size
      and the camera a stale aspect, which threw off every screen-to-scene
      calculation, most visibly the pointer mapping on the wave surface.
    */
    const ro = new ResizeObserver(() => resize());
    ro.observe(host);
    window.addEventListener("resize", resize);
    host.addEventListener("pointerdown", onDown);
    host.addEventListener("dblclick", onDouble);
    host.addEventListener("pointermove", onMove);
    const onLeave = () => setHover(null);
    host.addEventListener("pointerleave", onLeave);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("resize", resize);
      host.removeEventListener("pointerdown", onDown);
      host.removeEventListener("dblclick", onDouble);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      Object.values(geoCache).forEach((g) => g.dispose());
      meshes.forEach((m) => m.material.dispose());
      linkMat.dispose();
      linkGeo.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host)
        host.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div className="demo demo-wide">
      <div className="graph-wrap">
        <div
          className="graph"
          ref={hostRef}
          role="img"
          aria-label="A force-directed graph of a fund, four companies, the people at them, the calls, and the facts extracted from those calls. Drag a node with a pointer to pull its evidence along with it. The same structure is written out below."
        >
          {["The fund", ...GRAPH_TEXT.map((c) => c.name)].map((label, k) => (
            <span
              className={`graph-tag ${k === 0 ? "lead" : ""}`}
              key={label}
              ref={(el) => (tagRefs.current[k] = el)}
              aria-hidden="true"
            >
              {label}
            </span>
          ))}

          <span
            className={`graph-tip ${hover ? "on" : ""}`}
            ref={tipRef}
            aria-hidden="true"
          >
            {hover && (
              <>
                <i style={{ background: TYPES[hover.type]?.color }} />
                {hover.label}
              </>
            )}
          </span>
        </div>

        <div className="graph-side">
          <ul className="graph-legend">
            {Object.entries(TYPES).map(([k, t]) => (
              <li key={k}>
                <i style={{ background: t.color }} />
                {t.label}
                <b translate="no">{counts[k]}</b>
              </li>
            ))}
          </ul>

          <p className="demo-note">
            Grab any node and drag: the springs pull its evidence along with it,
            and it stays where you leave it, glowing, while the rest relaxes
            around it. Double-click a pinned node to hand it back to the
            simulation. That anchoring is the rule the real system enforces,
            every fact attached to the call it came from and every call to a
            company, so nothing floats free. The structure here is real. The
            companies, calls and numbers are invented.
          </p>

          <div className="graph-acts">
            <button
              type="button"
              className="ghost"
              onClick={() => (cmd.current.shake = true)}
            >
              Shake it
            </button>
            <button
              type="button"
              className="ghost"
              onClick={() => (cmd.current.release = true)}
            >
              Release pinned
            </button>
            <button
              type="button"
              className="ghost"
              onClick={() => (cmd.current.reset = true)}
            >
              Re-settle
            </button>
          </div>
        </div>
      </div>

      <div className="graph-list">
        <p className="kicker">The same graph, written out</p>
        <div className="graph-cols">
          {GRAPH_TEXT.map((co) => (
            <div className="graph-co" key={co.name}>
              <h4>{co.name}</h4>
              {co.people?.length > 0 && (
                <p className="graph-people" translate="no">
                  {co.people.join(" · ")}
                </p>
              )}
              <ul>
                {co.calls.map((c) => (
                  <li key={c.name}>
                    <b>{c.name}</b>
                    {c.facts.length > 0 && <span>{c.facts.join(", ")}</span>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
