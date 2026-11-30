import { useEffect, useRef, useState } from "react";
import {
  ClampToEdgeWrapping,
  DataTexture,
  FloatType,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  PlaneGeometry,
  RedFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";

/*
  A Schwarzschild black hole, ray traced against its own light bending.

  Photons in this geometry obey, with u = M/r and phi the angle swept around
  the hole,

      d²u/dphi² = -u + 3u²

  and that one line produces everything on screen. At mount the page integrates
  that equation with fourth-order Runge-Kutta for a few hundred impact
  parameters and keeps two tables: the total deflection alpha(b), and the whole
  path u(b, phi). Every pixel then asks those tables where its light came from.

  What falls out, none of it drawn by hand:

  · The shadow. Any photon aimed inside b = 3*sqrt(3) M = 5.196 M spirals in and
    never comes back, so those pixels are black. That radius is not the event
    horizon at 2M, it is the capture cross-section, which is what you can
    actually see.
  · The ring hugging the shadow. Just outside that radius the deflection runs
    away logarithmically, so the sky winds around the hole several times and
    piles up.
  · The disk crossing over the top of the hole. That is the far side of the same
    disk, its light bent up and over toward you. Wind the inclination flat and
    the two images merge into a circle.
  · One side brighter than the other. The disk orbits at sqrt(M/r), so the side
    coming at you is beamed and blueshifted while the receding side is dimmed.
  · Stars stretched into arcs that grow as they pass behind.

  Honest about the rest: the metric is non-rotating, the disk is a flat opaque
  ribbon between 6M and 19M with an invented brightness profile and turbulence,
  and photons captured inside the shadow do not paint the disk they cross on
  their way in, so the darkness there is slightly too clean.

  The picture is deliberately rendered at one pixel per visible block and then
  scaled up with no smoothing, which is both the look and the reason a page can
  afford to solve this sixty times a second.
*/

const BC = 3 * Math.sqrt(3); // 5.196152, photon capture radius in units of M
const NB = 384; // impact parameters in the tables
const NP = 256; // samples along each photon path
const B_MAX = 400; // beyond this the weak-field 4M/b is used instead
const E_MIN = 1e-6; // how close to the capture radius the table reaches

const B_SCALE = 20; // panel half-height, in units of length
const D_OBS = 120; // how far away the observer sits, same units
const R_IN = 6; // disk edges, in units of M
const R_OUT = 19;
const CELLS = 224; // pixel blocks across the panel

/*
  Integrate the photon equation outward from the observer for a spread of impact
  parameters. Each ray starts at infinity (u = 0) heading in with du/dphi = 1/b
  and is followed until it climbs to periapsis and falls back out to u = 0.
  The zero crossing is interpolated rather than snapped to a step, which is what
  keeps the weak-field limit landing on the textbook 4M/b.
*/
function buildTables() {
  const x0 = Math.log(E_MIN);
  const x1 = Math.log(B_MAX / BC - 1);
  const alpha = new Float32Array(NB);
  const path = new Float32Array(NB * NP);
  const h = 1e-3;
  const f = (u) => -u + 3 * u * u;
  const us = new Float64Array(20000);
  const ps = new Float64Array(20000);

  for (let k = 0; k < NB; k++) {
    const b = BC * (1 + Math.exp(x0 + ((x1 - x0) * k) / (NB - 1)));
    let u = 0;
    let du = 1 / b;
    let phi = 0;
    let n = 0;
    us[n] = 0;
    ps[n] = 0;
    n++;
    for (let step = 0; step < 19990; step++) {
      const k1 = f(u);
      const l1 = du;
      const k2 = f(u + 0.5 * h * l1);
      const l2 = du + 0.5 * h * k1;
      const k3 = f(u + 0.5 * h * l2);
      const l3 = du + 0.5 * h * k2;
      const k4 = f(u + h * l3);
      const l4 = du + h * k3;
      const un = u + (h * (l1 + 2 * l2 + 2 * l3 + l4)) / 6;
      const dun = du + (h * (k1 + 2 * k2 + 2 * k3 + k4)) / 6;
      if (un <= 0 && phi > 0.5) {
        // interpolate the exit rather than overshooting it by a whole step
        phi += (h * u) / (u - un);
        break;
      }
      u = un;
      du = dun;
      phi += h;
      us[n] = u;
      ps[n] = phi;
      n++;
    }
    alpha[k] = phi - Math.PI;

    // resample this ray onto a uniform fraction of its own total angle
    for (let j = 0; j < NP; j++) {
      const want = (phi * j) / (NP - 1);
      let lo = 0;
      let hi = n - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (ps[mid] > want) hi = mid;
        else lo = mid;
      }
      const span = ps[hi] - ps[lo];
      const t = span > 1e-12 ? (want - ps[lo]) / span : 0;
      path[j * NB + k] = us[lo] + (us[hi] - us[lo]) * t;
    }
  }
  return { alpha, path, x0, x1 };
}

const VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAG = `
  precision highp float;

  uniform sampler2D uAlpha;
  uniform sampler2D uPath;
  uniform vec2  uRes;
  uniform float uM, uIncl, uSpin, uMode, uX0, uX1, uShear;

  varying vec2 vUv;

  const float BC = ${BC.toFixed(7)};
  const float NB = ${NB}.0;
  const float NP = ${NP}.0;
  const float BMAX = ${B_MAX}.0;
  const float BSC = ${B_SCALE}.0;
  const float DOB = ${D_OBS}.0;
  const float RIN = ${R_IN}.0;
  const float ROUT = ${R_OUT}.0;

  vec3 hash3(vec3 p) {
    return fract(sin(vec3(dot(p, vec3(127.1, 311.7, 74.7)),
                          dot(p, vec3(269.5, 183.3, 246.1)),
                          dot(p, vec3(113.5, 271.9, 124.6)))) * 43758.5453);
  }

  /* where b/M lands in the tables: log spaced against the capture radius, so
     the runaway close to it is resolved as well as the far field */
  float coord(float bh) {
    return clamp((log(max(bh / BC - 1.0, 1e-30)) - uX0) / (uX1 - uX0), 0.0, 1.0);
  }

  float alphaAt(float t) {
    float x = t * (NB - 1.0);
    float i0 = floor(x);
    float fr = x - i0;
    float a = texture2D(uAlpha, vec2((i0 + 0.5) / NB, 0.5)).r;
    float b = texture2D(uAlpha, vec2((min(i0 + 1.0, NB - 1.0) + 0.5) / NB, 0.5)).r;
    return mix(a, b, fr);
  }

  /* u along the path, bilinear by hand so no float-texture filtering is needed */
  float uAt(float t, float s) {
    float x = t * (NB - 1.0);
    float y = clamp(s, 0.0, 1.0) * (NP - 1.0);
    float x0 = floor(x), y0 = floor(y);
    float fx = x - x0, fy = y - y0;
    float x1 = min(x0 + 1.0, NB - 1.0), y1 = min(y0 + 1.0, NP - 1.0);
    float a = texture2D(uPath, vec2((x0 + 0.5) / NB, (y0 + 0.5) / NP)).r;
    float b = texture2D(uPath, vec2((x1 + 0.5) / NB, (y0 + 0.5) / NP)).r;
    float c = texture2D(uPath, vec2((x0 + 0.5) / NB, (y1 + 0.5) / NP)).r;
    float d = texture2D(uPath, vec2((x1 + 0.5) / NB, (y1 + 0.5) / NP)).r;
    return mix(mix(a, b, fx), mix(c, d, fx), fy);
  }

  float vnoise(vec3 q) {
    vec3 f = floor(q), r = fract(q);
    vec3 w = r * r * (3.0 - 2.0 * r);
    float n = 0.0;
    for (int dz = 0; dz < 2; dz++)
      for (int dy = 0; dy < 2; dy++)
        for (int dx = 0; dx < 2; dx++) {
          vec3 o = vec3(float(dx), float(dy), float(dz));
          vec3 ww = mix(1.0 - w, w, o);
          n += hash3(f + o).z * ww.x * ww.y * ww.z;
        }
    return n;
  }

  float fbm(vec3 q) {
    float a = 0.0, amp = 0.5;
    for (int k = 0; k < 3; k++) {
      a += amp * vnoise(q);
      q *= 2.0;
      amp *= 0.5;
    }
    return a;
  }

  /* the sky, on cube faces so stars stay round and countable */
  vec2 cubeUV(vec3 d, out float face) {
    vec3 a = abs(d);
    if (a.x >= a.y && a.x >= a.z) { face = d.x > 0.0 ? 0.0 : 1.0; return vec2(d.z, d.y) / a.x; }
    if (a.y >= a.z)               { face = d.y > 0.0 ? 2.0 : 3.0; return vec2(d.x, d.z) / a.y; }
    face = d.z > 0.0 ? 4.0 : 5.0; return vec2(d.x, d.y) / a.z;
  }

  vec3 sky(vec3 d) {
    float face;
    vec2 uv = cubeUV(d, face);
    vec2 g = uv * 44.0;
    vec2 fl = floor(g), fr = fract(g);
    vec3 acc = vec3(0.0);
    for (int j = -1; j <= 1; j++)
      for (int i = -1; i <= 1; i++) {
        vec2 c = fl + vec2(float(i), float(j));
        vec3 h = hash3(vec3(c, face));
        if (h.z > 0.36) {
          vec2 pos = vec2(float(i), float(j)) + h.xy;
          float dd = length(fr - pos);
          float br = pow((h.z - 0.36) / 0.64, 2.4) * exp(-dd * dd * 62.0) * 1.7;
          float tint = 0.5 + 0.5 * h.x;
          acc += br * vec3(0.55 + 0.45 * tint, 0.68 + 0.26 * tint, 1.0 - 0.06 * tint);
        }
      }
    // a faint dust band, so the bending has something continuous to warp
    float neb = pow(clamp((fbm(d * 2.6) - 0.34) * 2.3, 0.0, 1.0), 1.7);
    acc += neb * vec3(0.16, 0.19, 0.42);
    return acc;
  }

  void main() {
    float ax = uRes.x / uRes.y;
    vec2 p = (vUv - 0.5) * vec2(2.0 * ax, 2.0);
    float rho = max(length(p), 1e-5);
    vec2 dv = p / rho;

    float b = rho * BSC;
    float bh = b / uM;
    float psi = b / DOB;

    bool lens = uMode > 0.5;
    bool captured = lens && bh < BC;

    float al = 0.0;
    float t = coord(bh);
    if (lens) al = bh > BMAX ? 4.0 / bh : alphaAt(t);

    /* the sky direction this pixel is really looking at: swing the straight-
       through axis by the angle the photon actually turned through */
    float beta = psi - al;
    vec3 d3 = vec3(dv * sin(beta), -cos(beta));
    float cs = cos(uSpin), sn = sin(uSpin);
    d3 = vec3(cs * d3.x + sn * d3.z, d3.y, -sn * d3.x + cs * d3.z);

    vec3 col = sky(d3);

    /* magnification of a circular lens, so the pile-up near the ring shows up
       with the right brightness instead of being drawn in */
    if (lens) {
      float dps = max(psi * 2e-3, 1e-9);
      float b2 = (psi + dps) * DOB;
      float a2 = b2 / uM > BMAX ? 4.0 * uM / b2 : alphaAt(coord(b2 / uM));
      float dbeta = ((psi + dps) - a2) - beta;
      float mu = abs((beta / max(psi, 1e-12)) * (dbeta / dps));
      col *= clamp(1.0 / max(mu, 1e-3), 0.3, 5.0);
    }

    if (uMode > 1.5) {
      /* the disk. The photon path stays in the plane spanned by the line of
         sight and this pixel's offset, so it meets the disk plane wherever
         w(phi) . N = 0, with w(phi) = zhat cos phi + E sin phi */
      vec3 N = vec3(0.0, sin(uIncl), cos(uIncl));
      vec3 e2 = vec3(0.0, N.z, -N.y);
      float phi0 = atan(-N.z, dv.y * N.y);
      if (phi0 < 0.0) phi0 += 3.14159265;
      float ptot = al + 3.14159265;

      // farthest crossing first, so a nearer one paints over it
      for (int kk = 2; kk >= 0; kk--) {
        float phc = phi0 + float(kk) * 3.14159265;
        if (captured || phc <= 0.0 || phc >= ptot) continue;
        float r = 1.0 / max(uAt(t, phc / max(ptot, 1e-9)), 1e-9);
        if (r <= RIN || r >= ROUT) continue;

        vec3 w = normalize(vec3(dv * sin(phc), cos(phc)));
        vec3 orb = normalize(cross(N, w));
        vec3 vel = sqrt(1.0 / max(r, 1e-6)) * orb;

        // direction the light was travelling when it left the disk
        float dp = 4e-3;
        vec3 wp = normalize(vec3(dv * sin(phc - dp), cos(phc - dp)));
        float rp = 1.0 / max(uAt(t, (phc - dp) / max(ptot, 1e-9)), 1e-9);
        vec3 tang = normalize(wp * rp - w * r);

        float vlos = dot(vel, tang);
        float gam = sqrt(max(1.0 - dot(vel, vel), 1e-3));
        float delta = 1.0 / max(gam * (1.0 - vlos), 1e-3);
        float beam = clamp(pow(delta, 3.0), 0.05, 14.0);

        float grav = sqrt(max(1.0 - 2.0 / max(r, 2.2), 1e-3));
        float prof = pow(RIN / max(r, RIN), 2.1);

        // turbulence carried round at the Keplerian rate, so the inside laps
        // the outside instead of the whole disk turning as one plate
        float azi = atan(dot(w, e2), w.x);
        float om = pow(max(r, 1e-3), -1.5);
        float turb = 0.55 + 0.85 * fbm(vec3(cos(azi) * r * 0.42,
                                            sin(azi) * r * 0.42,
                                            azi * 1.6 - om * uShear * 26.0));
        float band = 0.8 + 0.35 * sin(r * 2.3 + azi * 0.7);

        float em = prof * grav * beam * turb * band * (kk == 0 ? 1.0 : 0.55);
        vec3 warm = vec3(1.0, 0.72 + 0.22 * grav, 0.36 + 0.42 * grav * grav);
        col = col * 0.25 + warm * em * 1.5;  // the disk is opaque
      }
    }

    float v = max(max(col.r, col.g), col.b);
    vec3 outc = col * 2.15 / (1.0 + 0.42 * v) + vec3(0.020, 0.025, 0.042);
    if (captured) outc = vec3(0.0);
    gl_FragColor = vec4(outc, 1.0);
  }
`;

const MODES = [
  { id: 2, label: "Hole and disk", sub: "everything" },
  { id: 1, label: "Sky only", sub: "bending alone" },
  { id: 0, label: "Bending off", sub: "for comparison" },
];

export default function BlackHole() {
  const hostRef = useRef(null);
  const [mode, setMode] = useState(2);
  const [mass, setMass] = useState(1);
  const [incl, setIncl] = useState(78);
  const [armed, setArmed] = useState(false);
  const live = useRef({ mode: 2, mass: 1, incl: 78 });

  useEffect(() => {
    live.current = { mode, mass, incl };
  }, [mode, mass, incl]);

  /* the tables and a WebGL context are not cheap, so wait until it is close */
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const near = () => el.getBoundingClientRect().top < window.innerHeight * 1.8;
    if (near()) {
      setArmed(true);
      return;
    }
    const arm = () => {
      setArmed(true);
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
    const io = new IntersectionObserver(([e]) => e.isIntersecting && arm(), {
      rootMargin: "70% 0px",
    });
    io.observe(el);
    const onScroll = () => near() && arm();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    if (!armed) return;
    const host = hostRef.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const { alpha, path, x0, x1 } = buildTables();

    const texA = new DataTexture(alpha, NB, 1, RedFormat, FloatType);
    const texP = new DataTexture(path, NB, NP, RedFormat, FloatType);
    for (const tex of [texA, texP]) {
      tex.minFilter = NearestFilter;
      tex.magFilter = NearestFilter;
      tex.wrapS = ClampToEdgeWrapping;
      tex.wrapT = ClampToEdgeWrapping;
      tex.needsUpdate = true;
    }

    const renderer = new WebGLRenderer({ antialias: false, alpha: false });
    renderer.setPixelRatio(1); // the picture is blocky on purpose
    host.appendChild(renderer.domElement);

    const uniforms = {
      uAlpha: { value: texA },
      uPath: { value: texP },
      uRes: { value: new Vector2(CELLS, CELLS / 2) },
      uM: { value: 1 },
      uIncl: { value: (78 * Math.PI) / 180 },
      uSpin: { value: 0 },
      uShear: { value: 0 },
      uMode: { value: 2 },
      uX0: { value: x0 },
      uX1: { value: x1 },
    };

    const quad = new PlaneGeometry(2, 2);
    const scene = new Scene();
    const cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    scene.add(
      new Mesh(quad, new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms })),
    );

    /* second pass: blow the small picture up with no smoothing at all, through
       a raw shader so no colour conversion touches it on the way */
    let target = null;
    const screen = new Scene();
    const showMat = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader:
        "precision highp float; uniform sampler2D uMap; varying vec2 vUv;" +
        "void main(){ gl_FragColor = vec4(texture2D(uMap, vUv).rgb, 1.0); }",
      uniforms: { uMap: { value: null } },
    });
    screen.add(new Mesh(quad, showMat));

    const resize = () => {
      const r = host.getBoundingClientRect();
      if (!r.width || !r.height) return;
      renderer.setSize(r.width, r.height, false);
      const w = CELLS;
      const h = Math.max(2, Math.round((CELLS * r.height) / r.width));
      if (!target || target.width !== w || target.height !== h) {
        target?.dispose();
        target = new WebGLRenderTarget(w, h, {
          minFilter: NearestFilter,
          magFilter: NearestFilter,
          depthBuffer: false,
        });
        showMat.uniforms.uMap.value = target.texture;
      }
      uniforms.uRes.value.set(w, h);
      draw();
    };

    const draw = () => {
      if (!target) return;
      renderer.setRenderTarget(target);
      renderer.render(scene, cam);
      renderer.setRenderTarget(null);
      renderer.render(screen, cam);
    };

    resize();
    const ro = new ResizeObserver(() => resize());
    ro.observe(host);

    /* drag: sideways turns the sky, up and down tilts the disk */
    let dragging = false;
    let px = 0;
    let py = 0;
    let spin = 0;
    let tilt = 78;
    const onDown = (e) => {
      dragging = true;
      px = e.clientX;
      py = e.clientY;
      host.setPointerCapture?.(e.pointerId);
      host.style.cursor = "grabbing";
    };
    const onMove = (e) => {
      if (!dragging) return;
      spin -= (e.clientX - px) * 0.006;
      tilt = Math.min(89, Math.max(2, tilt - (e.clientY - py) * 0.22));
      px = e.clientX;
      py = e.clientY;
      setIncl(Math.round(tilt));
    };
    const onUp = () => {
      dragging = false;
      host.style.cursor = "grab";
    };

    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(host);

    let raf = 0;
    let last = performance.now();
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible) return;
      /* reduced motion: nothing moves on its own, but the loop keeps running so
         the mode chips, the mass slider and a drag still redraw the picture */
      if (!reduced) {
        if (!dragging) spin += dt * 0.013; // the sky drifts by on its own
        uniforms.uShear.value += dt;
      }
      uniforms.uSpin.value = spin;
      uniforms.uMode.value = live.current.mode;
      uniforms.uM.value = live.current.mass;
      uniforms.uIncl.value = (tilt * Math.PI) / 180;
      draw();
    };

    raf = requestAnimationFrame(tick);

    /* a handle for inspecting the render during development; the bundler drops
       this whole branch from the production build */
    if (import.meta.env.DEV) {
      window.__hole = {
        renderer,
        draw,
        uniforms,
        get target() {
          return target;
        },
      };
    }

    host.style.cursor = "grab";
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
      target?.dispose();
      texA.dispose();
      texP.dispose();
      quad.dispose();
      showMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host)
        host.removeChild(renderer.domElement);
    };
  }, [armed]);

  return (
    <div className="demo demo-wide">
      <div
        className="hole"
        ref={hostRef}
        role="img"
        aria-label="A black hole rendered from its own light bending: a dark shadow, a bright ring, and an accretion disk whose far side is bent up over the top. Drag to turn the sky and tilt the disk."
      />

      <div className="controls">
        <div className="chips">
          {MODES.map((m) => (
            <button
              type="button"
              key={m.id}
              className={`chip ${mode === m.id ? "on" : ""}`}
              aria-pressed={mode === m.id}
              onClick={() => setMode(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>
        <label className="hole-mass">
          <span>
            mass <b translate="no">{mass.toFixed(2)} M</b>
          </span>
          <input
            type="range"
            min="0.55"
            max="1.9"
            step="0.01"
            value={mass}
            onChange={(e) => setMass(+e.target.value)}
          />
        </label>
        <p className="lab-eq" translate="no">
          shadow {(BC * mass).toFixed(2)} M · tilt {incl}°
        </p>
      </div>

      <p className="demo-note">
        One equation, <i translate="no">d²u/dφ² = −u + 3u²</i>, integrated once for a
        few hundred impact parameters and then asked about by every pixel. The dark
        disc is not the horizon at 2M, it is the capture radius at 3√3 M = 5.196 M,
        which is the part you can actually see. The band crossing above the hole is
        the <b>far side</b> of the disk, its light bent up and over. One side is
        brighter because the gas there is coming at you at a good fraction of the
        speed of light. Drag to turn the sky and tilt the disk flat, and the two
        images of it close into a ring.
      </p>
    </div>
  );
}
