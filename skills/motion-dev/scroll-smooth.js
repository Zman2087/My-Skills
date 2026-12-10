/* Scroll smoothing: scroll-linked scenes ease toward the scroll position instead of jumping with
   each mouse-wheel notch, so every transition glides. Wraps Motion.scroll once; callbacks that read scroll info
   (header state) are left raw. Reduced motion never reaches the scenes, so it is untouched. */
(function () {
  "use strict";
  var M = window.Motion;
  if (!M || !M.scroll || M.scroll._smooth) return;
  var raw = M.scroll, TAU = 170; // ms: higher = softer catch-up
  var follow = function (cb, opts) {
    var target = 0, cur = null, raf = 0, prev = 0;
    var tick = function (t) {
      var dt = prev ? Math.min(64, t - prev) : 16; prev = t;
      cur += (target - cur) * (1 - Math.exp(-dt / TAU));
      if (Math.abs(target - cur) < 0.0003) { cur = target; raf = 0; prev = 0; } else raf = requestAnimationFrame(tick);
      cb(cur);
    };
    var stop = raw(function (p) {
      target = p;
      if (cur === null) { cur = p; cb(p); return; }
      if (!raf) { prev = 0; raf = requestAnimationFrame(tick); }
    }, opts);
    return function () { if (raf) cancelAnimationFrame(raf); raf = 0; if (stop) stop(); };
  };
  var smooth = function (a, opts) {
    if (typeof a === "function") return a.length >= 2 ? raw(a, opts) : follow(a, opts);
    if (a && typeof a.pause === "function" && "time" in a) { // an animate() handed to scroll(): drive its clock
      a.pause();
      return follow(function (p) { a.time = p * a.duration; }, opts);
    }
    return raw(a, opts);
  };
  smooth._smooth = true;
  try { M.scroll = smooth; } catch (e) {}
  if (M.scroll !== smooth) { try { window.Motion = Object.assign({}, M, { scroll: smooth }); } catch (e) {} }
})();
