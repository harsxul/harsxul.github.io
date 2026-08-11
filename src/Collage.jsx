import { useEffect, useRef, useState } from "react";
import { photos } from "./data";
import PhotoField from "./PhotoField";
import PhotoSpace from "./lab/PhotoSpace";

/*
  The collage. A CSS grid where a few shots take double width or height, so it
  reads as a wall of pictures rather than a tidy row of thumbnails.

  Photos sit in greyscale until hovered or focused, which keeps the page calm
  until you actually look at it. Clicking one opens it as a particle field you
  can push around with the cursor, next to the story behind it.
*/

export default function Collage() {
  const [open, setOpen] = useState(null);
  const closeRef = useRef(null);
  const lastFocus = useRef(null);
  /* the rectangle of the tile that was clicked, for the expand animation */
  const fromRect = useRef(null);
  const flyRef = useRef(null);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    if (open === null) return;
    lastFocus.current = document.activeElement;
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") setOpen((n) => (n + 1) % photos.length);
      if (e.key === "ArrowLeft") setOpen((n) => (n - 1 + photos.length) % photos.length);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      lastFocus.current?.focus?.();
    };
  }, [open]);

  const shot = open === null ? null : photos[open];

  /*
    A shared-element transition, done by hand: the tile you clicked flies from
    its place in the grid to where the big picture will be, and only then does
    the particle field take over. Measuring first and animating a transform
    (rather than animating width and height) keeps it on the compositor.
  */
  useEffect(() => {
    if (open === null) {
      setSettled(false);
      return;
    }
    const fly = flyRef.current;
    const from = fromRect.current;
    if (!fly || !from) {
      setSettled(true);
      return;
    }
    const to = fly.getBoundingClientRect();
    if (!to.width || !to.height) {
      setSettled(true);
      return;
    }
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    const sx = from.width / to.width;
    const sy = from.height / to.height;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setSettled(true);
      return;
    }

    const anim = fly.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 1 },
        { transform: "translate(0, 0) scale(1, 1)", opacity: 1 },
      ],
      { duration: 420, easing: "cubic-bezier(0.22, 0.75, 0.2, 1)", fill: "both" },
    );
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      setSettled(true);
    };
    anim.addEventListener("finish", finish);
    // never leave the particle field unrevealed if the animation is interrupted
    const safety = setTimeout(finish, 700);
    return () => {
      clearTimeout(safety);
      anim.cancel();
    };
  }, [open]);

  /* both the 3D arrangement and the flat wall open the same lightbox, and both
     hand over the rectangle the picture is currently occupying so it can fly */
  const openFrom = (i, rect) => {
    fromRect.current = rect;
    setOpen(i);
  };

  return (
    <>
      <PhotoSpace onPick={openFrom} />

      <div className="collage">
        {photos.map((ph, i) => (
          <button
            type="button"
            key={ph.slug}
            className={`shot ${ph.span}`}
            onClick={(e) => {
              fromRect.current = e.currentTarget.getBoundingClientRect();
              setOpen(i);
            }}
            aria-label={`${ph.title}. Open the story.`}
          >
            <img
              src={`/photos/${ph.slug}.jpg`}
              alt={ph.alt}
              loading="lazy"
              decoding="async"
              style={{ objectPosition: ph.focus }}
            />
            <span className="shot-cap">
              <b>{ph.title}</b>
            </span>
          </button>
        ))}
      </div>

      {shot && (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={shot.title}
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(null);
          }}
        >
          <div className="lb-inner">
            <div className="lb-stage">
              <img
                className={`lb-fly ${settled ? "gone" : ""}`}
                ref={flyRef}
                src={`/photos/${shot.slug}.jpg`}
                alt=""
                aria-hidden="true"
                style={{ objectPosition: shot.focus }}
              />
              {settled && <PhotoField slug={shot.slug} alt={shot.alt} />}
            </div>
            <div className="lb-text">
              <p className="kicker" translate="no">
                {open + 1} / {photos.length}
              </p>
              <h3>{shot.title}</h3>
              <p>{shot.story}</p>
              <p className="lb-hint">Drag across the picture.</p>
              <div className="lb-acts">
                <button
                  type="button"
                  className="ghost"
                  onClick={() =>
                    setOpen((n) => (n - 1 + photos.length) % photos.length)
                  }
                >
                  ← Previous
                </button>
                <button
                  type="button"
                  className="ghost"
                  onClick={() => setOpen((n) => (n + 1) % photos.length)}
                >
                  Next →
                </button>
                <button
                  type="button"
                  className="ghost"
                  ref={closeRef}
                  onClick={() => setOpen(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
