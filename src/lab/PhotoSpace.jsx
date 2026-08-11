import { useEffect, useRef, useState } from "react";
import {
  BufferAttribute,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  Scene,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { photos } from "../data";
import { atlasCols, atlasRows, axisMeaning, photoMap } from "../photoMap";

/*
  The gallery, arranged by a measurement rather than by me.

  Every photograph was reduced to eight numbers taken straight off its pixels:
  mean brightness, contrast, colour strength, warmth, edge detail, and how much
  of the frame reads as sky, foliage or skin. Standardise those, run PCA, keep
  three components, and each picture has a position. That is the second layout
  here. Press the other chip and the wall falls back into a plain grid.

  Three components carry 71% of the variance across the 23 shots, and each axis
  turned out to track one thing hardest, so the axes are labelled with what they
  actually correlate with rather than with something invented. Photographs that
  land near each other genuinely look alike to the measurement, which is the
  entire pitch of representation learning, run on my own album instead of on
  patient records.

  Same generated file feeds the labels and the coordinates, so the legend can
  never drift away from the layout.
*/

const GAP = 1.16;
const GRID_COLS = 6;
/* one scale for x and y, so the de-overlap done in the projection survives */
const SPREAD = 2.7;
const DEPTH = 1.8;
const FOV = 45;

/* the generated file names each axis after the raw feature it tracks; these are
   the same things said in words a reader would use */
const WORDS = {
  light: "brightness",
  contrast: "contrast",
  colour: "colour strength",
  warmth: "warmth",
  detail: "fine detail",
  sky: "open sky",
  green: "foliage",
  skin: "people in frame",
};

const EASE = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const lerp = (a, b, t) => a + (b - a) * t;

/* a stable pseudo-random per index, so the scatter is the same every visit */
const rnd = (i, salt) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x) - 0.5;
};

export default function PhotoSpace({ onPick }) {
  const hostRef = useRef(null);
  const capRef = useRef(null);
  const [mode, setMode] = useState("space");
  const [hover, setHover] = useState(-1);
  /* the scene costs a WebGL context and a 350 kB atlas, so it waits until the
     gallery is nearly on screen. The panel reserves its height either way */
  const [armed, setArmed] = useState(false);
  const modeRef = useRef(mode);
  const pickRef = useRef(onPick);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);
  useEffect(() => {
    pickRef.current = onPick;
  }, [onPick]);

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

    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, 1, 0.1, 100);
    const renderer = new WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.appendChild(renderer.domElement);

    const group = new Group();
    scene.add(group);

    const texture = new TextureLoader().load("/photo-atlas.jpg", () => render());
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();

    /* where each photograph sits in either arrangement */
    const rowsG = Math.ceil(photoMap.length / GRID_COLS);
    const tiles = photoMap.map((m, i) => {
      const r = Math.floor(i / GRID_COLS);
      const inRow = Math.min(GRID_COLS, photoMap.length - r * GRID_COLS);
      return {
        grid: {
          x: (i % GRID_COLS - (inRow - 1) / 2) * GAP,
          y: ((rowsG - 1) / 2 - r) * GAP,
          z: 0,
          s: 1,
        },
        space: {
          x: m.x * SPREAD,
          y: m.y * SPREAD,
          z: m.z * DEPTH,
          s: 0.82,
        },
        tilt: [rnd(i, 1) * 0.2, rnd(i, 2) * 0.24],
        lift: 0,
        glow: 0,
      };
    });

    const frame = new MeshBasicMaterial({ color: 0x1b2130 });
    const meshes = tiles.map((t, i) => {
      const g = new PlaneGeometry(1, 1);
      /* point this quad's corners at its own cell of the atlas */
      const { col, row } = photoMap[i];
      const u0 = col / atlasCols;
      const u1 = (col + 1) / atlasCols;
      const v1 = 1 - row / atlasRows;
      const v0 = 1 - (row + 1) / atlasRows;
      g.setAttribute(
        "uv",
        new BufferAttribute(new Float32Array([u0, v1, u1, v1, u0, v0, u1, v0]), 2),
      );
      const mat = new MeshBasicMaterial({ map: texture, toneMapped: false });
      const mesh = new Mesh(g, mat);
      // a slightly larger dark quad behind each one, so clustered photographs
      // still read as separate pictures instead of merging into one smear
      const back = new Mesh(new PlaneGeometry(1.075, 1.075), frame);
      back.position.z = -0.012;
      mesh.add(back);
      mesh.userData.i = i;
      group.add(mesh);
      return mesh;
    });

    const white = new Color(0xffffff);
    const dim = new Color(0x9ba1a8);

    /* camera distance that just contains whichever arrangement is showing */
    let aspect = 2;
    const distance = (needW, needH) =>
      Math.max(needH, needW / aspect) / (2 * Math.tan((FOV * Math.PI) / 360));
    const camZ = () => {
      const gz = distance(GRID_COLS * GAP + 0.9, rowsG * GAP + 0.9);
      const sz = distance(2 * SPREAD + 1.5, 2 * SPREAD + 1.5);
      return lerp(gz, sz, blend);
    };

    /* 0 = grid, 1 = the measured arrangement */
    let blend = mode === "space" ? 1 : 0;
    let target = blend;

    const place = () => {
      for (let i = 0; i < tiles.length; i++) {
        const t = tiles[i];
        /* stagger, so the wall comes apart in a wave rather than all at once */
        const d = i / tiles.length;
        const b = EASE(Math.min(1, Math.max(0, (blend - d * 0.32) / 0.68)));
        const m = meshes[i];
        m.position.set(
          lerp(t.grid.x, t.space.x, b),
          lerp(t.grid.y, t.space.y, b),
          lerp(t.grid.z, t.space.z, b) + t.lift,
        );
        const s = lerp(t.grid.s, t.space.s, b) * (1 + t.glow * 0.16);
        m.scale.setScalar(s);
        m.rotation.set(t.tilt[0] * b, t.tilt[1] * b, 0);
        m.material.color.copy(dim).lerp(white, 0.45 + t.glow * 0.55);
      }
      camera.position.z = camZ();
      camera.lookAt(0, 0, 0);
    };

    const render = () => {
      renderer.render(scene, camera);
    };

    const resize = () => {
      const r = host.getBoundingClientRect();
      if (!r.width || !r.height) return;
      aspect = r.width / r.height;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.setSize(r.width, r.height, false);
      place();
      render();
    };
    resize();
    const ro = new ResizeObserver(() => resize());
    ro.observe(host);

    /* hover and picking */
    const ray = new Raycaster();
    const ndc = new Vector2();
    let pointer = { x: 0, y: 0, inside: false };
    let held = -1;

    const hit = (e) => {
      const r = host.getBoundingClientRect();
      ndc.set(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        -((e.clientY - r.top) / r.height) * 2 + 1,
      );
      ray.setFromCamera(ndc, camera);
      const found = ray.intersectObjects(meshes, false);
      return found.length ? found[0].object.userData.i : -1;
    };

    /* the on-screen rectangle of one tile, so the lightbox can fly out of it */
    const rectOf = (i) => {
      const m = meshes[i];
      const r = host.getBoundingClientRect();
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (const [cx, cy] of [
        [-0.5, -0.5],
        [0.5, -0.5],
        [-0.5, 0.5],
        [0.5, 0.5],
      ]) {
        const v = m.localToWorld(new Vector3(cx, cy, 0));
        v.project(camera);
        const px = r.left + ((v.x + 1) / 2) * r.width;
        const py = r.top + ((1 - v.y) / 2) * r.height;
        x0 = Math.min(x0, px);
        y0 = Math.min(y0, py);
        x1 = Math.max(x1, px);
        y1 = Math.max(y1, py);
      }
      return { left: x0, top: y0, width: x1 - x0, height: y1 - y0 };
    };

    const onMove = (e) => {
      const r = host.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = ((e.clientY - r.top) / r.height) * 2 - 1;
      pointer.inside = true;
      const i = hit(e);
      if (i !== held) {
        held = i;
        setHover(i);
        host.style.cursor = i >= 0 ? "pointer" : "grab";
        if (reduced) {
          for (let k = 0; k < tiles.length; k++) tiles[k].glow = k === i ? 1 : 0;
          place();
          render();
        }
      }
    };
    const onLeave = () => {
      pointer.inside = false;
      held = -1;
      setHover(-1);
    };
    const onClick = (e) => {
      const i = hit(e);
      if (i >= 0) pickRef.current?.(i, rectOf(i));
    };

    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(host);

    let raf = 0;
    let last = performance.now();
    let sway = 0;
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible) return;

      /* ease toward whichever arrangement is selected */
      target = modeRef.current === "space" ? 1 : 0;
      if (Math.abs(blend - target) > 0.0005) {
        blend += (target - blend) * Math.min(1, dt * 3.4);
      } else {
        blend = target;
      }

      for (let i = 0; i < tiles.length; i++) {
        const on = i === held;
        tiles[i].glow += ((on ? 1 : 0) - tiles[i].glow) * Math.min(1, dt * 9);
        tiles[i].lift += ((on ? 0.42 : 0) - tiles[i].lift) * Math.min(1, dt * 9);
      }

      sway += dt;
      /* the scattered arrangement is three dimensional, so let it turn a little
         and follow the pointer. The grid is flat and stays square to the camera */
      const amp = blend;
      group.rotation.y =
        amp * (Math.sin(sway * 0.19) * 0.1 + (pointer.inside ? pointer.x * 0.16 : 0));
      group.rotation.x =
        amp * (Math.cos(sway * 0.15) * 0.05 - (pointer.inside ? pointer.y * 0.1 : 0));

      place();
      render();
    };

    place();
    render();
    if (!reduced) raf = requestAnimationFrame(tick);

    /* a handle for checking the scene from the console during development; the
       bundler strips this branch out of the production build */
    if (import.meta.env.DEV) {
      window.__pspace = {
        camera,
        meshes,
        tiles,
        group,
        hit,
        rectOf,
        render,
        place,
        get blend() {
          return blend;
        },
      };
    }

    host.style.cursor = "grab";
    window.addEventListener("resize", resize);
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);
    host.addEventListener("click", onClick);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("resize", resize);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("click", onClick);
      meshes.forEach((m) => {
        m.geometry.dispose();
        m.material.dispose();
        m.children.forEach((c) => c.geometry.dispose());
      });
      frame.dispose();
      texture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host)
        host.removeChild(renderer.domElement);
    };
  }, [armed]);

  const shown = hover >= 0 ? photos[hover] : null;
  const legend = axisMeaning
    .map((a, i) => `${["→", "↑", "depth"][i]} ${WORDS[a.feature] || a.feature}`)
    .join("  ·  ");

  return (
    <div className="demo demo-wide space-demo">
      <div
        className="pspace"
        ref={hostRef}
        role="img"
        aria-label="Twenty-three photographs floating in three dimensions, positioned by measurements taken from their pixels. Hover one to name it, click to open it."
      />

      <div className="controls">
        <div className="chips">
          <button
            type="button"
            className={`chip ${mode === "space" ? "on" : ""}`}
            aria-pressed={mode === "space"}
            onClick={() => setMode("space")}
          >
            Arranged by their pixels
          </button>
          <button
            type="button"
            className={`chip ${mode === "grid" ? "on" : ""}`}
            aria-pressed={mode === "grid"}
            onClick={() => setMode("grid")}
          >
            Plain grid
          </button>
        </div>
        <p className="lab-eq" translate="no" ref={capRef}>
          {mode === "space" ? legend : `${photoMap.length} photographs`}
        </p>
      </div>

      <p className="demo-note">
        {shown ? (
          <>
            <b>{shown.title}.</b> {shown.story.split(". ")[0]}. Click to open it.
          </>
        ) : (
          <>
            Nobody arranged this. Each photograph was reduced to eight numbers
            measured off its pixels, and PCA turned those into a position: three
            components carry {Math.round(
              axisMeaning.reduce((s, a) => s + a.var, 0) * 100,
            )}
            % of the variation across the {photoMap.length} shots. Left to right is{" "}
            {WORDS[axisMeaning[0].feature]}, bottom to top is{" "}
            {WORDS[axisMeaning[1].feature]}, depth is{" "}
            {WORDS[axisMeaning[2].feature]}, and those are the features each axis
            measurably tracks rather than captions I chose. Pictures that land
            together really do look alike to the measurement. Same idea as the
            patient work further up the page, pointed at my own album.
          </>
        )}
      </p>
    </div>
  );
}
