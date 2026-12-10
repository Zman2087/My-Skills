// Finds headline text cut off by reveal masks (overflow:hidden word/line wrappers) and text running off the screen.
// Usage: node tools/clip-check.mjs <root-dir> <page.html|dir/> [...]   (pages are served from <root-dir> without a server)
// For each masked element it screenshots the area with the mask on, then with overflow:visible; any pixel change = clipped ink.
const { chromium } = await import("playwright").catch(() => { console.error("Needs Playwright: npm i -g playwright && npx playwright install chromium (or run from a folder that has it)."); process.exit(2); });
import fs from "node:fs"; import path from "node:path";
const [root, ...pages] = process.argv.slice(2);
if (!root || !pages.length) { console.error("Usage: node clip-check.mjs <root-dir> <page.html> [...]"); process.exit(2); }
const ROOT = fs.realpathSync(path.resolve(root));
const ALLOW = new Set(["fonts.googleapis.com", "fonts.gstatic.com", "cdn.jsdelivr.net"]);
const WIDTHS = (process.env.WIDTHS || "1440,1100,390").split(",").map(Number);
const MIME = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".woff2": "font/woff2", ".json": "application/json", ".mp4": "video/mp4", ".webm": "video/webm", ".gif": "image/gif" };
const b = await chromium.launch(); let bad = 0;
for (const pg of pages) for (const w of WIDTHS) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 } });
  await ctx.route("http://site.test/**", (r) => {
    let p; try { p = decodeURIComponent(new URL(r.request().url()).pathname); } catch { return r.fulfill({ status: 400, body: "" }); }
    if (p.endsWith("/")) p += "index.html";
    const f = path.resolve(ROOT, "." + p); if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: "" });
    if (!fs.realpathSync(f).startsWith(ROOT + path.sep)) return r.fulfill({ status: 403, body: "" });
    r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: MIME[path.extname(f)] || "application/octet-stream" });
  });
  await ctx.route(/^https?:\/\/(?!site\.test)/, (r) => { let h = ""; try { h = new URL(r.request().url()).hostname; } catch {} return ALLOW.has(h) ? r.continue() : r.abort(); });
  const p = await ctx.newPage(); const url = "http://site.test/" + pg.replace(/^\//, "");
  try { await p.goto(url, { waitUntil: "load", timeout: 30000 }); } catch (e) { console.log("LOADFAIL", pg, w, e.message.split("\n")[0]); await ctx.close(); continue; }
  await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } scrollTo(0, 0); });
  await p.waitForTimeout(2500);
  const cands = await p.evaluate(() => {
    const out = []; let i = 0;
    for (const el of document.querySelectorAll("body *")) {
      const cs = getComputedStyle(el); if (!/hidden|clip/.test(cs.overflowX + cs.overflowY)) continue;
      const r = el.getBoundingClientRect(); if (!r.width || !r.height || r.height > 260 || cs.visibility === "hidden") continue;
      const fs = parseFloat(cs.fontSize); if (fs < 22 || !el.textContent.trim() || el.querySelector("img,video,svg,canvas,iframe")) continue;
      if (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(el.tagName)) continue;
      el.dataset.cc = ++i; out.push({ i, t: el.textContent.trim().slice(0, 40), fs });
    }
    return out;
  });
  const issues = [], notes = [];
  for (const c of cands) {
    const box = await p.evaluate((i) => { const el = document.querySelector(`[data-cc="${i}"]`); el.scrollIntoView({ block: "center" }); const r = el.getBoundingClientRect(), fs = parseFloat(getComputedStyle(el).fontSize), pad = fs * .45;
      const x = Math.max(0, r.left - pad), y = Math.max(0, r.top - pad);
      return { x, y, width: Math.min(innerWidth, r.right + pad) - x, height: Math.min(innerHeight, r.bottom + pad) - y, partial: r.top - pad < 0 || r.bottom + pad > innerHeight }; }, c.i);
    if (box.width < 2 || box.height < 2) { notes.push(`unchecked "${c.t}" (not on screen; check the screenshot)`); continue; }
    if (box.partial) notes.push(`partly checked "${c.t}" (taller than the viewport; check the screenshot)`);
    delete box.partial;
    await p.waitForTimeout(80);
    const a = await p.screenshot({ clip: box, animations: "disabled" });
    await p.evaluate((i) => { document.querySelector(`[data-cc="${i}"]`).style.setProperty("overflow", "visible", "important"); }, c.i);
    const z = await p.screenshot({ clip: box, animations: "disabled" });
    await p.evaluate((i) => { document.querySelector(`[data-cc="${i}"]`).style.removeProperty("overflow"); }, c.i);
    if (!a.equals(z)) issues.push(`CLIPPED "${c.t}" (${c.fs}px)`);
  }
  const off = await p.evaluate(() => { const o = [], W = document.documentElement.clientWidth;
    for (const el of document.querySelectorAll("body *")) { if (el.children.length || !el.textContent.trim()) continue; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      if (r.width && r.right > W + 1 && cs.visibility !== "hidden" && !el.closest("[aria-hidden=true],.marquee,[class*=marq],[class*=ticker],[class*=scroll],[class*=track],[class*=rail],[class*=carousel],[class*=slider]")) o.push(`off-screen "${el.textContent.trim().slice(0, 30)}" right=${Math.round(r.right)}`); }
    if (document.documentElement.scrollWidth > W + 1) o.push(`page scrolls sideways (${document.documentElement.scrollWidth}px)`);
    return o.slice(0, 5); });
  issues.push(...off);
  if (notes.length) console.log(`NOTE ${pg} @${w}: ${[...new Set(notes)].join(" | ")}`);
  if (issues.length) { bad++; console.log(`FAIL ${pg} @${w}: ${[...new Set(issues)].join(" | ")}`); }
  await ctx.close();
}
await b.close(); console.log(bad ? `${bad} page/width combos with problems` : "all clear"); process.exit(bad ? 1 : 0);
