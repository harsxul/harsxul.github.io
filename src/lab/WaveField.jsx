import { useEffect, useRef, useState } from "react";
import {
  DoubleSide,
  Mesh,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Raycaster,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";

/*
  The 2D wave equation, solved live on a 96×96 grid and drawn as a surface.

      u_next = 2u − u_prev + C·∇²u,      C = (c·dt/dx)² = 0.21

  Explicit central differences in time and space, which is stable only while C
  stays below 0.5. Drag across the surface to add energy and leave a wake; the
  waves reflect off the edges because the boundary is held fixed.

  Same family of solver as the transport models in the desalination work, small
  enough to run sixty times a second in a browser.
*/

const NX = 96;
const NY = 96;
/*
  C is (c·dt/dx)², so wave speed goes as sqrt(C) cells per step and the speed you
  actually see is sqrt(C)·HZ cells per second. Lowered from 0.21 to make the
  ripples travel more gently and read as water rather than a shockwave.
*/
const C = 0.16;
/*
  Solver steps per real second, held fixed so the simulation runs at the same
  speed on any display. 240 is deliberate: the original code ran two steps per
  animation frame, which on a 120Hz screen was 240 steps a second, and that is
  the pace this looks right at. Pinning it to 120 made it feel like treacle.
*/
const HZ = 170;
const MAX_CATCHUP = 8;
/* per-step decay, tuned to HZ so a ripple fades over roughly the same seconds */
const DAMP = 0.9972;
const SIZE = 6.6;

export default function WaveField() {
  const hostRef = useRef(null);
  const cmd = useRef({ running: true, reset: false, drop: false });
  const reducedRef = useRef(
    typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  // reduced motion: start still, and let the buttons do the moving
  const [running, setRunning] = useState(() => !reducedRef.current);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    cmd.current.running = running;
  }, [running]);

  useEffect(() => {
    const host = hostRef.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const renderer = new WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.appendChild(renderer.domElement);

    const scene = new Scene();
    const camera = new PerspectiveCamera(40, 1, 0.1, 100);

    const geo = new PlaneGeometry(SIZE, SIZE, NX - 1, NY - 1);
    const mat = new ShaderMaterial({
      side: DoubleSide,
      transparent: true,
      uniforms: {
        uLow: { value: [0.09, 0.28, 0.55] },
        uHigh: { value: [0.62, 0.95, 1.0] },
        uHot: { value: [1.0, 0.78, 0.42] },
      },
      vertexShader: `
        varying float vH;
        varying vec2 vUv;
        varying vec3 vPos;
        void main() {
          vH = position.z;
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vPos = mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        precision highp float;
        varying float vH;
        varying vec2 vUv;
        varying vec3 vPos;
        uniform vec3 uLow; uniform vec3 uHigh; uniform vec3 uHot;
        void main() {
          // normal straight from the derivative of the interpolated surface
          vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
          float lam = clamp(abs(dot(n, normalize(vec3(0.4, 0.8, 0.5)))), 0.0, 1.0);

          float a = clamp(vH * 2.6 + 0.5, 0.0, 1.0);
          vec3 col = mix(uLow, uHigh, a);
          col = mix(col, uHot, clamp(vH * 3.4 - 0.45, 0.0, 1.0));
          col *= 0.42 + lam * 0.85;

          // the grid it is being solved on
          vec2 g = abs(fract(vUv * ${NX}.0) - 0.5);
          float line = 1.0 - smoothstep(0.0, 0.06, min(g.x, g.y));
          col += line * 0.05;

          float edge = smoothstep(0.5, 0.14, length(vUv - 0.5));
          gl_FragColor = vec4(col, 0.28 + edge * 0.72);
        }
      `,
    });

    const mesh = new Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2.35;
    scene.add(mesh);

    const pos = geo.getAttribute("position");
    let u = new Float32Array(NX * NY);
    let uPrev = new Float32Array(NX * NY);
    let uNext = new Float32Array(NX * NY);

    const splash = (cx, cy, amp, rad = 3.4) => {
      const reach = Math.ceil(rad * 1.8);
      for (let y = Math.max(1, cy - reach); y < Math.min(NY - 1, cy + reach); y++)
        for (let x = Math.max(1, cx - reach); x < Math.min(NX - 1, cx + reach); x++) {
          const d2 = (x - cx) ** 2 + (y - cy) ** 2;
          u[y * NX + x] += amp * Math.exp(-d2 / (rad * 1.6));
        }
    };

    splash(NX >> 1, NY >> 1, 0.3, 4.2);

    const resize = () => {
      const r = host.getBoundingClientRect();
      renderer.setSize(Math.max(1, r.width), Math.max(1, r.height), false);
      camera.aspect = Math.max(0.3, r.width / Math.max(1, r.height));
      camera.position.set(0, 3.5, r.width < 620 ? 7.4 : 6.2);
      camera.lookAt(0, -0.15, 0);
      camera.updateProjectionMatrix();
    };
    resize();

    /*
      Pointer to grid cell.

      This deliberately does NOT raycast against the mesh: its vertex buffer is
      rewritten every frame, so face intersection and the cached bounding volume
      are the wrong tools and miss often. Instead intersect the flat plane the
      surface lives in, taken live from the mesh's own world matrix, then convert
      the hit into the mesh's local space. That always resolves, and it keeps
      working while the surface slowly rotates.
    */
    const ray = new Raycaster();
    const ndc = new Vector2();
    const plane = new Plane();
    const normal = new Vector3();
    const point = new Vector3();
    let painting = false;
    let pending = false; // a splash arrived that has not been drawn yet
    let lastTouch = performance.now();

    const hit = (e) => {
      const r = host.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      ray.setFromCamera(ndc, camera);

      mesh.updateMatrixWorld();
      normal.set(0, 0, 1).applyQuaternion(mesh.quaternion).normalize();
      plane.setFromNormalAndCoplanarPoint(normal, mesh.position);
      if (!ray.ray.intersectPlane(plane, point)) return null;

      mesh.worldToLocal(point); // local x,y span [-SIZE/2, SIZE/2]
      const u01 = point.x / SIZE + 0.5;
      const v01 = point.y / SIZE + 0.5;
      if (u01 < 0 || u01 > 1 || v01 < 0 || v01 > 1) return null;
      return {
        x: Math.round(u01 * (NX - 1)),
        y: Math.round((1 - v01) * (NY - 1)),
      };
    };

    const onDown = (e) => {
      painting = true;
      host.setPointerCapture?.(e.pointerId);
      const p = hit(e);
      if (p) {
        splash(p.x, p.y, 0.36);
        pending = true; // so a frozen surface still shows the splash
        lastTouch = performance.now();
        setTouched(true);
      }
    };
    /*
      Pointer events arrive far faster than the surface needs, and a fast drag
      used to stack dozens of splashes into one enormous wave. Deposit a small
      amount at most every 45ms, and only once the pointer has actually moved
      to a different part of the grid.
    */
    let lastPaint = 0;
    let lastCell = { x: -99, y: -99 };
    const onMove = (e) => {
      if (!painting) return;
      const p = hit(e);
      if (!p) return;
      const now = performance.now();
      const far = Math.abs(p.x - lastCell.x) + Math.abs(p.y - lastCell.y) >= 2;
      if (now - lastPaint < 33 || !far) return;
      lastPaint = now;
      lastCell = p;
      splash(p.x, p.y, 0.128, 3.0);
      pending = true;
      lastTouch = now;
    };
    const onUp = () => {
      painting = false;
    };

    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(host);

    const step = () => {
      for (let y = 1; y < NY - 1; y++) {
        const row = y * NX;
        for (let x = 1; x < NX - 1; x++) {
          const i = row + x;
          const lap = u[i - 1] + u[i + 1] + u[i - NX] + u[i + NX] - 4 * u[i];
          uNext[i] = (2 * u[i] - uPrev[i] + C * lap) * DAMP;
        }
      }
      // fixed edges: waves bounce
      const t = uPrev;
      uPrev = u;
      u = uNext;
      uNext = t;
    };

    const push = () => {
      const arr = pos.array;
      for (let i = 0; i < NX * NY; i++) arr[i * 3 + 2] = u[i];
      pos.needsUpdate = true;
    };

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
        u.fill(0);
        uPrev.fill(0);
        splash(NX >> 1, NY >> 1, 0.3, 4.2);
        dirty = true;
      }
      if (cmd.current.drop) {
        cmd.current.drop = false;
        splash(
          8 + Math.floor(Math.random() * (NX - 16)),
          8 + Math.floor(Math.random() * (NY - 16)),
          0.42,
          4.2,
        );
        lastTouch = now;
        dirty = true;
      }

      if (cmd.current.running) {
        acc += dt;
        let n = 0;
        while (acc >= 1 / HZ && n < MAX_CATCHUP) {
          step();
          acc -= 1 / HZ;
          n++;
        }
        if (acc > MAX_CATCHUP / HZ) acc = 0; // came back from a long pause
        if (n > 0) dirty = true;
        // never let it go completely flat and boring
        if (!reducedRef.current && now - lastTouch > 5200) {
          splash(
            10 + Math.floor(Math.random() * (NX - 20)),
            10 + Math.floor(Math.random() * (NY - 20)),
            0.3,
            4,
          );
          lastTouch = now;
        }
      } else {
        acc = 0;
      }

      // push even when frozen, so Drop and Reset are visible while paused
      if (dirty) push();

      if (!reduced) mesh.rotation.z += dt * 0.042;
      renderer.render(scene, camera);
    };

    push();
    renderer.render(scene, camera);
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
      geo.dispose();
      mat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host)
        host.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div className="demo demo-wide">
      <div className="surface" ref={hostRef} />

      <div className="controls">
        <p className="lab-eq" translate="no">
          ∂²u/∂t² = c²∇²u
          <span>
            {" "}
            · C = {C} · grid {NX}×{NY} · {HZ} steps/s
          </span>
        </p>
        <button
          type="button"
          className="ghost"
          onClick={() => (cmd.current.drop = true)}
        >
          Drop a stone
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
          ? "Every ripple you just made was computed here, 170 solver steps a second, by the same kind of explicit finite-difference scheme my thesis used for ion transport. Nothing is pre-rendered."
          : "Drag across the surface to leave a wake. Waves reflect off the edges because the boundary is pinned, and the scheme is only stable while C stays under 0.5."}
      </p>
    </div>
  );
}
