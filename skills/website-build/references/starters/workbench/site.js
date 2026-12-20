/* Recipe C starter: the bench comes apart and folds back, then the strip pans sideways while the phone beside it
   scrolls the current piece. Needs anim.js (Motion 15) and smooth.js (scroll smoothing) loaded first.
   Reduced motion and no-JS get the finished, static page: the head script never adds .js-live. */
(() => {
  const root = document.documentElement;
  if (!root.classList.contains("js-live")) return;
  if (!window.Motion) { root.classList.remove("js-live"); return; }
  const { animate, scroll, inView, stagger } = Motion;
  const ease = [0.22, 1, 0.36, 1];
  const desk = matchMedia("(min-width: 60rem)");

  const nav = document.querySelector(".top");
  const setNav = () => root.style.setProperty("--nav-h", nav.offsetHeight + "px");
  setNav(); addEventListener("resize", setNav);

  // How far a tall capture can travel inside its phone screen
  const travel = (img) => Math.max(0, img.getBoundingClientRect().height - img.parentElement.getBoundingClientRect().height);
  const seg = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
  const smooth = (t) => t * t * (3 - 2 * t);
  // Accordion: open over the first 40% of the pin, hold, fold back from 74% to just past the release
  const arc = (q, end) => (q < 0.58 ? smooth(seg(q, 0, 0.4)) : 1 - smooth(seg(q, 0.74, end)));

  /* 1. The bench: one value (--p) drives every plane at its own rate in CSS */
  const bench = document.querySelector(".bench");
  const stage = bench.querySelector(".bench-stage");
  const heroShot = bench.querySelector(".screen-shot");
  let last = -1;
  scroll((p) => {
    if (Math.abs(p - last) < 0.0008) return; last = p;
    const H = bench.offsetHeight;
    const run = desk.matches ? Math.max(1, H - stage.offsetHeight) : H; // pinned run on desktop, the whole pass on phones
    const q = (p * H) / run; // 0 at pin start, 1 at release, above 1 while the stage scrolls away
    const end = desk.matches ? 1 + (0.18 * innerHeight) / run : 0.96; // the fold-back finishes as the next section rises
    stage.style.setProperty("--p", arc(q, end).toFixed(4));
    heroShot.style.setProperty("--sp", (travel(heroShot) * Math.min(1, q * 0.55)).toFixed(1));
  }, { target: bench, offset: ["start start", "end start"] });

  // Arrival: props settle once. The h1 stays visible from the first frame (it is the LCP element).
  animate(".bench-card > :not(h1)", { opacity: [0, 1], y: [14, 0] }, { duration: 0.7, delay: stagger(0.07, { startDelay: 0.15 }), ease });
  animate(".scene .obj", { opacity: [0, 1] }, { duration: 0.9, delay: stagger(0.06), ease });

  /* 2. The strip: prints pan sideways; the phone holds still, swaps to the current piece and scrolls it */
  const pin = document.querySelector(".work-pin");
  const track = pin.querySelector(".track");
  const vp = pin.querySelector(".work-viewport");
  const pieces = [...track.children];
  const shots = [...pin.querySelectorAll(".handset .screen-shot")];
  pin.style.setProperty("--n", pieces.length);
  shots.forEach((s) => s.setAttribute("loading", "eager"));
  let cur = 0;
  scroll((p) => {
    if (!desk.matches) return;
    const span = Math.max(0, track.scrollWidth - vp.clientWidth); // ends exactly on the last piece
    track.style.setProperty("--tx", (span * p).toFixed(1));
    const f = p * (pieces.length - 1);
    const i = Math.min(pieces.length - 1, Math.round(f)); // the phone swaps at each midpoint
    if (i !== cur) { shots[cur].classList.remove("is-on"); shots[i].classList.add("is-on"); cur = i; }
    const local = Math.min(1, Math.max(0, f - i + 0.5)); // 0..1 through this piece
    shots[i].style.setProperty("--sp", (travel(shots[i]) * local * 0.7).toFixed(1));
  }, { target: pin, offset: ["start start", "end end"] });

  /* 3. One reveal for section heads, once */
  const heads = document.querySelectorAll(".work-head h2, .about h2, .plate-label h2");
  heads.forEach((h) => { h.style.opacity = 0; });
  inView(heads, (h) => { animate(h, { opacity: [0, 1], y: [16, 0] }, { duration: 0.9, ease }); }, { amount: 0.5 });
})();
