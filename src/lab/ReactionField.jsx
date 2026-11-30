import { useEffect, useRef, useState } from "react";

/*
  Gray-Scott reaction-diffusion: two chemicals, one feeding the other.

      du/dt = Du*lap(u) - u*v^2 + F*(1 - u)
      dv/dt = Dv*lap(v) + u*v^2 - (F + k)*v

  Nothing here is drawn. Every spot, stripe and branch comes out of those two
  lines and a pair of numbers, F and k. Move k from 0.058 to 0.054 and the same
  chemistry stops making dots and starts making stripes. That is the whole reason
  it is worth showing: structure does not have to be designed into a system, it
  can fall out of one.

  Same class of solver as the ripples next door, and nothing like it to look at.
*/

const NX = 168;
const NY = 118;
const DU = 1.0;
const DV = 0.5;
/* solver steps per real second, so the pattern grows at the same rate anywhere */
const HZ = 300;
const MAX_CATCHUP = 12;

/*
  These (F, k) pairs were chosen by scanning the parameter space against this
  exact stencil and timestep, not copied from a textbook. The usual published
  values (0.035/0.065 for spots, 0.0367/0.0649 for mitosis) assume a different
  formulation and die out to a blank grid here, which is worth knowing before
  anyone "corrects" them back. Measured steady-state coverage in comments.
*/
const RECIPES = [
  { name: "Spots", f: 0.022, k: 0.058 }, // ~15% coverage, isolated dots
  { name: "Stripes", f: 0.022, k: 0.054 }, // ~25%, the most linear structure
  { name: "Coral", f: 0.038, k: 0.058 }, // ~52%, dense branching
  { name: "Flood", f: 0.058, k: 0.06 }, // ~76%, large smooth regions
];

export default function ReactionField() {
  const hostRef = useRef(null);
  const cmd = useRef({ running: true, reset: false, recipe: 0, seed: false });
  // reduced motion: start still, and let Resume, Add a seed and a drag do the moving
  const [running, setRunning] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [recipe, setRecipe] = useState(0);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    cmd.current.running = running;
  }, [running]);
  useEffect(() => {
    cmd.current.recipe = recipe;
  }, [recipe]);

  useEffect(() => {
    const host = hostRef.current;

    const view = document.createElement("canvas");
    view.className = "rd-canvas";
    host.appendChild(view);
    const vctx = view.getContext("2d");

    /* the simulation is drawn at grid resolution, then scaled up */
    const grid = document.createElement("canvas");
    grid.width = NX;
    grid.height = NY;
    const gctx = grid.getContext("2d", { willReadFrequently: true });
    const image = gctx.createImageData(NX, NY);

    const N = NX * NY;
    let u = new Float32Array(N);
    let v = new Float32Array(N);
    const un = new Float32Array(N);
    const vn = new Float32Array(N);

    const clear = () => {
      u.fill(1);
      v.fill(0);
      // three seeds, so it has somewhere to start from
      for (let s = 0; s < 3; s++) {
        const cx = Math.floor(NX * (0.3 + 0.2 * s));
        const cy = Math.floor(NY * (0.35 + 0.15 * (s % 2)));
        blob(cx, cy, 8);
      }
    };

    function blob(cx, cy, r) {
      for (let y = Math.max(1, cy - r); y < Math.min(NY - 1, cy + r); y++)
        for (let x = Math.max(1, cx - r); x < Math.min(NX - 1, cx + r); x++) {
          const d2 = (x - cx) ** 2 + (y - cy) ** 2;
          if (d2 <= r * r) {
            const i = y * NX + x;
            v[i] = 0.9;
            u[i] = 0.1;
          }
        }
    }
    clear();

    /* colour ramp: deep indigo through violet to a pale crest, so it reads as a
       different substance from the blue-and-amber water */
    const ramp = new Uint8Array(256 * 3);
    for (let i = 0; i < 256; i++) {
      const t = i / 255;
      const s = t * t * (3 - 2 * t);
      ramp[i * 3] = Math.round(12 + 232 * Math.pow(s, 1.6));
      ramp[i * 3 + 1] = Math.round(14 + 150 * Math.pow(s, 1.9) + 60 * Math.pow(s, 6));
      ramp[i * 3 + 2] = Math.round(26 + 120 * Math.pow(s, 0.8) + 100 * Math.pow(s, 5));
    }

    const step = (F, K) => {
      for (let y = 1; y < NY - 1; y++) {
        const row = y * NX;
        for (let x = 1; x < NX - 1; x++) {
          const i = row + x;
          const l = i - 1;
          const r = i + 1;
          const up = i - NX;
          const dn = i + NX;
          // five-point centre plus diagonals, the usual Gray-Scott stencil
          const lu =
            0.2 * (u[l] + u[r] + u[up] + u[dn]) +
            0.05 * (u[up - 1] + u[up + 1] + u[dn - 1] + u[dn + 1]) -
            u[i];
          const lv =
            0.2 * (v[l] + v[r] + v[up] + v[dn]) +
            0.05 * (v[up - 1] + v[up + 1] + v[dn - 1] + v[dn + 1]) -
            v[i];
          const uvv = u[i] * v[i] * v[i];
          un[i] = u[i] + DU * lu - uvv + F * (1 - u[i]);
          vn[i] = v[i] + DV * lv + uvv - (F + K) * v[i];
        }
      }
      u.set(un);
      v.set(vn);
    };

    const paint = () => {
      const d = image.data;
      for (let i = 0; i < N; i++) {
        // u minus v separates the two phases more cleanly than v alone
        let t = (u[i] - v[i] + 0.1) * 1.05;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const c = (255 - Math.round(t * 255)) * 3;
        const o = i * 4;
        d[o] = ramp[c];
        d[o + 1] = ramp[c + 1];
        d[o + 2] = ramp[c + 2];
        d[o + 3] = 255;
      }
      gctx.putImageData(image, 0, 0);
      vctx.imageSmoothingEnabled = true;
      vctx.clearRect(0, 0, view.width, view.height);
      vctx.drawImage(grid, 0, 0, view.width, view.height);
    };

    const resize = () => {
      const r = host.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      view.width = Math.max(1, Math.round(r.width * dpr));
      view.height = Math.max(1, Math.round(r.height * dpr));
      paint();
    };
    resize();
    const ro = new ResizeObserver(() => resize());
    ro.observe(host);

    /* pointer to grid cell: a plain rectangle, so no raycasting needed */
    let painting = false;
    let pending = false; // chemical was added that has not been drawn yet
    let lastPaint = 0;
    const at = (e) => {
      const r = host.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      const x = Math.round(((e.clientX - r.left) / r.width) * (NX - 1));
      const y = Math.round(((e.clientY - r.top) / r.height) * (NY - 1));
      if (x < 1 || y < 1 || x > NX - 2 || y > NY - 2) return null;
      return { x, y };
    };
    const onDown = (e) => {
      painting = true;
      host.setPointerCapture?.(e.pointerId);
      const p = at(e);
      if (p) {
        blob(p.x, p.y, 6);
        pending = true; // so a frozen grid still shows it
        setTouched(true);
      }
    };
    const onMove = (e) => {
      if (!painting) return;
      const now = performance.now();
      if (now - lastPaint < 26) return;
      lastPaint = now;
      const p = at(e);
      if (p) {
        blob(p.x, p.y, 4);
        pending = true;
      }
    };
    const onUp = () => {
      painting = false;
    };

    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(host);

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      if (!visible) return;

      let dirty = pending;
      pending = false;
      if (cmd.current.reset) {
        cmd.current.reset = false;
        clear();
        dirty = true;
      }
      if (cmd.current.seed) {
        cmd.current.seed = false;
        blob(
          10 + Math.floor(Math.random() * (NX - 20)),
          10 + Math.floor(Math.random() * (NY - 20)),
          9,
        );
        dirty = true;
      }

      if (cmd.current.running) {
        const { f, k } = RECIPES[cmd.current.recipe] || RECIPES[0];
        acc += dt;
        let n = 0;
        while (acc >= 1 / HZ && n < MAX_CATCHUP) {
          step(f, k);
          acc -= 1 / HZ;
          n++;
        }
        if (acc > MAX_CATCHUP / HZ) acc = 0;
        if (n > 0) dirty = true;
      } else {
        acc = 0;
      }

      if (dirty) paint();
    };

    paint();
    raf = requestAnimationFrame(frame);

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
      if (view.parentNode === host) host.removeChild(view);
    };
  }, []);

  return (
    <div className="demo demo-wide">
      <div
        className="rd"
        ref={hostRef}
        role="img"
        aria-label="A reaction-diffusion simulation growing spots and stripes. Drag to add chemical and start new patterns."
      />

      <div className="controls">
        <div className="chips">
          {RECIPES.map((r, i) => (
            <button
              type="button"
              key={r.name}
              className={`chip ${i === recipe ? "on" : ""}`}
              aria-pressed={i === recipe}
              onClick={() => setRecipe(i)}
            >
              {r.name}
            </button>
          ))}
        </div>
        <p className="lab-eq" translate="no">
          F = {RECIPES[recipe].f} · k = {RECIPES[recipe].k}
        </p>
        <button
          type="button"
          className="ghost"
          onClick={() => (cmd.current.seed = true)}
        >
          Add a seed
        </button>
        <button
          type="button"
          className="ghost"
          onClick={() => setRunning((r) => !r)}
          aria-pressed={!running}
        >
          {running ? "Freeze" : "Resume"}
        </button>
        <button
          type="button"
          className="ghost"
          onClick={() => (cmd.current.reset = true)}
        >
          Reset
        </button>
      </div>

      <p className="demo-note">
        {touched
          ? "Everything you just started came out of two equations and two numbers. Switch recipe and the same chemistry chooses stripes instead of spots: between those two, only k changes, by four thousandths."
          : "Two chemicals on a 168×118 grid, one feeding on the other. Drag to add some and start a colony. Nothing here is drawn: change k by a few thousandths and spots become stripes."}
      </p>
    </div>
  );
}
