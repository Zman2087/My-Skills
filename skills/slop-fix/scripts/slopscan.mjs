#!/usr/bin/env node
// slopscan: mechanical check for the scroll-craft hard rules and house rules that hallmark's sloplint does not cover.
// Zero dependencies (Node 18+); uses ffprobe for video checks when it is installed.
//
//   node slopscan.mjs <site-dir | page.html> [--json]
//
// FAIL = ship-blocker (exit 1). WARN = look at it and decide; leave it only if the brief earns it.
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, extname, dirname, resolve, relative } from "node:path";
import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const json = args.includes("--json");
const target = args.find((a) => !a.startsWith("--"));
if (!target || !existsSync(target)) { console.error("usage: node slopscan.mjs <site-dir | page.html> [--json]"); process.exit(2); }
const ROOT = statSync(target).isDirectory() ? resolve(target) : dirname(resolve(target));
const SKIP = /(^|\/)(node_modules|dist|build|\.git|lab|\.hallmark)(\/|$)/;
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); if (SKIP.test(relative(ROOT, p))) return []; return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = statSync(target).isDirectory() ? walk(ROOT) : [resolve(target), ...walk(ROOT).filter((f) => /\.(css|js|mjs)$/.test(f))];
const byExt = (...e) => files.filter((f) => e.includes(extname(f).toLowerCase()));
const html = byExt(".html", ".htm"), css = byExt(".css"), js = byExt(".js", ".mjs").filter((f) => !/motion(\.min)?\.js$|scrollcraft\.js$|scroll-smooth\.js$|(^|\/)vendor\//.test(f));
const read = (f) => readFileSync(f, "utf8");
const out = [];
const hit = (level, rule, file, detail, fix) => out.push({ level, rule, file: relative(ROOT, file) || file, detail, fix });
const lineOf = (s, i) => s.slice(0, i).split("\n").length;

// Inline <style> and <script> count as CSS and JS.
const inline = (s, tag) => [...s.matchAll(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, "gi"))].map((m) => m[1]).join("\n");
const cssSrc = [...css.map((f) => [f, read(f)]), ...html.map((f) => [f, inline(read(f), "style")])];
const jsSrc = [...js.map((f) => [f, read(f)]), ...html.map((f) => [f, inline(read(f), "script")])];

const visibleText = (s) => s
  .replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1>/gi, " ")
  .replace(/<[^>]+>/g, " ").replace(/&mdash;|&#8212;|&#x2014;/gi, "—").replace(/&ndash;|&#8211;|&#x2013;/gi, "–")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const FILLER = /\b(elevat(e|es|ing)|seamless(ly)?|unleash|next[- ]gen|revolutioni[sz]e|supercharge|game[- ]chang\w*|cutting[- ]edge|world[- ]class|effortless(ly)?|unlock (your|the)|take (it|your \w+) to the next level|best[- ]in[- ]class|state[- ]of[- ]the[- ]art|synerg\w+|empower\w*)\b/gi;

for (const f of html) {
  const s = read(f), t = visibleText(s);
  // Em dash in visible text, also an en dash used as a dash between words (ranges like 9–5 are fine).
  for (const m of t.matchAll(/.{0,30}(—| – ).{0,30}/g)) hit("FAIL", "em-dash", f, `"${m[0].trim()}"`, "Period, comma, colon or parentheses.");
  for (const m of t.matchAll(/(scroll (down|to (explore|discover|begin|see|continue))|keep scrolling|swipe up|↓\s*scroll|scroll\s*↓)/gi)) hit("FAIL", "scroll-cue", f, `"${m[0]}"`, "Delete it. They are looking at the hero; they know.");
  if (/class="[^"]*(mouse|scroll-(cue|hint|indicator|down))[^"]*"/i.test(s)) hit("FAIL", "scroll-cue", f, "scroll cue / mouse icon element", "Delete it.");
  for (const m of t.matchAll(/\b0\d\s*[\/·.|]\s*0\d\b/g)) hit("FAIL", "section-counter", f, `"${m[0]}"`, "Delete the counter: sequence is not information here.");
  for (const m of t.matchAll(FILLER)) hit("WARN", "filler-verb", f, `"${m[0]}"`, "Say what it actually does, in the customer's words.");
  // Eyebrows: a small label element directly before a heading. Hallmark floor says none; scroll-craft says ≤1 per 3 sections.
  const heads = (s.match(/<h[12]\b/gi) || []).length;
  const brows = (s.match(/<(p|span|div|small)\b[^>]*class="[^"]*(eyebrow|kicker|overline|pretitle|label|tag)[^"]*"[^>]*>[^<]{1,40}<\/\1>\s*<h[1-3]\b/gi) || []).length;
  if (brows && brows * 3 > Math.max(heads, 1)) hit("WARN", "eyebrows", f, `${brows} eyebrow labels over ${heads} headings`, "Cut them; the heading carries itself.");
  // Hero: at most four text elements, headline + sub + CTA.
  const hero = (s.match(/<(header|section)\b[^>]*(class|id)="[^"]*hero[^"]*"[^>]*>([\s\S]*?)<\/\1>/i) || [])[3];
  if (hero) {
    const n = (hero.match(/<(h1|h2|h3|p|li|small|blockquote|a)\b/gi) || []).length;
    if (n > 6) hit("WARN", "hero-crowded", f, `${n} text elements in the hero`, "Headline, one line of sub (≤20 words), one CTA. Move the rest below.");
  }
  if (!/<h1\b/i.test(s)) hit("FAIL", "no-h1", f, "no <h1>", "Real headline markup.");
  for (const m of s.matchAll(/<img\b(?![^>]*\balt=)[^>]*>/gi)) hit("FAIL", "img-alt", f, `line ${lineOf(s, m.index)}`, "Add alt (empty alt only for pure decoration).");
  for (const m of s.matchAll(/<img\b(?![^>]*\bwidth=)[^>]*>/gi)) hit("WARN", "img-size", f, `line ${lineOf(s, m.index)}`, "Add width and height to stop layout shift.");
  for (const m of s.matchAll(/<script\b[^>]*\bsrc="(https?:)?\/\/(?!fonts\.)[^"]+"/gi)) hit("FAIL", "cdn-script", f, m[0].slice(0, 90), "Self-host it in the page's own assets/ folder.");
  if (/data-sc-count/.test(s)) hit("WARN", "counter", f, "number counter present", "Only real, sourced numbers. No number, no counter.");
  if (/<video\b(?![^>]*\bmuted)[^>]*\bautoplay/i.test(s)) hit("FAIL", "autoplay-audio", f, "autoplay video without muted", "Add muted playsinline, strip the audio track.");
}

const anims = cssSrc.some(([, s]) => /@keyframes|transition\s*:|animation\s*:/.test(s)) || jsSrc.some(([, s]) => /Motion|animate\(|ScrollCraft|data-sc-/.test(s)) || html.some((f) => /data-sc-act/.test(read(f)));
const hasRM = [...cssSrc, ...jsSrc].some(([, s]) => /prefers-reduced-motion/.test(s)) || html.some((f) => /scrollcraft\.js/.test(read(f)));
if (anims && !hasRM) hit("FAIL", "reduced-motion", ROOT, "motion with no prefers-reduced-motion handling", "Reduced motion = fewer and gentler: keep opacity, drop movement; content visible with JS off.");

for (const [f, s] of cssSrc) {
  const at = (re, level, rule, fix) => { for (const m of s.matchAll(re)) hit(level, rule, f, `line ${lineOf(s, m.index)}: ${m[0].trim().slice(0, 70)}`, fix); };
  at(/transition(-property)?\s*:\s*all\b[^;]*/g, "FAIL", "transition-all", "Name the properties: transform, opacity.");
  at(/transition(-property)?\s*:[^;]*\b(width|height|top|left|margin|padding)\b[^;]*/g, "FAIL", "layout-animation", "Animate transform/opacity (clip-path for wipes).");
  at(/@keyframes[^{]+\{[^@]*?\b(width|height|top|left)\s*:[^;}]+/g, "FAIL", "layout-animation", "Animate transform/opacity.");
  at(/(-webkit-)?background-clip\s*:\s*text/g, "FAIL", "gradient-text", "Weight and size for emphasis.");
  at(/scale\(\s*0\s*\)/g, "FAIL", "scale-zero", "Enter from scale(.95) + opacity 0.");
  at(/linear-gradient\([^)]*(#(7c3aed|8b5cf6|6366f1|a855f7|9333ea)|purple|violet)[^)]*(blue|#(3b82f6|2563eb|06b6d4))[^)]*\)/gi, "FAIL", "purple-blue-gradient", "Use the brand's palette, flat or photographic.");
  at(/(text|box)-shadow\s*:\s*0(px)?\s+0(px)?\s+\d+px[^;]*(rgba?\([^)]*\)|#[0-9a-f]{3,8})[^;]*/gi, "WARN", "glow", "Shadows need offset and blur; no neon halos.");
  at(/cursor\s*:\s*(none|url\()/gi, "WARN", "custom-cursor", "Native cursor unless the brief earns it.");
  at(/border-left\s*:\s*([2-9]|\d{2,})px[^;]*/g, "WARN", "accent-border", "No coloured left bars on cards or callouts.");
  at(/transition[^;]*\bease-in\b(?!-out)[^;]*/g, "WARN", "ease-in", "ease-out (cubic-bezier(.23,1,.32,1)) for UI.");
  at(/backdrop-filter\s*:\s*blur/g, "WARN", "glass", "Glass only as a specific effect (e.g. nav over video), not decoration.");
  at(/position\s*:\s*(absolute|fixed)\s*;[^}]*inset\s*:\s*0[^}]*background(-color)?\s*:\s*rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0?\.[4-9]/g, "WARN", "full-frame-scrim", "Scrim only where the text sits, not the whole frame.");
  at(/overflow-x\s*:\s*hidden/g, "WARN", "overflow-hidden", "overflow-x: clip on html and body (hidden breaks sticky).");
}
for (const [f, s] of jsSrc) {
  for (const m of s.matchAll(/addEventListener\(\s*["']scroll["']|window\.onscroll|new IntersectionObserver/g))
    hit("WARN", "hand-rolled-scroll", f, `line ${lineOf(s, m.index)}: ${m[0]}`, "Use the scroll-craft engine (data-sc-*) or Motion scroll()/inView() with scroll-smooth.js.");
}

// Video: scrub clips need dense keyframes and no audio (scroll-craft encode.sh).
let ffprobe = true; try { execFileSync("ffprobe", ["-version"], { stdio: "ignore" }); } catch { ffprobe = false; }
const vids = files.filter((f) => /\.(mp4|webm|mov)$/i.test(f));
if (vids.length && !ffprobe) hit("WARN", "video-unchecked", ROOT, `${vids.length} videos not checked`, "Install ffmpeg/ffprobe.");
const scrubbed = new Set(html.flatMap((f) => [...read(f).matchAll(/<video\b[^>]*data-sc-scrub[^>]*>[\s\S]*?<\/video>|<video\b[^>]*data-sc-scrub[^>]*>/gi)].flatMap((m) => [...m[0].matchAll(/src="([^"]+\.(mp4|webm|mov))"/gi)].map((x) => resolve(dirname(f), x[1])))));
for (const v of ffprobe ? vids : []) {
  try {
    const a = execFileSync("ffprobe", ["-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", v]).toString().trim();
    if (a) hit(scrubbed.has(v) ? "FAIL" : "WARN", "video-audio", v, "has an audio track", "Strip it: bash scroll-craft/scripts/encode.sh in out.mp4");
    if (scrubbed.has(v) || /scrub/i.test(v)) {
      const k = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-skip_frame", "nokey", "-show_entries", "frame=pts_time", "-of", "csv=p=0", "-read_intervals", "%+4", v]).toString().trim().split("\n").filter(Boolean).length;
      if (k < 4) hit("FAIL", "scrub-gop", v, `${k} keyframes in first 4s`, "Scrub clips need a dense GOP: re-encode with scroll-craft/scripts/encode.sh.");
    }
  } catch { hit("WARN", "video-unreadable", v, "ffprobe failed", "Check the file."); }
}
for (const f of files.filter((f) => /prompts?\.md$|BRIEF\.md$/i.test(f))) {
  const s = read(f); if (/\b(clay|claymation|low[- ]poly|diorama|isometric 3d)\b/i.test(s)) hit("WARN", "clay-world", f, "clay/diorama/low-poly in prompts", "Photographic world unless the brand is genuinely illustrated.");
}

const fails = out.filter((o) => o.level === "FAIL").length, warns = out.length - fails;
if (json) console.log(JSON.stringify({ root: ROOT, fails, warns, findings: out }, null, 2));
else {
  for (const o of out) console.log(`${o.level.padEnd(4)} ${o.rule.padEnd(20)} ${o.file}  ${o.detail}\n     -> ${o.fix}`);
  console.log(`\nslopscan: ${fails} FAIL, ${warns} WARN in ${html.length} pages, ${cssSrc.length} styles, ${jsSrc.length} scripts, ${vids.length} videos`);
}
process.exit(fails ? 1 : 0);
