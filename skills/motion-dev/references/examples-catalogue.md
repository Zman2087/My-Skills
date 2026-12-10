# Motion examples catalogue

Every example on [motion.dev/examples](https://motion.dev/examples), grouped by technique, with the house recipe to use instead.
Snapshot: **2026-12-10**, Motion **15.0.2**. **555 examples** (322 distinct names):
JavaScript 133 (of which Svelte 6), React 258, Vue 164; **186 free, 369 Motion+**.
(The site's own banner says "580+"; the index lists 555. The checker tracks the index.)

Keep it current with `node scripts/check-examples.mjs` (see SKILL.md, "Keeping current").

## How to read a row
- **Links**: one per platform. `M+` = Motion+ (paid): the demo is public but the source is not. Never copy Motion+ source, paste it into a page, or reconstruct it from the demo; describe it, link it, and build ours from the recipe.
- **Built with**: the APIs the site lists for that example (all platforms merged). `*` = not in the free `motion` package, so not in our vendored build (Motion+ library or a companion package). A free example can still use a `*` API. `threeEffect` and `vgpuEffect` are free but ship as the ESM subpaths `motion/three` and `motion/vgpu` (bundler plus three.js or vgpu), not in the UMD build.
- **Recipe**: each group points at a tested vanilla recipe (and a React variant) in [recipes.md](recipes.md), all running in [examples/gallery.html](../examples/gallery.html).
- Free examples are fine to read and learn from; still write our own code, in house style.

## Groups
| # | Group | Examples | Recipe |
|---|---|---|---|
| 1 | [Basics: keyframes, easing, stagger and sequences](#1-basics-keyframes-easing-stagger-and-sequences) | 28 | [sequence](recipes.md#sequence) |
| 2 | [Scroll-triggered: animate on entering the viewport](#2-scroll-triggered-animate-on-entering-the-viewport) | 7 | [reveal](recipes.md#reveal) |
| 3 | [Scroll-linked: progress, parallax, pinning, scroll velocity](#3-scroll-linked-progress-parallax-pinning-scroll-velocity) | 34 | [scroll-linked](recipes.md#scroll-linked) |
| 4 | [Hover, press, buttons and form feedback](#4-hover-press-buttons-and-form-feedback) | 41 | [gestures](recipes.md#gestures) |
| 5 | [Drag, swipe, pinch and reorder](#5-drag-swipe-pinch-and-reorder) | 32 | [drag](recipes.md#drag) |
| 6 | [Cursor and pointer-following](#6-cursor-and-pointer-following) | 35 | [pointer](recipes.md#pointer) |
| 7 | [Motion values, springs and time](#7-motion-values-springs-and-time) | 8 | [values](recipes.md#values) |
| 8 | [Layout and shared-layout animation: tabs, accordions, expanding cards, lists](#8-layout-and-shared-layout-animation-tabs-accordions-expanding-cards-lists) | 50 | [layout](recipes.md#layout) |
| 9 | [View transitions](#9-view-transitions) | 24 | [view](recipes.md#view) |
| 10 | [Enter and exit: dialogs, menus, toasts, tooltips, selects](#10-enter-and-exit-dialogs-menus-toasts-tooltips-selects) | 42 | [presence](recipes.md#presence) |
| 11 | [SVG: line drawing, morphing, motion along a path](#11-svg-line-drawing-morphing-motion-along-a-path) | 19 | [svg](recipes.md#svg) |
| 12 | [Text effects: split, typewriter, scramble, rolling labels](#12-text-effects-split-typewriter-scramble-rolling-labels) | 40 | [text](recipes.md#text) |
| 13 | [Numbers and counters](#13-numbers-and-counters) | 17 | [numbers](recipes.md#numbers) |
| 14 | [Carousels, sliders and tickers (marquee)](#14-carousels-sliders-and-tickers-marquee) | 56 | [ticker](recipes.md#ticker) |
| 15 | [Galleries: 3D arrangements (Motion+ Gallery)](#15-galleries-3d-arrangements-motion-gallery) | 28 | [coverflow](recipes.md#coverflow) |
| 16 | [Page transitions (curtains)](#16-page-transitions-curtains) | 25 | [curtain](recipes.md#curtain) |
| 17 | [3D: CSS tilt, Three.js, WebGPU and FX depth](#17-3d-css-tilt-threejs-webgpu-and-fx-depth) | 30 | [tilt](recipes.md#tilt) |
| 18 | [Loading, progress and FX](#18-loading-progress-and-fx) | 39 | [loading](recipes.md#loading) |

## 1. Basics: keyframes, easing, stagger and sequences

28 examples (24 free, 4 Motion+). Recipe: [sequence](recipes.md#sequence).

- **House rule:** Use for entrances and state changes. 0.5–0.9s, ease `[0.22, 1, 0.36, 1]`, 12–32px travel, staggers ~0.06–0.09s.
- **APIs:** `animate`, `stagger`, sequences (`animate([[el, kf, { at }]])`), `spring`, easing functions

| Example | Links | Built with | Use it for / notes |
|---|---|---|---|
| Animate state | [React](https://motion.dev/examples/react-state-updates) · [Vue](https://motion.dev/examples/vue-state-updates) | motion, animate | Animate on state change. |
| Aspect ratio | [React](https://motion.dev/examples/react-aspect-ratio) | motion | Aspect-ratio change with layout animation. |
| Aspect Ratio | [Vue](https://motion.dev/examples/vue-aspect-ratio) | motion | Aspect-ratio change with layout animation. |
| Basic animation | [JS](https://motion.dev/examples/js-options) | animate | First animate() call: duration and easing. |
| Bezier curve editor | [React M+](https://motion.dev/examples/react-bezier-curve-editor) | motion | Studio SDK easing-curve input for tools, not pages. |
| Bounce easing | [JS](https://motion.dev/examples/js-bounce-easing) · [React](https://motion.dev/examples/react-bounce-easing) | animate, motion | Bounce and spring easings on a toggle. |
| Color interpolation | [JS](https://motion.dev/examples/js-color-interpolation) · [React](https://motion.dev/examples/react-color-interpolation) | animate, useAnimate | Why Motion mixes colours in linear RGB; no muddy midpoints. |
| Enter animation | [React](https://motion.dev/examples/react-enter-animation) | motion, animate | Animate on mount. |
| Enter Animation | [Vue](https://motion.dev/examples/vue-enter-animation) | motion, animate | Animate on mount. |
| Grid stagger | [JS](https://motion.dev/examples/js-stagger-grid) | animate, stagger | Ripple a grid outwards from the centre or a clicked cell. |
| Keyframes | [React](https://motion.dev/examples/react-keyframes) · [Vue](https://motion.dev/examples/vue-keyframes) | motion, animate | Multi-step keyframes. |
| Physical stagger | [JS M+](https://motion.dev/examples/js-staggered-grid) · [React M+](https://motion.dev/examples/react-staggered-grid) · [Vue M+](https://motion.dev/examples/vue-staggered-grid) | animate, motion, variants | Stagger by distance from a point, not by index. |
| Rotate | [JS](https://motion.dev/examples/js-rotate) · [React](https://motion.dev/examples/react-rotate) · [Vue](https://motion.dev/examples/vue-rotate) | animate, motion | Rotation animation basics. |
| Stagger | [JS](https://motion.dev/examples/js-stagger) | animate, stagger | Stagger children with stagger(). |
| Stagger from edges | [JS](https://motion.dev/examples/js-stagger-from-edges) | animate, stagger | Stagger that starts at both ends and meets in the middle. |
| Stagger in random order | [JS](https://motion.dev/examples/js-stagger-random) | animate, stagger | Scattered, organic entrances for tiles. |
| Svelte: Animate on state change | [Svelte](https://motion.dev/examples/svelte-animate) | animate | Svelte wiring for the same vanilla API (cleanup on destroy). |
| Transition | [Vue](https://motion.dev/examples/vue-transition) | motion, animate | Duration, ease and delay options. |
| Transition options | [React](https://motion.dev/examples/react-transition) | motion, animate | Duration, ease and delay options. |
| useAnimationFrame | [Vue](https://motion.dev/examples/vue-use-animation-frame) | (not listed) | Per-frame callback driving a 3D cube. |

## 2. Scroll-triggered: animate on entering the viewport

7 examples (3 free, 4 Motion+). Recipe: [reveal](recipes.md#reveal).

- **House rule:** `inView()` only (never a hand-rolled IntersectionObserver). One reveal style per page; content is visible with JS off.
- **APIs:** `inView`, `whileInView` / `onViewportEnter` (React, Vue)

| Example | Links | Built with | Use it for / notes |
|---|---|---|---|
| Infinite loading | [React M+](https://motion.dev/examples/react-infinite-loading) · [Vue M+](https://motion.dev/examples/vue-infinite-loading) | motion, animate, onViewportEnter, variants, stagger | New list items stagger in as they load. |
| Particle orb | [React M+](https://motion.dev/examples/react-particle-orb) · [Vue M+](https://motion.dev/examples/vue-particle-orb) | animate, frame, hover, inView, motionValue, press, resize, springValue, transformValue, useScopeMotion, scopeMotion | WebGL hero centrepiece revealed on enter; heavy, one per page at most. |
| Scroll-triggered animation | [JS](https://motion.dev/examples/js-scroll-triggered) | animate, inView | Animate when an element enters the viewport (inView). |
| Scroll-triggered animations | [React](https://motion.dev/examples/react-scroll-triggered) · [Vue](https://motion.dev/examples/vue-scroll-triggered) | motion, whileInView, variants | Animate when entering or leaving the viewport. |

## 3. Scroll-linked: progress, parallax, pinning, scroll velocity

34 examples (20 free, 14 Motion+). Recipe: [scroll-linked](recipes.md#scroll-linked).

- **House rule:** `scroll()` with `scroll-smooth.js`; pins get 200–300svh and fold back before the hand-off. No Lenis, no scroll listeners.
- **APIs:** `scroll`, `useScroll`, `useTransform`, `useSpring`, `useVelocity`

| Example | Links | Built with | Use it for / notes |
|---|---|---|---|
| Element scroll-linked animation | [React](https://motion.dev/examples/react-scroll-container) · [Vue](https://motion.dev/examples/vue-scroll-container) | animate, motion, useMotionValue, useMotionValueEvent, useScroll | Progress tied to a scrolling element rather than the page. |
| Footer reveal | [React M+](https://motion.dev/examples/react-footer-reveal) | motion, useScroll, useTransform | Footer uncovered from under the page as you reach the end. |
| FX: Flare | [JS M+](https://motion.dev/examples/js-fx-flare) · [React M+](https://motion.dev/examples/react-fx-flare) | frame, motionValue, springValue, transformValue, motion, useScroll, useSpring, useTransform, useVelocity | Motion+ <motion-fx> canvas effect: flare. |
| Lenis smooth scroll | [JS](https://motion.dev/examples/js-lenis-smooth-scroll) · [React](https://motion.dev/examples/react-lenis-smooth-scroll) | animate, scroll, frame, motion, useScroll, useTransform | Third-party smooth scroll. House rule: no Lenis; use scroll-smooth.js instead. |
| Parallax | [JS](https://motion.dev/examples/js-parallax) · [React M+](https://motion.dev/examples/react-parallax) · [Vue](https://motion.dev/examples/vue-parallax) | animate, scroll, motion, useScroll, useTransform, useSpring | Layers moving at different rates through a section. |
| Scroll Direction: Hide Header | [React](https://motion.dev/examples/react-scroll-hide-header) · [Vue](https://motion.dev/examples/vue-scroll-hide-header) | motion, useScroll, useMotionValueEvent, animate | Header hides on scroll down, returns on scroll up. |
| Scroll fade in/out | [JS](https://motion.dev/examples/js-scroll-fade) | animate, scroll | Section fades in and back out as it crosses the viewport. |
| Scroll highlight | [JS M+](https://motion.dev/examples/js-scroll-highlight) · [React M+](https://motion.dev/examples/react-scroll-highlight) · [Vue M+](https://motion.dev/examples/vue-scroll-highlight) | inView, motion, animate, onViewportEnter | Active item highlights as its section scrolls into view. |
| Scroll Horizontal Gallery | [React](https://motion.dev/examples/react-scroll-horizontal) · [Vue](https://motion.dev/examples/vue-scroll-horizontal) | motion, useScroll, useTransform | Pinned section whose row slides sideways as you scroll down. |
| Scroll Image Reveal | [React M+](https://motion.dev/examples/react-scroll-image-reveal) | motion, useScroll, useTransform | Images uncovered by a clip-path curtain as they scroll in. |
| Scroll pinning | [JS](https://motion.dev/examples/js-scroll-pinning) | animate, scroll | Sticky section whose content moves sideways while pinned. |
| Scroll Text Lines | [React M+](https://motion.dev/examples/react-scroll-text-lines) · [Vue M+](https://motion.dev/examples/vue-scroll-text-lines) | Ticker*, useScroll, useTransform | Editorial lines drifting at different speeds with scroll. |
| Scroll velocity: 3D planes | [React M+](https://motion.dev/examples/react-scroll-velocity-linked-offset) · [Vue M+](https://motion.dev/examples/vue-scroll-velocity-linked-offset) | Gallery*, galleryDetail*, list*, ripple*, useGallery*, useGalleryLastSelected*, AnimatePresence, motion, useTransform, animate, stagger, useMotionValue, useMotionValueEvent, useSpring, useVelocity | Planes that wave with scroll speed; signature move only. |
| Scroll word reveal | [React](https://motion.dev/examples/react-text-scroll-word-reveal) | motion, useScroll, useTransform | Paragraph lights up word by word with scroll. |
| Scroll Zoom Hero | [React M+](https://motion.dev/examples/react-scroll-zoom-hero) · [Vue M+](https://motion.dev/examples/vue-scroll-zoom-hero) | motion, useScroll, useTransform | Hero image scales and fades as you leave it. |
| Scroll-linked animations | [React](https://motion.dev/examples/react-scroll-linked) · [Vue](https://motion.dev/examples/vue-scroll-linked) | motion, useScroll, useTransform | Progress bar and values tied to page scroll. |
| Scroll-linked spring animation | [React](https://motion.dev/examples/react-scroll-linked-with-spring) · [Vue](https://motion.dev/examples/vue-scroll-linked-with-spring) | motion, useSpring, useScroll | Scroll progress smoothed with a spring. |
| Svelte: Scroll progress | [Svelte](https://motion.dev/examples/svelte-scroll) | animate, scroll | Svelte wiring for the same vanilla API (cleanup on destroy). |
| Track element within viewport | [React](https://motion.dev/examples/react-scroll-track-element-in-viewport) · [Vue](https://motion.dev/examples/vue-scroll-track-element-in-viewport) | motion, useScroll | Value tied to an element's journey through the viewport. |

## 4. Hover, press, buttons and form feedback

41 examples (22 free, 19 Motion+). Recipe: [gestures](recipes.md#gestures).

- **House rule:** `hover()` / `press()` (keyboard-aware). Springs for tactile feedback; keep it small (scale .96–1.03, lift 2–6px).
- **APIs:** `hover`, `press` (with `hold`, `count`, `repeat`), `whileHover`, `whileTap` / `whilePress`, `whileFocus`, variants

| Example | Links | Built with | Use it for / notes |
|---|---|---|---|
| Add to basket | [JS](https://motion.dev/examples/js-add-to-basket) · [React](https://motion.dev/examples/react-add-to-basket) | animate, hover, motionValue, press, motion, useAnimate, useMotionValue, whileHover, whileTap | Item flies to the basket on an arc, basket bumps. |
| Apple Intelligence ripple | [React M+](https://motion.dev/examples/react-apple-intelligence) · [Vue M+](https://motion.dev/examples/vue-apple-intelligence) | animate, motion, whileHover, whilePress | Glow ripple across a surface from a press. |
| Base UI: Switch | [React M+](https://motion.dev/examples/react-base-switch) | motion, animate, whileFocus | Switch built on Base UI with Motion. |
| Characters remaining | [JS](https://motion.dev/examples/js-characters-remaining) · [React](https://motion.dev/examples/react-characters-remaining) · [Vue](https://motion.dev/examples/vue-characters-remaining) | animate, transform, motion, useAnimate | Counter that springs as the limit nears. |
| Confetti | [React M+](https://motion.dev/examples/react-confetti) · [Vue M+](https://motion.dev/examples/vue-confetti) | animate, motion, whileHover, whileTap, whilePress | Celebration burst on a press; once per action, never looping. |
| Double tap to like | [JS](https://motion.dev/examples/js-tap-double) · [React](https://motion.dev/examples/react-tap-double) | animate, press, AnimatePresence, motion, useAnimate, whileTap | Like gesture on media cards; always add a visible button too. |
| Gestures | [JS](https://motion.dev/examples/js-gestures) · [React](https://motion.dev/examples/react-gestures) · [Vue](https://motion.dev/examples/vue-gestures) | animate, press, hover, motion, whileHover, whileTap, whilePress | Hover and press feedback together. |
| Hold to confirm | [JS M+](https://motion.dev/examples/js-hold-to-confirm) · [React M+](https://motion.dev/examples/react-hold-to-confirm) · [Vue M+](https://motion.dev/examples/vue-hold-to-confirm) | animate, motionValue, mapValue, styleEffect, press, motion, useMotionValue, useTransform | Hold button that fills before confirming. |
| Hover | [JS](https://motion.dev/examples/js-hover) | animate, hover | Hover feedback that ignores touch emulation. |
| iOS Notifications stack | [React M+](https://motion.dev/examples/react-notifications-stack) · [Vue M+](https://motion.dev/examples/vue-notifications-stack) | motion, animate, whileHover, variants | Collapsed notification stack that fans open and closes. |
| Keyframe wildcards | [React](https://motion.dev/examples/react-keyframes-wildcards) · [Vue](https://motion.dev/examples/vue-keyframes-wildcards) | motion, whileHover | Keyframes starting from the current value (null), interruptible. |
| Long press | [JS](https://motion.dev/examples/js-press-hold) · [React](https://motion.dev/examples/react-press-hold) | animate, mapValue, motionValue, press, styleEffect, motion, whileTap, variants | Hold-to-act buttons (delete, record); show progress while held. |
| Material Design: Ripple | [JS M+](https://motion.dev/examples/js-material-design-ripple) · [React M+](https://motion.dev/examples/react-material-design-ripple) · [Vue M+](https://motion.dev/examples/vue-material-design-ripple) | animate, hover, AnimatePresence, motion, whileHover | Press ripple from the touch point. |
| Multi state badge | [JS M+](https://motion.dev/examples/js-multi-state-badge) · [React M+](https://motion.dev/examples/react-multi-state-badge) · [Vue M+](https://motion.dev/examples/vue-multi-state-badge) | animate, motionValue, transform, press, AnimatePresence, motion, useTransform | Badge morphing between processing, success and error. |
| Notifications stack | [JS M+](https://motion.dev/examples/js-notifications-stack) | animate, press | Collapsed notification stack that fans open and closes. |
| OSS Hero | [React M+](https://motion.dev/examples/react-hero-stagger) · [Vue M+](https://motion.dev/examples/vue-hero-stagger) | motion, animate, whileHover, variants | Staggered spring entrance for a hero's headline, buttons and badges. |
| Press | [JS](https://motion.dev/examples/js-press) | animate, press | Press feedback with keyboard support. |
| Press and hold to repeat | [JS](https://motion.dev/examples/js-press-repeat) · [React](https://motion.dev/examples/react-press-repeat) | animate, press, AnimatePresence, motion, useAnimate, whileTap, variants | Steppers that keep counting while held. |
| Svelte: Hover | [Svelte](https://motion.dev/examples/svelte-hover) | animate, hover | Svelte wiring for the same vanilla API (cleanup on destroy). |
| Svelte: Press | [Svelte](https://motion.dev/examples/svelte-press) | animate, press | Svelte wiring for the same vanilla API (cleanup on destroy). |
| Variants | [React](https://motion.dev/examples/react-variants) · [Vue](https://motion.dev/examples/vue-variants) | motion, animate, whileHover, whileTap, variants, stagger, whilePress | Orchestrated parent/child state animations. |

## 5. Drag, swipe, pinch and reorder

32 examples (18 free, 14 Motion+). Recipe: [drag](recipes.md#drag).

- **House rule:** Always give a button or keyboard path for anything drag-only. Direct manipulation may stay on under reduced motion, without momentum.
- **APIs:** `drag`, `pinch`, `Reorder` (React/Vue), `animateLayout`, `motionValue`, `styleEffect`

| Example | Links | Built with | Use it for / notes |
|---|---|---|---|
| Apple Watch Home Screen | [JS M+](https://motion.dev/examples/js-apple-watch-home-screen) · [React M+](https://motion.dev/examples/react-apple-watch-home-screen) · [Vue M+](https://motion.dev/examples/vue-apple-watch-home-screen) | drag, mapValue, motionValue, styleEffect, transformValue, motion, useMotionValue, useTransform | Pannable icon field that scales items by distance from centre. |
| Base UI: Toast | [React M+](https://motion.dev/examples/react-base-toast) | AnimatePresence, motion, animate, whileHover, whileTap, drag | Toast built on Base UI with Motion. |
| Card stack | [JS M+](https://motion.dev/examples/js-card-stack) · [React M+](https://motion.dev/examples/react-card-stack) · [Vue M+](https://motion.dev/examples/vue-card-stack) | animate, drag, mapValue, mix, motionValue, press, styleEffect, wrap, motion, useMotionValue, useTransform, whileTap, transform, whilePress | Swipe-through photo deck; buttons for keyboard users. |
| Drag | [JS](https://motion.dev/examples/js-drag) · [React](https://motion.dev/examples/react-drag) · [Vue](https://motion.dev/examples/vue-drag) | drag, motion | Basic draggable element. |
| Drag Lock Direction | [Vue](https://motion.dev/examples/vue-drag-lock-direction) | motion, animate | Drag that commits to the first axis moved. |
| Drag: Constraints | [JS](https://motion.dev/examples/js-drag-constraints) · [React](https://motion.dev/examples/react-drag-constraints) · [Vue](https://motion.dev/examples/vue-drag-constraints) | drag, motion | Drag kept inside a box or element, elastic at edges. |
| Drag: Lock direction | [JS](https://motion.dev/examples/js-drag-lock-direction) · [React](https://motion.dev/examples/react-drag-lock-direction) | animate, drag, motion | Drag that commits to the first axis moved (lists inside scrollers). |
| Multidimensional reorder | [React](https://motion.dev/examples/react-reorder-grid) | (not listed) | Drag-to-reorder in two dimensions (React Reorder). |
| Pinch to rotate | [JS](https://motion.dev/examples/js-pinch-rotate) · [React](https://motion.dev/examples/react-pinch-rotate) | animate, motionValue, pinch, styleEffect, transformValue, motion, useMotionValue, useMotionValueEvent, useTransform | Two-finger rotate on touch photos; snap back on release. |
| Pinch to zoom | [JS](https://motion.dev/examples/js-pinch-zoom) · [React](https://motion.dev/examples/react-pinch-zoom) | animate, drag, frame, mapValue, motionValue, pinch, press, styleEffect, motion, useMotionValue, useMotionValueEvent, useTransform | Zoom a photo around the fingers; keep a button alternative. |
| Radix: Toast | [React M+](https://motion.dev/examples/react-radix-toast) · [Vue M+](https://motion.dev/examples/vue-radix-toast) | AnimatePresence, motion, animate, whileTap, drag, whilePress | Toast built on Radix UI with Motion. |
| Reorder animation | [React](https://motion.dev/examples/react-reorder-items) · [Vue](https://motion.dev/examples/vue-reorder-items) | motion, layout | List reordering with layout animation. |
| Reorder grid | [Vue](https://motion.dev/examples/vue-reorder-grid) | (not listed) | Drag-to-reorder grid (Vue Reorder). |
| Reorder items | [JS](https://motion.dev/examples/js-reorder-items) | animateLayout | List items gliding to new positions after a sort (FLIP). |
| Sheet Modal | [JS M+](https://motion.dev/examples/js-sheet-modal) · [React M+](https://motion.dev/examples/react-sheet-modal) · [Vue M+](https://motion.dev/examples/vue-sheet-modal) | animate, drag, hover, motionValue, press, styleEffect, transform, transformValue, AnimatePresence, motion, useMotionValue, useTransform, whileHover, whileTap, whilePress | Bottom sheet with drag-to-dismiss; must also close on Esc and a button. |
| Swipe actions | [React M+](https://motion.dev/examples/react-swipe-actions) · [Vue M+](https://motion.dev/examples/vue-swipe-actions) | animate, motion, useMotionValue, useMotionValueEvent, useSpring, useTransform | iOS row swipe revealing actions; keep buttons for keyboard. |

## 6. Cursor and pointer-following

35 examples (6 free, 29 Motion+). Recipe: [pointer](recipes.md#pointer).

- **House rule:** Fine pointers only (`(hover: hover) and (pointer: fine)`), never hide or replace the real cursor, off under reduced motion.
- **APIs:** `motionValue`, `springValue`, `styleEffect`, `useSpring`, Motion+ `Cursor`

| Example | Links | Built with | Use it for / notes |
|---|---|---|---|
| Bobble hover | [React M+](https://motion.dev/examples/react-bobble-hover) | frame, usePointerPosition*, animate, motion, useMotionValue, useTransform | Tiles bob on hover, scaled by pointer speed. |
| Color picker | [React](https://motion.dev/examples/react-color-picker) · [Vue](https://motion.dev/examples/vue-color-picker) | usePointerPosition*, animate, motion, useMotionValue, useSpring, useTransform, whileHover, whileTap, variants, whilePress | Colour dots responding to the pointer on soft springs. |
| Conic gradient pointer | [JS M+](https://motion.dev/examples/js-conic-gradient-pointer) · [React](https://motion.dev/examples/react-conic-gradient-pointer) · [Vue](https://motion.dev/examples/vue-conic-gradient-pointer) | frame, motionValue, motion, useMotionValue, useTransform | Gradient angle following the pointer. |
| Cursor trail | [React M+](https://motion.dev/examples/react-cursor-trail) · [Vue M+](https://motion.dev/examples/vue-cursor-trail) | wrap, usePointerPosition*, AnimatePresence, motion, useMotionValueEvent, useTransform, animate | Image trail following the cursor; decorative, fine pointers only. |
| Cursor trail velocity | [React M+](https://motion.dev/examples/react-cursor-trail-velocity) · [Vue M+](https://motion.dev/examples/vue-cursor-trail-velocity) | wrap, usePointerPosition*, AnimatePresence, motion, useMotionValueEvent, useTransform, animate | Cursor trail thrown with inertia from pointer speed. |
| Cursor: Adaptive caret size | [React M+](https://motion.dev/examples/react-cursor) · [Vue M+](https://motion.dev/examples/vue-cursor) | Cursor*, variants | Motion+ Cursor: adaptive caret size. |
| Cursor: Custom content | [React M+](https://motion.dev/examples/react-cursor-custom-content) · [Vue M+](https://motion.dev/examples/vue-cursor-custom-content) | Cursor*, motion, whileHover | Motion+ Cursor: custom content. |
| Cursor: Floating target | [React M+](https://motion.dev/examples/react-cursor-floating-target) · [Vue M+](https://motion.dev/examples/vue-cursor-floating-target) | Cursor*, usePointerPosition*, motion, useAnimate, useSpring, useTransform, animate, whileHover, whileTap, variants, transform, whilePress | Motion+ Cursor: floating target. |
| Cursor: Follow | [React M+](https://motion.dev/examples/react-cursor-follow) · [Vue M+](https://motion.dev/examples/vue-cursor-follow) | Cursor*, AnimatePresence, motion, variants | Motion+ Cursor: follow. |
| Cursor: Image hover | [React M+](https://motion.dev/examples/react-cursor-hover-follow) · [Vue M+](https://motion.dev/examples/vue-cursor-hover-follow) | Cursor*, usePointerPosition*, AnimatePresence, motion, useSpring, useTransform, useVelocity, variants | Motion+ Cursor: image hover. |
| Cursor: Magnetic target | [React M+](https://motion.dev/examples/react-cursor-magnetic) · [Vue M+](https://motion.dev/examples/vue-cursor-magnetic) | Cursor*, animate, motion, useMotionValue, whileTap, variants, whilePress | Motion+ Cursor: magnetic target. |
| Cursor: Multi-follow | [React M+](https://motion.dev/examples/react-cursor-multifollow) · [Vue M+](https://motion.dev/examples/vue-cursor-multifollow) | Cursor*, variants | Motion+ Cursor: multi-follow. |
| Drag with spring follow | [JS M+](https://motion.dev/examples/js-multifollow-pointer-with-spring) · [React M+](https://motion.dev/examples/react-multifollow-pointer-with-spring) · [Vue M+](https://motion.dev/examples/vue-multifollow-pointer-with-spring) | drag, motionValue, springValue, styleEffect, motion, useMotionValue, useSpring, animate | Followers trailing a dragged element on springs. |
| Follow pointer with spring | [React](https://motion.dev/examples/react-follow-pointer-with-spring) · [Vue](https://motion.dev/examples/vue-follow-pointer-with-spring) | frame, motion, useSpring, useMotionValue | Element trailing the pointer on a spring. |
| iOS pointer animation | [React M+](https://motion.dev/examples/react-ios-pointer) · [Vue M+](https://motion.dev/examples/vue-ios-pointer) | Cursor*, motion, whileTap, variants, whilePress | Cursor snapping to buttons like iPadOS (Motion+ Cursor). |
| Magnetic filings | [React M+](https://motion.dev/examples/react-magnetic-filings) · [Vue M+](https://motion.dev/examples/vue-magnetic-filings) | usePointerPosition*, motion, useTransform | Grid of needles pointing at the cursor; decorative. |
| Pointer collision detection | [React M+](https://motion.dev/examples/react-collision-hover-grid) | frame, usePointerPosition*, animate, motion, useMotionValue | Grid cells light under a fast-moving pointer. |
| Spring: Follow Cursor | [JS M+](https://motion.dev/examples/js-spring-follow-cursor) | animate, frame, springValue, styleEffect | Element trailing the cursor on a spring. |

## 7. Motion values, springs and time

8 examples (8 free, 0 Motion+). Recipe: [values](recipes.md#values).

- **House rule:** Motion values update styles without re-rendering; use them for anything driven every frame.
- **APIs:** `motionValue`, `springValue`, `mapValue`, `transformValue`, `styleEffect`, `spring` (CSS spring strings), `useTime`

| Example | Links | Built with | Use it for / notes |
|---|---|---|---|
| CSS spring | [React](https://motion.dev/examples/react-css-spring) | spring | Spring curve generated for a CSS transition (no JS per frame). |
| CSS Spring | [Vue](https://motion.dev/examples/vue-css-spring) | spring | Spring curve generated for a CSS transition. |
| HTML content | [JS](https://motion.dev/examples/js-html-content) · [React](https://motion.dev/examples/react-html-content) · [Vue](https://motion.dev/examples/vue-html-content) | animate, motion, useMotionValue, useTransform | Render a motion value as text. |
| Spring | [JS](https://motion.dev/examples/js-spring) | animate | Basic spring animation. |
| useTime | [React](https://motion.dev/examples/react-use-time) · [Vue](https://motion.dev/examples/vue-use-time) | motion, useTransform | Constant-speed rotation from elapsed time. |

## 8. Layout and shared-layout animation: tabs, accordions, expanding cards, lists

50 examples (15 free, 35 Motion+). Recipe: [layout](recipes.md#layout).

- **House rule:** Animate layout with FLIP (`animateLayout`, `layout`, `layoutId`), never by tweening width/height/top/left.
- **APIs:** `animateLayout` + `data-layout` / `data-layout-id`, `layout`, `layoutId`, `LayoutGroup`, `MotionConfig`

| Example | Links | Built with | Use it for / notes |
|---|---|---|---|
| Accordion | [JS](https://motion.dev/examples/js-accordion) · [React](https://motion.dev/examples/react-accordion) · [Vue](https://motion.dev/examples/vue-accordion) | animate, press, motion, MotionConfig, variants, layoutId, whilePress | Disclosure open/close; content fades and slides, focus-safe. |
| Base UI: Accordion | [React M+](https://motion.dev/examples/react-base-accordion) | AnimatePresence, motion, MotionConfig, animate, whileTap, variants, layoutId | Accordion built on Base UI with Motion. |
| Base UI: Tabs | [React M+](https://motion.dev/examples/react-base-tabs) | AnimatePresence, LayoutGroup, motion, animate, whileTap, layout, layoutId | Tabs built on Base UI with Motion. |
| Base UI: Toggle group | [React M+](https://motion.dev/examples/react-base-toggle-group) | AnimatePresence, motion, animate, whileTap, whileFocus, layoutId | Toggle group built on Base UI with Motion. |
| Bounce Easing | [Vue](https://motion.dev/examples/vue-bounce-easing) | motion, layout | Custom bounce easing function. |
| Clerk: User Button | [React](https://motion.dev/examples/react-clerk-user-button) | AnimatePresence, motion, animate, layoutId | Clerk auth UI: user Button. |
| Copy Button | [React M+](https://motion.dev/examples/react-copy-button) · [Vue M+](https://motion.dev/examples/vue-copy-button) | AnimatePresence, motion, animate, whileHover, whileTap, variants, layout, whilePress | Copy-to-clipboard icon swap plus tick drawing. |
| Create Button | [React M+](https://motion.dev/examples/react-create-button) · [Vue M+](https://motion.dev/examples/vue-create-button) | AnimatePresence, motion, MotionConfig, animate, layoutId | Button that grows into a menu via shared layout. |
| iOS App Folder | [React M+](https://motion.dev/examples/react-ios-app-folder) · [Vue M+](https://motion.dev/examples/vue-ios-app-folder) | AnimatePresence, motion, MotionConfig, animate, layoutId | Folder tile expanding into an app grid. |
| iOS App Store: Layout animation | [JS M+](https://motion.dev/examples/js-app-store-layout) | animate, animateLayout, motionValue, styleEffect | Card-to-article expansion with layout animation. |
| Layout Anchor | [React](https://motion.dev/examples/react-layout-anchor) | motion | Pick which point of a child stays put while its parent resizes. |
| Layout animation | [JS](https://motion.dev/examples/js-layout-animation) · [React](https://motion.dev/examples/react-layout-animation) · [Vue](https://motion.dev/examples/vue-layout-animation) | animateLayout, press, motion, layout | Animate a size/position change with the layout prop. |
| Mega Menu | [React M+](https://motion.dev/examples/react-mega-menu) · [Vue M+](https://motion.dev/examples/vue-mega-menu) | AnimatePresence, motion, animate, variants, layoutId | Nav with sliding indicator and dropdown panels. |
| Modal: Shared layout | [React M+](https://motion.dev/examples/react-modal-shared-layout) · [Vue M+](https://motion.dev/examples/vue-modal-shared-layout) | AnimatePresence, frame, motion, MotionConfig, useMotionValue, animate, layoutId | Grid item growing into a modal and back. |
| Notifications list | [JS M+](https://motion.dev/examples/js-notifications-list) · [Vue M+](https://motion.dev/examples/vue-notifications-list) | animate, press, motion, AnimatePresence, layout | Items added and removed with neighbours sliding to close gaps. |
| Pokopia: Modal | [React M+](https://motion.dev/examples/react-pokopia-modal) · [Vue M+](https://motion.dev/examples/vue-pokopia-modal) | motion, MotionConfig, animate, variants, layout | Playful game-UI modal entrance with overshoot. |
| Radix: Accordion | [React M+](https://motion.dev/examples/react-radix-accordion) · [Vue M+](https://motion.dev/examples/vue-radix-accordion) | AnimatePresence, motion, MotionConfig, animate, whileTap, variants, layoutId, whilePress | Accordion built on Radix UI with Motion. |
| Radix: Switch | [React M+](https://motion.dev/examples/react-radix-switch) · [Vue M+](https://motion.dev/examples/vue-radix-switch) | motion, animate, whileFocus, layout | Switch built on Radix UI with Motion. |
| Radix: Tabs | [React M+](https://motion.dev/examples/react-radix-tabs) · [Vue M+](https://motion.dev/examples/vue-radix-tabs) | AnimatePresence, LayoutGroup, motion, animate, whileTap, layout, layoutId, whilePress | Tabs built on Radix UI with Motion. |
| Radix: Toggle Group | [React M+](https://motion.dev/examples/react-radix-toggle-group) · [Vue M+](https://motion.dev/examples/vue-radix-toggle-group) | AnimatePresence, motion, animate, whileTap, whileFocus, layoutId, whilePress | Toggle Group built on Radix UI with Motion. |
| Radix: Toolbar | [React M+](https://motion.dev/examples/react-radix-toolbar) · [Vue M+](https://motion.dev/examples/vue-radix-toolbar) | AnimatePresence, motion, animate, whileTap, whileFocus, layoutId, whilePress | Toolbar built on Radix UI with Motion. |
| Scale correction | [Vue](https://motion.dev/examples/vue-scale-correction) | motion, layout | Keep radius and children undistorted during layout scale. |
| Shared layout animation | [JS](https://motion.dev/examples/js-shared-layout-animation) · [React](https://motion.dev/examples/react-shared-layout-animation) · [Vue](https://motion.dev/examples/vue-shared-layout-animation) | animate, animateLayout, AnimatePresence, motion, layoutId | One element moving between two containers (e.g. tab underline). |
| Smooth tabs | [Vue M+](https://motion.dev/examples/vue-smooth-tabs) | motion, useSpring, useTransform, useVelocity, useMotionValue, whileFocus, layoutId | Tab indicator sliding, content following direction. |
| Smooth Tabs | [React M+](https://motion.dev/examples/react-smooth-tabs) | AnimatePresence, motion, animate, variants, layoutId | Tab indicator sliding, content entering from the side you moved to. |
| Svelte: Layout animation | [Svelte](https://motion.dev/examples/svelte-animate-layout) | animateLayout | Svelte wiring for the same vanilla API (cleanup on destroy). |
| Tab select | [JS](https://motion.dev/examples/js-tab-select) · [React M+](https://motion.dev/examples/react-tab-select) · [Vue M+](https://motion.dev/examples/vue-tab-select) | animateLayout, press, motion, whileTap, whileFocus, layoutId, whilePress | Tab highlight sliding between options. |
| To-do list | [React M+](https://motion.dev/examples/react-todo-list) · [Vue M+](https://motion.dev/examples/vue-todo-list) | animate, motion, useMotionValue, LayoutGroup | Checklist with tick drawing, strike-through and reordering. |
| Toast: Notifications list | [React M+](https://motion.dev/examples/react-notifications-list) | AnimatePresence, motion, animate, whileTap | Toast list with neighbours sliding to close gaps. |

## 9. View transitions

24 examples (16 free, 8 Motion+). Recipe: [view](recipes.md#view).

- **House rule:** `animateView()` wraps the View Transitions API; always keep an instant fallback where it is unsupported or motion is reduced.
- **APIs:** `animateView` (builder: `.add`, `.enter`, `.exit`, `.layout`), `AnimateView` (React/Vue)

| Example | Links | Built with | Use it for / notes |
|---|---|---|---|
| AnimateView: App Store | [React](https://motion.dev/examples/react-animate-view-app-store) · [Vue](https://motion.dev/examples/vue-animate-view-app-store) | spring, AnimateView | AnimateView (view transitions): app Store. |
| AnimateView: Clip path | [React](https://motion.dev/examples/react-animate-view-clip-path) · [Vue](https://motion.dev/examples/vue-animate-view-clip-path) | AnimateView | AnimateView (view transitions): clip path. |
| AnimateView: Reorder | [Vue](https://motion.dev/examples/vue-animate-view-reorder) | spring | AnimateView (view transitions): reorder. |
| AnimateView: Reorder items | [React](https://motion.dev/examples/react-animate-view-reorder) | spring, AnimateView | AnimateView (view transitions): reorder items. |
| AnimateView: Skeleton | [Vue](https://motion.dev/examples/vue-animate-view-skeleton) | motion, animate | AnimateView (view transitions): skeleton. |
| AnimateView: Toggle | [React](https://motion.dev/examples/react-animate-view-toggle) · [Vue](https://motion.dev/examples/vue-animate-view-toggle) | spring, AnimateView | AnimateView (view transitions): toggle. |
| AnimateView: Transition types | [React](https://motion.dev/examples/react-animate-view-types) · [Vue](https://motion.dev/examples/vue-animate-view-types) | spring, wrap, AnimateView | AnimateView (view transitions): transition types. |
| Family-style dialog | [JS M+](https://motion.dev/examples/js-family-dialog) · [React M+](https://motion.dev/examples/react-family-dialog) · [Vue M+](https://motion.dev/examples/vue-family-dialog) | animate, hover, press, spring, animateView, AnimatePresence, motion, MotionConfig, whileTap, layoutId, whilePress, variants, layout | Dialog that morphs between steps with shared layout. |
| iOS App Store | [JS M+](https://motion.dev/examples/js-app-store) · [React M+](https://motion.dev/examples/react-app-store) · [Vue M+](https://motion.dev/examples/vue-app-store) | animateView, AnimatePresence, motion, animate, layout, layoutId | Card expanding into a full article (shared element). |
| Lightbox | [JS M+](https://motion.dev/examples/js-lightbox) | press, animateView, spring | Thumbnail growing into a full-screen image (view transition). |
| Now playing | [JS M+](https://motion.dev/examples/js-now-playing) | animateView, spring | Mini player expanding into a full player (view transition). |
| Page wipe | [JS](https://motion.dev/examples/js-page-wipe) | press, animateView, spring | Full-page wipe combined with a shared element. |
| Shared view animation | [JS](https://motion.dev/examples/js-shared-view-animation) | press, animateView, spring | Shared element between two states via the View Transitions API. |
| Skeleton Shimmer | [React](https://motion.dev/examples/react-skeleton-shimmer) | AnimateView, motion, animate | Skeleton placeholders crossfading into content. |
| Svelte: View animation | [Svelte](https://motion.dev/examples/svelte-animate-view) | animateView, spring | Svelte wiring for the same vanilla API (cleanup on destroy). |
| View animation | [JS](https://motion.dev/examples/js-view-animation) | press, animateView, spring | Simple view transition for a layout change. |

## 10. Enter and exit: dialogs, menus, toasts, tooltips, selects

42 examples (9 free, 33 Motion+). Recipe: [presence](recipes.md#presence).

- **House rule:** Whatever opens must animate closed before it is removed (fold-back). Use native `<dialog>` / `<details>` or an accessible primitive library.
- **APIs:** `animate` + await before removal (vanilla), `AnimatePresence`, `usePresenceData`, Motion+ `AnimateActivity`

| Example | Links | Built with | Use it for / notes |
|---|---|---|---|
| AnimateActivity: Slideshow | [React M+](https://motion.dev/examples/react-animate-activity) | AnimateActivity*, motion, animate, whileTap, whileFocus | Slides kept mounted but hidden, animated in and out (Motion+). |
| AnimatePresence modes | [React](https://motion.dev/examples/react-animate-presence-modes) · [Vue](https://motion.dev/examples/vue-animate-presence-modes) | AnimatePresence, motion, animate, whileTap | Choose sync, wait or popLayout for swaps. |
| Base UI: Context menu | [React M+](https://motion.dev/examples/react-base-context-menu) | AnimatePresence, motion, animate | Context menu built on Base UI with Motion. |
| Base UI: Dialog | [React M+](https://motion.dev/examples/react-base-dialog) | AnimatePresence, motion, animate, whileHover, whileTap | Dialog built on Base UI with Motion. |
| Base UI: Dropdown menu | [React M+](https://motion.dev/examples/react-base-menu) | AnimatePresence, motion, animate, whileHover, whileTap, whileFocus | Dropdown menu built on Base UI with Motion. |
| Base UI: Radio | [React M+](https://motion.dev/examples/react-base-radio) | AnimatePresence, motion, useMotionValue, useTransform, animate, whileHover, whileTap | Radio built on Base UI with Motion. |
| Base UI: Select | [React M+](https://motion.dev/examples/react-base-select) | AnimatePresence, motion, animate, whileHover, whileTap | Select built on Base UI with Motion. |
| Base UI: Tooltip | [React M+](https://motion.dev/examples/react-base-tooltip) | AnimatePresence, motion, animate | Tooltip built on Base UI with Motion. |
| Clerk: Card Stack | [React](https://motion.dev/examples/react-clerk-card-stack) | AnimatePresence, motion, MotionConfig, animate, variants | Clerk auth UI: card Stack. |
| Clerk: Conditional Field | [React](https://motion.dev/examples/react-clerk-conditional-field) | AnimatePresence, motion, MotionConfig, resize, animate | Clerk auth UI: conditional Field. |
| Clerk: Sign-in-or-up | [React](https://motion.dev/examples/react-clerk-sign-in) | AnimatePresence, motion, MotionConfig, resize, animate, variants | Clerk auth UI: sign-in-or-up. |
| Command Palette | [React M+](https://motion.dev/examples/react-command-palette) · [Vue M+](https://motion.dev/examples/vue-command-palette) | AnimatePresence, motion, animate | Cmd-K palette: spring in, filter, keyboard nav, exit before unmount. |
| Context Menu | [React M+](https://motion.dev/examples/react-context-menu) · [Vue M+](https://motion.dev/examples/vue-context-menu) | AnimatePresence, frame, motion, animate | Right-click menu with submenus; scale/opacity from the pointer. |
| Exit animation | [React](https://motion.dev/examples/react-exit-animation) · [Vue](https://motion.dev/examples/vue-exit-animation) | AnimatePresence, motion, animate, whileTap, whilePress | Animate out before removal. |
| Floating Action Button | [React M+](https://motion.dev/examples/react-floating-action-button) · [Vue M+](https://motion.dev/examples/vue-floating-action-button) | AnimatePresence, motion, animate, whileHover, whileTap, whilePress | FAB that fans out actions and folds them back. |
| Modal dialog | [JS M+](https://motion.dev/examples/js-modal) · [React M+](https://motion.dev/examples/react-modal) · [Vue M+](https://motion.dev/examples/vue-modal) | animate, hover, press, AnimatePresence, motion, whileHover, whileTap, whilePress | Native <dialog> with enter and exit animation. |
| Radial Menu | [React M+](https://motion.dev/examples/react-radial-menu) · [Vue M+](https://motion.dev/examples/vue-radial-menu) | AnimatePresence, motion, animate, whileHover, whileTap, whilePress | Options fanning round a button; fold back on close. |
| Radix: Context Menu | [React M+](https://motion.dev/examples/react-radix-context-menu) · [Vue M+](https://motion.dev/examples/vue-radix-context-menu) | motion, animate, AnimatePresence | Context Menu built on Radix UI with Motion. |
| Radix: Dialog | [React M+](https://motion.dev/examples/react-radix-dialog) · [Vue](https://motion.dev/examples/vue-radix-dialog) | AnimatePresence, motion, animate, whileHover, whileTap, whilePress | Dialog built on Radix UI with Motion. |
| Radix: Dropdown Menu | [React M+](https://motion.dev/examples/react-radix-dropdown) · [Vue M+](https://motion.dev/examples/vue-radix-dropdown) | AnimatePresence, motion, animate, whileHover, whileTap, whileFocus, whilePress | Dropdown Menu built on Radix UI with Motion. |
| Radix: Radio Group | [React M+](https://motion.dev/examples/react-radix-radio-group) · [Vue M+](https://motion.dev/examples/vue-radix-radio-group) | AnimatePresence, motion, useMotionValue, useTransform, animate, whileHover, whileTap, whilePress, variants | Radio Group built on Radix UI with Motion. |
| Radix: Select | [React M+](https://motion.dev/examples/react-radix-select) · [Vue M+](https://motion.dev/examples/vue-radix-select) | motion, animate, whileHover, whileTap, AnimatePresence, whilePress | Select built on Radix UI with Motion. |
| Radix: Tooltip | [React M+](https://motion.dev/examples/react-radix-tooltip) · [Vue M+](https://motion.dev/examples/vue-radix-tooltip) | AnimatePresence, motion, animate | Tooltip built on Radix UI with Motion. |
| Toast: Stacked notifications | [React M+](https://motion.dev/examples/react-toast-stack) · [Vue M+](https://motion.dev/examples/vue-toast-stack) | AnimatePresence, motion, animate, whileHover, whileTap, whilePress | Toasts that stack back in depth; expand on hover. |
| usePresenceData | [React](https://motion.dev/examples/react-use-presence-data) | AnimatePresence, motion, animate, whileTap, whileFocus | Pass direction to exiting slides. |
| Warp overlay | [React M+](https://motion.dev/examples/react-warp-overlay) · [Vue M+](https://motion.dev/examples/vue-warp-overlay) | animate, AnimatePresence, motion, useMotionValue, useTransform, whileHover, whileTap, whilePress, variants | Overlay that warps the page behind it while open. |

## 11. SVG: line drawing, morphing, motion along a path

19 examples (13 free, 6 Motion+). Recipe: [svg](recipes.md#svg).

- **House rule:** `pathLength` / `pathOffset` are the accepted SVG exception to transform/opacity. Morphing needs a path interpolator (e.g. Flubber).
- **APIs:** `animate` with `pathLength`, `pathOffset`, `pathSpacing`, `svgEffect`

| Example | Links | Built with | Use it for / notes |
|---|---|---|---|
| Base UI: Checkbox | [React M+](https://motion.dev/examples/react-base-checkbox) | motion, useMotionValue, useTransform, animate, whileHover, whileTap | Checkbox built on Base UI with Motion. |
| Dots Morph Button | [React M+](https://motion.dev/examples/react-dots-morph-button) · [Vue M+](https://motion.dev/examples/vue-dots-morph-button) | motion, animate, whileHover, whileTap, whilePress | Menu icon that morphs dots into a cross. |
| Infinitely looping path | [JS](https://motion.dev/examples/js-svg-path-offset-loop) · [React](https://motion.dev/examples/react-svg-path-offset-loop) | animate, frame, motion | Dash travelling round an outline; ambient loaders. Stop it under reduced motion. |
| Loading: Infinite path drawing | [JS M+](https://motion.dev/examples/js-loading-infinite-path-drawing) | animate, motionValue | Infinite path drawing loader. |
| Motion along a path | [React](https://motion.dev/examples/react-motion-path) · [Vue](https://motion.dev/examples/vue-motion-path) | motion, animate | Element travelling along an SVG path. |
| Path drawing | [React](https://motion.dev/examples/react-path-drawing) · [Vue](https://motion.dev/examples/vue-path-drawing) | motion, animate, variants | Line art drawing itself in. |
| Path morphing | [React](https://motion.dev/examples/react-path-morphing) · [Vue](https://motion.dev/examples/vue-path-morphing) | animate, motion, useMotionValue, useTransform | One icon shape morphing into another (needs a path interpolator). |
| Radix: Checkbox | [React M+](https://motion.dev/examples/react-radix-checkbox) · [Vue M+](https://motion.dev/examples/vue-radix-checkbox) | motion, useMotionValue, useTransform, animate, whileHover, whileTap, whilePress | Checkbox built on Radix UI with Motion. |
| SVG loading spinner | [JS](https://motion.dev/examples/js-svg-loading-spinner) | animate, stagger | Rotating, drawing SVG spinner. |
| SVG path morphing | [JS](https://motion.dev/examples/js-svg-path-morphing) | animate | Shape-to-shape morph (needs a path interpolator). |
| Value transform & path drawing | [JS](https://motion.dev/examples/js-use-transform) · [React](https://motion.dev/examples/react-use-transform) · [Vue](https://motion.dev/examples/vue-use-transform) | drag, mapValue, motionValue, styleEffect, motion, useMotionValue, useTransform | Map one value (drag x) to another (path length). |

## 12. Text effects: split, typewriter, scramble, rolling labels

40 examples (3 free, 37 Motion+). Recipe: [text](recipes.md#text).

- **House rule:** Screen readers get one clean copy; masks keep descender room; run `site-qa/scripts/clip-check.mjs`. Motion+ `splitText` is paid, recipe 12 splits words itself.
- **APIs:** Motion+ `splitText`, `typewriter`, `scrambleText`; free: `animate` + `stagger` on your own spans

| Example | Links | Built with | Use it for / notes |
|---|---|---|---|
| Reveal text effect | [JS M+](https://motion.dev/examples/js-text-reveal) · [React M+](https://motion.dev/examples/react-text-reveal) · [Vue M+](https://motion.dev/examples/vue-text-reveal) | animate, hover, motion | Hidden label revealed on hover with a layout change. |
| Rolling text button | [React](https://motion.dev/examples/react-rolling-text-button) | motion, animate, variants | Label rolls to a duplicate on hover. |
| Rolling text button: Staggered | [React M+](https://motion.dev/examples/react-rolling-text-button-stagger) | animate, hover, stagger, splitText* | Per-letter rolling label on hover. |
| Scatter text | [React M+](https://motion.dev/examples/react-split-text-scatter) · [Vue M+](https://motion.dev/examples/vue-split-text-scatter) | animate, hover, splitText*, useMotionValue | Letters scatter on hover and settle back. |
| Scramble text | [JS M+](https://motion.dev/examples/js-scramble-text) · [React M+](https://motion.dev/examples/react-scramble-text) · [Vue M+](https://motion.dev/examples/vue-scramble-text) | scrambleText* | Text scrambling between words (Motion+). |
| Scramble text: Hover | [JS M+](https://motion.dev/examples/js-scramble-text-hover) · [React M+](https://motion.dev/examples/react-scramble-text-hover) · [Vue M+](https://motion.dev/examples/vue-scramble-text-hover) | hover, scrambleText* | Scramble text: hover. |
| Scramble text: Stagger from center | [JS M+](https://motion.dev/examples/js-scramble-text-stagger-center) · [React M+](https://motion.dev/examples/react-scramble-text-stagger-center) · [Vue M+](https://motion.dev/examples/vue-scramble-text-stagger-center) | stagger, scrambleText* | Scramble text: stagger from center. |
| Split text | [React M+](https://motion.dev/examples/react-split-text) · [Vue](https://motion.dev/examples/vue-split-text) | animate, stagger, splitText* | Letters revealed with split text. |
| Split Text | [JS M+](https://motion.dev/examples/js-split-text) | animate, stagger, splitText* | Motion+ splitText basics. |
| Split text Japanese | [JS M+](https://motion.dev/examples/js-split-text-japanese) · [React M+](https://motion.dev/examples/react-split-text-japanese) | animate, stagger, splitText* | Vertical Japanese text revealed by word (Motion+ splitText). |
| Split text languages and emoji | [JS M+](https://motion.dev/examples/js-split-text-languages) · [React M+](https://motion.dev/examples/react-split-text-languages) | animate, stagger, splitText* | Splitting non-Latin scripts and multi-part emoji safely (Motion+ splitText). |
| Split text mask reveal | [JS M+](https://motion.dev/examples/js-split-text-mask) · [React M+](https://motion.dev/examples/react-split-text-mask) | animate, stagger, splitText* | Heading lines revealed word by word from behind a mask (Motion+ splitText). Ours: recipe 12. |
| Split text resize | [JS M+](https://motion.dev/examples/js-split-text-resize) · [React M+](https://motion.dev/examples/react-split-text-resize) | animate, stagger, splitText* | Re-split on resize so line breaks stay right (Motion+ splitText). |
| Split Text: Scatter | [JS M+](https://motion.dev/examples/js-split-text-scatter) | animate, hover, splitText* | Split text: scatter. |
| Split Text: Wavy | [JS M+](https://motion.dev/examples/js-split-text-wavy) | animate, stagger, hover, splitText* | Split text: wavy. |
| Typewriter | [JS M+](https://motion.dev/examples/js-typewriter) · [React M+](https://motion.dev/examples/react-typewriter) · [Vue M+](https://motion.dev/examples/vue-typewriter) | typewriter*, Typewriter* | Typewriter text (Motion+). |
| Typewriter: Change Content | [JS M+](https://motion.dev/examples/js-typewriter-change-content) · [React M+](https://motion.dev/examples/react-typewriter-change-content) · [Vue M+](https://motion.dev/examples/vue-typewriter-change-content) | wrap, typewriter*, Typewriter* | Typewriter: change Content. |
| Typewriter: Natural Typing | [JS M+](https://motion.dev/examples/js-typewriter-natural-typing) · [React M+](https://motion.dev/examples/react-typewriter-natural-typing) · [Vue M+](https://motion.dev/examples/vue-typewriter-natural-typing) | wrap, typewriter*, Typewriter* | Typewriter: natural Typing. |
| Wavy text | [React M+](https://motion.dev/examples/react-split-text-wavy) · [Vue](https://motion.dev/examples/vue-split-text-wavy) | animate, stagger, splitText* | Letters bob in a wave; one-off emphasis only. |

## 13. Numbers and counters

17 examples (1 free, 16 Motion+). Recipe: [numbers](recipes.md#numbers).

- **House rule:** HTML holds the real final number; tabular figures; never invent stats.
- **APIs:** `animate(from, to, { onUpdate })`, Motion+ `AnimateNumber`

| Example | Links | Built with | Use it for / notes |
|---|---|---|---|
| Engagement stats | [React M+](https://motion.dev/examples/react-number-engagement-stats) · [Vue M+](https://motion.dev/examples/vue-number-engagement-stats) | AnimateNumber*, motion, animate, whileTap, variants, mix | Like/share counts ticking on change. |
| Line graph | [React M+](https://motion.dev/examples/react-line-graph) · [Vue M+](https://motion.dev/examples/vue-line-graph) | AnimateNumber*, Cursor*, AnimatePresence, motion, MotionConfig, animate, variants | Graph cursor with animated value read-out (Motion+ Cursor, AnimateNumber). |
| Number counter | [React M+](https://motion.dev/examples/react-number-counter) · [Vue M+](https://motion.dev/examples/vue-number-counter) | AnimateNumber*, LayoutGroup, motion, whileHover, whileTap, whileFocus, layout | Number counting to a new value. |
| Number formatting | [React M+](https://motion.dev/examples/react-number-formatting) · [Vue](https://motion.dev/examples/vue-number-formatting) | AnimateNumber*, motion, animate, whileFocus | Animated numbers with currency and rounding. |
| Number trend | [React M+](https://motion.dev/examples/react-number-trend) · [Vue M+](https://motion.dev/examples/vue-number-trend) | AnimateNumber*, motion, whileHover, whileTap, layoutId | Spin digits up or down depending on the change. |
| Price switcher | [React M+](https://motion.dev/examples/react-number-price-switcher) · [Vue M+](https://motion.dev/examples/vue-number-price-switcher) | AnimateNumber*, motion, animate, layoutId | Monthly/yearly price changing digits. |
| Radix: Slider with AnimateNumber | [React M+](https://motion.dev/examples/react-number-radix-slider) · [Vue M+](https://motion.dev/examples/vue-number-radix-slider) | AnimateNumber*, useMotionValue, useSpring, useVelocity | Slider with AnimateNumber built on Radix UI with Motion. |
| Typewriter: Exploding Countdown | [JS M+](https://motion.dev/examples/js-typewriter-explode) · [React M+](https://motion.dev/examples/react-typewriter-explode) · [Vue M+](https://motion.dev/examples/vue-typewriter-explode) | animate, mix, splitText*, typewriter*, wrap, Typewriter* | Typewriter: exploding Countdown. |

## 14. Carousels, sliders and tickers (marquee)

56 examples (0 free, 56 Motion+). Recipe: [ticker](recipes.md#ticker).

- **House rule:** Marquees pause on hover, focus and off-screen and have a Pause button. Carousels: native scroll-snap first, Motion for the flourish.
- **APIs:** Motion+ `Carousel` and `Ticker`; free: `animate` with `repeat: Infinity`, `scroll({ container, axis: "x" })`, `drag`

| Example | Links | Built with | Use it for / notes |
|---|---|---|---|
| Carousel | [React M+](https://motion.dev/examples/react-carousel) · [Vue M+](https://motion.dev/examples/vue-carousel) | motion, animate | Motion+ Carousel basics. |
| Carousel: Autoplay | [React M+](https://motion.dev/examples/react-carousel-autoplay) · [Vue M+](https://motion.dev/examples/vue-carousel-autoplay) | animate, motion, useMotionValue | Motion+ Carousel: autoplay. |
| Carousel: Coverflow | [React M+](https://motion.dev/examples/react-carousel-coverflow) · [Vue M+](https://motion.dev/examples/vue-carousel-coverflow) | motion, useTransform | Motion+ Carousel: coverflow. |
| Carousel: Free scroll | [React M+](https://motion.dev/examples/react-carousel-free-scroll) · [Vue M+](https://motion.dev/examples/vue-carousel-free-scroll) | motion | Motion+ Carousel: free scroll. |
| Carousel: iOS exposure slider | [React M+](https://motion.dev/examples/react-carousel-ios-exposure-slider) · [Vue M+](https://motion.dev/examples/vue-carousel-ios-exposure-slider) | frame, motion, useMotionValue, useMotionValueEvent, useTransform, animate, mix | Motion+ Carousel: iOS exposure slider. |
| Carousel: Lightbox | [React M+](https://motion.dev/examples/react-carousel-lightbox) · [Vue M+](https://motion.dev/examples/vue-carousel-lightbox) | AnimatePresence, motion, animate, whileHover, whileTap, whilePress, variants | Motion+ Carousel: lightbox. |
| Carousel: Loop | [React M+](https://motion.dev/examples/react-carousel-loop) · [Vue M+](https://motion.dev/examples/vue-carousel-loop) | (not listed) | Motion+ Carousel: loop. |
| Carousel: Offset-linked animations | [React M+](https://motion.dev/examples/react-carousel-item-offset) · [Vue M+](https://motion.dev/examples/vue-carousel-item-offset) | motion, useTransform | Motion+ Carousel: offset-linked animations. |
| Carousel: Pagination | [React M+](https://motion.dev/examples/react-carousel-pagination-arrows) · [Vue M+](https://motion.dev/examples/vue-carousel-pagination-arrows) | motion, whileHover, whileTap, LayoutGroup, whilePress | Motion+ Carousel: pagination. |
| Carousel: Pagination with page count | [React M+](https://motion.dev/examples/react-carousel-pagination-page-count) · [Vue M+](https://motion.dev/examples/vue-carousel-pagination-page-count) | motion, whileHover, whileTap, whilePress | Motion+ Carousel: pagination with page count. |
| Carousel: Parallax | [React M+](https://motion.dev/examples/react-carousel-parallax) · [Vue M+](https://motion.dev/examples/vue-carousel-parallax) | motion, useTransform, animate | Motion+ Carousel: parallax. |
| Carousel: Progress scrubber | [React M+](https://motion.dev/examples/react-carousel-progress-scrubber) · [Vue M+](https://motion.dev/examples/vue-carousel-progress-scrubber) | motion, useMotionValue, useMotionValueEvent, useTransform, drag | Motion+ Carousel: progress scrubber. |
| Carousel: RTL | [React M+](https://motion.dev/examples/react-carousel-rtl) · [Vue M+](https://motion.dev/examples/vue-carousel-rtl) | motion, animate | Motion+ Carousel: rTL. |
| Carousel: Scaling pagination dots | [React M+](https://motion.dev/examples/react-carousel-pagination-scaling) · [Vue M+](https://motion.dev/examples/vue-carousel-pagination-scaling) | motion, animate, whileHover, whileTap, layoutId, LayoutGroup, whilePress | Motion+ Carousel: scaling pagination dots. |
| Carousel: Thumbnail gallery | [React M+](https://motion.dev/examples/react-carousel-thumbnail-gallery) · [Vue M+](https://motion.dev/examples/vue-carousel-thumbnail-gallery) | motion, animate, whileHover, whileTap, whilePress | Motion+ Carousel: thumbnail gallery. |
| Carousel: Vertical | [React M+](https://motion.dev/examples/react-carousel-vertical) · [Vue M+](https://motion.dev/examples/vue-carousel-vertical) | motion, whileHover, whileTap, whilePress | Motion+ Carousel: vertical. |
| Image reveal slider | [JS M+](https://motion.dev/examples/js-image-reveal-slider) · [React M+](https://motion.dev/examples/react-image-reveal-slider) · [Vue M+](https://motion.dev/examples/vue-image-reveal-slider) | animate, drag, mapValue, motionValue, styleEffect, motion, useMotionValue, useTransform | Before/after slider driven by drag. |
| iOS slider | [JS M+](https://motion.dev/examples/js-ios-slider) · [React M+](https://motion.dev/examples/react-ios-slider) · [Vue M+](https://motion.dev/examples/vue-ios-slider) | animate, mix, motionValue, mapValue, transformValue, styleEffect, motion, useMotionValue, useTransform, whileFocus | Volume-style slider that stretches past its ends. |
| Ticker | [React M+](https://motion.dev/examples/react-ticker) · [Vue M+](https://motion.dev/examples/vue-ticker) | Ticker*, motion, whileHover, variants | Motion+ Ticker basics. |
| Ticker: Cursor | [React M+](https://motion.dev/examples/react-ticker-cursor) · [Vue M+](https://motion.dev/examples/vue-ticker-cursor) | Cursor*, Ticker*, AnimatePresence, motion, variants | Motion+ Ticker: cursor. |
| Ticker: Draggable | [React M+](https://motion.dev/examples/react-ticker-draggable) · [Vue M+](https://motion.dev/examples/vue-ticker-draggable) | Ticker*, motion, useMotionValue, drag | Motion+ Ticker: draggable. |
| Ticker: Overflow | [React M+](https://motion.dev/examples/react-ticker-overflow) · [Vue M+](https://motion.dev/examples/vue-ticker-overflow) | Ticker*, motion | Motion+ Ticker: overflow. |
| Ticker: RTL | [React M+](https://motion.dev/examples/react-ticker-rtl) · [Vue M+](https://motion.dev/examples/vue-ticker-rtl) | Ticker*, motion, useTransform, layout | Motion+ Ticker: rTL. |
| Ticker: Scroll | [React M+](https://motion.dev/examples/react-ticker-scroll) · [Vue M+](https://motion.dev/examples/vue-ticker-scroll) | Ticker*, motion, useScroll, useTransform, onViewportEnter, whileInView | Motion+ Ticker: scroll. |
| Ticker: Text hover effect | [React M+](https://motion.dev/examples/react-ticker-text-hover-effect) · [Vue M+](https://motion.dev/examples/vue-ticker-text-hover-effect) | Ticker*, AnimatePresence, motion, animate | Motion+ Ticker: text hover effect. |
| Ticker: UseTickerItem | [React M+](https://motion.dev/examples/react-ticker-use-ticker-item) · [Vue M+](https://motion.dev/examples/vue-ticker-use-ticker-item) | Ticker*, motion, useTransform | Motion+ Ticker: useTickerItem. |
| Ticker: Vertical scrolling | [React M+](https://motion.dev/examples/react-ticker-y-axis) · [Vue M+](https://motion.dev/examples/vue-ticker-y-axis) | Ticker* | Motion+ Ticker: vertical scrolling. |

## 15. Galleries: 3D arrangements (Motion+ Gallery)

28 examples (0 free, 28 Motion+). Recipe: [coverflow](recipes.md#coverflow).

- **House rule:** All Motion+ (React). For a free version build a scroll-snap strip with per-item scroll-linked transforms (recipe 15).
- **APIs:** Motion+ `Gallery` with arrangements (`barrel`, `helix`, `sphere`, `ring`, `coverflow`, `grid`, `list`, `stack`) and modifiers (`tilt`, `ripple`)

| Example | Links | Built with | Use it for / notes |
|---|---|---|---|
| Gallery: Archive | [React M+](https://motion.dev/examples/react-gallery-archive) | Gallery*, galleryDetail*, list*, ripple*, useGallery*, useGalleryLastSelected*, motion, useTransform | Motion+ Gallery demo: archive. |
| Gallery: Backstage | [React M+](https://motion.dev/examples/react-gallery-backstage) | Gallery*, galleryDetail*, ring*, useGallery*, useGalleryLastSelected*, motion, useMotionValue, useTransform | Motion+ Gallery demo: backstage. |
| Gallery: Barrel | [React M+](https://motion.dev/examples/react-gallery-barrel) | barrel*, Gallery*, animate, motion, useMotionValue | Motion+ Gallery demo: barrel. |
| Gallery: Cards | [React M+](https://motion.dev/examples/react-gallery-cards) | Gallery*, stack*, tilt* | Motion+ Gallery demo: cards. |
| Gallery: Coverflow | [React M+](https://motion.dev/examples/react-gallery-coverflow) | coverflow*, Gallery* | Motion+ Gallery demo: coverflow. |
| Gallery: Depth of field | [React M+](https://motion.dev/examples/react-gallery-depth-of-field) | barrel*, Gallery*, galleryDetail*, helix*, sphere*, useMotionValue | Motion+ Gallery demo: depth of field. |
| Gallery: Detail | [React M+](https://motion.dev/examples/react-gallery-detail) | Gallery*, galleryDetail*, grid*, motion, animate | Motion+ Gallery demo: detail. |
| Gallery: Faces | [React M+](https://motion.dev/examples/react-gallery-faces) | Gallery*, sphere* | Motion+ Gallery demo: faces. |
| Gallery: Film | [React M+](https://motion.dev/examples/react-gallery-film) | coverflow*, Gallery*, galleryDetail*, useGallery*, useGalleryLastSelected*, motion, useMotionValue, useTransform | Motion+ Gallery demo: film. |
| Gallery: Fittings | [React M+](https://motion.dev/examples/react-gallery-fittings) | barrel*, Gallery*, galleryDetail*, useGallery*, useGalleryLastSelected*, motion, useMotionValue, useTransform | Motion+ Gallery demo: fittings. |
| Gallery: Fruit drinks | [React M+](https://motion.dev/examples/react-gallery-fruit-drinks) | barrel*, Gallery*, galleryDetail*, useGallery*, useGalleryLastSelected*, motion, useMotionValue, useTransform, animate | Motion+ Gallery demo: fruit drinks. |
| Gallery: Grid | [React M+](https://motion.dev/examples/react-gallery-grid) | grid*, Gallery* | Motion+ Gallery demo: grid. |
| Gallery: Helix | [React M+](https://motion.dev/examples/react-gallery-helix) | helix*, Gallery* | Motion+ Gallery demo: helix. |
| Gallery: Ice lollies | [React M+](https://motion.dev/examples/react-gallery-ice-lollies) | Gallery*, stack*, tilt*, AnimatePresence, motion, animate | Motion+ Gallery demo: ice lollies. |
| Gallery: List | [React M+](https://motion.dev/examples/react-gallery-list) | list*, Gallery* | Motion+ Gallery demo: list. |
| Gallery: Objects | [React M+](https://motion.dev/examples/react-gallery-objects) | Gallery*, galleryReveal*, grid*, useGallery*, useGalleryLastSelected*, motion, useMotionValue, useTransform | Motion+ Gallery demo: objects. |
| Gallery: Odd lights | [React M+](https://motion.dev/examples/react-gallery-odd-lights) | Gallery*, galleryReveal*, grid*, useGallery*, useGalleryLastSelected*, motion, useMotionValue, useTransform | Motion+ Gallery demo: odd lights. |
| Gallery: Odd lights coverflow | [React M+](https://motion.dev/examples/react-gallery-odd-lights-coverflow) | coverflow*, Gallery*, galleryDetail*, useGallery*, useGalleryLastSelected*, motion, useMotionValue, useTransform | Motion+ Gallery demo: odd lights coverflow. |
| Gallery: Playground | [React M+](https://motion.dev/examples/react-gallery-playground) | barrel*, contract*, coverflow*, expand*, fade*, Gallery*, galleryDetail*, galleryReveal*, grid*, helix*, list*, ring*, ripple*, scatter*, slideAlong*, sphere*, stack*, tilt*, useGallery*, useGalleryLastSelected*, motion, useTransform, drag | Motion+ Gallery demo: playground. |
| Gallery: Presence | [React M+](https://motion.dev/examples/react-gallery-presence) | contract*, expand*, fade*, Gallery*, ring*, scatter*, slideAlong* | Motion+ Gallery demo: presence. |
| Gallery: Reveal | [React M+](https://motion.dev/examples/react-gallery-reveal) | coverflow*, Gallery*, galleryReveal*, useGallery*, useGalleryLastSelected*, motion, useTransform | Motion+ Gallery demo: reveal. |
| Gallery: Ring | [React M+](https://motion.dev/examples/react-gallery-ring) | ring*, Gallery* | Motion+ Gallery demo: ring. |
| Gallery: Ripple | [React M+](https://motion.dev/examples/react-gallery-ripple) | Gallery*, list*, ripple* | Motion+ Gallery demo: ripple. |
| Gallery: Runway | [React M+](https://motion.dev/examples/react-gallery-runway) | Gallery*, galleryDetail*, helix*, motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform, drag | Motion+ Gallery demo: runway. |
| Gallery: Showcase | [React M+](https://motion.dev/examples/react-gallery-showcase) | barrel*, contract*, coverflow*, expand*, fade*, Gallery*, galleryDetail*, grid*, helix*, list*, ring*, ripple*, scatter*, slideAlong*, sphere*, stack*, useGallery*, useGalleryLastSelected*, motion, useTransform | Motion+ Gallery demo: showcase. |
| Gallery: Sphere | [React M+](https://motion.dev/examples/react-gallery-sphere) | sphere*, Gallery* | Motion+ Gallery demo: sphere. |
| Gallery: Stack | [React M+](https://motion.dev/examples/react-gallery-stack) | stack*, Gallery* | Motion+ Gallery demo: stack. |
| Gallery: Tilt | [React M+](https://motion.dev/examples/react-gallery-tilt) | Gallery*, list*, tilt* | Motion+ Gallery demo: tilt. |

## 16. Page transitions (curtains)

25 examples (0 free, 25 Motion+). Recipe: [curtain](recipes.md#curtain).

- **House rule:** All Motion+ `curtains`. Free: recipe 16 (cover, swap, reveal) or CSS `@view-transition { navigation: auto; }` for multi-page sites.
- **APIs:** Motion+ `curtains` / `useCurtains` with `wipe`, `iris`, `blinds`, `doors`, `pixels`, `shutter`, `staggerWipe`, `clipWipe`, `fade`

| Example | Links | Built with | Use it for / notes |
|---|---|---|---|
| Curtains: Blinds | [JS M+](https://motion.dev/examples/js-curtains-blinds) · [React M+](https://motion.dev/examples/react-curtains-blinds) | curtains*, blinds*, useCurtains* | Motion+ curtains page transition, blinds effect. |
| Curtains: Clip wipe | [JS M+](https://motion.dev/examples/js-curtains-clip-wipe) · [React M+](https://motion.dev/examples/react-curtains-clip-wipe) | curtains*, clipWipe*, useCurtains* | Motion+ curtains page transition, clip wipe effect. |
| Curtains: Doors | [JS M+](https://motion.dev/examples/js-curtains-doors) · [React M+](https://motion.dev/examples/react-curtains-doors) | curtains*, doors*, useCurtains* | Motion+ curtains page transition, doors effect. |
| Curtains: Fade | [JS M+](https://motion.dev/examples/js-curtains-fade) · [React M+](https://motion.dev/examples/react-curtains-fade) | curtains*, fade*, useCurtains* | Motion+ curtains page transition, fade effect. |
| Curtains: Iris | [JS M+](https://motion.dev/examples/js-curtains-iris) · [React M+](https://motion.dev/examples/react-curtains-iris) | curtains*, iris*, useCurtains* | Motion+ curtains page transition, iris effect. |
| Curtains: Iris from click | [JS M+](https://motion.dev/examples/js-curtains-iris-click) · [React M+](https://motion.dev/examples/react-curtains-iris-click) | curtains*, iris*, useCurtains* | Motion+ curtains page transition, iris from click effect. |
| Curtains: Mixed effects | [JS M+](https://motion.dev/examples/js-curtains-mixed) · [React M+](https://motion.dev/examples/react-curtains-mixed) | curtains*, fade*, wipe*, clipWipe*, iris*, doors*, pixels*, blinds*, shutter*, staggerWipe*, useCurtains* | Motion+ curtains page transition, mixed effects effect. |
| Curtains: Pixels | [JS M+](https://motion.dev/examples/js-curtains-pixels) · [React M+](https://motion.dev/examples/react-curtains-pixels) | curtains*, pixels*, useCurtains* | Motion+ curtains page transition, pixels effect. |
| Curtains: Scope | [JS M+](https://motion.dev/examples/js-curtains-scope) · [React M+](https://motion.dev/examples/react-curtains-scope) | curtains*, wipe*, useCurtains* | Motion+ curtains page transition, scope effect. |
| Curtains: Showcase | [JS M+](https://motion.dev/examples/js-curtains-showcase) | curtains*, blinds*, iris*, wipe*, clipWipe*, pixels*, doors*, shutter*, staggerWipe*, splitText*, scrambleText*, animate, stagger | Motion+ curtains page transition, showcase effect. |
| Curtains: Shutter | [JS M+](https://motion.dev/examples/js-curtains-shutter) · [React M+](https://motion.dev/examples/react-curtains-shutter) | curtains*, shutter*, useCurtains* | Motion+ curtains page transition, shutter effect. |
| Curtains: Stagger wipe | [JS M+](https://motion.dev/examples/js-curtains-stagger-wipe) · [React M+](https://motion.dev/examples/react-curtains-stagger-wipe) | curtains*, staggerWipe*, useCurtains* | Motion+ curtains page transition, stagger wipe effect. |
| Curtains: Wipe | [JS M+](https://motion.dev/examples/js-curtains-wipe) · [React M+](https://motion.dev/examples/react-curtains-wipe) | curtains*, wipe*, useCurtains* | Motion+ curtains page transition, wipe effect. |

## 17. 3D: CSS tilt, Three.js, WebGPU and FX depth

30 examples (19 free, 11 Motion+). Recipe: [tilt](recipes.md#tilt).

- **House rule:** CSS 3D (perspective + rotateX/Y) is free and in our build. Three.js / vgpu effects are free (`motion/three`, `motion/vgpu`) but need a bundler, the 3D library and a heavy canvas: signature moves only, with a static fallback image.
- **APIs:** `springValue`, `styleEffect`, `useSpring`, `useAnimationFrame`; `threeEffect` (`motion/three`), `vgpuEffect` (`motion/vgpu`), Motion+ `<motion-fx>`

| Example | Links | Built with | Use it for / notes |
|---|---|---|---|
| FX: Depth deck | [JS M+](https://motion.dev/examples/js-fx-depth-deck) · [React M+](https://motion.dev/examples/react-fx-depth-deck) | animate, motion | Motion+ <motion-fx> canvas effect: depth deck. |
| FX: Tilt-shift | [JS M+](https://motion.dev/examples/js-fx-tilt-shift) · [React M+](https://motion.dev/examples/react-fx-tilt-shift) | animate, motionValue, springValue, useMotionValue, useSpring | Motion+ <motion-fx> canvas effect: tilt-shift. |
| Spinning 3D cube | [React](https://motion.dev/examples/react-use-animation-frame) | (not listed) | Per-frame 3D cube rotation. |
| Three.js: Fractal topography | [JS](https://motion.dev/examples/js-three-shader-topography) | animate, frame, threeEffect | Motion animating Three.js: fractal topography. Extra library, heavy canvas. |
| Three.js: Materials | [JS](https://motion.dev/examples/js-three-materials) | animate, frame, threeEffect | Motion animating Three.js: materials. Extra library, heavy canvas. |
| Three.js: Motion values | [JS](https://motion.dev/examples/js-three-motion-values) | frame, springValue, transformValue, threeEffect | Motion animating Three.js: motion values. Extra library, heavy canvas. |
| Three.js: Ocarina of Time watercolour | [JS M+](https://motion.dev/examples/js-threejs-ocarina-watercolour) · [React M+](https://motion.dev/examples/react-threejs-ocarina-watercolour) | animate, frame, hover, press, motionValue, springValue, transformValue, threeEffect, AnimatePresence, motion, useMotionValue, useSpring, useTransform, usePointerPosition* | Motion animating Three.js: ocarina of Time watercolour. Extra library, heavy canvas. |
| Three.js: OrbitControls | [JS](https://motion.dev/examples/js-three-orbit) | animate, frame, motionValue, press | Motion animating Three.js: orbitControls. Extra library, heavy canvas. |
| Three.js: Scroll-driven logo | [JS](https://motion.dev/examples/js-three-scroll) | frame, motionValue, scroll, transformValue, threeEffect | Motion animating Three.js: scroll-driven logo. Extra library, heavy canvas. |
| Three.js: Sequences and stagger | [JS](https://motion.dev/examples/js-three-sequence) | animate, frame, stagger, threeEffect | Motion animating Three.js: sequences and stagger. Extra library, heavy canvas. |
| Three.js: Shader lens | [JS](https://motion.dev/examples/js-three-uniforms) | animate, frame, threeEffect | Motion animating Three.js: shader lens. Extra library, heavy canvas. |
| Three.js: Three.js | [JS](https://motion.dev/examples/js-three) | animate, frame, threeEffect | Motion animating a basic Three.js scene. |
| Three.js: TSL particle morph | [JS](https://motion.dev/examples/js-three-tsl) | animate, frame, motionValue, press, transformValue, threeEffect | Motion animating Three.js: tSL particle morph. Extra library, heavy canvas. |
| Tilt card | [JS M+](https://motion.dev/examples/js-tilt-card) · [React M+](https://motion.dev/examples/react-tilt-card) · [Vue M+](https://motion.dev/examples/vue-tilt-card) | animate, frame, motion, useSpring | Card tilting toward the pointer in 3D. |
| vgpu: Cameras, lights and controls | [JS](https://motion.dev/examples/js-vgpu-camera) | animate, frame, press, vgpuEffect | Motion animating a WebGPU (vgpu) scene: cameras, lights and controls. Extra library, heavy canvas. |
| vgpu: Colours | [JS](https://motion.dev/examples/js-vgpu-colours) | animate, frame, motionValue, vgpuEffect | Motion animating a WebGPU (vgpu) scene: colours. Extra library, heavy canvas. |
| vgpu: Effect bindings | [JS](https://motion.dev/examples/js-vgpu-effect) | animate, frame, motionValue, press, vgpuEffect | Motion animating a WebGPU (vgpu) scene: effect bindings. Extra library, heavy canvas. |
| vgpu: Majora’s Mask watercolour | [JS M+](https://motion.dev/examples/js-vgpu-majora-watercolour) · [React M+](https://motion.dev/examples/react-vgpu-majora-watercolour) | animate, frame, hover, press, motionValue, springValue, transformValue, vgpuEffect, AnimatePresence, motion, useMotionValue, useSpring, useTransform, usePointerPosition* | Motion animating a WebGPU (vgpu) scene: majora’s Mask watercolour. Extra library, heavy canvas. |
| vgpu: Motion values | [JS](https://motion.dev/examples/js-vgpu-motion-values) | animate, frame, motionValue, vgpuEffect | Motion animating a WebGPU (vgpu) scene: motion values. Extra library, heavy canvas. |
| vgpu: Orbit | [JS](https://motion.dev/examples/js-vgpu-orbit) | animate, frame, motionValue, press | Motion animating a WebGPU (vgpu) scene: orbit. Extra library, heavy canvas. |
| vgpu: Scene nodes | [JS](https://motion.dev/examples/js-vgpu-scene) | animate, frame, hover, motionValue, press, springValue, vgpuEffect | Motion animating a WebGPU (vgpu) scene: scene nodes. Extra library, heavy canvas. |
| vgpu: Sequences and stagger | [JS](https://motion.dev/examples/js-vgpu-sequence) | animate, frame, stagger, vgpuEffect | Motion animating a WebGPU (vgpu) scene: sequences and stagger. Extra library, heavy canvas. |
| vgpu: Shared uniforms | [JS](https://motion.dev/examples/js-vgpu-uniforms) | animate, frame, motionValue, press, springValue, vgpuEffect | Motion animating a WebGPU (vgpu) scene: shared uniforms. Extra library, heavy canvas. |
| vgpu: Vectors | [JS](https://motion.dev/examples/js-vgpu-vectors) | frame, motionValue, springValue, transformValue, vgpuEffect | Motion animating a WebGPU (vgpu) scene: vectors. Extra library, heavy canvas. |

## 18. Loading, progress and FX

39 examples (9 free, 30 Motion+). Recipe: [loading](recipes.md#loading).

- **House rule:** Loaders run only while visible and stop under reduced motion (show text). Progress reflects real values.
- **APIs:** `animate` with `repeat`, `inView`, Motion+ `AnimateSuspense`, Motion+ `<motion-fx>` (`motionBlur`, `lensBlur`)

| Example | Links | Built with | Use it for / notes |
|---|---|---|---|
| AnimateSuspense: Loading comments | [React M+](https://motion.dev/examples/react-animate-suspense) | AnimateSuspense*, motion, animate | Motion+ AnimateSuspense: loading comments. |
| AnimateSuspense: Skeleton crossfade | [React M+](https://motion.dev/examples/react-animate-suspense-pop-layout) | AnimateSuspense*, motion, animate | Motion+ AnimateSuspense: skeleton crossfade. |
| AnimateSuspense: Wait for exit | [React M+](https://motion.dev/examples/react-animate-suspense-wait) | AnimateSuspense*, motion, animate, variants | Motion+ AnimateSuspense: wait for exit. |
| Base UI: Progress | [React M+](https://motion.dev/examples/react-base-progress) | animate, motion, useMotionValue, useTransform | Progress built on Base UI with Motion. |
| Fill text | [JS M+](https://motion.dev/examples/js-loading-fill-text) · [React M+](https://motion.dev/examples/react-loading-fill-text) · [Vue M+](https://motion.dev/examples/vue-loading-fill-text) | animate, transform, motion, useSpring, useTransform | Text filling with colour as a loader. |
| FX: Deeper elements | [JS M+](https://motion.dev/examples/js-fx-deep-list) · [React M+](https://motion.dev/examples/react-fx-deep-list) | animate, stagger, AnimatePresence, motion, variants | Motion+ <motion-fx> canvas effect: deeper elements. |
| FX: Fallback styles | [JS M+](https://motion.dev/examples/js-fx-fallback) · [React M+](https://motion.dev/examples/react-fx-fallback) | animate, motion | Motion+ <motion-fx> canvas effect: fallback styles. |
| FX: Layout shuffle | [JS M+](https://motion.dev/examples/js-fx-layout-shuffle) · [React M+](https://motion.dev/examples/react-fx-layout-shuffle) | animateLayout, motion | Motion+ <motion-fx> canvas effect: layout shuffle. |
| FX: Motion blur | [JS M+](https://motion.dev/examples/js-fx-motion-blur) · [React M+](https://motion.dev/examples/react-fx-motion-blur) | animate, motion | Motion+ <motion-fx> canvas effect: motion blur. |
| FX: Rack focus | [JS M+](https://motion.dev/examples/js-fx-rack-focus) · [React M+](https://motion.dev/examples/react-fx-rack-focus) | animate, motionValue, motion, useMotionValue, useTransform | Motion+ <motion-fx> canvas effect: rack focus. |
| FX: Spin blur | [JS M+](https://motion.dev/examples/js-fx-spin-blur) · [React M+](https://motion.dev/examples/react-fx-spin-blur) | animate, motionValue, motion, useMotionValue, useMotionValueEvent | Motion+ <motion-fx> canvas effect: spin blur. |
| Loading overlay | [JS M+](https://motion.dev/examples/js-loading-line-reveal) · [React M+](https://motion.dev/examples/react-loading-line-reveal) · [Vue M+](https://motion.dev/examples/vue-loading-line-reveal) | animate, transform, motion, useMotionValue, useMotionValueEvent, useSpring, useTransform | Full-screen loader revealed away with a clip-path line. |
| Loading progress bar | [JS M+](https://motion.dev/examples/js-loading-progress-bar) · [React M+](https://motion.dev/examples/react-loading-progress-bar) · [Vue M+](https://motion.dev/examples/vue-loading-progress-bar) | animate, transform, motion, useSpring | Indeterminate bar loader; prefer real progress where known. |
| Loading ripple | [JS M+](https://motion.dev/examples/js-loading-ripple) · [React M+](https://motion.dev/examples/react-loading-ripple) · [Vue M+](https://motion.dev/examples/vue-loading-ripple) | animate, stagger, motion | Ripple rings loader. |
| Loading: Circle spinner | [JS](https://motion.dev/examples/js-loading-circle-spinner) · [React](https://motion.dev/examples/react-loading-circle-spinner) · [Vue](https://motion.dev/examples/vue-loading-circle-spinner) | animate, motion | Circle spinner loader. |
| Loading: Jumping dots | [JS](https://motion.dev/examples/js-loading-jumping-dots) · [React](https://motion.dev/examples/react-loading-jumping-dots) · [Vue](https://motion.dev/examples/vue-loading-jumping-dots) | animate, stagger, motion, variants | Jumping dots loader. |
| Loading: Pulse dots | [JS](https://motion.dev/examples/js-loading-three-dots-pulse) · [React](https://motion.dev/examples/react-loading-three-dots-pulse) · [Vue](https://motion.dev/examples/vue-loading-three-dots-pulse) | animate, stagger, motion, variants | Pulse dots loader. |
| Radix: Progress | [React M+](https://motion.dev/examples/react-radix-progress) · [Vue M+](https://motion.dev/examples/vue-radix-progress) | animate, motion, useMotionValue, useTransform | Progress built on Radix UI with Motion. |
