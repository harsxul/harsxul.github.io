import { useEffect, useRef } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
} from "three";

/*
  One point cloud, three configurations, morphing between them:

    0  crystal lattice   → physics
    1  discretised grid  → computation
    2  embedding cloud   → AI

  Same particles throughout, so the transition reads as the same matter being
  re-described rather than three separate graphics.
*/

const N = 4096;

const PALETTE = [
  [new Color("#3fa9f5"), new Color("#a8dcff")], // physics, cool blue
  [new Color("#8b93ff"), new Color("#cdc4ff")], // computation, violet
  [new Color("#ffb45c"), new Color("#ffe3b0")], // AI, warm
];

function lattice() {
  const a = new Float32Array(N * 3);
  const side = 16; // 16³ = 4096
  const gap = 3.6 / (side - 1);
  let i = 0;
  for (let x = 0; x < side; x++)
    for (let y = 0; y < side; y++)
      for (let z = 0; z < side; z++) {
        a[i++] = (x - (side - 1) / 2) * gap;
        a[i++] = (y - (side - 1) / 2) * gap;
        a[i++] = (z - (side - 1) / 2) * gap;
      }
  return a;
}

function grid() {
  const a = new Float32Array(N * 3);
  const side = 64; // 64² = 4096
  const gap = 5.4 / (side - 1);
  let i = 0;
  for (let x = 0; x < side; x++)
    for (let z = 0; z < side; z++) {
      const px = (x - (side - 1) / 2) * gap;
      const pz = (z - (side - 1) / 2) * gap;
      a[i++] = px;
      a[i++] = 0.55 * Math.sin(px * 1.05) * Math.cos(pz * 0.95);
      a[i++] = pz;
    }
  return a;
}

function cloud() {
  // two overlapping gaussian clusters plus a swirl: the shape a learned
  // embedding tends to take when you project it down
  const a = new Float32Array(N * 3);
  const gauss = () => {
    let u = 0;
    let v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  for (let i = 0; i < N; i++) {
    const arm = i % 2 === 0;
    const t = Math.random() * Math.PI * 2;
    const r = 0.5 + Math.abs(gauss()) * 0.75;
    const twist = arm ? 1 : -1;
    a[i * 3] = Math.cos(t + r * twist * 1.4) * r * 1.55 + gauss() * 0.16;
    a[i * 3 + 1] = gauss() * 0.62 + (arm ? 0.42 : -0.42);
    a[i * 3 + 2] = Math.sin(t + r * twist * 1.4) * r * 1.55 + gauss() * 0.16;
  }
  return a;
}

const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);

/* seconds spent on one configuration before it starts morphing to the next */
const DWELL = 7;
/* how much a pixel of scrolling pushes the morph along */
const SCROLL_K = 0.0011;

export default function ThreeHero({ request, onStage }) {
  const hostRef = useRef(null);
  const reqRef = useRef(request);
  reqRef.current = request;
  const cbRef = useRef(onStage);
  cbRef.current = onStage;

  useEffect(() => {
    const host = hostRef.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const sets = [lattice(), grid(), cloud()];

    const renderer = new WebGLRenderer({ antialias: false, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.appendChild(renderer.domElement);

    const scene = new Scene();
    const camera = new PerspectiveCamera(46, 1, 0.1, 100);
    camera.position.set(0, 0.7, 7.4);

    const rand = new Float32Array(N);
    for (let i = 0; i < N; i++) rand[i] = Math.random();

    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(sets[0].slice(), 3));
    geo.setAttribute("aRand", new BufferAttribute(rand, 1));

    const mat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        uSize: { value: 46 },
        uDpr: { value: renderer.getPixelRatio() },
        uTime: { value: 0 },
        uC1: { value: PALETTE[0][0].clone() },
        uC2: { value: PALETTE[0][1].clone() },
        uOpacity: { value: 0.9 },
      },
      vertexShader: `
        attribute float aRand;
        uniform float uSize; uniform float uDpr; uniform float uTime;
        varying float vR;
        void main() {
          vec3 p = position;
          p += 0.035 * vec3(
            sin(uTime * 0.7 + aRand * 21.0),
            cos(uTime * 0.6 + aRand * 17.0),
            sin(uTime * 0.5 + aRand * 13.0)
          );
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uSize * uDpr * (0.45 + aRand * 0.85) / max(0.001, -mv.z);
          vR = aRand;
        }
      `,
      fragmentShader: `
        uniform vec3 uC1; uniform vec3 uC2; uniform float uOpacity;
        varying float vR;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.06, d);
          if (a <= 0.001) discard;
          gl_FragColor = vec4(mix(uC1, uC2, vR), a * uOpacity);
        }
      `,
    });

    const points = new Points(geo, mat);
    scene.add(points);

    const resize = () => {
      const r = host.getBoundingClientRect();
      const w = Math.max(1, r.width);
      const h = Math.max(1, r.height);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // pull back a little on narrow screens so the cloud still fits
      camera.position.z = w < 640 ? 9.2 : 7.4;
      camera.updateProjectionMatrix();
    };
    resize();

    /*
      One continuous phase instead of a discrete stage, so the cloud is never
      parked in a single configuration:

        phase = drift(time) + scroll position + whatever a click jumped it to

      floor(phase) picks the pair being blended, and the fractional part holds
      the current shape for a while before easing into the next one.
    */
    const pos = geo.getAttribute("position");
    let base = 0; // advanced by time, and re-anchored when a tagline is clicked
    let seenReq = request ? request.n : 0;
    let reported = -1;

    const scrollTerm = () => window.scrollY * SCROLL_K;
    const phaseNow = () => base + scrollTerm();

    /*
      Everything that turns a phase into geometry lives here, so it can be
      driven by the frame loop, by a click, or by a scroll event. Under reduced
      motion there is no loop at all and the last two are the only drivers.
    */
    let lastI = -1;
    let lastK = -1;
    const applyPhase = () => {
      const phase = phaseNow();
      const i = Math.floor(phase);
      const local = phase - i;
      const k = smooth(clamp01((local - 0.5) / 0.5));

      const ci = ((i % sets.length) + sets.length) % sets.length;
      const cj = (((i + 1) % sets.length) + sets.length) % sets.length;

      // skip the upload when nothing actually moved (the whole first half of
      // every stage sits at k === 0)
      if (ci !== lastI || k !== lastK) {
        const A = sets[ci];
        const B = sets[cj];
        const arr = pos.array;
        for (let n = 0; n < N * 3; n++) arr[n] = A[n] + (B[n] - A[n]) * k;
        pos.needsUpdate = true;
        mat.uniforms.uC1.value.lerpColors(PALETTE[ci][0], PALETTE[cj][0], k);
        mat.uniforms.uC2.value.lerpColors(PALETTE[ci][1], PALETTE[cj][1], k);
        lastI = ci;
        lastK = k;
      }

      const nearest = ((Math.round(phase) % sets.length) + sets.length) % sets.length;
      if (nearest !== reported) {
        reported = nearest;
        cbRef.current?.(nearest);
      }
    };

    /* a click on a tagline word re-anchors the phase to that configuration */
    const takeRequest = () => {
      const req = reqRef.current;
      if (!req || req.n === seenReq) return false;
      seenReq = req.n;
      const p = phaseNow();
      const cycles = Math.round((p - req.i) / sets.length);
      base = req.i + cycles * sets.length - scrollTerm();
      return true;
    };

    /* pointer parallax */
    const target = { x: 0, y: 0 };
    const eased = { x: 0, y: 0 };
    const onMove = (e) => {
      const r = host.getBoundingClientRect();
      target.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
      target.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
    };
    const onLeave = () => {
      target.x = 0;
      target.y = 0;
    };

    let visible = true;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    io.observe(host);

    let raf = 0;
    let last = performance.now();
    let clock = 0;

    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible) return;
      clock += dt;

      if (!takeRequest() && !reduced) base += dt / DWELL;
      applyPhase();

      mat.uniforms.uTime.value = clock;

      eased.x += (target.x - eased.x) * 0.045;
      eased.y += (target.y - eased.y) * 0.045;
      if (!reduced) points.rotation.y += dt * 0.075;
      points.rotation.x = eased.y * 0.28;
      points.rotation.z = -eased.x * 0.06;
      points.position.x = eased.x * 0.35;

      renderer.render(scene, camera);
    };

    /* reduced motion: no drift, but clicks and scrolling still move it */
    const nudge = () => {
      takeRequest();
      applyPhase();
      renderer.render(scene, camera);
    };
    const onScroll = () => {
      if (reduced) nudge();
    };
    let poll = 0;
    if (reduced) poll = setInterval(nudge, 250);

    applyPhase();
    if (reduced) {
      renderer.render(scene, camera);
    } else {
      raf = requestAnimationFrame(frame);
    }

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
    window.addEventListener("scroll", onScroll, { passive: true });
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);

    return () => {
      cancelAnimationFrame(raf);
      if (poll) clearInterval(poll);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", onScroll);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      geo.dispose();
      mat.dispose();
      renderer.dispose();
      host.removeChild(renderer.domElement);
    };
  }, []);

  return <div className="webgl" ref={hostRef} aria-hidden="true" />;
}
