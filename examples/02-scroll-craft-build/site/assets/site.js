/* Kiln & Clay: page-local choreography.
   The scroll-craft engine owns the acts, cues, the rail and the wipe. This file owns
   three things the engine does not, on elements the engine never touches:
     1. the depth hero (far plate and near crop drift apart, then fold back in)
     2. the signature move: the visitor fires the kiln (--heat drives the page)
     3. micro-interactions (press, hover) and the booking form
   Scroll-linked work goes through Motion.scroll, which scroll-smooth.js wraps so the
   progress eases toward the scroll position instead of stepping with each wheel notch. */
(function () {
  "use strict";
  var M = window.Motion;
  var root = document.documentElement;
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  var clamp01 = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };
  var smooth = function (x) { x = clamp01(x); return x * x * (3 - 2 * x); };
  var seg = function (p, a, b) { return clamp01((p - a) / (b - a)); };

  if (M) root.classList.add("js-motion");

  /* 1. Depth hero. Open, hold, fold back in before the next section arrives. */
  var hero = document.querySelector(".hero");
  if (M && hero && !reduce) {
    var far = hero.querySelector(".hero__far .hero__plate");
    var near = hero.querySelector(".hero__near .hero__plate");
    var soft = hero.querySelector(".hero__img--soft");
    var shadeWrap = hero.querySelector(".hero__shade");
    var shade = shadeWrap.querySelector(".hero__plate");
    var amp = matchMedia("(max-width: 860px)").matches ? 0.6 : 1;   // phones get less travel
    M.scroll(function (p) {
      var o = amp * (p < 0.42 ? smooth(seg(p, 0, 0.42)) : p < 0.66 ? 1 : 1 - smooth(seg(p, 0.66, 1)));
      far.style.transform = "scale(" + (1.05 - 0.05 * o).toFixed(4) + ")";
      near.style.transform = "translate3d(0," + (-0.8 * o).toFixed(3) + "%,0) scale(" + (1.05 + 0.06 * o).toFixed(4) + ")";
      soft.style.opacity = (0.9 * o).toFixed(3);
      shadeWrap.style.opacity = o.toFixed(3);
      shade.style.transform = far.style.transform;
    }, { target: hero, offset: ["start start", "end end"] });
  }

  /* 2. Signature move: fire the kiln. Heat up, hold at temperature, cool down.
     Colour and opacity only, so it also runs under reduced motion (unsmoothed: the
     two-argument callback is passed through scroll-smooth untouched). */
  var kiln = document.querySelector(".kiln");
  if (M && kiln) {
    var stage = kiln.querySelector(".kiln__stage");
    var num = kiln.querySelector("[data-kiln-temp]");
    var steps = Array.prototype.slice.call(kiln.querySelectorAll("[data-kiln-at]"));
    var last = -1;
    var fire = function (p) {
      var heat = p < 0.08 ? 0
        : p < 0.45 ? smooth(seg(p, 0.08, 0.45))
        : p < 0.6 ? 1
        : 1 - smooth(seg(p, 0.6, 0.94));
      root.style.setProperty("--heat", heat.toFixed(4));
      var t = Math.round((20 + heat * 1220) / 10) * 10;
      if (t !== last) { num.textContent = t.toLocaleString("en-AU"); last = t; }
      for (var i = 0; i < steps.length; i++) {
        steps[i].classList.toggle("is-lit", p >= parseFloat(steps[i].getAttribute("data-kiln-at")));
      }
      stage.setAttribute("data-sc-verify-state", heat.toFixed(2));
    };
    var opts = { target: kiln, offset: ["start start", "end end"] };
    if (reduce) M.scroll(function (p, info) { fire(p); }, opts);
    else M.scroll(function (p) { fire(p); }, opts);
  }

  /* 3a. Press and hover on every button-shaped control. */
  if (M && !reduce) {
    M.press(".btn", function (el) {
      M.animate(el, { scale: 0.97 }, { duration: 0.12, ease: [0.23, 1, 0.32, 1] });
      return function () { M.animate(el, { scale: 1 }, { type: M.spring, stiffness: 520, damping: 30 }); };
    });
    if (fine) {
      M.hover(".btn", function (el) {
        M.animate(el, { y: -2 }, { duration: 0.18, ease: [0.23, 1, 0.32, 1] });
        return function () { M.animate(el, { y: 0 }, { duration: 0.18, ease: [0.23, 1, 0.32, 1] }); };
      });
    }
  }

  /* 3b. The booking form. This is a demonstration page: it checks the fields, then says
     plainly that nothing was sent. No request is made and nothing lands in the URL. */
  var form = document.querySelector(".book__form");
  if (form) {
    var status = form.querySelector(".book__status");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var bad = null;
      Array.prototype.forEach.call(form.querySelectorAll("[required]"), function (f) {
        var ok = f.checkValidity() && f.value.trim() !== "";
        f.setAttribute("aria-invalid", ok ? "false" : "true");
        if (!ok && !bad) bad = f;
      });
      if (bad) {
        status.textContent = "Please choose a weekend and add your name and email.";
        bad.focus();
        return;
      }
      status.textContent = "Thanks. This is a demonstration page, so nothing was sent. On a live site this would ask the studio to hold a place for you.";
    });
  }
})();
