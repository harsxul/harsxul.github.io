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

  return (
    <>
      <div className="collage">
        {photos.map((ph, i) => (
          <button
            type="button"
            key={ph.slug}
            className={`shot ${ph.span}`}
            onClick={() => setOpen(i)}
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
            <PhotoField slug={shot.slug} alt={shot.alt} />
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
