import { useEffect, useRef, useState } from "react";

// A heat equation, ∂u/∂t = α∇²u, solved live in the browser on a coarse grid
// with an explicit finite-difference stencil. Pointer input injects energy.
// This is the site's signature element: the research subject, made touchable.

const NX = 128;
const NY = 72;
const ALPHA = 0.19; // stable for the 5-point stencil (< 0.25)
const COOL = 0.9985;

function ramp() {
  // dark navy → cyan → warm white, precomputed to 256 RGB triples
  const lut = new Uint8Array(256 * 3);
  const stops = [
    [0, [7, 10, 18]],
    [90, [16, 62, 110]],
    [165, [64, 190, 255]],
    [220, [168, 236, 255]],
    [255, [255, 252, 240]],
  ];
  for (let i = 0; i < 256; i++) {
    let a = stops[0];
    let b = stops[stops.length - 1];
    for (let s = 0; s < stops.length - 1; s++) {
      if (i >= stops[s][0] && i <= stops[s + 1][0]) {
        a = stops[s];
        b = stops[s + 1];
        break;
      }
    }
    const t = b[0] === a[0] ? 0 : (i - a[0]) / (b[0] - a[0]);
    lut[i * 3] = a[1][0] + (b[1][0] - a[1][0]) * t;
    lut[i * 3 + 1] = a[1][1] + (b[1][1] - a[1][1]) * t;
    lut[i * 3 + 2] = a[1][2] + (b[1][2] - a[1][2]) * t;
  }
  return lut;
}

export default function HeatField() {
  const canvasRef = useRef(null);
  const stateRef = useRef({ touched: false });
  const [running, setRunning] = useState(true);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d", { alpha: false });
    const lut = ramp();

    let u = new Float32Array(NX * NY);
    let v = new Float32Array(NX * NY);
    const img = ctx.createImageData(NX, NY);
    for (let i = 0; i < NX * NY; i++) img.data[i * 4 + 3] = 255;

    const seed = () => {
      u.fill(0);
      v.fill(0);
      // three warm sources, so the field is alive before anyone touches it
      const sources = [
        [0.24, 0.62],
        [0.5, 0.34],
        [0.78, 0.66],
      ];
      for (const [fx, fy] of sources) inject(fx * NX, fy * NY, 9, 1);
    };

    function inject(cx, cy, r, amp) {
      const x0 = Math.max(1, Math.floor(cx - r));
      const x1 = Math.min(NX - 2, Math.ceil(cx + r));
      const y0 = Math.max(1, Math.floor(cy - r));
      const y1 = Math.min(NY - 2, Math.ceil(cy + r));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const d = Math.hypot(x - cx, y - cy) / r;
          if (d <= 1) {
            const k = y * NX + x;
            u[k] = Math.min(1.6, u[k] + amp * (1 - d * d));
          }
        }
      }
    }

    seed();

    let raf = 0;
    let alive = true;

    const step = () => {
      // two solver sweeps per frame keeps diffusion visible at 60 fps
      for (let s = 0; s < 2; s++) {
        for (let y = 1; y < NY - 1; y++) {
          const row = y * NX;
          for (let x = 1; x < NX - 1; x++) {
            const k = row + x;
            const lap =
              u[k - 1] + u[k + 1] + u[k - NX] + u[k + NX] - 4 * u[k];
            v[k] = (u[k] + ALPHA * lap) * COOL;
          }
        }
        const t = u;
        u = v;
        v = t;
      }
    };

    const paint = () => {
      const d = img.data;
      for (let i = 0; i < NX * NY; i++) {
        let s = u[i];
        s = s <= 0 ? 0 : s >= 1 ? 1 : s;
        const c = (Math.sqrt(s) * 255) | 0;
        d[i * 4] = lut[c * 3];
        d[i * 4 + 1] = lut[c * 3 + 1];
        d[i * 4 + 2] = lut[c * 3 + 2];
      }
      ctx.putImageData(img, 0, 0);
    };

    const frame = () => {
      if (!alive) return;
      if (stateRef.current.running) step();
      paint();
      raf = requestAnimationFrame(frame);
    };
    stateRef.current.running = true;
    frame();

    // pointer → grid coordinates
    let down = false;
    const at = (e) => {
      const r = canvas.getBoundingClientRect();
      const p = e.touches ? e.touches[0] : e;
      return [
        ((p.clientX - r.left) / r.width) * NX,
        ((p.clientY - r.top) / r.height) * NY,
      ];
    };
    const heat = (e) => {
      const [x, y] = at(e);
      inject(x, y, 7, 0.85);
      if (!stateRef.current.touched) {
        stateRef.current.touched = true;
        setTouched(true);
      }
    };
    const onDown = (e) => {
      down = true;
      heat(e);
    };
    const onMove = (e) => {
      if (down) {
        e.preventDefault();
        heat(e);
      }
    };
    const onUp = () => {
      down = false;
    };

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);

    stateRef.current.reset = seed;

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  useEffect(() => {
    stateRef.current.running = running;
  }, [running]);

  return (
    <div className="demo">
      <div className="lab-frame">
        <canvas
          ref={canvasRef}
          width={NX}
          height={NY}
          className="demo-canvas lab-canvas"
          aria-label="Interactive heat-diffusion simulation. Click or drag to add energy."
          role="img"
        />
        <div className="lab-scan" aria-hidden="true" />
      </div>

      <div className="controls">
        <p className="lab-eq" translate="no">
          ∂u/∂t = α∇²u
          <span>
            {" "}
            · α = {ALPHA} · grid {NX}×{NY}
          </span>
        </p>
        <button
          type="button"
          className="ghost"
          onClick={() => setRunning((r) => !r)}
          aria-pressed={!running}
        >
          {running ? "Pause" : "Resume"}
        </button>
        <button
          type="button"
          className="ghost"
          onClick={() => stateRef.current.reset?.()}
        >
          Reset
        </button>
      </div>

      <p className="demo-note">
        {touched
          ? "That is a finite-difference solver stepping in your browser, not a video. Same stencil family as the transport solvers behind the desalination work, just small enough to run at 60 frames a second."
          : "Drag across the field to add energy and watch it diffuse. Explicit finite differences, 60 frames a second, no recording."}
      </p>
    </div>
  );
}
