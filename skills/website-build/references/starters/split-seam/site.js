/* Recipe D starter: the divider drags at all times (pointer, touch and keyboard, reduced motion included);
   the scroll choreography runs only when .js-live is set and Motion loaded. Needs anim.js and smooth.js first. */
(() => {
  const root = document.documentElement;
  const stage = document.querySelector(".stage");
  const seam = document.querySelector(".seam");
  if (!stage || !seam) return;

  /* 1. The divider. Its position is the user's (u) plus a scroll shift (s), kept between 3 and 97 */
  let u = 50, s = 0;
  const clamp = (v) => Math.min(97, Math.max(3, v));
  const paint = () => {
    const d = clamp(u + s);
    stage.style.setProperty("--d", d.toFixed(2));
    seam.setAttribute("aria-valuenow", Math.round(d));
    seam.setAttribute("aria-valuetext", d < 40 ? "Mostly [side B]" : d > 60 ? "Mostly [side A]" : "Half and half");
  };
  const toPct = (x) => { const r = stage.getBoundingClientRect(); return ((x - r.left) / r.width) * 100; };
  let drag = false;
  seam.addEventListener("pointerdown", (e) => { drag = true; seam.setPointerCapture(e.pointerId); e.preventDefault(); });
  seam.addEventListener("pointermove", (e) => { if (drag) { u = clamp(toPct(e.clientX)) - s; paint(); } });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((t) => seam.addEventListener(t, () => { drag = false; }));
  seam.addEventListener("keydown", (e) => {
    const step = e.shiftKey ? 10 : 4;
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") u -= step;
    else if (e.key === "ArrowRight" || e.key === "ArrowUp") u += step;
    else if (e.key === "Home") u = 3 - s;
    else if (e.key === "End") u = 97 - s;
    else return;
    e.preventDefault(); u = clamp(u + s) - s; paint();
  });
  paint();

  if (!root.classList.contains("js-live")) return;
  if (!window.Motion) { root.classList.remove("js-live"); return; }
  const { animate, scroll, inView, stagger } = Motion;
  const ease = [0.22, 1, 0.36, 1];
  const seg = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
  const smooth = (t) => t * t * (3 - 2 * t);
  const arc = (q, end) => (q < 0.58 ? smooth(seg(q, 0, 0.4)) : 1 - smooth(seg(q, 0.74, end)));
  const narrow = matchMedia("(max-width: 59.99rem)");
  const wide = matchMedia("(min-width: 60rem)");

  /* 2. The split: plates, headline and person move at their own rates; the divider tips toward side B,
     holds, then folds back to the even split as the ledger rises over it */
  const hero = document.querySelector(".hero");
  let last = -1;
  scroll((p) => {
    if (Math.abs(p - last) < 0.0008) return; last = p;
    const H = hero.offsetHeight, run = Math.max(1, H - stage.offsetHeight);
    const e = arc((p * H) / run, 1 + (0.18 * innerHeight) / run);
    stage.style.setProperty("--p", e.toFixed(4));
    s = (narrow.matches ? -12 : -18) * e; paint();
  }, { target: hero, offset: ["start start", "end start"] });

  // The h1 and the person stay visible from the first frame (LCP); only the copy panel fades in
  animate(".foot-copy", { opacity: [0, 1] }, { duration: 0.8, delay: 0.4, ease });

  /* 3. The ledger: the side A cell lands, then its side B answer */
  document.querySelectorAll(".row").forEach((row) => {
    const cells = row.querySelectorAll(".cell");
    cells.forEach((c) => { c.style.opacity = 0; });
    inView(row, () => { animate(cells, { opacity: [0, 1], y: [20, 0] }, { duration: 0.9, delay: stagger(0.22), ease }); }, { amount: 0.3 });
  });

  /* 4. The take-over: side A slides off the left edge and side B has the page (desktop; phones stack) */
  const col = document.querySelector(".collapse");
  scroll((p) => {
    if (!wide.matches) return;
    col.style.setProperty("--q", smooth(seg(p, 0.08, 0.72)).toFixed(4));
  }, { target: col, offset: ["start start", "end end"] });
})();
