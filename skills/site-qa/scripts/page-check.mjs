#!/usr/bin/env node
// Scripted page checks that a screenshot strip misses. Serve the page first (scroll-craft/scripts/serve.mjs or any server).
//
//   node page-check.mjs hero-edges <url> [--hero <sel>] [--layers <sel>] [--steps 20] [--widths 1280,1440,1920,390] [--settle 900]
//       No layer of a layered hero shows its own image edge, at every scroll step x pointer corner x width.
//   node page-check.mjs cls <url>
//       Layout shift through load and a slow scroll, desktop 1440x900 and phone 390x844. FAIL at 0.1 or more.
//   node page-check.mjs form-fit <url> [--form <sel>] [--header <sel>]
//       The booking or enquiry section fits one screen below the sticky header at 1280x720, 1440x900 and 1920x1080,
//       and its in-page "Book" link lands with the whole form visible.
//   node page-check.mjs names <served-dir> [--allow <regex>]
//       Tool, model and library names in shipped files and file names (anything a visitor can see or view-source).
//
// Exit 1 on any FAIL. Needs Playwright: npm i -g playwright && npx playwright install chromium (or run where it is installed).
import fs from "node:fs";
import path from "node:path";

const [mode, target, ...rest] = process.argv.slice(2);
const opt = (k, d) => { const i = rest.indexOf(k); return i >= 0 && rest[i + 1] ? rest[i + 1] : d; };
const USAGE = "usage: node page-check.mjs <hero-edges|cls|form-fit> <url> [options]  |  node page-check.mjs names <served-dir>";
if (!mode || !target) { console.error(USAGE); process.exit(2); }
let fails = 0;
const fail = (m) => { fails++; console.log("FAIL", m); };
const ok = (m) => console.log("ok  ", m);
const warn = (m) => console.log("WARN", m);

// ---------------------------------------------------------------- names (no browser needed)
if (mode === "names") {
  const NAMES = /\b(nano[\s_-]?banana|gemini|imagen|midjourney|dall[\s·-]?e|stable[\s-]?diffusion|sdxl|kie\.ai|runway\s?ml|sora|veo\s?\d|kling|higgsfield|openai|chat[\s-]?gpt|gpt-?\d|claude|anthropic|scroll[\s_-]?craft|hallmark|sloplint|slopscan|motion\.dev|motion\.js|framer[\s-]?motion|gsap|lenis)\b/i;
  const allow = opt("--allow") ? new RegExp(opt("--allow"), "i") : null;
  const ROOT = path.resolve(target);
  const TEXT = /\.(html?|css|js|mjs|json|txt|xml|svg|webmanifest|md)$/i;
  const LICENCE = /licen[cs]e|copyright|\(c\)|permission is hereby granted/i;
  const walk = (d) => fs.readdirSync(d).flatMap((f) => { const p = path.join(d, f); const st = fs.lstatSync(p); return /^(\.git|node_modules)$/.test(f) || st.isSymbolicLink() ? [] : st.isDirectory() ? walk(p) : [p]; });
  let hits = 0;
  for (const f of walk(ROOT)) {
    const rel = path.relative(ROOT, f);
    if (NAMES.test(rel) && !(allow && allow.test(rel))) { fail(`file name names a tool: ${rel}`); hits++; }
    if (/(^|\/)vendor\//.test(rel) || /^licen[cs]e/i.test(path.basename(f)) || !TEXT.test(f)) continue; // vendored code and licence text stay as shipped
    const lines = fs.readFileSync(f, "utf8").split("\n");
    lines.forEach((line, i) => {
      const m = line.match(NAMES);
      if (!m || LICENCE.test(line) || (allow && allow.test(line))) return;
      fail(`${rel}:${i + 1} names "${m[0]}": ${line.trim().slice(0, 140)}`); hits++;
    });
  }
  if (!hits) ok(`no tool or model names in ${ROOT} (vendor/ contents and licence text skipped; their file names checked)`);
  process.exit(fails ? 1 : 0);
}

if (!["hero-edges", "cls", "form-fit"].includes(mode)) { console.error(USAGE); process.exit(2); }
const { chromium } = await import("playwright").catch(() => { console.error("Needs Playwright: npm i -g playwright && npx playwright install chromium (or run from a folder that has it)."); process.exit(2); });
const browser = await chromium.launch();
const HEIGHTS = { 1280: 720, 1440: 900, 1920: 1080, 390: 844 };
const context = (w, h) => {
  const phone = w < 600;
  return browser.newContext({ viewport: { width: w, height: h || HEIGHTS[w] || Math.round(w * 0.625) }, ...(phone ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) });
};
const open = async (ctx) => { const p = await ctx.newPage(); await p.goto(target, { waitUntil: "load", timeout: 45000 }); await p.waitForTimeout(1200); return p; };

// ---------------------------------------------------------------- hero-edges
if (mode === "hero-edges") {
  const heroSel = opt("--hero", "[data-hero], .hero, main > section:first-of-type, body > section:first-of-type, header + section");
  const layerSel = opt("--layers", "");
  const steps = Number(opt("--steps", 20));
  const settle = Number(opt("--settle", 900));
  const widths = opt("--widths", "1280,1440,1920,390").split(",").map(Number);
  const seen = new Map();
  for (const w of widths) {
    const ctx = await context(w); const page = await open(ctx);
    // Which elements are layers, and which of their four image edges are opaque (a hard edge that must never show).
    const setup = await page.evaluate(async ({ heroSel, layerSel }) => {
      const hero = document.querySelector(heroSel); if (!hero) return { error: `no hero matches ${heroSel}` };
      hero.setAttribute("data-pc-hero", "");
      const bgUrl = (el) => (getComputedStyle(el).backgroundImage.match(/url\(["']?([^"')]+)/) || [])[1];
      const cands = layerSel ? [...hero.querySelectorAll(layerSel)] : [...hero.querySelectorAll("img, video, canvas, *")].filter((el) => /^(IMG|VIDEO|CANVAS)$/.test(el.tagName) || bgUrl(el));
      const hr = hero.getBoundingClientRect(), heroArea = Math.max(1, hr.width * Math.min(hr.height, innerHeight));
      const edgesOf = (src) => new Promise((res) => {
        if (!src) return res({ top: 1, right: 1, bottom: 1, left: 1, note: "no source: treated as opaque" });
        const im = new Image(); im.crossOrigin = "anonymous";
        im.onload = () => {
          try {
            const W = Math.min(400, im.naturalWidth), H = Math.max(1, Math.round(W * im.naturalHeight / im.naturalWidth));
            const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); g.drawImage(im, 0, 0, W, H);
            const d = g.getImageData(0, 0, W, H).data, a = (x, y) => d[(y * W + x) * 4 + 3];
            const frac = (pts) => pts.filter(([x, y]) => a(x, y) > 200).length / pts.length;
            const row = (y) => Array.from({ length: W }, (_, x) => [x, y]), col = (x) => Array.from({ length: H }, (_, y) => [x, y]);
            res({ top: frac(row(0)), bottom: frac(row(H - 1)), left: frac(col(0)), right: frac(col(W - 1)) });
          } catch { res({ top: 1, right: 1, bottom: 1, left: 1, note: "unreadable pixels: treated as opaque" }); }
        };
        im.onerror = () => res({ top: 1, right: 1, bottom: 1, left: 1, note: "failed to load: treated as opaque" });
        im.src = src;
      });
      const layers = [];
      let n = 0;
      for (const el of cands) {
        const src = el.tagName === "IMG" ? el.currentSrc || el.src : el.tagName === "VIDEO" || el.tagName === "CANVAS" ? null : bgUrl(el);
        const edges = await edgesOf(src);
        const r = el.getBoundingClientRect();
        const cutout = ["top", "right", "bottom", "left"].some((k) => edges[k] < 0.02);
        if (!layerSel && !cutout && r.width * r.height < 0.3 * heroArea) continue; // small opaque images are content, not planes
        const cs = getComputedStyle(el), mask = (cs.maskImage || cs.webkitMaskImage || "none") !== "none";
        el.setAttribute("data-pc-layer", String(n++));
        layers.push({ name: (el.tagName.toLowerCase() + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).join(".") : "") + (src ? ` (${src.split("/").pop().split("?")[0]})` : "")).slice(0, 90), edges, mask });
      }
      const top = hr.top + scrollY;
      return { layers, start: Math.max(0, top - innerHeight * 0.1), end: top + Math.max(hero.offsetHeight - innerHeight, innerHeight * 0.8) };
    }, { heroSel, layerSel });
    if (setup.error) { fail(`w=${w}: ${setup.error} (pass --hero)`); await ctx.close(); continue; }
    if (!setup.layers.length) { warn(`w=${w}: no layers found in the hero (pass --layers)`); await ctx.close(); continue; }
    setup.layers.forEach((l) => l.edges.note && warn(`w=${w} ${l.name}: ${l.edges.note}`));
    const vw = page.viewportSize().width, vh = page.viewportSize().height;
    const pointers = w < 600 ? [["none", null]] : [["centre", [vw / 2, vh / 2]], ["top-left", [2, 2]], ["top-right", [vw - 3, 2]], ["bottom-left", [2, vh - 3]], ["bottom-right", [vw - 3, vh - 3]]];
    for (let s = 0; s < steps; s++) {
      const y = Math.round(setup.start + (setup.end - setup.start) * (s / Math.max(1, steps - 1)));
      await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
      await page.waitForTimeout(settle);
      for (const [pname, pt] of pointers) {
        if (pt) { await page.mouse.move(pt[0], pt[1], { steps: 4 }); await page.waitForTimeout(Math.round(settle * 0.6)); }
        const found = await page.evaluate((layers) => {
          const hero = document.querySelector("[data-pc-hero]"), hr = hero.getBoundingClientRect(), out = [];
          for (const el of document.querySelectorAll("[data-pc-layer]")) {
            const L = layers[+el.dataset.pcLayer], cs = getComputedStyle(el);
            if (cs.visibility === "hidden" || cs.display === "none" || +cs.opacity < 0.05) continue;
            // The visible frame: viewport, hero and every clipping ancestor up to the hero.
            let V = { l: Math.max(0, hr.left), t: Math.max(0, hr.top), r: Math.min(innerWidth, hr.right), b: Math.min(innerHeight, hr.bottom) };
            for (let a = el.parentElement; a && a !== hero.parentElement; a = a.parentElement) {
              const ac = getComputedStyle(a); if (!/hidden|clip/.test(ac.overflowX + ac.overflowY) && (ac.clipPath || "none") === "none") continue;
              const ar = a.getBoundingClientRect(); V = { l: Math.max(V.l, ar.left), t: Math.max(V.t, ar.top), r: Math.min(V.r, ar.right), b: Math.min(V.b, ar.bottom) };
            }
            if (V.r - V.l < 2 || V.b - V.t < 2) continue;
            const r = el.getBoundingClientRect();
            const ov = (a1, a2, b1, b2) => Math.min(a2, b2) - Math.max(a1, b1) > 2;
            const test = (edge, inside, gap, overlap) => { if (L.edges[edge] >= 0.02 && inside && overlap) out.push({ i: +el.dataset.pcLayer, edge, gap: Math.round(gap) }); };
            test("left", r.left > V.l + 1 && r.left < V.r, r.left - V.l, ov(r.top, r.bottom, V.t, V.b));
            test("right", r.right < V.r - 1 && r.right > V.l, V.r - r.right, ov(r.top, r.bottom, V.t, V.b));
            test("top", r.top > V.t + 1 && r.top < V.b, r.top - V.t, ov(r.left, r.right, V.l, V.r));
            test("bottom", r.bottom < V.b - 1 && r.bottom > V.t, V.b - r.bottom, ov(r.left, r.right, V.l, V.r));
          }
          return out;
        }, setup.layers);
        for (const f of found) {
          const L = setup.layers[f.i], key = `${w}|${L.name}|${f.edge}`;
          const prev = seen.get(key);
          if (!prev || f.gap > prev.gap) seen.set(key, { w, name: L.name, edge: f.edge, gap: f.gap, mask: L.mask, at: `scroll ${Math.round((100 * s) / Math.max(1, steps - 1))}% of the hero, pointer ${pname}` });
        }
      }
    }
    ok(`w=${w}: ${setup.layers.length} layer(s), ${steps} scroll steps x ${pointers.length} pointer position(s) checked`);
    await ctx.close();
  }
  for (const v of seen.values()) {
    const m = `w=${v.w} ${v.name}: its ${v.edge} edge shows ${v.gap}px inside the hero at ${v.at}. Bleed it off that edge, oversize it for its travel and scale, or feather it with a mask.`;
    v.mask ? warn(m + " (it has a mask: check by eye that this edge is feathered)") : fail(m);
  }
  if (!seen.size) ok("no layer shows its own edge at any checked position");
}

// ---------------------------------------------------------------- cls
if (mode === "cls") {
  for (const [w, h, label] of [[1440, 900, "desktop"], [390, 844, "phone"]]) {
    const ctx = await context(w, h);
    await ctx.addInitScript(() => {
      window.__shifts = [];
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__shifts.push({ v: e.value, t: e.startTime, src: (e.sources || []).slice(0, 3).map((s) => (s.node && s.node.nodeType === 1 ? s.node.nodeName.toLowerCase() + (s.node.id ? "#" + s.node.id : "") + (typeof s.node.className === "string" && s.node.className.trim() ? "." + s.node.className.trim().split(/\s+/).join(".") : "") : "?")) }); }).observe({ type: "layout-shift", buffered: true });
    });
    const page = await open(ctx);
    await page.evaluate(async () => { const H = document.documentElement.scrollHeight; for (let y = 0; y <= H; y += 300) { scrollTo({ top: y, behavior: "instant" }); await new Promise((r) => setTimeout(r, 120)); } });
    await page.waitForTimeout(800);
    const shifts = await page.evaluate(() => window.__shifts);
    // Session windows as Core Web Vitals counts them: shifts under 1 s apart, a window at most 5 s long; the worst window wins.
    let worst = 0, cur = 0, first = 0, last = -1e9;
    for (const s of shifts) { if (s.t - last > 1000 || s.t - first > 5000) { cur = 0; first = s.t; } cur += s.v; last = s.t; worst = Math.max(worst, cur); }
    const top = [...shifts].sort((a, b) => b.v - a.v).slice(0, 3).map((s) => `${s.v.toFixed(3)} at ${Math.round(s.t)}ms ${s.src.join(", ")}`).join("; ");
    const m = `${label} ${w}x${h}: CLS ${worst.toFixed(3)}${top ? ` (largest: ${top})` : ""}`;
    worst >= 0.1 ? fail(m + ". A layout class added by JS? Add it before first paint with an inline <head> script, or reserve the space.") : ok(m);
    await ctx.close();
  }
}

// ---------------------------------------------------------------- form-fit
if (mode === "form-fit") {
  const formSel = opt("--form", ""), headerSel = opt("--header", "");
  for (const w of [1280, 1440, 1920]) {
    const ctx = await context(w); const page = await open(ctx);
    const r = await page.evaluate(({ formSel, headerSel }) => {
      const forms = formSel ? [...document.querySelectorAll(formSel)] : [...document.forms].sort((a, b) => b.elements.length - a.elements.length);
      const form = forms[0]; if (!form) return { error: "no form found (pass --form)" };
      const section = form.closest("section") || form.closest("[id]") || form.parentElement;
      const header = headerSel ? document.querySelector(headerSel) : [...document.querySelectorAll("header, [role=banner], nav, .header, .nav")].find((el) => /fixed|sticky/.test(getComputedStyle(el).position));
      const hh = header ? header.getBoundingClientRect().height : 0;
      const shadow = [...form.querySelectorAll("[name], [id]")].map((el) => el.getAttribute("name") || el.id).filter((n) => /^(style|action|method|target|submit|reset|elements|length)$/.test(n));
      const ids = [section.id, form.id].filter(Boolean);
      const link = [...document.querySelectorAll("a[href^='#']")].find((a) => ids.includes(a.getAttribute("href").slice(1)) && a.getBoundingClientRect().height > 0)
        || [...document.querySelectorAll("a[href^='#'], button")].find((a) => /\b(book|enquir|reserve|contact)/i.test(a.textContent) && a.getBoundingClientRect().height > 0 && a.getAttribute("href") !== "#");
      if (link) link.setAttribute("data-pc-book", "");
      form.setAttribute("data-pc-form", "");
      return { sectionH: Math.round(Math.max(section.getBoundingClientRect().height, form.getBoundingClientRect().height)), avail: Math.round(innerHeight - hh), hh: Math.round(hh), shadow, link: link ? link.textContent.trim().slice(0, 30) : null, sp: getComputedStyle(document.documentElement).scrollPaddingTop };
    }, { formSel, headerSel });
    if (r.error) { fail(`${w}: ${r.error}`); await ctx.close(); continue; }
    if (r.shadow.length) warn(`form controls named ${r.shadow.join(", ")} shadow the form's own properties (form.style, form.action): rename them, and animate a wrapper div`);
    const fit = `${w}x${HEIGHTS[w]}: form section ${r.sectionH}px, room below the ${r.hh}px header ${r.avail}px`;
    r.sectionH <= r.avail ? ok(fit) : fail(fit + ". Put options side by side, fields in two columns, shorten the textarea.");
    if (!r.link) { warn(`${w}: no in-page Book / enquire link found to test the landing`); await ctx.close(); continue; }
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await page.click("[data-pc-book]");
    await page.waitForTimeout(1600);
    const land = await page.evaluate((hh) => { const b = document.querySelector("[data-pc-form]").getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), ok: b.top >= hh - 1 && b.bottom <= innerHeight + 1 }; }, r.hh);
    const lm = `${w}: "${r.link}" lands with the form at ${land.top}–${land.bottom}px (header ${r.hh}px, scroll-padding-top ${r.sp})`;
    land.ok ? ok(lm) : fail(lm + ". Set scroll-padding-top on html to the header height plus a gap.");
    await ctx.close();
  }
}

await browser.close();
process.exit(fails ? 1 : 0);
