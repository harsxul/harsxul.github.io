import { useEffect, useMemo, useRef, useState } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from "three";

/*
  What a patient representation actually is: a place, not a prediction.

  1400 synthetic people sit in a 3D space, grouped by what they have in common.
  Move the sliders and the bright marker is re-encoded and flies to where
  that person belongs, with lines drawn to their ten nearest neighbours.

  The encoder here is a small hand-written blend, not the trained model. The real
  one at the lab reads 161 survey features and produces a much larger vector, and
  the whole reason it is worth training is this property: people who are alike
  end up close together, so one representation serves many clinical questions
  instead of one model per disease.
*/

const COUNT = 1400;
const K = 10;

const GROUPS = [
  { name: "Metabolically healthy", color: "#4fb8ff", share: 0.4, c: [-1.32, 0.26, -0.77] },
  { name: "Metabolic risk", color: "#ffb45c", share: 0.25, c: [1.36, 0.42, 0.55] },
  { name: "Cardiac risk", color: "#ff7a9c", share: 0.18, c: [0.34, -1.1, 1.45] },
  { name: "Older adults", color: "#8b93ff", share: 0.17, c: [0.08, 1.36, -1.36] },
];

/* how far individuals scatter from their group centre */
const SPREAD = 0.46;

const DIMS = [
  { key: "age", label: "Age", min: 18, max: 85, step: 1, def: 34, unit: "yrs" },
  { key: "bmi", label: "BMI", min: 16, max: 45, step: 0.5, def: 23, unit: "" },
  { key: "waist", label: "Waist", min: 60, max: 140, step: 1, def: 84, unit: "cm" },
  { key: "glucose", label: "Fasting glucose", min: 70, max: 220, step: 1, def: 92, unit: "mg/dL" },
  { key: "hba1c", label: "HbA1c", min: 4.5, max: 12, step: 0.1, def: 5.3, unit: "%" },
  { key: "sbp", label: "Systolic BP", min: 95, max: 190, step: 1, def: 118, unit: "mmHg" },
  { key: "hdl", label: "HDL cholesterol", min: 25, max: 95, step: 1, def: 58, unit: "mg/dL" },
  { key: "activity", label: "Activity", min: 0, max: 600, step: 10, def: 240, unit: "min/wk" },
];

/* things that are yes or no rather than a dial */
const FLAGS = [
  { key: "smoker", label: "Smokes" },
  { key: "family", label: "Family history" },
  { key: "bpMeds", label: "On BP medication" },
  { key: "poorSleep", label: "Sleeps under 6h" },
];

/*
  Ready-made people, so you can jump straight to a recognisable case instead of
  hunting for one with eight sliders.
*/
const PRESETS = [
  {
    name: "Marathon runner, 29",
    v: { age: 29, bmi: 21, waist: 76, glucose: 84, hba1c: 4.9, sbp: 108, hdl: 78, activity: 540,
         smoker: false, family: false, bpMeds: false, poorSleep: false },
  },
  {
    name: "Desk job, 45",
    v: { age: 45, bmi: 28, waist: 99, glucose: 104, hba1c: 5.7, sbp: 128, hdl: 46, activity: 90,
         smoker: false, family: true, bpMeds: false, poorSleep: true },
  },
  {
    name: "Newly diagnosed",
    v: { age: 52, bmi: 34, waist: 112, glucose: 158, hba1c: 7.4, sbp: 138, hdl: 38, activity: 60,
         smoker: false, family: true, bpMeds: false, poorSleep: true },
  },
  {
    name: "Retired smoker, 71",
    v: { age: 71, bmi: 26, waist: 96, glucose: 106, hba1c: 5.9, sbp: 168, hdl: 41, activity: 120,
         smoker: true, family: true, bpMeds: true, poorSleep: false },
  },
  {
    name: "Fit but 68",
    v: { age: 68, bmi: 23, waist: 84, glucose: 92, hba1c: 5.3, sbp: 124, hdl: 66, activity: 380,
         smoker: false, family: false, bpMeds: false, poorSleep: false },
  },
];

const gauss = () => {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

/* the toy encoder: ten descriptors in, a position out */
function encode(v) {
  const n = (x, lo, hi) => Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  const an = n(v.age, 18, 85);
  const bn = n(v.bmi, 16, 45);
  const wn = n(v.waist, 60, 140);
  const gn = n(v.glucose, 70, 220);
  const a1c = n(v.hba1c, 4.5, 12);
  const sn = n(v.sbp, 95, 190);
  const hdl = 1 - n(v.hdl, 25, 95); // low HDL is the risky direction
  const act = 1 - n(v.activity, 0, 600); // inactivity is the risky direction
  const smoke = v.smoker ? 1 : 0;
  const fam = v.family ? 1 : 0;
  const meds = v.bpMeds ? 1 : 0; // treated hypertension still marks the profile
  const sleep = v.poorSleep ? 1 : 0;

  const metabolic =
    0.75 * bn + 0.6 * wn + 0.85 * gn + 0.9 * a1c + 0.35 * hdl + 0.3 * act +
    0.2 * sleep - 0.95;
  const cardiac =
    0.9 * sn + 0.5 * an + 0.45 * smoke + 0.35 * fam + 0.3 * hdl + 0.25 * act +
    0.4 * meds + 0.15 * sleep - 0.8;
  const older = 1.5 * an - 0.45;
  const healthy =
    1.3 -
    1.1 * Math.max(0, metabolic) -
    1.0 * Math.max(0, cardiac) -
    0.5 * Math.max(0, older) -
    0.25 * smoke -
    0.15 * sleep;

  const raw = [healthy, metabolic, cardiac, older];
  const T = 0.45;
  const ex = raw.map((r) => Math.exp(r / T));
  const sum = ex.reduce((a, b) => a + b, 0);
  const w = ex.map((e) => e / sum);

  const p = new Vector3();
  GROUPS.forEach((g, i) => {
    p.x += w[i] * g.c[0];
    p.y += w[i] * g.c[1];
    p.z += w[i] * g.c[2];
  });
  return { p, w };
}

export default function Embedding() {
  const hostRef = useRef(null);
  const labelRefs = useRef([]);
  const api = useRef({});
  const [vals, setVals] = useState(() => ({
    ...Object.fromEntries(DIMS.map((d) => [d.key, d.def])),
    smoker: false,
    family: false,
    bpMeds: false,
    poorSleep: false,
  }));

  /* the cloud is fixed for the life of the component */
  const cloud = useMemo(() => {
    const pos = new Float32Array(COUNT * 3);
    const grp = new Float32Array(COUNT);
    let i = 0;
    for (let n = 0; n < COUNT; n++) {
      let r = Math.random();
      let gi = 0;
      for (let k = 0; k < GROUPS.length; k++) {
        if (r <= GROUPS[k].share) {
          gi = k;
          break;
        }
        r -= GROUPS[k].share;
      }
      const c = GROUPS[gi].c;
      pos[i++] = c[0] + gauss() * SPREAD;
      pos[i++] = c[1] + gauss() * SPREAD;
      pos[i++] = c[2] + gauss() * SPREAD;
      grp[n] = gi;
    }
    return { pos, grp };
  }, []);

  const { p: target, w } = useMemo(() => encode(vals), [vals]);

  /* nearest neighbours, recomputed only when the encoding moves */
  const near = useMemo(() => {
    const d = [];
    for (let n = 0; n < COUNT; n++) {
      const dx = cloud.pos[n * 3] - target.x;
      const dy = cloud.pos[n * 3 + 1] - target.y;
      const dz = cloud.pos[n * 3 + 2] - target.z;
      d.push([dx * dx + dy * dy + dz * dz, n]);
    }
    d.sort((a, b) => a[0] - b[0]);
    const idx = d.slice(0, K).map((x) => x[1]);
    const tally = new Array(GROUPS.length).fill(0);
    idx.forEach((n) => tally[cloud.grp[n]]++);
    return { idx, tally };
  }, [target, cloud]);

  useEffect(() => {
    const host = hostRef.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const renderer = new WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.appendChild(renderer.domElement);

    const scene = new Scene();
    const camera = new PerspectiveCamera(44, 1, 0.1, 100);
    camera.position.set(0, 0.3, 4.7);

    const tilt = new Group();
    const spin = new Group();
    tilt.add(spin);
    scene.add(tilt);
    tilt.rotation.x = 0.18;

    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(cloud.pos, 3));
    geo.setAttribute("aGroup", new BufferAttribute(cloud.grp, 1));
    geo.setAttribute("aHi", new BufferAttribute(new Float32Array(COUNT), 1));

    const mat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        uDpr: { value: renderer.getPixelRatio() },
        uCols: { value: GROUPS.map((g) => new Color(g.color)) },
      },
      vertexShader: `
        attribute float aGroup;
        attribute float aHi;
        uniform float uDpr;
        varying vec3 vCol;
        varying float vHi;
        uniform vec3 uCols[4];
        void main() {
          int gi = int(aGroup + 0.5);
          vCol = uCols[gi];
          vHi = aHi;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = (aHi > 0.5 ? 66.0 : 29.0) * uDpr / max(0.001, -mv.z);
        }
      `,
      fragmentShader: `
        varying vec3 vCol;
        varying float vHi;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          // a harder falloff keeps each point a dot rather than a smudge
          float a = smoothstep(0.5, 0.26, d);
          if (a <= 0.001) discard;
          vec3 c = mix(vCol, vec3(1.0), vHi * 0.55);
          gl_FragColor = vec4(c, a * (0.42 + vHi * 0.58));
        }
      `,
    });
    spin.add(new Points(geo, mat));

    /* the person being encoded */
    const you = new Mesh(
      new SphereGeometry(0.135, 20, 16),
      new MeshBasicMaterial({ color: 0xffffff }),
    );
    spin.add(you);

    /* lines from the marker to its neighbours */
    const linkGeo = new BufferGeometry();
    linkGeo.setAttribute("position", new BufferAttribute(new Float32Array(K * 6), 3));
    const links = new LineSegments(
      linkGeo,
      new LineBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.42,
        blending: AdditiveBlending,
      }),
    );
    spin.add(links);

    const resize = () => {
      const r = host.getBoundingClientRect();
      renderer.setSize(Math.max(1, r.width), Math.max(1, r.height), false);
      camera.aspect = Math.max(0.3, r.width / Math.max(1, r.height));
      // 4.7 sits between the 95th and 98th percentile of |y|, so the clusters
      // fill the frame and only a few stray points clip at the edge
      camera.position.z = r.width < 620 ? 5.8 : 4.7;
      camera.updateProjectionMatrix();
    };
    resize();

    /* drag to orbit */
    let dragging = false;
    let px = 0;
    let py = 0;
    const onDown = (e) => {
      dragging = true;
      px = e.clientX;
      py = e.clientY;
      host.setPointerCapture?.(e.pointerId);
    };
    const onMove = (e) => {
      if (!dragging) return;
      spin.rotation.y += (e.clientX - px) * 0.006;
      tilt.rotation.x = Math.max(
        -1.1,
        Math.min(1.1, tilt.rotation.x + (e.clientY - py) * 0.005),
      );
      px = e.clientX;
      py = e.clientY;
    };
    const onUp = () => {
      dragging = false;
    };

    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(host);

    /* the loop reads these, so slider changes never restart the scene */
    const state = { target: new Vector3(), idx: [] };
    api.current.set = (t, idx) => {
      state.target.copy(t);
      state.idx = idx;
      const hi = geo.getAttribute("aHi");
      hi.array.fill(0);
      idx.forEach((n) => (hi.array[n] = 1));
      hi.needsUpdate = true;
    };

    you.position.set(0, 0, 0);

    const centres = GROUPS.map((g) => new Vector3(...g.c));
    const proj = new Vector3();

    let raf = 0;
    let last = performance.now();
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible) return;

      // rates are per second, so every refresh rate sees the same motion
      you.position.lerp(state.target, 1 - Math.exp(-15.3 * dt));

      const arr = linkGeo.getAttribute("position").array;
      for (let k = 0; k < K; k++) {
        const n = state.idx[k];
        arr[k * 6] = you.position.x;
        arr[k * 6 + 1] = you.position.y;
        arr[k * 6 + 2] = you.position.z;
        if (n === undefined) {
          arr[k * 6 + 3] = you.position.x;
          arr[k * 6 + 4] = you.position.y;
          arr[k * 6 + 5] = you.position.z;
        } else {
          arr[k * 6 + 3] = cloud.pos[n * 3];
          arr[k * 6 + 4] = cloud.pos[n * 3 + 1];
          arr[k * 6 + 5] = cloud.pos[n * 3 + 2];
        }
      }
      linkGeo.getAttribute("position").needsUpdate = true;

      if (!dragging && !reduced) spin.rotation.y += dt * 0.19;
      renderer.render(scene, camera);

      /* group labels, placed over their cluster centre */
      const rect = host.getBoundingClientRect();
      for (let i = 0; i < centres.length; i++) {
        const el = labelRefs.current[i];
        if (!el) continue;
        proj.copy(centres[i]);
        spin.localToWorld(proj);
        proj.project(camera);
        const behind = proj.z > 1;
        el.style.transform = `translate3d(${((proj.x + 1) / 2) * rect.width}px, ${
          ((1 - proj.y) / 2) * rect.height
        }px, 0)`;
        el.style.opacity = behind ? "0" : "0.85";
      }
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
    host.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("resize", resize);
      host.removeEventListener("pointerdown", onDown);
      host.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      scene.traverse((o) => {
        o.geometry?.dispose?.();
        o.material?.dispose?.();
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === host)
        host.removeChild(renderer.domElement);
      api.current.set = undefined;
    };
  }, [cloud]);

  /* push the encoding into the running scene */
  useEffect(() => {
    api.current.set?.(target, near.idx);
  }, [target, near]);

  const top = near.tally.indexOf(Math.max(...near.tally));

  return (
    <div className="demo demo-wide">
      <div className="embed-top">
        <div>
          <p className="kicker">Start from someone</p>
          <div className="presets">
            {PRESETS.map((pr) => (
              <button
                type="button"
                key={pr.name}
                className="chip"
                onClick={() => setVals({ ...pr.v })}
              >
                {pr.name}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="kicker">Conditions</p>
          <div className="flags">
            {FLAGS.map((f) => (
              <button
                type="button"
                key={f.key}
                className={`chip ${vals[f.key] ? "on" : ""}`}
                aria-pressed={!!vals[f.key]}
                onClick={() => setVals((v) => ({ ...v, [f.key]: !v[f.key] }))}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="embed-wrap">
        <div className="embed-canvas" ref={hostRef}>
          {GROUPS.map((g, i) => (
            <span
              className="embed-tag"
              key={g.name}
              ref={(el) => (labelRefs.current[i] = el)}
              style={{ color: g.color }}
              aria-hidden="true"
            >
              {g.name}
            </span>
          ))}
        </div>

        <div className="embed-side">
          <p className="kicker">Measurements</p>

          {DIMS.map((d) => (
            <label className="slider" key={d.key}>
              <span>
                {d.label}
                <b translate="no">
                  {vals[d.key]}
                  {d.unit && ` ${d.unit}`}
                </b>
              </span>
              <input
                type="range"
                min={d.min}
                max={d.max}
                step={d.step}
                value={vals[d.key]}
                onChange={(e) =>
                  setVals((v) => ({ ...v, [d.key]: +e.target.value }))
                }
              />
            </label>
          ))}

          <div className="embed-out">
            <p className="embed-read">
              Nearest {K} people:{" "}
              <b style={{ color: GROUPS[top].color }}>
                {near.tally[top]} {GROUPS[top].name.toLowerCase()}
              </b>
            </p>
            <ul className="embed-legend">
              {GROUPS.map((g, i) => (
                <li key={g.name} className={i === top ? "on" : undefined}>
                  <i style={{ background: g.color }} />
                  {g.name}
                  <b translate="no">{Math.round(w[i] * 100)}%</b>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="ghost"
              onClick={() =>
                setVals({
                  ...Object.fromEntries(
                    DIMS.map((d) => {
                      // land on a slider step, so the label matches the thumb
                      const n = Math.round((Math.random() * (d.max - d.min)) / d.step);
                      return [d.key, +(d.min + n * d.step).toFixed(d.step < 1 ? 1 : 0)];
                    }),
                  ),
                  smoker: Math.random() < 0.3,
                  family: Math.random() < 0.4,
                  bpMeds: Math.random() < 0.25,
                  poorSleep: Math.random() < 0.35,
                })
              }
            >
              Random person
            </button>
          </div>
        </div>
      </div>

      <p className="demo-note">
        Drag to orbit. The encoder here is a small hand-written blend, not the
        trained model: the real one reads 161 survey features across 39,658
        adults. But this is the property worth training for, and the reason one
        representation can serve many clinical questions instead of one model per
        disease.
      </p>
    </div>
  );
}
