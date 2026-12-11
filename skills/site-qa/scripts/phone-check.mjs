#!/usr/bin/env node
// Phone check: loads pages in WebKit (Safari's engine) as real iPhones (size, pixel ratio, touch, mobile user agent),
// scrolls each page slowly top to bottom and, at every step, looks for what a desktop check misses:
//   overlap   text drawn over other text (a hero headline under chips, captions over captions)
//   covered   a link or button hidden under something else, e.g. a fixed chat button or quick-contact bar
//   overflow  the page scrolls sideways (something wider than the screen)
//   tiny      visible text under 12px
//   tap       links and buttons smaller than 24x24px (WCAG 2.2 target size), reported as WARN
// and saves a screenshot per step so you can look at every screen.
//
//   node phone-check.mjs <base-url> <path>[,<path>...] [--devices se,15,max] [--out <dir>] [--engine webkit|chromium]
//   e.g. node phone-check.mjs http://localhost:8123 /,/ai-receptionist/,/website-examples/,/ad-examples/
//
// Exit 1 on any FAIL. Needs Playwright with WebKit: npm i playwright && npx playwright install webkit.
import fs from "node:fs";
import path from "node:path";

const [base, pathsArg, ...rest] = process.argv.slice(2);
const opt = (k, d) => { const i = rest.indexOf(k); return i >= 0 && rest[i + 1] ? rest[i + 1] : d; };
if (!base || !pathsArg) { console.error("usage: node phone-check.mjs <base-url> <path>[,<path>...] [--devices se,15,max] [--out dir] [--engine webkit|chromium]"); process.exit(2); }
const pw = await import("playwright").catch(() => { console.error("Needs Playwright: npm i playwright && npx playwright install webkit"); process.exit(2); });
const engine = pw[opt("--engine", "webkit")];
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
// Safari's visible area with its toolbars showing, which is when a hero is shortest.
const DEVICES = { se: { name: "iPhone SE", w: 375, h: 553 }, 15: { name: "iPhone 15", w: 393, h: 659 }, max: { name: "iPhone 15 Pro Max", w: 430, h: 739 } };
const devices = opt("--devices", "se,15,max").split(",").map((k) => DEVICES[k]).filter(Boolean);
const out = path.resolve(opt("--out", "phone-check-shots"));
fs.mkdirSync(out, { recursive: true });

let fails = 0, warns = 0;
const seen = new Set();
const report = (kind, msg) => { const key = kind + msg; if (seen.has(key)) return; seen.add(key); if (kind === "WARN") warns++; else fails++; console.log(kind.padEnd(5), msg); };

// Runs in the page: what is wrong on the screen right now.
function inspect() {
  const vw = innerWidth, vh = innerHeight, issues = [];
  const name = (el) => { const t = (el.innerText || el.textContent || el.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 40); return `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/)[0] : ""} "${t}"`; };
  const shown = (el) => { for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === "none" || s.visibility === "hidden" || +s.opacity < 0.1) return false; } return true; };
  // the part of a box that is actually drawn: cut by the screen and by every clipping ancestor (swipe rows, masks)
  const clipRect = (el, r) => { let { left, top, right, bottom } = r; for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) { const s = getComputedStyle(e); if (s.overflowX !== "visible" || s.overflowY !== "visible" || s.clipPath !== "none") { const c = e.getBoundingClientRect(); left = Math.max(left, c.left); top = Math.max(top, c.top); right = Math.min(right, c.right); bottom = Math.min(bottom, c.bottom); } } left = Math.max(left, 0); top = Math.max(top, 0); right = Math.min(right, vw); bottom = Math.min(bottom, vh); return right - left > 2 && bottom - top > 2 ? { left, top, right, bottom } : null; };

  // fixed and sticky layers (header, quick-contact bar, chat button): page content scrolls behind them on purpose
  const layers = [...document.querySelectorAll("body *")].filter((e) => { const p = getComputedStyle(e).position; return (p === "fixed" || p === "sticky") && shown(e); });
  const fixedOf = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { const p = getComputedStyle(e).position; if (p === "fixed" || p === "sticky") return e; } return null; };
  const fixedRects = layers.filter((e) => !fixedOf(e.parentElement)).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
  const underFixed = (c) => fixedRects.some((r) => c.left < r.right && c.right > r.left && c.top < r.bottom && c.bottom > r.top);
  const atTop = scrollY < 2, atBottom = scrollY + vh >= document.scrollingElement.scrollHeight - 2;

  // overflow
  const sw = document.scrollingElement.scrollWidth;
  if (sw > vw + 1) issues.push(["FAIL", `overflow: page is ${sw}px wide on a ${vw}px screen`]);

  // text boxes: each text node's own line boxes
  const texts = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (n) => n.textContent.trim().length > 1 ? 1 : 2 });
  for (let n; (n = walker.nextNode());) {
    const el = n.parentElement; if (!el || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(el.tagName) || el.closest("[aria-hidden='true'],.sr-only,.visually-hidden") || (el.closest("details:not([open])") && !el.closest("summary"))) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    for (const r of range.getClientRects()) { if (r.bottom < 0 || r.top > vh || r.width < 4) continue; const c = clipRect(el, r); const box = el.getBoundingClientRect(); if (c && box.width > 2 && box.height > 2 && shown(el)) texts.push({ el, c, fixed: fixedOf(el), size: parseFloat(getComputedStyle(el).fontSize) }); }
  }
  for (const t of texts) if (t.size < 12) issues.push(["FAIL", `tiny: ${t.size}px text ${name(t.el)}`]);
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
    const a = texts[i], b = texts[j]; if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
    const w = Math.min(a.c.right, b.c.right) - Math.max(a.c.left, b.c.left), h = Math.min(a.c.bottom, b.c.bottom) - Math.max(a.c.top, b.c.top);
    if (w <= 2 || h <= 2) continue;
    if (!!a.fixed !== !!b.fixed) { // page text passing behind a fixed bar is fine while it can still scroll out from under it
      const f = a.fixed ? a : b, other = a.fixed ? b : a;
      if (atBottom && f.c.top > vh / 2) issues.push(["FAIL", `overlap at the end of the page: ${name(f.fixed)} sits over ${name(other.el)}`]);
      else if (atTop && f.c.top > vh / 2) issues.push(["FAIL", `overlap on the first screen: ${name(f.fixed)} sits over ${name(other.el)}`]);
      continue;
    }
    if (!a.fixed && underFixed({ left: Math.max(a.c.left, b.c.left), right: Math.min(a.c.right, b.c.right), top: Math.max(a.c.top, b.c.top), bottom: Math.min(a.c.bottom, b.c.bottom) })) continue; // hidden behind a bar anyway
    const small = Math.min((a.c.right - a.c.left) * (a.c.bottom - a.c.top), (b.c.right - b.c.left) * (b.c.bottom - b.c.top));
    if ((w * h) / small > 0.15) issues.push(["FAIL", `overlap: ${name(a.el)} runs over ${name(b.el)}`]);
  }

  // links and buttons: covered, and too small to tap
  for (const el of document.querySelectorAll("a[href], button, [role=button], input, select, textarea, summary")) {
    if (!shown(el)) continue; const r = el.getBoundingClientRect(); const c = clipRect(el, r); if (!c) continue;
    const fully = c.left - r.left < 1 && r.right - c.right < 1 && c.top - r.top < 1 && r.bottom - c.bottom < 1; // fully on screen
    if (!fully) continue;
    if ((r.width < 24 || r.height < 24) && getComputedStyle(el).display !== "inline") issues.push(["WARN", `tap: ${Math.round(r.width)}x${Math.round(r.height)}px target ${name(el)}`]);
    const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, top = document.elementFromPoint(x, y);
    if (top && !el.contains(top) && !top.contains(el) && getComputedStyle(top).pointerEvents !== "none") {
      // only count it when the thing on top is fixed or sticky (a chat button, a bar), not a sibling in normal flow under a transparent layer
      let fixed = false; for (let e = top; e && e !== document.body; e = e.parentElement) { const p = getComputedStyle(e).position; if (p === "fixed" || p === "sticky") { fixed = !e.contains(el); break; } }
      // scrolling moves content out from under a bar, except at the top (header) and the very bottom (bottom bar)
      const tr = fixedOf(top).getBoundingClientRect();
      if (fixed && ((atBottom && tr.top > vh / 2) || (atTop && tr.bottom < vh / 2))) issues.push(["FAIL", `covered: ${name(el)} is under ${name(top)}${atBottom ? " at the end of the page" : ""}`]);
    }
  }
  return issues;
}

const browser = await engine.launch();
for (const d of devices) {
  const ctx = await browser.newContext({ viewport: { width: d.w, height: d.h }, deviceScaleFactor: 3, isMobile: opt("--engine", "webkit") !== "firefox", hasTouch: true, userAgent: UA });
  const page = await ctx.newPage();
  for (const p of pathsArg.split(",")) {
    const url = new URL(p, base).href;
    await page.goto(url, { waitUntil: "load" });
    await page.waitForTimeout(1200);
    const total = await page.evaluate(() => document.scrollingElement.scrollHeight);
    const step = Math.round(d.h * 0.6);
    const slug = (p.replace(/\W+/g, "-").replace(/^-|-$/g, "") || "home") + "-" + d.w;
    console.log(`\n${d.name} ${d.w}x${d.h}  ${p}  page height ${total}px`);
    let shot = 0;
    for (let y = 0; y <= total; y += step) {
      await page.evaluate((y) => scrollTo(0, y), y);
      await page.waitForTimeout(450); // let scroll-linked motion settle
      for (const [kind, msg] of await page.evaluate(inspect)) report(kind, `${d.w}px ${p} @${y}: ${msg}`);
      await page.screenshot({ path: path.join(out, `${slug}-${String(shot++).padStart(2, "0")}.jpg`), type: "jpeg", quality: 60, scale: "css" });
    }
    const h = await page.evaluate(() => document.scrollingElement.scrollHeight);
    console.log(`ok    ${shot} screens checked, shots in ${out}/${slug}-*.jpg (height ${h}px)`);
  }
  await ctx.close();
}
await browser.close();
console.log(`\n${fails} FAIL, ${warns} WARN`);
process.exit(fails ? 1 : 0);
