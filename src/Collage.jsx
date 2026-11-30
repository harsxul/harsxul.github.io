import { useEffect, useRef, useState } from "react";
import { photos } from "./data";
import PhotoField from "./PhotoField";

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
  /* the particle picture has been built and is on its way in */
  const [ready, setReady] = useState(false);

  /*
    Focus, the keys and the scroll lock belong to the viewer being open, not to
    which picture is showing. Tying them to the picture re-ran all of it on
    every step, which threw keyboard focus onto Close: Tab to Next, press Enter
    twice, and the second press shut the viewer.
  */
  const isOpen = open !== null;
  useEffect(() => {
    if (!isOpen) return;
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
  }, [isOpen]);

  const shot = open === null ? null : photos[open];

  /*
    A shared-element transition, done by hand: the tile you clicked flies from
    its place in the grid to where the big picture will be, and only then does
    the particle field take over. Measuring first and animating a transform
    (rather than animating width and height) keeps it on the compositor.

    One flight per opening. The starting rectangle is used up here, so stepping
    to the next picture morphs the particles in place instead of replaying the
    flight from the tile that was clicked first.
  */
  useEffect(() => {
    if (open === null) {
      setSettled(false);
      setReady(false);
      return;
    }
    const fly = flyRef.current;
    const from = fromRect.current;
    fromRect.current = null;
    const to = fly?.getBoundingClientRect();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fly || !from || !to.width || !to.height || reduced) {
      setSettled(true);
      return;
    }
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);

    // transform only, and no fill: the picture's resting state is the end of
    // the flight, so once it lands the stylesheet is free to fade it out
    const anim = fly.animate(
      [
        {
          transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width}, ${
            from.height / to.height
          })`,
        },
        { transform: "none" },
      ],
      { duration: 420, easing: "cubic-bezier(0.22, 0.75, 0.2, 1)" },
    );
    const finish = () => setSettled(true);
    anim.addEventListener("finish", finish);
    // never leave the particle field unrevealed if the animation is interrupted
    const safety = setTimeout(finish, 700);
    return () => {
      clearTimeout(safety);
      anim.cancel();
    };
  }, [open]);

  return (
    <>
      {/* the particle library is a large separate download, so start fetching it
          the moment someone reaches for the wall rather than after they click */}
      <div className="collage" onPointerEnter={() => import("p5")}>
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
            <div className={`lb-stage ${ready ? "ready" : ""}`}>
              <img
                className={`lb-fly ${ready ? "gone" : ""}`}
                ref={flyRef}
                src={`/photos/${shot.slug}.jpg`}
                alt=""
                aria-hidden="true"
                style={{ objectPosition: shot.focus }}
              />
              {settled && (
                <PhotoField
                  slug={shot.slug}
                  alt={shot.alt}
                  onReady={() => setReady(true)}
                />
              )}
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
