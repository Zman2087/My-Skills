---
name: motion-dev
description: Use when adding animation, scroll-linked effects, reveal-on-scroll, hover/press springs, or exploded/layered product scrolls to any page, demo or site template. House rules for Motion (motion.dev, vanilla JS build, self-hosted) - replaces hand-rolled IntersectionObserver/requestAnimationFrame animation code.
---

# Motion (motion.dev): house usage

Motion is the only animation *library* for our pages (no GSAP, Lenis or CDNs). Vanilla JS, no framework, no build step. On scroll-craft builds, the scroll-craft engine drives the acts and scroll devices; Motion does micro-interactions and spring signature moves. Never both on one element.

## The file
- Self-hosted UMD build, version **15.0.2**, MIT licence, shipped in this skill: `vendor/motion/motion.js` (+ `LICENSE.md`).
  Copy both into the page's own `assets/` folder (pages must not load anything from outside their own folder, and never from a CDN).
- `<script src="assets/motion.js" defer></script>`, then `assets/scroll-smooth.js` (from this skill, see rule 9), then your own `assets/site.js` (all `defer`). It exposes `window.Motion`.
- To upgrade: see "Keeping current" below.

## API (verified against the 15.0.2 type definitions)
```js
const { animate, scroll, inView, stagger, hover, press, spring } = Motion;

animate(el | selector, { opacity: [0, 1], y: [24, 0] }, { duration: 0.8, delay: stagger(0.08), ease: [0.22, 1, 0.36, 1] });
animate(el, { scale: 1.03 }, { type: spring, stiffness: 300, damping: 20 });

// Scroll-linked: pass an animation (scrubbed by scroll) or a callback (progress 0..1)
scroll(animate(el, { y: [0, -120] }, { ease: "linear" }), { target: section, offset: ["start end", "end start"] });
scroll((progress, info) => { /* drive CSS vars */ }, { target: section, offset: ["start start", "end end"] });
// options: { target, container, axis: "x" | "y", offset: ScrollOffset }   returns a stop() function

// Viewport: returns stop(); return a function from onStart to run on leave
inView(".reveal", (el) => { animate(el, { opacity: 1, y: 0 }, { duration: 0.7 }); }, { amount: 0.3, margin: "0px 0px -10% 0px" });

hover(".card", (el) => { animate(el, { y: -4 }); return () => animate(el, { y: 0 }); });
press(".btn", (el) => { animate(el, { scale: 0.97 }); return () => animate(el, { scale: 1 }); });
```
Offsets are pairs of "target edge, container edge": `start`, `center`, `end`, a number 0..1, or px/%/vh.

Also in the 15.x build (all used in the tested recipes): `drag(el, { constraints, elastic, momentum, snapToOrigin })`,
`animateLayout(scope, updateDom, options)` for FLIP on `[data-layout]` / `[data-layout-id]` elements,
`animateView(update, options).add(el)` for view transitions, `motionValue` / `springValue` / `mapValue` / `styleEffect` for
per-frame values without re-rendering, `press(el, cb, { hold, count, repeat })`, `pinch`, sequences
`animate([[el, keyframes, { at: "-0.3" }], …])`, and SVG `pathLength`. React apps use `motion/react` (same names as hooks and props).

## Choosing a motion
Pick by goal, then copy the recipe from [`references/recipes.md`](references/recipes.md) (tested in `examples/gallery.html`).
Every example on motion.dev is filed by technique in [`references/examples-catalogue.md`](references/examples-catalogue.md),
with its APIs and whether it is Motion+.

| Goal | Technique | Recipe |
|---|---|---|
| Hero or section arrives with several beats | sequence + stagger | `sequence` |
| Content fades up as you reach it | `inView` reveal (one style per page) | `reveal` |
| Reading progress, depth, a scene that plays with scroll | `scroll()` + scroll-smooth.js, pin opens and folds back | `scroll-linked` |
| Buttons and cards feel tactile | `hover` / `press` springs | `gestures` |
| Something to grab: slider, sheet, swipe deck, reorder | `drag` (+ buttons for keyboard) | `drag` |
| Playful spotlight or magnetic call-to-action | spring follower, fine pointers only | `pointer` |
| Input drives a visual every frame (gauge, dial) | `motionValue` → `springValue` → `mapValue` → `styleEffect` | `values` |
| Reorder, filter, expand, tab indicator | `animateLayout` (FLIP), `data-layout-id` | `layout` |
| Many things change at once (grid ↔ list, thumb → detail) | `animateView` (View Transitions) | `view` |
| Dialog, menu, toast, disclosure | animate in, await the exit, then remove | `presence` |
| Lines, icons or signatures draw in | SVG `pathLength` | `svg` |
| One headline with presence | word mask reveal (own splitter) | `text` |
| A real figure counts up | `animate(0, n, { onUpdate })`, final value in HTML | `numbers` |
| Logo or tag strip that keeps moving | marquee with pause controls | `ticker` |
| Gallery or carousel with depth | scroll-snap strip + per-item scroll-linked 3D | `coverflow` |
| Branded hand-off between views or pages | curtain cover → swap → reveal (or CSS `@view-transition`) | `curtain` |
| Product card that leans toward the pointer | 3D tilt on springs | `tilt` |
| Waiting | loader that runs only while visible, real progress | `loading` |

Nothing fits? Find the nearest examples in the catalogue, read the free ones on motion.dev, then write our own in house
style. **Motion+ (paid)**: never copy, paste or reconstruct Motion+ source, and do not buy it without asking the user.
APIs marked `*` in the catalogue (`splitText`, `AnimateNumber`, `Ticker`, `Carousel`, `Cursor`, `Gallery`, `curtains`,
`<motion-fx>` and others) are not in the free package or our vendored build; use the recipe instead.

## Rules
1. **Reduced motion first.** Wrap everything: `if (matchMedia("(prefers-reduced-motion: reduce)").matches) { show final state; return; }`.
   Content must be fully visible and readable with JS off and with reduced motion (start states set by JS, not CSS).
2. **Animate only `transform` and `opacity`** (x, y, scale, rotate, opacity, plus CSS custom properties). Never width/height/top/left.
3. **No text clipping.** Masked headline reveals keep descender padding (`padding-bottom: .12em` on the mask, offset with a negative margin), and run `site-qa/scripts/clip-check.mjs` after.
4. **Scroll-linked = `scroll()`, entrances = `inView()`.** No scroll event listeners, no hand-rolled IntersectionObserver for motion.
5. **One peak per page.** Restraint everywhere else: 0.5–0.9s, ease `[0.22, 1, 0.36, 1]`, small distances (12–32px).
6. **Exploded / layered product scrolls** (the "pulling apart" demo): a pinned stage (`position: sticky; height: 100vh` inside a ~300vh section),
   one `<img>` per layer stacked absolutely, then one `scroll()` driving each layer's `y`, `scale`, `rotate` and `opacity` apart and back.
   Layers come from scroll-craft's hero-depth method; generate them with the `nano-banana` skill (ask before spending).
   Phones get their own, shorter sequence (fewer layers, smaller travel), not a scaled-down desktop one.
7. Check 60fps by eye in a recording at 390px and desktop; no layout shift (CLS 0).
8. **Accordion: every expansion contracts before the hand-off**. A pinned sequence that opens out
   (planes spreading, cards fanning, layers exploding) must fold back in during its last ~25% of scroll, so the scene
   closes neatly as the next section arrives: open → short hold → close. Never end a pin on the fully open state,
   cut to an empty band, or leave dead scroll after the motion stops. The next section should overlap the close
   (it starts rising while the planes fold in) so there is no gap. Use one eased curve for open and close
   (e.g. p<.5 ? smooth(seg(p,a,b)) : 1-smooth(seg(p,c,d))), and keep entrance reveals the same way: what fans out folds back.
9. **Never let a scroll scene jump: smooth it and give it room** (a "too fast, doesn't feel smooth" scene is the most common complaint). Prepend `scroll-smooth.js` (in this skill folder) to the page's motion script so scroll-linked progress eases toward the scroll position (~170ms) instead of snapping with each wheel notch; it also drives animate()-to-scroll() timelines. Give each phase of a pin real travel (a hero with open/hold/close needs ~200–300svh desktop, ~165–240svh phone), and keep reveals at ~0.9s with ~0.09s staggers.

## Keeping current
Motion adds examples and APIs often. When asked to refresh, or before relying on the catalogue for something new:
1. `node scripts/check-examples.mjs` (Node 20+, no deps). Exit 0 = up to date; 1 = it lists `NEW` / `REMOVED` / `ACCESS`
   changes; 2 = fetch failed or the site's markup changed (the message says which parser to fix). `--rows` prints draft rows.
2. Add each new example as a row (or a new platform link on an existing row) under its technique group, with your own
   one-line note; delete removed rows; fix `M+` marks. Re-run until it reports 0 differences.
3. A new *technique* (none of the 18 groups fits): add a group, a recipe block in `examples/recipes.js`, a gallery section
   and a check in `scripts/verify-gallery.mjs`, then the recipe in `references/recipes.md` (see "Adding a recipe" there).
4. Version: `npm view motion version`. If newer than `vendor/motion/VERSION`: `npm pack motion` in a scratch folder, copy
   `dist/motion.js` (UMD) and `LICENSE.md` into `vendor/motion/`, bump `VERSION` and the version above, read the changelog
   for renamed APIs, then `node scripts/verify-gallery.mjs --playwright <path to playwright/index.mjs>` must pass all checks
   (it also proves reduced motion and JS-off). Update the API notes here for anything new worth using.

## Related skills
- `scroll-craft` for planning scroll-driven pages (grammar, depth planes, verification harness).
- `hallmark` for pages that must not look AI-made.
- `slop-fix` for bringing an existing page's motion up to standard.
