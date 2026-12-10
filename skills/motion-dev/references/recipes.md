# Motion recipes

One tested recipe per technique group in [examples-catalogue.md](examples-catalogue.md). The vanilla code below is copied
verbatim from [`examples/recipes.js`](../examples/recipes.js), which runs in [`examples/gallery.html`](../examples/gallery.html)
and is checked by `scripts/verify-gallery.mjs` (normal, reduced-motion and JavaScript-off passes). If you change a recipe, change
`recipes.js`, re-run the verifier, then update the block here.

Every recipe follows the house rules: Motion only, transform and opacity only (SVG `pathLength` excepted), start states set by
JS so no-JS shows the finished page, nothing (or only the DOM change) under `prefers-reduced-motion`, and whatever opens out
folds back in.

## Setup (vanilla)
```html
<script src="assets/motion.js" defer></script>        <!-- vendor/motion/motion.js, self-hosted -->
<script src="assets/scroll-smooth.js" defer></script>  <!-- from this skill: smooths scroll-linked scenes -->
<script src="assets/site.js" defer></script>           <!-- your recipes -->
```
Shared helpers at the top of `site.js` (every recipe below uses them):
```js
(function () {
  "use strict";
  var M = window.Motion;
  if (!M) return; // no Motion: the page stays in its finished, static state

  const { animate, scroll, inView, stagger, hover, press, spring, drag, animateLayout, animateView,
    motionValue, springValue, mapValue, styleEffect } = M;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const EASE = [0.22, 1, 0.36, 1];
  const SPRING = { type: spring, stiffness: 380, damping: 30 };
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const start = (els, keyframes) => animate(els, keyframes, { duration: 0 }); // set a start state through Motion

  // …recipes go here…
})();
```

## Setup (React, the `web-app` / `fullstack` templates)
`npm install motion`, import from `motion/react`. Wrap the app once so every `motion` component respects the OS setting:
```jsx
import { MotionConfig } from "motion/react";
<MotionConfig reducedMotion="user">{children}</MotionConfig>
```
`reducedMotion="user"` drops transform and layout animations for users who ask (opacity still fades). For anything that
must not run at all (loops, counters, parallax), also check `useReducedMotion()`. Server-rendered HTML must already show
final content: prefer `whileInView` with `initial` only on elements that are fine to start hidden for a frame, or skip the
entrance entirely when `useReducedMotion()` is true.

---

<a id="sequence"></a>
## 1. Sequence and stagger
**Use for:** a section or card row arriving, a hero's secondary lines, a state change that has several beats. Never start the hero's largest element at `opacity: 0` (SKILL.md rule 12). Catalogue group 1.

```html
<section data-recipe="sequence">
  <h3 data-seq-title>A short timeline</h3>
  <div class="row"><div class="card" data-seq-item>One</div><div class="card" data-seq-item>Two</div>…</div>
  <button data-replay>Replay</button>
</section>
```
```js
// 1. Sequence + stagger: a short timeline that plays when the block is first seen; "Replay" runs it again.
$$("[data-recipe=sequence]").forEach((root) => {
  if (reduce) return;
  const title = root.querySelector("[data-seq-title]");
  const items = $$("[data-seq-item]", root);
  const play = () => animate([
    [title, { opacity: [0, 1], y: [16, 0] }, { duration: 0.6, ease: EASE }],
    [items, { opacity: [0, 1], y: [24, 0], scale: [0.96, 1] }, { duration: 0.7, ease: EASE, delay: stagger(0.08), at: "-0.3" }],
  ]);
  start([title, ...items], { opacity: 0 });
  inView(root, () => { play(); }, { amount: 0.4 });
  root.querySelector("[data-replay]")?.addEventListener("click", play);
});
```
React:
```jsx
import { motion, stagger } from "motion/react";
const row = { hidden: {}, show: { transition: { delayChildren: stagger(0.08) } } };
const item = { hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] } } };
<motion.div variants={row} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.4 }}>
  {cards.map((c) => <motion.div key={c.id} variants={item}>{c.title}</motion.div>)}
</motion.div>
```

<a id="reveal"></a>
## 2. Scroll-triggered reveal
**Use for:** sections and cards fading up once as they arrive. One reveal style per page. Catalogue group 2.

```html
<section data-recipe="reveal">
  <div class="row" data-reveal-group><div data-reveal>…</div><div data-reveal>…</div></div>
</section>
```
```js
// 2. Scroll-triggered reveal: each group fades up once, children staggered, when 30% of it is in view.
$$("[data-recipe=reveal]").forEach((root) => {
  if (reduce) return;
  $$("[data-reveal-group]", root).forEach((group) => {
    const els = $$("[data-reveal]", group);
    start(els, { opacity: 0, y: 24 });
    inView(group, () => {
      animate(els, { opacity: 1, y: 0 }, { duration: 0.9, ease: EASE, delay: stagger(0.09) });
    }, { amount: 0.3, margin: "0px 0px -10% 0px" });
  });
});
```
React:
```jsx
<motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }}
  viewport={{ once: true, amount: 0.3, margin: "0px 0px -10% 0px" }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
```

<a id="scroll-linked"></a>
## 3. Scroll-linked: progress, parallax, pinned open/hold/close
**Use for:** reading progress, depth in a hero, a pinned scene that opens out and folds back (rule 8), horizontal galleries
inside a pin. Catalogue group 3.

```html
<div class="progress" data-scroll-progress hidden></div>            <!-- fixed bar, transform-origin: left -->
<section data-recipe="parallax"><div class="layer" data-speed="1"></div><div class="layer" data-speed="-0.6"></div>…</section>
<section data-recipe="pin">
  <div class="pin-sticky"><div class="pin-stage"><div data-pin-card>Plan</div><div data-pin-card>Build</div><div data-pin-card>Ship</div></div></div>
</section>
```
CSS turns the pin on only when JS adds `.is-pinned` (no-JS and reduced motion get a plain row of cards):
```css
[data-recipe=pin].is-pinned { height: 260svh; }
[data-recipe=pin].is-pinned .pin-sticky { position: sticky; top: 0; height: 100svh; display: grid; place-items: center; }
[data-recipe=pin].is-pinned .pin-card { position: absolute; inset: 0; }
[data-recipe=pin].is-pinned + section { margin-top: -30svh; } /* next section overlaps the fold-back */
```
```js
// 3a. Page progress bar (decorative, hidden without JS). 3b. Parallax layers inside a section.
// 3c. Pinned stage: cards open out, hold, and fold back in before the next section arrives.
const bar = document.querySelector("[data-scroll-progress]");
if (bar && !reduce) {
  bar.hidden = false;
  scroll(animate(bar, { scaleX: [0, 1] }, { ease: "linear" }));
}
$$("[data-recipe=parallax]").forEach((root) => {
  if (reduce) return;
  $$("[data-speed]", root).forEach((layer) => {
    const d = 80 * Number(layer.dataset.speed);
    scroll(animate(layer, { y: [-d, d] }, { ease: "linear" }), { target: root, offset: ["start end", "end start"] });
  });
});
$$("[data-recipe=pin]").forEach((root) => {
  if (reduce) return;
  root.classList.add("is-pinned"); // CSS gives the tall section and sticky stage only when motion runs
  const cards = $$("[data-pin-card]", root);
  const mid = (cards.length - 1) / 2;
  const seg = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
  const ease = (t) => t * t * (3 - 2 * t);
  scroll((p) => {
    const open = p < 0.5 ? ease(seg(p, 0.08, 0.4)) : 1 - ease(seg(p, 0.7, 0.95)); // open, hold, close
    cards.forEach((card, i) => {
      const k = i - mid;
      card.style.transform = `translateX(${k * 105 * open}%) rotate(${k * 5 * open}deg)`;
    });
  }, { target: root, offset: ["start start", "end end"] });
});
```
React:
```jsx
import { motion, useScroll, useTransform, useSpring, useReducedMotion } from "motion/react";
const ref = useRef(null);
const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
const p = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });        // the smoothing scroll-smooth.js gives vanilla
const open = useTransform(p, [0.08, 0.4, 0.7, 0.95], [0, 1, 1, 0]);             // open, hold, close
const x = useTransform(open, (o) => `${k * 105 * o}%`);                          // per card, k = index - middle
const reduce = useReducedMotion();
<section ref={ref} style={{ height: reduce ? "auto" : "260svh" }}>…<motion.div style={reduce ? undefined : { x }} />…</section>
```

<a id="gestures"></a>
## 4. Hover and press
**Use for:** buttons, cards, toggles, "add to basket" feedback. Catalogue group 4.

```html
<section data-recipe="gestures"><button data-lift data-press>Hover or press me</button><div class="card" data-lift tabindex="0">…</div></section>
```
```js
// 4. Hover lift and press squash on springs. hover() ignores touch emulation; press() handles keyboard (Enter).
$$("[data-recipe=gestures]").forEach((root) => {
  if (reduce) return;
  hover($$("[data-lift]", root), (el) => {
    animate(el, { y: -4 }, SPRING);
    return () => animate(el, { y: 0 }, SPRING);
  });
  press($$("[data-press]", root), (el) => {
    animate(el, { scale: 0.96 }, SPRING);
    return () => animate(el, { scale: 1 }, SPRING);
  });
});
```
React:
```jsx
<motion.button whileHover={{ y: -4 }} whileTap={{ scale: 0.96 }} transition={{ type: "spring", stiffness: 380, damping: 30 }} />
```
`press()` also takes `{ hold, count, repeat }` for long-press, double-tap and press-and-hold steppers (see the catalogue's
"Long press", "Double tap to like", "Press and hold to repeat"); always show a visible alternative for hidden gestures.

<a id="drag"></a>
## 5. Drag
**Use for:** draggable toys, sliders, sheets, swipe decks. Catalogue group 5.

```html
<section data-recipe="drag"><div class="bounds" data-drag-bounds><div class="handle" data-drag></div></div></section>
```
`.handle { touch-action: none; }` so touch drags don't scroll the page.
```js
// 5. Drag inside a box, elastic at the edges, springs home on release. Direct manipulation stays on under
//    reduced motion, without momentum or overshoot. Real swipe UIs also need buttons for keyboard users.
$$("[data-recipe=drag]").forEach((root) => {
  drag(root.querySelector("[data-drag]"), {
    constraints: root.querySelector("[data-drag-bounds]"),
    elastic: reduce ? 0 : 0.2,
    momentum: !reduce,
    snapToOrigin: true,
  });
});
```
React:
```jsx
const bounds = useRef(null);
<div ref={bounds}><motion.div drag dragConstraints={bounds} dragElastic={0.2} dragSnapToOrigin /></div>
```
Reordering lists: `Reorder.Group` / `Reorder.Item` in React and Vue; in vanilla, update the DOM on drop and let
`animateLayout` (recipe 8) glide the rest.

<a id="pointer"></a>
## 6. Pointer follow and magnetic button
**Use for:** a soft spotlight in one panel, a magnetic call-to-action. Decorative only. Catalogue group 6.

```html
<section data-recipe="pointer"><div class="pointer-panel"><div class="follower" data-follower aria-hidden="true"></div><button data-magnetic>…</button></div></section>
```
```js
// 6. Spring follower inside a panel plus a magnetic button. Fine pointers only; never hide the real cursor.
$$("[data-recipe=pointer]").forEach((root) => {
  if (reduce || !finePointer) return;
  const dot = root.querySelector("[data-follower]");
  const x = motionValue(0), y = motionValue(0), o = motionValue(0);
  const soft = { stiffness: 260, damping: 26 };
  styleEffect(dot, { x: springValue(x, soft), y: springValue(y, soft), opacity: springValue(o, soft) });
  root.addEventListener("pointermove", (e) => {
    const r = root.getBoundingClientRect();
    x.set(e.clientX - r.left); y.set(e.clientY - r.top); o.set(1);
  });
  root.addEventListener("pointerleave", () => o.set(0));
  $$("[data-magnetic]", root).forEach((btn) => {
    btn.addEventListener("pointermove", (e) => {
      const r = btn.getBoundingClientRect();
      animate(btn, { x: (e.clientX - r.left - r.width / 2) * 0.3, y: (e.clientY - r.top - r.height / 2) * 0.3 }, SPRING);
    });
    btn.addEventListener("pointerleave", () => animate(btn, { x: 0, y: 0 }, SPRING));
  });
});
```
React:
```jsx
const x = useMotionValue(0), y = useMotionValue(0);
const sx = useSpring(x, { stiffness: 260, damping: 26 }), sy = useSpring(y, { stiffness: 260, damping: 26 });
<div onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); x.set(e.clientX - r.left); y.set(e.clientY - r.top); }}>
  <motion.div aria-hidden style={{ x: sx, y: sy }} />
</div>
```

<a id="values"></a>
## 7. Motion values and springs
**Use for:** anything driven every frame by input (sliders, gauges, scroll, pointer) without re-rendering. Catalogue group 7.

```html
<section data-recipe="values"><div class="dial"><div class="needle" data-needle></div></div><input type="range" min="0" max="100" value="50"><output>50</output></section>
```
```js
// 7. Motion values: a range input drives a needle through springValue + mapValue + styleEffect (no re-render loop).
$$("[data-recipe=values]").forEach((root) => {
  const input = root.querySelector("input[type=range]");
  const out = root.querySelector("output");
  const v = motionValue(Number(input.value));
  const source = reduce ? v : springValue(v, { stiffness: 200, damping: 18 });
  styleEffect(root.querySelector("[data-needle]"), { rotate: mapValue(source, [0, 100], [-90, 90]) });
  input.addEventListener("input", () => { v.set(Number(input.value)); out.value = input.value; });
});
```
React:
```jsx
const v = useMotionValue(50);
const rotate = useTransform(useSpring(v, { stiffness: 200, damping: 18 }), [0, 100], [-90, 90]);
<input type="range" onChange={(e) => v.set(+e.target.value)} /><motion.div style={{ rotate }} />
```
For a spring in plain CSS (no JS per frame) see the catalogue's "CSS spring" examples: `spring()` can generate a CSS
`linear()` easing string.

<a id="layout"></a>
## 8. Layout and shared layout
**Use for:** reordering, filtering, expanding cards, tab and segment indicators, accordions that push content. Catalogue group 8.

```html
<ul data-layout-list><li data-layout>First</li><li data-layout>Second</li>…</ul><button data-reverse>Reverse order</button>
<div class="segments" role="group" aria-label="Billing period">
  <button data-segment aria-pressed="true">Monthly<span class="indicator" data-layout-id="segment-indicator"></span></button>
  <button data-segment aria-pressed="false">Yearly</button>
</div>
```
```js
// 8. Layout (FLIP): elements marked data-layout glide to their new place after any DOM change;
//    data-layout-id makes one element (a tab indicator) travel between parents.
$$("[data-recipe=layout]").forEach((root) => {
  const list = root.querySelector("[data-layout-list]");
  root.querySelector("[data-reverse]").addEventListener("click", () => {
    const update = () => [...list.children].reverse().forEach((item) => list.append(item));
    reduce ? update() : animateLayout(list, update, { type: spring, stiffness: 400, damping: 34 });
  });
  const options = $$("[data-segment]", root);
  const indicator = root.querySelector("[data-layout-id]");
  options.forEach((opt) => opt.addEventListener("click", () => {
    const update = () => {
      options.forEach((o) => o.setAttribute("aria-pressed", String(o === opt)));
      opt.append(indicator);
    };
    reduce ? update() : animateLayout(update, { duration: 0.35, ease: EASE });
  }));
});
```
React:
```jsx
<motion.li layout transition={{ type: "spring", stiffness: 400, damping: 34 }} />
{active === tab && <motion.span layoutId="segment-indicator" />}
```

<a id="view"></a>
## 9. View transitions
**Use for:** grid/list switches, thumbnail to detail, any state swap where many things move at once. Catalogue group 9.

```html
<button data-view-toggle aria-pressed="false">Grid / list</button>
<div class="view-grid" data-view-grid><div class="card" data-view-item>Alpha</div>…</div>
```
```js
// 9. View transitions: switch a grid to a list; each card morphs to its new box. Falls back to an instant
//    switch where the View Transitions API is missing or motion is reduced.
$$("[data-recipe=view]").forEach((root) => {
  const btn = root.querySelector("[data-view-toggle]");
  const grid = root.querySelector("[data-view-grid]");
  btn.addEventListener("click", () => {
    const update = () => btn.setAttribute("aria-pressed", String(grid.classList.toggle("is-list")));
    if (reduce || !document.startViewTransition) return update();
    const view = animateView(update, { duration: 0.5, ease: EASE });
    $$("[data-view-item]", grid).forEach((item) => view.add(item));
  });
});
```
React: `import { AnimateView } from "motion/react"` (see the catalogue's AnimateView examples), or call `animateView(() =>
flushSync(() => setState(next)))` so React commits inside the transition. Multi-page sites: CSS
`@view-transition { navigation: auto; }` gives cross-document transitions with no JS at all.

<a id="presence"></a>
## 10. Enter and exit
**Use for:** dialogs, menus, toasts, tooltips, disclosures. The exit always plays before removal (fold-back). Catalogue group 10.

```html
<button data-open>Open dialog</button>
<dialog aria-labelledby="dlg-title"><div class="panel" data-panel><h3 id="dlg-title">…</h3><button data-close>Close</button></div></dialog>
<details><summary>Question</summary><div data-details-body>Answer</div></details>
```
```js
// 10. Enter/exit: a native <dialog> that animates in and out (Esc too), and <details> that open and fold back.
$$("[data-recipe=presence]").forEach((root) => {
  const dlg = root.querySelector("dialog");
  const panel = dlg.querySelector("[data-panel]");
  let closing = false;
  root.querySelector("[data-open]").addEventListener("click", () => {
    dlg.showModal();
    if (!reduce) animate(panel, { opacity: [0, 1], scale: [0.96, 1], y: [12, 0] }, { duration: 0.35, ease: EASE });
  });
  const close = async () => {
    if (closing) return;
    closing = true;
    if (!reduce) await animate(panel, { opacity: 0, scale: 0.96, y: 8 }, { duration: 0.2, ease: "easeIn" });
    dlg.close();
    closing = false;
  };
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); close(); }); // Esc key
  $$("[data-close]", dlg).forEach((b) => b.addEventListener("click", close));

  $$("details", root).forEach((d) => {
    const body = d.querySelector("[data-details-body]");
    d.querySelector("summary").addEventListener("click", async (e) => {
      if (reduce) return; // native toggle
      e.preventDefault();
      if (d.open) {
        await animate(body, { opacity: 0, y: -6 }, { duration: 0.18 });
        d.open = false;
      } else {
        d.open = true;
        animate(body, { opacity: [0, 1], y: [-6, 0] }, { duration: 0.3, ease: EASE });
      }
    });
  });
});
```
React:
```jsx
<AnimatePresence>
  {open && <motion.div key="panel" initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }}
    exit={{ opacity: 0, scale: 0.96, y: 8, transition: { duration: 0.2 } }} />}
</AnimatePresence>
```
With Radix / Base UI primitives, use their `forceMount` (or equivalent) so `AnimatePresence` controls unmounting.

<a id="svg"></a>
## 11. SVG line drawing
**Use for:** signatures, icons, ticks, route lines. Catalogue group 11.

```html
<svg viewBox="0 0 420 120" role="img" aria-label="…"><path data-draw d="…"/></svg>
```
```js
// 11. SVG line drawing with pathLength (Motion sets pathLength=1 and animates the dash: an accepted SVG
//     exception to transform/opacity, cheap for strokes). Without JS or with reduced motion: fully drawn.
$$("[data-recipe=svg]").forEach((root) => {
  if (reduce) return;
  const paths = $$("[data-draw]", root);
  start(paths, { pathLength: 0 });
  inView(root, () => {
    animate(paths, { pathLength: [0, 1] }, { duration: 1.2, ease: EASE, delay: stagger(0.15) });
  }, { amount: 0.5 });
});
```
React:
```jsx
<motion.path d="…" initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.2 }} />
```
Morphing between shapes needs matching paths or an interpolator (e.g. Flubber, via `animate` with a custom mixer); keep it to icons.

<a id="text"></a>
## 12. Text: word mask reveal
**Use for:** one headline per page. Letters (not words) only for very short labels. Catalogue group 12.

```html
<p class="headline" data-split>Every word rises from its own line, and nothing clips.</p>
```
```css
.split-mask { display: inline-block; overflow: hidden; vertical-align: top; padding-bottom: .12em; margin-bottom: -.12em; }
.split-word { display: inline-block; }
```
```js
// 12. Word mask reveal. Splits only when motion runs; screen readers get one clean copy of the heading.
//     Masks keep descender room (padding-bottom .12em, negative margin) so nothing clips.
$$("[data-recipe=text]").forEach((root) => {
  if (reduce) return;
  $$("[data-split]", root).forEach((h) => {
    const text = h.textContent.trim().replace(/\s+/g, " ");
    const sr = document.createElement("span");
    sr.className = "sr-only";
    sr.textContent = text;
    const visual = document.createElement("span");
    visual.setAttribute("aria-hidden", "true");
    const words = text.split(" ").map((w) => {
      const mask = document.createElement("span");
      mask.className = "split-mask";
      const word = document.createElement("span");
      word.className = "split-word";
      word.textContent = w;
      mask.append(word);
      visual.append(mask, " ");
      return word;
    });
    h.replaceChildren(sr, visual);
    start(words, { y: "110%" });
    inView(h, () => {
      animate(words, { y: ["110%", "0%"] }, { duration: 0.8, ease: EASE, delay: stagger(0.06) });
    }, { amount: 0.6 });
  });
});
```
React: render the words yourself (`text.split(" ")`), wrap each in a mask `<span>`, animate the inner `motion.span` with
`y: ["110%", "0%"]` and `delayChildren: stagger(0.06)` on the parent; keep a `.sr-only` copy and `aria-hidden` on the visual
one. Motion+ `splitText` handles lines, characters, emoji and resize, but it is paid: use it only on projects that own a licence.

<a id="numbers"></a>
## 13. Counter
**Use for:** real figures only (never invent stats). Catalogue group 13.

```html
<div class="stat" data-count-to="12480">12,480</div>   <!-- font-variant-numeric: tabular-nums -->
```
```js
// 13. Count-up: the HTML holds the real final figure (no-JS and reduced motion show it); JS counts from 0 once.
$$("[data-recipe=numbers]").forEach((root) => {
  if (reduce) return;
  $$("[data-count-to]", root).forEach((el) => {
    const to = Number(el.dataset.countTo);
    const fmt = new Intl.NumberFormat(document.documentElement.lang || undefined, { maximumFractionDigits: Number(el.dataset.decimals || 0) });
    el.textContent = fmt.format(0);
    inView(el, () => {
      animate(0, to, { duration: 1.4, ease: EASE, onUpdate: (v) => { el.textContent = fmt.format(v); } });
    }, { amount: 0.8 });
  });
});
```
React:
```jsx
const ref = useRef(null);
const inView = useInView(ref, { once: true, amount: 0.8 });
const reduce = useReducedMotion();
const count = useMotionValue(to);                       // server HTML and reduced motion show the real figure
const text = useTransform(count, (v) => fmt.format(v)); // fmt = new Intl.NumberFormat(locale)
useEffect(() => {
  if (!inView || reduce) return;
  const c = animate(count, [0, to], { duration: 1.4, ease: [0.22, 1, 0.36, 1] });
  return () => c.stop();
}, [inView, reduce]);
<motion.span ref={ref}>{text}</motion.span>
```

<a id="ticker"></a>
## 14. Ticker (marquee)
**Use for:** logo rows, tag strips, announcement bars. Catalogue group 14.

```html
<section data-recipe="ticker" data-duration="20">
  <div class="ticker"><ul class="ticker-track" data-ticker-track><li><span>Design</span></li>…</ul></div>
  <button data-ticker-toggle aria-pressed="false" hidden>Pause</button>
</section>
```
```css
.ticker.is-running { overflow: hidden; }
.ticker-track { display: flex; width: max-content; }
.ticker-track li { padding-right: 1rem; }   /* spacing as padding, not gap, so the two halves match */
```
```js
// 14. Marquee: clones the row (clones hidden from assistive tech and tab order), loops x 0 → -50%,
//     pauses on hover, focus, off-screen and with a visible Pause button (WCAG 2.2.2).
$$("[data-recipe=ticker]").forEach((root) => {
  if (reduce) return;
  const track = root.querySelector("[data-ticker-track]");
  [...track.children].forEach((item) => {
    const clone = item.cloneNode(true);
    clone.setAttribute("aria-hidden", "true");
    clone.querySelectorAll("a, button, input, [tabindex]").forEach((el) => el.setAttribute("tabindex", "-1"));
    track.append(clone);
  });
  root.classList.add("is-running");
  const loop = animate(track, { x: ["0%", "-50%"] }, { duration: Number(root.dataset.duration || 30), ease: "linear", repeat: Infinity });
  let paused = false, hovered = false, visible = true;
  const sync = () => (paused || hovered || !visible ? loop.pause() : loop.play());
  root.addEventListener("pointerenter", () => { hovered = true; sync(); });
  root.addEventListener("pointerleave", () => { hovered = false; sync(); });
  root.addEventListener("focusin", () => { hovered = true; sync(); });
  root.addEventListener("focusout", () => { hovered = false; sync(); });
  inView(root, () => { visible = true; sync(); return () => { visible = false; sync(); }; });
  const toggle = root.querySelector("[data-ticker-toggle]");
  if (toggle) {
    toggle.hidden = false;
    toggle.addEventListener("click", () => {
      paused = !paused;
      toggle.setAttribute("aria-pressed", String(paused));
      toggle.textContent = paused ? "Play" : "Pause";
      sync();
    });
  }
});
```
React: duplicate the list with `aria-hidden` on the copy and use `<motion.ul animate={{ x: ["0%", "-50%"] }}
transition={{ duration: 30, ease: "linear", repeat: Infinity }} />`, holding the controls from `useAnimate` to pause.
Carousels: start from native `scroll-snap` with Prev/Next buttons; add recipe 15 for depth.

<a id="coverflow"></a>
## 15. Coverflow strip
**Use for:** a free stand-in for Motion+ Gallery / Carousel coverflow. Catalogue groups 14 and 15.

```html
<div class="cover-track" data-cover-track tabindex="0" aria-label="Gallery, scroll sideways">
  <div class="cover-item" data-cover-item>1</div>…
</div>
```
```css
.cover-track { display: flex; gap: 1rem; overflow-x: auto; scroll-snap-type: x mandatory; padding-inline: calc(50% - 7rem); }
.cover-item { flex: 0 0 14rem; scroll-snap-align: center; }
.is-3d .cover-track { perspective: 900px; }
```
```js
// 15. Coverflow / gallery strip: native scroll-snap row; each item's rotateY, scale and opacity follow its
//     position in the scroller (scroll() with container + axis "x"). Reduced motion: a flat snapping strip.
$$("[data-recipe=coverflow]").forEach((root) => {
  if (reduce) return;
  const track = root.querySelector("[data-cover-track]");
  root.classList.add("is-3d");
  $$("[data-cover-item]", root).forEach((item) => {
    scroll(animate(item, { rotateY: [40, 0, -40], scale: [0.82, 1, 0.82], opacity: [0.55, 1, 0.55] }, { ease: "linear" }),
      { container: track, target: item, axis: "x", offset: ["start end", "end start"] });
  });
});
```
React: `const { scrollXProgress } = useScroll({ container: trackRef, target: itemRef, axis: "x", offset: ["start end", "end start"] })`
then `useTransform(scrollXProgress, [0, 0.5, 1], [40, 0, -40])` for `rotateY` (one small component per item).

<a id="curtain"></a>
## 16. Page-transition curtain
**Use for:** a branded hand-off between views. Catalogue group 16.

```html
<div class="curtain-frame">
  <div id="page-a" data-page>… <a href="#page-b">Go to page B</a></div>
  <div id="page-b" data-page>… <a href="#page-a">Back</a></div>
  <div class="curtain" data-curtain hidden></div>   <!-- absolute, inset 0, transform: scaleX(0) -->
</div>
```
```js
// 16. Page-transition curtain: cover (scaleX 0 → 1 from the left), swap, reveal (1 → 0 to the right).
//     Links are real #anchors, so without JS they still jump to each "page".
$$("[data-recipe=curtain]").forEach((root) => {
  const curtain = root.querySelector("[data-curtain]");
  const pages = $$("[data-page]", root);
  const show = (id) => pages.forEach((p) => { p.hidden = p.id !== id; });
  show(pages[0].id);
  let busy = false;
  $$("a[href^='#']", root).forEach((link) => link.addEventListener("click", async (e) => {
    e.preventDefault();
    const id = link.getAttribute("href").slice(1);
    if (reduce) return show(id);
    if (busy) return;
    busy = true;
    const inOut = { duration: 0.45, ease: [0.65, 0, 0.35, 1] };
    curtain.hidden = false;
    curtain.style.transformOrigin = "left";
    await animate(curtain, { scaleX: [0, 1] }, inOut);
    show(id);
    curtain.style.transformOrigin = "right";
    await animate(curtain, { scaleX: [1, 0] }, inOut);
    curtain.hidden = true;
    busy = false;
  }));
});
```
Multi-page sites: cover, then `location.assign(url)`; on the next page start covered and reveal. Simpler and JS-free where
supported: `@view-transition { navigation: auto; }` plus `::view-transition-old/new(root)` keyframes in CSS.
React (router): run the cover in the link handler, `await` it, navigate, then reveal in the new route's effect.

<a id="tilt"></a>
## 17. 3D tilt
**Use for:** a product card or plate that leans toward the pointer. Catalogue group 17.

```html
<div class="tilt-wrap" style="perspective: 800px"><div class="tilt-card" data-tilt>…</div></div>
```
```js
// 17. 3D tilt toward the pointer on springs (parent has CSS perspective); settles flat on leave.
$$("[data-recipe=tilt]").forEach((root) => {
  if (reduce || !finePointer) return;
  $$("[data-tilt]", root).forEach((card) => {
    const rx = motionValue(0), ry = motionValue(0);
    const soft = { stiffness: 220, damping: 22 };
    styleEffect(card, { rotateX: springValue(rx, soft), rotateY: springValue(ry, soft) });
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      ry.set(((e.clientX - r.left) / r.width - 0.5) * 16);
      rx.set(-((e.clientY - r.top) / r.height - 0.5) * 16);
    });
    card.addEventListener("pointerleave", () => { rx.set(0); ry.set(0); });
  });
});
```
React:
```jsx
const rx = useSpring(0, { stiffness: 220, damping: 22 }), ry = useSpring(0, { stiffness: 220, damping: 22 });
<motion.div style={{ rotateX: rx, rotateY: ry, transformPerspective: 800 }}
  onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); ry.set(((e.clientX - r.left) / r.width - 0.5) * 16); rx.set(-((e.clientY - r.top) / r.height - 0.5) * 16); }}
  onPointerLeave={() => { rx.set(0); ry.set(0); }} />
```
Three.js / WebGPU scenes (catalogue group 17) need extra libraries; treat them as a page's one signature move with a static
image fallback, and never on a phone without testing frame rate.

<a id="loading"></a>
## 18. Loading and progress
**Use for:** waiting states. Catalogue group 18.

```html
<p role="status"><span class="dots" aria-hidden="true"><span data-dot></span><span data-dot></span><span data-dot></span></span> Loading</p>
<div class="meter" role="progressbar" aria-label="Upload" aria-valuemin="0" aria-valuemax="100" aria-valuenow="25"><div data-progress style="transform: scaleX(.25)"></div></div>
```
```js
// 18. Loader dots that only run while visible, and a progress bar that eases to real progress values.
$$("[data-recipe=loading]").forEach((root) => {
  const bar = root.querySelector("[data-progress]");
  const meter = root.querySelector("[role=progressbar]");
  const setProgress = (f) => {
    meter.setAttribute("aria-valuenow", String(Math.round(f * 100)));
    reduce ? (bar.style.transform = `scaleX(${f})`) : animate(bar, { scaleX: f }, { duration: 0.4, ease: EASE });
  };
  let value = Number(meter.getAttribute("aria-valuenow")) / 100;
  root.querySelector("[data-step]")?.addEventListener("click", () => {
    value = value >= 1 ? 0 : Math.min(1, value + 0.25);
    setProgress(value);
  });
  if (reduce) return;
  const dots = $$("[data-dot]", root);
  inView(root, () => {
    const loop = animate(dots, { y: [0, -6, 0], opacity: [0.4, 1, 0.4] }, { duration: 0.9, ease: "easeInOut", repeat: Infinity, delay: stagger(0.15) });
    return () => loop.stop();
  });
});
```
React: `<motion.span animate={{ y: [0, -6, 0] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }} />` for each dot,
rendered only when `!useReducedMotion()`; progress: `<motion.div animate={{ scaleX: value }} style={{ originX: 0 }} />`.

---

## Adding a recipe
1. A new technique (one the 18 groups don't cover) gets a new `// == recipe: <id> ==` block in `examples/recipes.js`, a
   section in `examples/gallery.html` with a `data-probe`, and a check in `scripts/verify-gallery.mjs`.
2. Run the verifier until it passes in all three modes, then copy the block here under `<a id="<id>"></a>` and point the
   catalogue group at it.
