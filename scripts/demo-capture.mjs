#!/usr/bin/env node
// Capture a page for the examples gallery: viewport screenshots down the page plus a frame-perfect scroll film (MP4 + GIF).
//
//   node scripts/demo-capture.mjs <site-dir> <out-dir> [--page index.html] [--name desktop] [--width 1280] [--height 800]
//        [--shots 6] [--video] [--gif] [--webp] [--speed 1.6] [--reduced-motion] [--seconds 14] [--fps 30] [--crf 18] [--path "0:0,4:0.2,..."] [--channel chrome]
//
// Serves <site-dir> itself (127.0.0.1, random port, root-locked). Needs Playwright: `npm i -g playwright`, or set
// PLAYWRIGHT_MODULE to a playwright/index.mjs path. ffmpeg turns the recording into MP4/GIF.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const a = process.argv.slice(2);
const flag = (k) => a.includes("--" + k);
const opt = (k, d) => { const i = a.indexOf("--" + k); return i > -1 ? a[i + 1] : d; };
const [siteArg, outArg] = a.filter((x, i) => !x.startsWith("--") && !(a[i - 1] || "").match(/^--(page|name|width|height|shots|seconds|fps|crf|path|channel)$/));
if (!siteArg || !outArg) { console.error("usage: demo-capture.mjs <site-dir> <out-dir> [options]"); process.exit(2); }
const ROOT = fs.realpathSync(path.resolve(siteArg)), OUT = path.resolve(outArg);
const W = +opt("width", 1280), H = +opt("height", 800), NAME = opt("name", W < 600 ? "mobile" : "desktop");
const SHOTS = +opt("shots", 6), SECONDS = +opt("seconds", 14), PAGE = opt("page", "index.html");
fs.mkdirSync(OUT, { recursive: true });

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright").catch(() => { console.error("Needs Playwright (npm i -g playwright) or PLAYWRIGHT_MODULE."); process.exit(2); });

const MIME = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".woff2": "font/woff2", ".json": "application/json", ".mp4": "video/mp4", ".webm": "video/webm" };
const server = http.createServer((req, res) => {
  let p; try { p = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch { res.writeHead(400).end(); return; }
  if (p.endsWith("/")) p += "index.html";
  const f = path.resolve(ROOT, "." + p);
  if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404).end(); return; }
  const data = fs.readFileSync(f), type = MIME[path.extname(f).toLowerCase()] || "application/octet-stream";
  const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
  if (range) { const s = +range[1] || 0, e = range[2] ? +range[2] : data.length - 1; res.writeHead(206, { "content-type": type, "content-range": `bytes ${s}-${e}/${data.length}`, "accept-ranges": "bytes", "content-length": e - s + 1 }); res.end(data.subarray(s, e + 1)); return; }
  res.writeHead(200, { "content-type": type, "accept-ranges": "bytes", "content-length": data.length }); res.end(data);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${server.address().port}/${PAGE}`;

const browser = await chromium.launch(opt("channel", "") ? { channel: opt("channel") } : {}); // --channel chrome: H.264 video plays
const mobile = W < 600;
const ctxOpts = { viewport: { width: W, height: H }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, reducedMotion: flag("reduced-motion") ? "reduce" : "no-preference" };
const settle = async (p) => { await p.waitForLoadState("networkidle").catch(() => {}); await p.evaluate(() => document.fonts && document.fonts.ready); await p.waitForTimeout(1200); };

// 1. Screenshots at evenly spaced scroll positions (scrolled gradually so scroll-linked scenes are in their real state).
{
  const ctx = await browser.newContext(ctxOpts); const p = await ctx.newPage();
  await p.goto(url, { waitUntil: "load" }); await settle(p);
  const total = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  let y = 0;
  for (let i = 0; i < SHOTS; i++) {
    const target = Math.round((total * i) / Math.max(SHOTS - 1, 1));
    while (y < target) { y = Math.min(target, y + 120); await p.evaluate((v) => scrollTo(0, v), y); await p.waitForTimeout(16); }
    await p.waitForTimeout(900);
    const f = path.join(OUT, `${NAME}-${String(i + 1).padStart(2, "0")}.png`);
    await p.screenshot({ path: f }); console.log("shot", path.relative(process.cwd(), f));
  }
  await ctx.close();
}

// 2. Scroll film, rendered frame by frame on a controlled clock (no dropped frames, full resolution):
//    the page's timers and requestAnimationFrame run on Playwright's fake clock, advanced exactly 1/FPS per frame,
//    so scroll-linked scenes and smoothing play out as they would at a perfect frame rate. Frames pipe into ffmpeg.
//    --path "t:frac,t:frac,..." sets the camera: at t seconds the page is scrolled to frac (0-1) of its height,
//    joined by a smooth monotone curve (repeat a frac to hold). Default: one eased scroll over --seconds.
if (flag("video") || flag("gif") || flag("webp")) {
  const FPS = +opt("fps", 30), DUR = SECONDS;
  const keys = (opt("path", "") || `0:0,${DUR}:1`).split(",").map((k) => k.split(":").map(Number)).sort((x, y) => x[0] - y[0]);
  // Monotone cubic (Fritsch-Carlson) through the keyframes: the camera only stops where a key repeats (a hold)
  // or at the ends, and never overshoots; repeat a frac to hold, add keys to set the pace through long scenes.
  const T = keys.map((k) => k[0]), Y = keys.map((k) => k[1]), nk = keys.length;
  const dl = T.slice(1).map((t, k) => (Y[k + 1] - Y[k]) / (t - T[k] || 1));
  const m = T.map((_, k) => (k === 0 || k === nk - 1 ? 0 : dl[k - 1] * dl[k] <= 0 ? 0 : (2 * dl[k - 1] * dl[k]) / (dl[k - 1] + dl[k])));
  const at = (t) => { if (t <= T[0]) return Y[0]; if (t >= T[nk - 1]) return Y[nk - 1];
    let k = 0; while (t > T[k + 1]) k++; const h = T[k + 1] - T[k], u = (t - T[k]) / h;
    const h00 = 2 * u ** 3 - 3 * u ** 2 + 1, h10 = u ** 3 - 2 * u ** 2 + u, h01 = -2 * u ** 3 + 3 * u ** 2, h11 = u ** 3 - u ** 2;
    return h00 * Y[k] + h10 * h * m[k] + h01 * Y[k + 1] + h11 * h * m[k + 1]; };
  const ctx = await browser.newContext({ ...ctxOpts, deviceScaleFactor: mobile ? 2 : 1 });
  const p = await ctx.newPage(); await p.clock.install({ time: new Date("2026-01-05T09:00:00") });
  await p.goto(url, { waitUntil: "load" }); await p.waitForLoadState("networkidle").catch(() => {});
  await p.evaluate(() => document.fonts && document.fonts.ready); await p.clock.runFor(1500); await p.waitForTimeout(300);
  const total = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  const mp4 = path.join(OUT, `${NAME}.mp4`), [vw, vh] = mobile ? [W * 2, H * 2] : [W, H];
  const { spawn } = await import("node:child_process");
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-vf", `scale=${vw}:${vh}:flags=lanczos,format=yuv420p`, "-c:v", "libx264", "-crf", opt("crf", "18"), "-preset", "slow", "-tune", "film", "-movflags", "+faststart", "-an", mp4], { stdio: ["pipe", "inherit", "inherit"] });
  const n = Math.round(DUR * FPS);
  for (let i = 0; i <= n; i++) {
    await p.evaluate((v) => scrollTo(0, v), Math.round(total * at(i / FPS)));
    await p.waitForTimeout(12);                 // let the browser dispatch the scroll event
    await p.clock.runFor(1000 / FPS);           // advance page time by exactly one frame
    const buf = await p.screenshot({ type: "jpeg", quality: 94 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    if (i % (FPS * 5) === 0) process.stdout.write(`  frame ${i}/${n}\r`);
  }
  ff.stdin.end(); await new Promise((r) => ff.on("close", r)); await ctx.close();
  console.log("video", path.relative(process.cwd(), mp4), `(${DUR}s @ ${FPS}fps, ${vw}x${vh})`);
  if (flag("gif")) {
    const gif = path.join(OUT, `${NAME}.gif`), gw = mobile ? 300 : 720;
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", mp4, "-vf", `fps=15,scale=${gw}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];[b][p]paletteuse=dither=sierra2_4a`, gif]);
    console.log("gif", path.relative(process.cwd(), gif));
  }
  if (flag("webp")) {
    // README preview: full width, 15 fps, full colour. Every frame is a keyframe: partial lossy frames leave seams.
    const webp = path.join(OUT, `${NAME}.webp`), ww = mobile ? 390 : 960, speed = Number(opt("speed", "1"));
    const frames = fs.mkdtempSync(path.join(OUT, ".webp-"));
    try {
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", mp4, "-vf", `setpts=PTS/${speed},fps=15,scale=${ww}:-2:flags=lanczos`, path.join(frames, "%05d.png")]);
      const pngs = fs.readdirSync(frames).sort().map((f) => path.join(frames, f));
      execFileSync("img2webp", ["-loop", "0", "-lossy", "-q", "60", "-m", "4", "-kmin", "0", "-kmax", "1", "-d", "67", ...pngs, "-o", webp], { stdio: "ignore" });
      console.log("webp", path.relative(process.cwd(), webp));
    } finally { fs.rmSync(frames, { recursive: true, force: true }); }
  }
}
await browser.close(); server.close();
