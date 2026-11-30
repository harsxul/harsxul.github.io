import { useEffect, useRef } from "react";

/*
  One photograph, rebuilt out of a few thousand particles that scatter away from
  the cursor and spring back to their pixel.

  This lives inside the collage: open any picture and you get the interactive
  version of it. Changing `slug` keeps every particle where it is and retargets
  it at the new photo's pixels, so moving to the next picture makes the current
  one come apart into it.

  p5 is imported dynamically, so nothing about it loads until a photo is opened.
*/

const GX = 108; // particles across; ~7k total for a landscape shot

export default function PhotoField({ slug, alt, onReady }) {
  const hostRef = useRef(null);
  const api = useRef({});
  const slugRef = useRef(slug);
  slugRef.current = slug;
  const readyRef = useRef(onReady);
  readyRef.current = onReady;

  useEffect(() => {
    const host = hostRef.current;
    let inst = null;
    let killed = false;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    (async () => {
      const p5 = (await import("p5")).default;
      if (killed) return;

      const sketch = (p) => {
        const cache = {};
        let parts = [];
        let W = 0;
        let H = 0;
        const mouse = { x: -1e4, y: -1e4, on: false };

        const fit = (img) => {
          const k = Math.min(W / img.width, H / img.height) * 0.97;
          const w = img.width * k;
          const h = img.height * k;
          return { x: (W - w) / 2, y: (H - h) / 2, w, h };
        };

        const build = (img) => {
          img.loadPixels();
          const box = fit(img);
          const gx = GX;
          const gy = Math.max(8, Math.round((gx * box.h) / box.w));
          const cell = box.w / gx;
          const next = [];
          for (let j = 0; j < gy; j++) {
            for (let i = 0; i < gx; i++) {
              const sx = Math.min(
                img.width - 1,
                Math.floor(((i + 0.5) / gx) * img.width),
              );
              const sy = Math.min(
                img.height - 1,
                Math.floor(((j + 0.5) / gy) * img.height),
              );
              const o = 4 * (sy * img.width + sx);
              const hx = box.x + (i + 0.5) * cell;
              const hy = box.y + (j + 0.5) * cell;
              const old = parts[next.length];
              next.push({
                hx,
                hy,
                x: old ? old.x : hx,
                y: old ? old.y : hy,
                vx: old ? old.vx : 0,
                vy: old ? old.vy : 0,
                a: 0, // every picture fades in: over the landed photo, or over the last one
                c: `rgb(${img.pixels[o]},${img.pixels[o + 1]},${img.pixels[o + 2]})`,
                s: cell + 0.8,
              });
            }
          }
          parts = next;
          // the library and the image can take seconds on a slow connection;
          // the viewer keeps the real photo up until this says there is a picture
          readyRef.current?.();
        };

        let wanted = null;
        const load = (which) => {
          wanted = which;
          if (cache[which]) return build(cache[which]);
          p.loadImage(`/photos/${which}-sm.jpg`, (im) => {
            cache[which] = im;
            // images can arrive out of order when stepping through quickly; a
            // late one must not replace the picture that was asked for since
            if (which === wanted) build(im);
          });
        };

        p.setup = () => {
          const r = host.getBoundingClientRect();
          W = Math.max(160, r.width);
          H = Math.max(160, r.height);
          p.createCanvas(W, H);
          p.pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
          p.noStroke();
          p.frameRate(60); // one physics step per draw, so hold the draw rate
          load(slugRef.current);
        };

        /*
          One step of the physics per draw. p5 holds draw at 60 a second on any
          faster screen, so the picture moves at the same speed on a 60Hz laptop
          and a 120Hz one without a separate clock. (A fixed-step accumulator at
          the same 60Hz beats against the draw rate: some frames get no step and
          the next gets two, which shows as a stutter.)
        */
        const advance = () => {
          for (let i = 0; i < parts.length; i++) {
            const q = parts[i];
            if (!reduced) {
              if (mouse.on) {
                const dx = q.x - mouse.x;
                const dy = q.y - mouse.y;
                const d2 = dx * dx + dy * dy;
                const R = 115;
                if (d2 < R * R) {
                  const d = Math.sqrt(d2) || 0.001;
                  const f = (1 - d / R) * 6;
                  q.vx += (dx / d) * f;
                  q.vy += (dy / d) * f;
                }
              }
              q.vx += (q.hx - q.x) * 0.05;
              q.vy += (q.hy - q.y) * 0.05;
              q.vx *= 0.88;
              q.vy *= 0.88;
              q.x += q.vx;
              q.y += q.vy;
            } else {
              q.x = q.hx;
              q.y = q.hy;
            }
            if (q.a < 1) q.a = Math.min(1, q.a + 0.06);
          }
        };

        /*
          The squares are painted straight onto the canvas context. Going
          through p5's fill() and rect() for each of ten thousand particles
          builds a colour object per call and took about 100ms a frame, which
          held the whole page at ten frames a second while a photo was open.
        */
        p.draw = () => {
          advance();
          p.clear();
          const ctx = p.drawingContext;
          let alpha = 1;
          for (let i = 0; i < parts.length; i++) {
            const q = parts[i];
            if (q.a !== alpha) {
              alpha = q.a;
              ctx.globalAlpha = alpha;
            }
            ctx.fillStyle = q.c;
            ctx.fillRect(q.x, q.y, q.s, q.s);
          }
          ctx.globalAlpha = 1;
        };

        p.windowResized = () => {
          const r = host.getBoundingClientRect();
          W = Math.max(160, r.width);
          H = Math.max(160, r.height);
          p.resizeCanvas(W, H);
          parts = [];
          load(slugRef.current);
        };

        const track = (e) => {
          const r = host.getBoundingClientRect();
          mouse.x = e.clientX - r.left;
          mouse.y = e.clientY - r.top;
          mouse.on = true;
        };
        const leave = () => {
          mouse.on = false;
        };
        host.addEventListener("pointermove", track);
        host.addEventListener("pointerleave", leave);
        host.addEventListener("pointercancel", leave);

        api.current.show = (which) => load(which);
        api.current.detach = () => {
          host.removeEventListener("pointermove", track);
          host.removeEventListener("pointerleave", leave);
          host.removeEventListener("pointercancel", leave);
        };
      };

      inst = new p5(sketch, host);
    })();

    return () => {
      killed = true;
      api.current.detach?.();
      api.current = {};
      inst?.remove();
    };
  }, []);

  /* a new photo retargets the existing particles rather than remounting */
  useEffect(() => {
    api.current.show?.(slug);
  }, [slug]);

  return (
    <div
      className="field"
      ref={hostRef}
      role="img"
      aria-label={`${alt}. Rebuilt out of particles that scatter from your cursor.`}
    />
  );
}
