/* Motion recipes: one per technique group in references/examples-catalogue.md.
   Load order (all defer): motion.js, scroll-smooth.js, then this file. Every recipe:
   - leaves the page finished and readable when JS is off or Motion is missing (start states are set here, never in CSS);
   - does nothing (or only the DOM update) under prefers-reduced-motion;
   - animates transform and opacity only (SVG pathLength is the one exception, see recipe 11);
   - folds back whatever it opens out.
   Copy the recipe you need into the page's own site.js; each block is independent apart from the helpers at the top. */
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

  // == recipe: sequence ==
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

  // == recipe: reveal ==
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

  // == recipe: scroll-linked ==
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

  // == recipe: gestures ==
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

  // == recipe: drag ==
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

  // == recipe: pointer ==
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

  // == recipe: values ==
  // 7. Motion values: a range input drives a needle through springValue + mapValue + styleEffect (no re-render loop).
  $$("[data-recipe=values]").forEach((root) => {
    const input = root.querySelector("input[type=range]");
    const out = root.querySelector("output");
    const v = motionValue(Number(input.value));
    const source = reduce ? v : springValue(v, { stiffness: 200, damping: 18 });
    styleEffect(root.querySelector("[data-needle]"), { rotate: mapValue(source, [0, 100], [-90, 90]) });
    input.addEventListener("input", () => { v.set(Number(input.value)); out.value = input.value; });
  });

  // == recipe: layout ==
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

  // == recipe: view ==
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

  // == recipe: presence ==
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

  // == recipe: svg ==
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

  // == recipe: text ==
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

  // == recipe: numbers ==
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

  // == recipe: ticker ==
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

  // == recipe: coverflow ==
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

  // == recipe: curtain ==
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

  // == recipe: tilt ==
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

  // == recipe: loading ==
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
})();
