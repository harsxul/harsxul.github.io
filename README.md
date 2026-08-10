# Personal site

React + Vite. Four interactive three.js scenes and a particle renderer for the
photographs. No CSS framework, no component library: one stylesheet and plain
React.

```bash
npm install
npm run dev      # local dev server
npm run build    # static output in dist/
```

## Editing content

Everything worth changing lives in **`src/data.js`** and nowhere else: the intro
text, the cities on the globe, the projects, the papers, the interests, the photo
captions, the skills. Components read from it and never hard-code copy.

To add a photo, drop `slug.jpg` (max ~1000px) and `slug-sm.jpg` (max ~560px) into
`public/photos/`, then add an entry to `photos` with `alt`, a `focus` (the CSS
`object-position` used for the square crop) and the story.

## Structure

| Section | File | What it does |
|---|---|---|
| Hero | `src/ThreeHero.jsx` | A 4096-point cloud morphing between a crystal lattice, a discretised grid and an embedding-shaped cloud. Driven by a continuous phase, `time drift + scrollY × k`, so it never sits still; the tagline words re-anchor it. |
| On The Map | `src/lab/Journey.jsx` | Draggable dotted globe. Each city is joined by a great-circle arc to wherever I was based at the time, so the map is one connected route. Bow height scales with arc length. |
| Drag The Water | `src/lab/WaveField.jsx` | The 2D wave equation on a 96×96 grid, `u_next = 2u − u_prev + C∇²u`, displacing a plane every frame. Drag across it to leave a wake. |
| Build A Person | `src/lab/Embedding.jsx` | 1400 synthetic people in 3D. Five ready-made profiles, eight sliders and four flags describe someone, a small encoder places them, lines join their ten nearest neighbours, and the four clusters are labelled in the scene. |
| Pull The Graph Apart | `src/lab/Graph.jsx` | A 35-node force-directed graph (fund, four companies, people, calls, facts, with attendance edges that make it a graph rather than a tree). The fund and companies carry permanent labels; smaller nodes label on hover: springs along edges, inverse-square repulsion between every pair, damping. Drag a node and its evidence follows. Spring rest lengths and the centring force are tuned so it fills the frame rather than balling up. |
| Photos | `src/Collage.jsx`, `src/PhotoField.jsx` | A wall of photographs; opening one rebuilds it from ~7k particles that scatter from the cursor. Moving between photos retargets the same particles instead of reloading. |

## Things that are easy to get wrong here

**Solver rate must be wall-clock, not per-frame.** Both simulations use a time
accumulator with a fixed step (170/s for the wave, 120/s for the graph) and capped
catch-up. Visible wave speed is `sqrt(C) × HZ` cells per second, so C and HZ both
change how fast it looks; the pair in use gives 68 cells/s, which reads as water. Running N steps per animation frame makes everything run twice as fast
on a 120Hz display. The wave's `DAMP` is tuned to its step rate, so changing one
means retuning the other.

**Pointer input needs rate-limiting, not just mapping.** Pointer events arrive far
faster than the surface needs, and one splash per event stacks a fast drag into a
single enormous wave. Deposits are capped to one every 34ms and only when the
pointer has moved at least two grid cells. Measured peak height after a one-second
drag, all measured the same way: 0.679 unthrottled at the original amplitude
(violent), 0.075 at 45ms/0.075 (dead), 0.172 as it stands.

**Never raycast the wave mesh.** Its vertex buffer is rewritten every frame, so
face intersection and the cached bounding volume are unreliable. The pointer ray
is intersected with the flat plane taken from the mesh's live world matrix, then
converted into mesh-local space.

**Every scene needs a ResizeObserver, not just `window.resize`.** The host element
changes size without the window doing so: a CSS change, a font landing, a lazily
mounted section. A stale renderer size and camera aspect break every
screen-to-scene calculation, and it shows up first as pointer input landing in the
wrong place.

**Scenes mount lazily.** Each owns a WebGL context and browsers cap how many may
exist, so `Lazy` in `App.jsx` mounts a scene once it comes within ~1.6 screens and
keeps it thereafter, with a scroll fallback if the observer never fires. Scenes
also pause when scrolled out of view.

**Camera framing is arithmetic, not taste.** Visible half-height is
`z · tan(fov/2)`, half-width is that times the panel aspect. For the embedding
cloud, |y| reaches ~2.0 at the 98th percentile, which is why the camera sits at
4.7 and no closer.

**Node count is a readability decision, not a capacity one.** It ran at 75 nodes
and read as clutter. At 35 (four companies, two calls each) the median
nearest-neighbour distance rises from 1.39 to 1.47 and every node is legible, so
the nodes could also be enlarged. Cutting companies from `COMPANIES` is the only
change needed; the labels and the written-out list derive from it.

**A round layout in the wrong-shaped panel wastes the panel.** The graph settles
isotropically (x95 3.38, y95 5.62 — actually taller than wide). Anisotropic
centring forces do not fix this: the springs win, and the best they reach is 0.82
wide-to-tall. So the physics stays isotropic and the *rendered* positions are
stretched by `SX/SY/SZ` on the way to the screen to match whatever the panel's
aspect happens to be. The scene now sits in the left column of a 1.5fr/1fr grid,
so the panel is 1.23 wide and the stretch is 1.3/0.65 giving a 1.20 ratio: 75% of
the height and 73% of the width at camera 11.5. Dragging divides by the same
factors so the pointer still lands correctly, and the camera sways instead of
orbiting, because a full orbit would turn the flattened layout edge-on.

**Change the panel shape and the stretch has to be re-derived.** `SX/SY` and the
camera distance are a function of the canvas aspect. Moving the legend and the
list into a side column narrowed the canvas from 2.12 to 1.23, which meant
dropping `SX` from 2.0 to 1.3.

**A missing node type takes the whole page down.** `TYPES[n.type]` is read for
every node; an unlisted type means reading `.size` of `undefined`, React unmounts
the tree, and the page renders blank. It falls back to a known type now, but the
lesson is that this component has no error boundary above it.

## Sharing and SEO

`public/og.jpg` is a 1200x630 card (name, the arrow chain, the portrait, the URL)
referenced by `og:image` and `twitter:image` with absolute URLs, because relative
ones are ignored by most crawlers. Without it a shared link renders as bare text,
which matters for a site that goes on a CV. The head also carries a canonical
URL, `theme-color`, and a JSON-LD `Person` block.

Regenerating the card is a standalone Pillow script; if the name, tagline or URL
changes, the image has to be rebuilt to match.

## Publishing

Hosted on GitHub Pages. `.github/workflows/deploy.yml` builds on every push to
`main` and publishes `dist/`, so editing `src/data.js` in GitHub's web editor and
committing is enough to update the live site.

The repository is named `harsxul.github.io`, which matters: it serves from the
domain root, so Vite's `base` stays `/`. A repo with any other name serves from
`/<repo>/` and would need `base: "/<repo>/"` set in `vite.config.js`, and that
would have to be undone again when moving to a custom domain.

To add a custom domain later: Settings → Pages → Custom domain, then point a
CNAME at `harsxul.github.io`. Certificates are issued automatically.

## Layout

Sections carry their own vertical rhythm: `padding-top: clamp(64px, 8vw, 120px)`
plus a hairline `border-top` on every section after the first. This is easy to
lose, because the shared `.hero, .section, .foot` rule sets `margin: 0 auto`,
which silently overrode an earlier `margin-top` and left every section butted
against the one above it.

`--wrap` is a fixed 1200px, centred. Multi-column grids use explicit column
counts with two folds rather than `auto-fit`, which is what previously produced a
three-plus-one wrap:

| grid | wide | ≤1000px | ≤620px |
|---|---|---|---|
| interests, skills | 4 | 2 | 1 |
| beyond | 3 | 2 | 1 |
| photo wall | 4 (200px rows) | 3 (175px) | 2 at ≤700px (150px) |

Photo tiles are **not** uniform squares. Each `span` in `data.js` is chosen so the
tile's aspect matches the photograph's own (1x1 ≈ 1.34, tall ≈ 0.65, wide ≈ 2.73),
because forcing everything square butchers the panoramic shots and a portrait in a
wide tile becomes a letterbox slot. `focus` sets the object-position so what
cropping remains keeps the subject.

## Accessibility

Semantic buttons and links, visible focus rings, a skip link, real `alt` text on
every photo, `translate="no"` on names and code tokens, `prefers-reduced-motion`
respected in all five scenes (idle motion off, simulations paused), and a text
listing of the graph structure for screen readers.
