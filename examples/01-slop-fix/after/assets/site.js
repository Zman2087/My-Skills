/* Fernhill Coffee: page script.
   The scroll-craft engine owns the acts (pinning, cues, reveal). This file
   smooths each act's progress into --fh-p, runs the roast scene (the page's
   signature move), fills in the open-now line from the real hours, and keeps the
   sign-up form honest. Motion is used only for button press and hover. */
(function () {
  "use strict";
  var root = document.documentElement;
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var phone = matchMedia("(max-width: 860px)").matches;
  var fine = matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ---- open now, from the hours on the page ------------------------------ */
  // Minutes after midnight, Sunday first. Uses the visitor's clock (see RESULTS.md).
  var HOURS = [[480, 780], [390, 900], [390, 900], [390, 900], [390, 900], [390, 900], [420, 840]];
  function fmt(m) {
    var h = Math.floor(m / 60), mm = m % 60, ap = h < 12 ? "am" : "pm";
    h = h % 12 || 12;
    return h + (mm ? ":" + (mm < 10 ? "0" : "") + mm : "") + ap;
  }
  function openLine(now) {
    var d = now.getDay(), m = now.getHours() * 60 + now.getMinutes(), t = HOURS[d];
    if (m >= t[0] && m < t[1]) return "Open now, until " + fmt(t[1]) + " today.";
    if (m < t[0]) return "Closed right now. We open at " + fmt(t[0]) + " today.";
    return "Closed for today. We open at " + fmt(HOURS[(d + 1) % 7][0]) + " tomorrow.";
  }
  var openEl = document.querySelector("[data-fh-open]");
  if (openEl) {
    var paint = function () { openEl.textContent = openLine(new Date()); };
    paint(); setInterval(paint, 60000);
  }

  /* ---- a form that posts nowhere yet: say so, never fake a success -------- */
  Array.prototype.forEach.call(document.querySelectorAll("form[data-endpoint]"), function (form) {
    var input = form.querySelector("input"), help = form.querySelector("[aria-live]");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var ok = input.checkValidity();
      input.toggleAttribute("aria-invalid", !ok);
      if (!ok) { input.setAttribute("aria-describedby", help.id); help.textContent = "That address looks incomplete. Write it as name@example.com."; input.focus(); return; }
      if (!form.dataset.endpoint) { help.textContent = "Nothing was sent: this form is not connected yet."; return; }
      fetch(form.dataset.endpoint, { method: "POST", body: new FormData(form) })
        .then(function (r) { help.textContent = r.ok ? "Thanks. Roast-day emails go to " + input.value.trim() + "." : "That did not go through. Try again in a minute."; })
        .catch(function () { help.textContent = "That did not go through. Try again in a minute."; });
    });
  });

  /* ---- Motion: press and hover on buttons only --------------------------- */
  if (!reduce && window.Motion) {
    var M = window.Motion, ease = [0.23, 1, 0.32, 1];
    M.press(".btn", function (el) {
      M.animate(el, { scale: 0.97 }, { duration: 0.1, ease: ease });
      return function () { M.animate(el, { scale: 1 }, { duration: 0.18, ease: ease }); };
    });
    if (fine) {
      M.hover(".btn", function (el) {
        M.animate(el, { y: -2 }, { duration: 0.16, ease: ease });
        return function () { M.animate(el, { y: 0 }, { duration: 0.16, ease: ease }); };
      });
    }
  }

  /* ---- reduced motion or no engine: the static page is the page ----------- */
  if (reduce || !window.ScrollCraft) return;

  // Phones get their own, shorter pins.
  if (phone) {
    var spans = { hero: "1.45", roast: "2.5", visit: "1.15" };
    Object.keys(spans).forEach(function (k) {
      var el = document.querySelector('[data-fh-act="' + k + '"]');
      if (el) el.setAttribute("data-sc-span", spans[k]);
    });
  }
  root.classList.add("fh-live");
  var api = window.ScrollCraft.mount(document.body);

  var acts = api.acts.filter(function (a) { return a.el.hasAttribute("data-fh-act"); }).map(function (a) {
    return { a: a, el: a.el, name: a.el.getAttribute("data-fh-act"), cur: null };
  });

  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var seg = function (p, a, b) { return clamp((p - a) / (b - a)); };
  var ease = function (t) { return t * t * (3 - 2 * t); };

  /* ---- the roast: open, hold, fold back in ------------------------------- */
  var roast = document.querySelector('[data-fh-act="roast"]');
  var clock = roast && roast.querySelector("[data-fh-clock]");
  var steps = roast ? Array.prototype.slice.call(roast.querySelectorAll("[data-fh-at]")) : [];
  var lastClock = "", lastBag = null;
  function drawRoast(P) {
    // The porthole opens out to the whole frame, holds while the batch roasts,
    // then folds back to a porthole before the menu arrives over it.
    var open = P < 0.5 ? ease(seg(P, 0.03, 0.22)) : 1 - ease(seg(P, 0.68, 0.84));
    var heat = ease(seg(P, 0.16, 0.64));
    var brown = ease(seg(P, 0.4, 0.68));
    var frac = seg(P, 0.08, 0.7);
    var s = roast.style;
    s.setProperty("--fh-open", open.toFixed(4));
    s.setProperty("--fh-roast", heat.toFixed(4));
    s.setProperty("--fh-brown", brown.toFixed(4));
    s.setProperty("--fh-turn", P.toFixed(4));
    var secs = Math.round(frac * 720), txt = Math.floor(secs / 60) + ":" + ("0" + (secs % 60)).slice(-2);
    if (txt !== lastClock && clock) { clock.textContent = txt; lastClock = txt; }
    for (var i = 0; i < steps.length; i++) steps[i].classList.toggle("is-lit", frac >= parseFloat(steps[i].getAttribute("data-fh-at")) - 0.001);
    var bag = P > 0.82;
    if (bag !== lastBag) { roast.classList.toggle("is-bagged", bag); lastBag = bag; }
  }

  /* ---- one smoothed progress per act (no jumps on a wheel notch) ---------- */
  var TAU = 170, prev = 0;
  function frame(t) {
    var dt = prev ? Math.min(64, t - prev) : 16; prev = t;
    var k = 1 - Math.exp(-dt / TAU);
    for (var i = 0; i < acts.length; i++) {
      var A = acts[i], target = A.a.p;
      if (A.cur === null) A.cur = target;
      else A.cur += (target - A.cur) * k;
      if (Math.abs(target - A.cur) < 0.0002) A.cur = target;
      if (A.cur !== A.last) {
        A.el.style.setProperty("--fh-p", A.cur.toFixed(4));
        if (A.name === "roast") drawRoast(A.cur);
        A.last = A.cur;
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* ---- "Beans" lands on the bag, not on green beans ------------------------ */
  function bagY() {
    var A = acts.filter(function (x) { return x.name === "roast"; })[0];
    if (!A) return null;
    var r = roast.getBoundingClientRect(), top = r.top + scrollY;
    return top + (r.height - innerHeight) * 0.93;
  }
  Array.prototype.forEach.call(document.querySelectorAll('a[href="#beans"]'), function (a) {
    a.addEventListener("click", function (e) {
      var y = bagY(); if (y === null) return;
      e.preventDefault();
      scrollTo({ top: y, behavior: "smooth" });
    });
  });
  if (roast) roast.addEventListener("focusin", function (e) {
    if (!e.target.closest("[data-fh-bag]") || roast.classList.contains("is-bagged")) return;
    var y = bagY(); if (y !== null) scrollTo({ top: y, behavior: "instant" });
  });
})();
