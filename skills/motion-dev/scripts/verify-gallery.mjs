#!/usr/bin/env node
// Verify examples/gallery.html in a headless browser: no console errors, every recipe animates
// (sampled before / mid / after), and with reduced motion or JavaScript off every section shows its final state.
// Playwright is not a dependency of this repo. Point at an install you already have:
//   node scripts/verify-gallery.mjs --playwright /path/to/node_modules/playwright/index.mjs [--shot out.png]
// or set PLAYWRIGHT_PATH, or run where `import("playwright")` resolves. Exit code 1 on any failure.
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const pwPath = opt("--playwright") || process.env.PLAYWRIGHT_PATH;
let chromium;
try {
  ({ chromium } = await import(pwPath ? pathToFileURL(path.resolve(pwPath)).href : "playwright"));
} catch (e) {
  console.error(`Could not load Playwright (${pwPath || "playwright"}): ${e.message}\nPass --playwright <path to playwright/index.mjs>.`);
  process.exit(2);
}
const here = path.dirname(fileURLToPath(import.meta.url));
const url = pathToFileURL(path.join(here, "..", "examples", "gallery.html")).href;
const shot = opt("--shot");

const results = [];
const record = (mode, name, ok, detail) => results.push({ mode, name, ok, detail });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Read the values that matter from a probe: opacity, transform, text, SVG dash, layout position.
const sample = (page, sel) => page.$eval(sel, (el) => {
  const cs = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  return { op: Number(cs.opacity), tf: cs.transform, text: el.textContent.trim(), dash: cs.strokeDasharray, top: Math.round(r.top), hidden: el.hidden };
});
const identity = (tf) => tf === "none" || /^matrix\(1, 0, 0, 1, 0, 0\)$/.test(tf) || /^matrix3d\(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1\)$/.test(tf);
const fmt = (s) => `op=${s.op.toFixed(2)} tf=${s.tf.length > 40 ? s.tf.slice(0, 40) + "…" : s.tf}`;
const changed = (a, b) => a.op !== b.op || a.tf !== b.tf || a.text !== b.text || a.dash !== b.dash || a.top !== b.top;
const center = (page, sel) => page.$eval(sel, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));

async function newPage(browser, ctxOpts) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...ctxOpts });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(url);
  await page.waitForLoadState("load");
  await sleep(300);
  return { ctx, page, errors };
}

// Fresh page, scroll into view, sample before / mid / after. Pass when it changed and ended finished.
async function viewTest(browser, allErrors, name, sel, { mid = 150, settle = 1800, check } = {}) {
  const { ctx, page, errors } = await newPage(browser, {});
  const before = await sample(page, sel);
  await center(page, sel);
  await sleep(mid);
  const during = await sample(page, sel);
  await sleep(settle);
  const after = await sample(page, sel);
  const ok = changed(before, after) && (check ? check(before, during, after) : after.op > 0.99 && identity(after.tf));
  record("motion", name, ok, `before ${fmt(before)} | mid ${fmt(during)} | after ${fmt(after)}${before.text !== after.text ? ` | text "${before.text}" → "${after.text}"` : ""}${before.dash !== after.dash ? ` | dash ${before.dash} → ${after.dash}` : ""}`);
  allErrors.push(...errors);
  await ctx.close();
}

async function motionMode(browser) {
  const errors = [];
  await viewTest(browser, errors, "2 reveal", "#reveal [data-probe]", { check: (b, d, a) => b.op === 0 && d.op > 0 && d.op < 1 && a.op > 0.99 && identity(a.tf) });
  await viewTest(browser, errors, "11 svg path draw", "#svg [data-probe]", { check: (b, d, a) => b.dash !== d.dash && d.dash !== a.dash });
  await viewTest(browser, errors, "12 text split", "#text .split-word", { check: (b, d, a) => !identity(b.tf) && d.tf !== b.tf && identity(a.tf) });
  await viewTest(browser, errors, "13 counter", "#numbers [data-probe]", { check: (b, d, a) => b.text === "0" && d.text !== "0" && a.text === "12,480" });
  const { ctx, page, errors: pageErrors } = await newPage(browser, {});

  // 1 sequence: in view at load, so replay it and sample mid-timeline
  await sleep(1500);
  await page.click("#sequence [data-replay]"); await sleep(150);
  const s1 = await sample(page, "#sequence [data-probe]");
  const s1b = await sample(page, "#sequence [data-seq-item]:last-of-type");
  await sleep(1600);
  const s2 = await sample(page, "#sequence [data-seq-item]:last-of-type");
  record("motion", "1 sequence", s1.op > 0 && s1.op < 1 && s1b.op < 0.5 && s2.op > 0.99 && identity(s2.tf), `title mid ${fmt(s1)} | last item mid ${fmt(s1b)} → ${fmt(s2)}`);

  // 3a progress bar + 3b parallax: values at two scroll positions differ
  const bar0 = await page.$eval("[data-scroll-progress]", (el) => getComputedStyle(el).transform);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight / 2));
  await sleep(700);
  const bar1 = await page.$eval("[data-scroll-progress]", (el) => getComputedStyle(el).transform);
  record("motion", "3a progress bar", bar0 !== bar1, `${bar0} → ${bar1}`);
  const p = await page.$eval("#parallax", (el) => el.offsetTop);
  await page.evaluate((y) => window.scrollTo(0, y - 700), p); await sleep(700);
  const pa = await sample(page, "#parallax [data-probe]");
  await page.evaluate((y) => window.scrollTo(0, y + 200), p); await sleep(700);
  const pb = await sample(page, "#parallax [data-probe]");
  record("motion", "3b parallax", pa.tf !== pb.tf, `${pa.tf} → ${pb.tf}`);

  // 3c pin: closed at start, open in the middle, folded back by the end
  const pin = await page.$eval("#pin", (el) => ({ top: el.offsetTop, h: el.offsetHeight, pinned: el.classList.contains("is-pinned") }));
  const at = async (f) => { await page.evaluate((y) => window.scrollTo(0, y), pin.top + (pin.h - 800) * f); await sleep(900); return sample(page, "#pin [data-pin-card]:first-child"); };
  const p0 = await at(0), p5 = await at(0.5), p1 = await at(1);
  record("motion", "3c pin open → fold back", pin.pinned && identity(p0.tf) && !identity(p5.tf) && identity(p1.tf),
    `height ${pin.h}px | start ${p0.tf} | middle ${p5.tf} | end ${p1.tf}`);

  // 4 hover/press
  await center(page, "#gestures [data-probe]");
  const g0 = await sample(page, "#gestures [data-probe]");
  await page.hover("#gestures [data-probe]"); await sleep(400);
  const g1 = await sample(page, "#gestures [data-probe]");
  await page.mouse.down(); await sleep(250);
  const g2 = await sample(page, "#gestures [data-probe]");
  await page.mouse.up(); await page.mouse.move(5, 5); await sleep(800);
  const g3 = await sample(page, "#gestures [data-probe]");
  record("motion", "4 hover + press", g0.tf !== g1.tf && g1.tf !== g2.tf && identity(g3.tf), `rest ${g0.tf} | hover ${g1.tf} | press ${g2.tf} | released ${g3.tf}`);

  // 5 drag: moves with the pointer, springs home after release
  await center(page, "#drag [data-probe]");
  const box = await page.$eval("#drag [data-probe]", (el) => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await page.mouse.move(box.x, box.y); await page.mouse.down();
  for (let i = 1; i <= 10; i++) { await page.mouse.move(box.x + i * 12, box.y + i * 4); await sleep(16); }
  const d1 = await sample(page, "#drag [data-probe]");
  await page.mouse.up(); await sleep(1500);
  const d2 = await sample(page, "#drag [data-probe]");
  record("motion", "5 drag + snap home", !identity(d1.tf) && identity(d2.tf), `dragging ${d1.tf} | released ${d2.tf}`);

  // 6 pointer follower + magnet
  await center(page, "#pointer .pointer-panel");
  const panel = await page.$eval("#pointer .pointer-panel", (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y }; });
  const f0 = await sample(page, "#pointer [data-probe]");
  for (let i = 0; i < 8; i++) { await page.mouse.move(panel.x + 60 + i * 20, panel.y + 60 + i * 5); await sleep(30); }
  await sleep(500);
  const f1 = await sample(page, "#pointer [data-probe]");
  const mag = await page.$eval("[data-magnetic]", (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  await page.mouse.move(mag.x + mag.w / 2, mag.y + mag.h / 2);
  await page.mouse.move(mag.x + mag.w * 0.8, mag.y + mag.h * 0.3, { steps: 5 }); await sleep(500); // inside the pill shape
  const m1 = await page.$eval("[data-magnetic]", (el) => new DOMMatrix(getComputedStyle(el).transform));
  record("motion", "6 pointer follow + magnetic", f1.op > 0.5 && f0.tf !== f1.tf && m1.e > 3 && m1.f < -1,
    `follower ${fmt(f0)} → ${fmt(f1)} | magnet pulled x=${m1.e.toFixed(1)}px y=${m1.f.toFixed(1)}px toward the pointer`);
  await page.mouse.move(5, 5);

  // 7 motion values: input → spring → needle
  await center(page, "#values [data-probe]");
  const v0 = await sample(page, "#values [data-probe]");
  await page.$eval("#values input", (el) => { el.value = "100"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await sleep(80);
  const v1 = await sample(page, "#values [data-probe]");
  await sleep(1500);
  const v2 = await sample(page, "#values [data-probe]");
  record("motion", "7 motion value spring", v0.tf !== v1.tf && v1.tf !== v2.tf, `value 50 ${v0.tf} | 80ms ${v1.tf} | settled ${v2.tf}`);

  // 8 layout: first item ends lower; mid-flight it carries a transform
  await center(page, "#layout [data-probe]");
  const l0 = await sample(page, "#layout [data-probe]");
  await page.click("#layout [data-reverse]"); await sleep(60);
  const l1 = await sample(page, "#layout [data-probe]");
  await sleep(1200);
  const l2 = await sample(page, "#layout [data-probe]");
  const segTf = await (async () => { await page.click("#layout [data-segment]:nth-of-type(2)"); await sleep(60); return page.$eval("[data-layout-id]", (el) => getComputedStyle(el).transform); })();
  await sleep(800);
  const segParent = await page.$eval("[data-layout-id]", (el) => el.parentElement.textContent.trim());
  record("motion", "8 layout reorder + shared indicator", l2.top > l0.top && !identity(l1.tf) && identity(l2.tf) && !identity(segTf) && segParent === "Yearly",
    `top ${l0.top} → ${l2.top}px | mid ${l1.tf} | indicator mid ${segTf}, now in "${segParent}"`);

  // 9 view transition: animations exist during the switch, class toggled after
  await center(page, "#view [data-view-toggle]");
  await page.click("#view [data-view-toggle]"); await sleep(120);
  const vt = await page.evaluate(() => document.getAnimations().filter((a) => String(a.effect?.pseudoElement || "").startsWith("::view-transition")).length);
  await sleep(900);
  const isList = await page.$eval("#view [data-view-grid]", (el) => el.classList.contains("is-list"));
  record("motion", "9 view transition", vt > 0 && isList, `${vt} view-transition animations running mid-switch | list=${isList}`);

  // 10 presence: dialog in, Esc out (stays open until the exit finishes); details fold back
  await center(page, "#presence [data-open]");
  await page.click("#presence [data-open]"); await sleep(60);
  const o1 = await sample(page, "#presence [data-panel]"); await sleep(600);
  const o2 = await sample(page, "#presence [data-panel]");
  await page.keyboard.press("Escape"); await sleep(60);
  const stillOpen = await page.$eval("#presence dialog", (d) => d.open); await sleep(500);
  const closed = await page.$eval("#presence dialog", (d) => !d.open);
  await page.click("#presence details summary"); await sleep(80);
  const dt1 = await sample(page, "#presence [data-probe]"); await sleep(600);
  const dt2 = await sample(page, "#presence [data-probe]");
  await page.click("#presence details summary"); await sleep(60);
  const dtOpenDuringExit = await page.$eval("#presence details", (d) => d.open); await sleep(500);
  const dtClosed = await page.$eval("#presence details", (d) => !d.open);
  record("motion", "10 dialog + details enter/exit", o1.op < 1 && o2.op > 0.99 && stillOpen && closed && dt1.op < 1 && dt2.op > 0.99 && dtOpenDuringExit && dtClosed,
    `dialog op ${o1.op.toFixed(2)} → ${o2.op.toFixed(2)}, open during exit=${stillOpen}, closed=${closed} | details op ${dt1.op.toFixed(2)} → ${dt2.op.toFixed(2)}, open during exit=${dtOpenDuringExit}, closed=${dtClosed}`);

  // 14 ticker: moves, pauses on hover
  await page.mouse.move(5, 5);
  await center(page, "#ticker [data-probe]"); await sleep(200);
  const t0 = await sample(page, "#ticker [data-probe]"); await sleep(500);
  const t1 = await sample(page, "#ticker [data-probe]");
  await page.hover("#ticker .ticker"); await sleep(100);
  const t2 = await sample(page, "#ticker [data-probe]"); await sleep(400);
  const t3 = await sample(page, "#ticker [data-probe]");
  const clones = await page.$$eval("#ticker [data-ticker-track] > li[aria-hidden=true]", (l) => l.length);
  record("motion", "14 ticker loop + hover pause", t0.tf !== t1.tf && t2.tf === t3.tf && clones === 6, `${t0.tf} → ${t1.tf} | hovered ${t2.tf} = ${t3.tf} | ${clones} hidden clones`);
  await page.mouse.move(5, 5);

  // 15 coverflow: item 4 changes as the strip scrolls
  await center(page, "#coverflow [data-cover-track]");
  await page.$eval("#coverflow [data-cover-track]", (el) => { el.style.scrollSnapType = "none"; el.scrollLeft = 0; }); await sleep(600);
  const c0 = await sample(page, "#coverflow [data-probe]");
  await page.$eval("#coverflow [data-cover-track]", (el) => { el.scrollLeft = el.scrollWidth; }); await sleep(800);
  const c1 = await sample(page, "#coverflow [data-probe]");
  record("motion", "15 coverflow strip", c0.tf !== c1.tf && c0.op !== c1.op, `scrollLeft 0: ${fmt(c0)} | end: ${fmt(c1)}`);

  // 16 curtain: covers, swaps, reveals
  await center(page, "#curtain .curtain-frame");
  await page.click("#page-a a"); await sleep(250);
  const k1 = await sample(page, "#curtain [data-probe]");
  await sleep(1000);
  const k2 = await sample(page, "#curtain [data-probe]");
  const pages = await page.$$eval("#curtain [data-page]", (l) => l.map((p) => `${p.id}:${p.hidden ? "hidden" : "shown"}`).join(" "));
  record("motion", "16 curtain transition", !k1.hidden && !identity(k1.tf) && k2.hidden && pages === "page-a:hidden page-b:shown", `mid ${fmt(k1)} | after hidden=${k2.hidden} | ${pages}`);

  // 17 tilt: tilts under the pointer, settles flat on leave
  await center(page, "#tilt [data-probe]");
  const tc = await page.$eval("#tilt [data-probe]", (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  await page.mouse.move(tc.x + tc.w * 0.5, tc.y + tc.h * 0.5); await page.mouse.move(tc.x + tc.w * 0.9, tc.y + tc.h * 0.15); await sleep(600);
  const tl1 = await sample(page, "#tilt [data-probe]");
  await page.mouse.move(5, 5); await sleep(1500);
  const tl2 = await sample(page, "#tilt [data-probe]");
  record("motion", "17 3D tilt", !identity(tl1.tf) && identity(tl2.tf), `tilted ${tl1.tf} | after leave ${tl2.tf}`);

  // 18 loading: dots move over time, progress eases to the new value
  await center(page, "#loading [data-probe]"); await sleep(200);
  const lo = [];
  for (let i = 0; i < 4; i++) { lo.push((await sample(page, "#loading [data-probe]")).tf); await sleep(110); }
  await page.click("#loading [data-step]"); await sleep(60);
  const pr1 = await page.$eval("#loading [data-progress]", (el) => getComputedStyle(el).transform); await sleep(700);
  const pr2 = await page.$eval("#loading [data-progress]", (el) => getComputedStyle(el).transform);
  record("motion", "18 loader + progress", new Set(lo).size > 1 && pr1 !== pr2 && pr2.startsWith("matrix(0.5,"), `dots ${[...new Set(lo)].length} distinct transforms in 330ms | progress mid ${pr1} → ${pr2}`);

  if (shot) {
    await page.evaluate(() => window.scrollTo(0, 0)); await sleep(300);
    await page.screenshot({ path: shot, fullPage: true });
  }
  const allErrors = [...errors, ...pageErrors];
  record("motion", "console errors", allErrors.length === 0, allErrors.length ? allErrors.join(" | ") : "none (6 pages)");
  await ctx.close();
}

// Reduced motion and JS-off: walk the whole page, then every probe must be visible and at rest.
async function staticMode(browser, mode) {
  const { ctx, page, errors } = await newPage(browser, mode === "reduced" ? { reducedMotion: "reduce" } : { javaScriptEnabled: false });
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= h; y += 600) { await page.evaluate((v) => window.scrollTo(0, v), y); await sleep(60); }
  await sleep(500);
  const probes = await page.$$eval("[data-probe]", (els) => els.map((el) => {
    const cs = getComputedStyle(el);
    return { id: el.closest("section")?.id, op: Number(cs.opacity), tf: cs.transform, text: el.textContent.trim(), hidden: el.hidden || cs.display === "none" };
  }));
  const decorative = new Set(["pointer", "curtain"]); // follower and curtain are meant to be invisible at rest
  const bad = probes.filter((p) => !decorative.has(p.id) && (p.op < 0.99 || !identity(p.tf) || p.hidden));
  record(mode, "all sections finished and visible", bad.length === 0, bad.length ? JSON.stringify(bad) : `${probes.length - 2} probes at opacity 1, transform none`);
  const facts = await page.evaluate(() => ({
    counter: document.querySelector("#numbers [data-probe]").textContent,
    split: document.querySelectorAll("#text .split-word").length,
    clones: document.querySelectorAll("#ticker [aria-hidden=true]").length,
    pinned: document.querySelector("#pin").classList.contains("is-pinned"),
    drawn: getComputedStyle(document.querySelector("#svg [data-probe]")).strokeDasharray,
    bothPages: [...document.querySelectorAll("#curtain [data-page]")].filter((p) => !p.hidden).length,
  }));
  const okFacts = facts.counter === "12,480" && facts.split === 0 && facts.clones === 0 && !facts.pinned && facts.drawn === "none";
  record(mode, "final content (counter, text, ticker, pin, svg)", okFacts, JSON.stringify(facts));
  if (mode === "reduced") {
    // Interactions still work, instantly.
    await page.click("#layout [data-reverse]");
    const first = await page.$eval("#layout [data-layout-list]", (l) => l.firstElementChild.textContent);
    await page.click("#page-a a");
    const shown = await page.$$eval("#curtain [data-page]", (l) => l.filter((p) => !p.hidden).map((p) => p.id).join());
    await page.click("#presence [data-open]");
    const panelOp = await page.$eval("#presence [data-panel]", (el) => getComputedStyle(el).opacity);
    record(mode, "interactions switch instantly", first === "Fourth" && shown === "page-b" && panelOp === "1", `list starts "${first}" | shown ${shown} | dialog opacity ${panelOp}`);
  }
  record(mode, "console errors", errors.length === 0, errors.length ? errors.join(" | ") : "none");
  await ctx.close();
}

const browser = await chromium.launch();
try {
  await motionMode(browser);
  await staticMode(browser, "reduced");
  await staticMode(browser, "no-js");
} finally {
  await browser.close();
}
for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  [${r.mode}] ${r.name}: ${r.detail}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
