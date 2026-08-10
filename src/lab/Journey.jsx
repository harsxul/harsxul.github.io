import { useEffect, useRef, useState } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Line,
  LineBasicMaterial,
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
import { places } from "../data";

/*
  Cities, on a globe you can spin with your hands.

  Drag it. Click a marker or a city chip and the globe turns until that place
  faces you. Every city is joined by a great-circle arc to the place I was based
  when it happened, so the whole thing is one connected route: the internships
  and the exchange fan out of Mumbai, the European trips out of Munich.

  Rotation is split across two groups so the maths stays trivial:
    tilt (rotation.x)  →  spin (rotation.y)  →  everything else
  which means a marker can be brought to face the camera in closed form rather
  than by solving a combined Euler rotation.
*/

const R = 2;
const DOTS = 2600;

/* lat/lon in degrees → a point on the sphere */
function toVec(lat, lon, r = R) {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((lon + 180) * Math.PI) / 180;
  return new Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta),
  );
}

/* the rotation that brings a point round to face the camera */
function aimAt(v) {
  const h = Math.hypot(v.x, v.z);
  return { spin: Math.atan2(-v.x, v.z), tilt: Math.atan2(v.y, h) };
}

function fibonacciSphere(n) {
  const a = new Float32Array(n * 3);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const th = golden * i;
    a[i * 3] = Math.cos(th) * r * R;
    a[i * 3 + 1] = y * R;
    a[i * 3 + 2] = Math.sin(th) * r * R;
  }
  return a;
}

export default function Journey() {
  const hostRef = useRef(null);
  const labelRefs = useRef([]);
  const wantRef = useRef(-1);
  const [active, setActive] = useState(0);
  /* the frame loop reads this, so selecting a city never rebuilds the scene */
  const activeRef = useRef(0);
  activeRef.current = active;

  useEffect(() => {
    const host = hostRef.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const renderer = new WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.appendChild(renderer.domElement);

    const scene = new Scene();
    const camera = new PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0, 7.2);

    const tilt = new Group();
    const spin = new Group();
    tilt.add(spin);
    scene.add(tilt);

    /* the globe itself: a shell of points */
    const shell = new BufferGeometry();
    shell.setAttribute("position", new BufferAttribute(fibonacciSphere(DOTS), 3));
    const shellMat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        uDpr: { value: renderer.getPixelRatio() },
        uColor: { value: new Color("#3f7fbf") },
      },
      vertexShader: `
        uniform float uDpr;
        varying float vFace;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = 2.6 * uDpr;
          // fade the far side of the sphere so it reads as a solid ball
          vec3 nrm = normalize(mat3(modelViewMatrix) * normalize(position));
          vFace = smoothstep(-0.25, 0.65, -dot(normalize(mv.xyz), -nrm));
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying float vFace;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          gl_FragColor = vec4(uColor, 0.10 + vFace * 0.75);
        }
      `,
    });
    spin.add(new Points(shell, shellMat));

    /* faint inner sphere so markers on the far side are hidden */
    const core = new Mesh(
      new SphereGeometry(R * 0.985, 48, 32),
      new MeshBasicMaterial({ color: 0x070a10, transparent: true, opacity: 0.92 }),
    );
    spin.add(core);

    /* markers */
    const markerGeo = new SphereGeometry(0.055, 16, 12);
    const TONEC = { work: 0x4fb8ff, trip: 0x6f7a92 };
    const markers = places.map((p, i) => {
      const m = new Mesh(
        markerGeo,
        new MeshBasicMaterial({ color: TONEC[p.tone] || 0x4fb8ff }),
      );
      m.scale.setScalar(p.tone === "work" ? 1 : 0.72);
      m.position.copy(toVec(p.lat, p.lon, R * 1.012));
      m.userData.i = i;
      spin.add(m);
      return m;
    });

    /* halo rings around each marker */
    const halos = places.map((p, i) => {
      const g = new BufferGeometry();
      const seg = 40;
      const arr = new Float32Array((seg + 1) * 3);
      const centre = toVec(p.lat, p.lon, R * 1.014);
      const up = new Vector3(0, 1, 0);
      const t1 = new Vector3().crossVectors(centre, up).normalize();
      const t2 = new Vector3().crossVectors(centre, t1).normalize();
      const rad = 0.13;
      for (let s = 0; s <= seg; s++) {
        const a = (s / seg) * Math.PI * 2;
        const v = centre
          .clone()
          .addScaledVector(t1, Math.cos(a) * rad)
          .addScaledVector(t2, Math.sin(a) * rad);
        arr[s * 3] = v.x;
        arr[s * 3 + 1] = v.y;
        arr[s * 3 + 2] = v.z;
      }
      g.setAttribute("position", new BufferAttribute(arr, 3));
      const l = new Line(
        g,
        new LineBasicMaterial({
          color: TONEC[p.tone] || 0x4fb8ff,
          transparent: true,
          opacity: p.tone === "work" ? 0.45 : 0.22,
        }),
      );
      l.userData.i = i;
      spin.add(l);
      return l;
    });

    /*
      Every city is drawn back to the one named in its `link`, so the map is one
      connected route with nothing floating. Arcs between two work cities are
      brighter; anything touching a trip city is quieter.
    */
    const hops = [];
    places.forEach((p, i) => {
      if (!p.link) return;
      const a = places.findIndex((q) => q.city === p.link);
      if (a < 0) return;
      hops.push({
        a,
        b: i,
        strong: p.tone === "work" && places[a].tone === "work",
      });
    });

    for (const hop of hops) {
      const a = toVec(places[hop.a].lat, places[hop.a].lon);
      const b = toVec(places[hop.b].lat, places[hop.b].lon);
      /* great-circle interpolation, so a Mumbai-to-Toronto arc is spaced as
         evenly as a Vienna-to-Munich one */
      const ua = a.clone().normalize();
      const ub = b.clone().normalize();
      const omega = Math.acos(Math.max(-1, Math.min(1, ua.dot(ub))));
      const sinO = Math.sin(omega);
      const slerp = (t, out) => {
        if (sinO < 1e-6) return out.copy(ua);
        return out
          .copy(ua)
          .multiplyScalar(Math.sin((1 - t) * omega) / sinO)
          .addScaledVector(ub, Math.sin(t * omega) / sinO);
      };
      // longer flights bow out further, which is what makes them read as flights
      const bow = 0.09 + 0.3 * (omega / Math.PI);
      const steps = 64;
      const arr = new Float32Array((steps + 1) * 3);
      const cols = new Float32Array((steps + 1) * 3);
      const c1 = new Color(hop.strong ? "#4fb8ff" : "#4a5568");
      const c2 = new Color(hop.strong ? "#ffb45c" : "#7c86a3");
      const scratch = new Vector3();
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const v = slerp(t, scratch).clone();
        const lift = 1 + Math.sin(t * Math.PI) * bow;
        v.multiplyScalar(R * lift);
        arr[s * 3] = v.x;
        arr[s * 3 + 1] = v.y;
        arr[s * 3 + 2] = v.z;
        const c = c1.clone().lerp(c2, t);
        cols[s * 3] = c.r;
        cols[s * 3 + 1] = c.g;
        cols[s * 3 + 2] = c.b;
      }
      const g = new BufferGeometry();
      g.setAttribute("position", new BufferAttribute(arr, 3));
      g.setAttribute("color", new BufferAttribute(cols, 3));
      spin.add(
        new Line(
          g,
          new LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: hop.strong ? 0.6 : 0.26,
            blending: AdditiveBlending,
          }),
        ),
      );
    }

    const resize = () => {
      const r = host.getBoundingClientRect();
      renderer.setSize(Math.max(1, r.width), Math.max(1, r.height), false);
      camera.aspect = Math.max(0.3, r.width / Math.max(1, r.height));
      camera.position.z = r.width < 620 ? 8.6 : 7.2;
      camera.updateProjectionMatrix();
    };
    resize();

    /* aim at the first place straight away (mount only) */
    let aim = aimAt(toVec(places[0].lat, places[0].lon));
    spin.rotation.y = aim.spin;
    tilt.rotation.x = aim.tilt;

    /* drag to spin */
    let dragging = false;
    let px = 0;
    let py = 0;
    let moved = 0;
    const onDown = (e) => {
      dragging = true;
      moved = 0;
      px = e.clientX;
      py = e.clientY;
      host.setPointerCapture?.(e.pointerId);
    };
    const onMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - px;
      const dy = e.clientY - py;
      px = e.clientX;
      py = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      spin.rotation.y += dx * 0.006;
      tilt.rotation.x = Math.max(
        -1.15,
        Math.min(1.15, tilt.rotation.x + dy * 0.006),
      );
      wantRef.current = -1; // a drag cancels any pending fly-to
    };
    const onUp = (e) => {
      // a click that did not really move should select the marker under it
      if (dragging && moved < 6) {
        const r = host.getBoundingClientRect();
        const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
        const ny = -((e.clientY - r.top) / r.height) * 2 + 1;
        let best = -1;
        let bestD = 0.055;
        const v = new Vector3();
        markers.forEach((m, i) => {
          m.getWorldPosition(v);
          // ignore markers on the far side
          if (v.clone().sub(camera.position).dot(v.clone().normalize()) >= 0) return;
          v.project(camera);
          const d = Math.hypot(v.x - nx, v.y - ny);
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        });
        if (best >= 0) {
          setActive(best);
          wantRef.current = best;
        }
      }
      dragging = false;
    };

    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(host);

    const wv = new Vector3();
    const nrm = new Vector3();
    const toCam = new Vector3();
    const proj = new Vector3();
    let raf = 0;
    let last = performance.now();

    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible) return;

      /* fly to the requested place */
      if (wantRef.current >= 0) {
        const p = places[wantRef.current];
        aim = aimAt(toVec(p.lat, p.lon));
        // take the short way round
        let d = ((aim.spin - spin.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (d < -Math.PI) d += Math.PI * 2;
        spin.rotation.y += d * Math.min(1, dt * 4.5);
        tilt.rotation.x += (aim.tilt - tilt.rotation.x) * Math.min(1, dt * 4.5);
        if (Math.abs(d) < 0.004) wantRef.current = -1;
      } else if (!dragging && !reduced) {
        spin.rotation.y += dt * 0.06;
      }

      /* highlight the active marker, and place the labels */
      const rect = host.getBoundingClientRect();
      const act = activeRef.current;
      markers.forEach((m, i) => {
        const on = i === act;
        const base = TONEC[places[i].tone] || 0x4fb8ff;
        m.material.color.set(on ? 0xffb45c : base);
        m.scale.setScalar((places[i].tone === "work" ? 1 : 0.72) * (on ? 1.6 : 1));
        halos[i].material.opacity = on ? 0.95 : places[i].tone === "work" ? 0.4 : 0.2;
        halos[i].material.color.set(on ? 0xffb45c : base);

        const el = labelRefs.current[i];
        if (!el) return;
        m.getWorldPosition(wv);
        // the sphere is centred on the origin, so the outward normal at a
        // marker is just its normalised position
        nrm.copy(wv).normalize();
        toCam.subVectors(wv, camera.position);
        const front = toCam.dot(nrm) < 0;
        proj.copy(wv).project(camera);
        el.style.transform = `translate3d(${((proj.x + 1) / 2) * rect.width}px, ${
          ((1 - proj.y) / 2) * rect.height
        }px, 0)`;
        el.style.opacity = front && on ? "1" : "0";
      });

      renderer.render(scene, camera);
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
    host.addEventListener("pointerup", onUp);
    host.addEventListener("pointercancel", onUp);
    host.addEventListener("lostpointercapture", onUp);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("resize", resize);
      host.removeEventListener("pointerdown", onDown);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerup", onUp);
      host.removeEventListener("pointercancel", onUp);
      host.removeEventListener("lostpointercapture", onUp);
      scene.traverse((o) => {
        o.geometry?.dispose?.();
        o.material?.dispose?.();
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === host)
        host.removeChild(renderer.domElement);
    };
  }, []);

  const place = places[active];

  return (
    <div className="demo demo-wide">
      <div className="globe-wrap">
        <div className="globe" ref={hostRef}>
          {places.map((p, i) => (
            <span
              className="globe-label"
              key={p.city}
              ref={(el) => (labelRefs.current[i] = el)}
              aria-hidden="true"
            >
              {p.city}
            </span>
          ))}
        </div>

        <div className="globe-side">
          <p className="kicker">Drag the globe, or pick a city</p>
          <div className="chips">
            {places.map((p, i) => (
              <button
                type="button"
                key={p.city}
                className={`chip ${i === active ? "on" : ""} ${p.tone}`}
                aria-pressed={i === active}
                onClick={() => {
                  setActive(i);
                  wantRef.current = i;
                }}
              >
                {p.city}
              </button>
            ))}
          </div>

          <div className="globe-card" key={place.city}>
            <p className="globe-card-where" translate="no">
              {place.where}
            </p>
            <h3>{place.title}</h3>
            <p>{place.body}</p>
            {place.stat && (
              <p className="globe-stat" translate="no">
                {place.stat}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
