#!/usr/bin/env node
// On-page SEO crawl of one site: reads robots.txt and the sitemap(s), fetches every listed page on the same origin,
// and flags what search engines care about. No dependencies (Node 20+).
//   node seo-crawl.mjs https://example.com [--max 200] [--json pages.json]
// Works on a local preview too (http://localhost:4500). Never follows links to other hosts.
import { writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const start = args.find((a) => /^https?:\/\//.test(a));
if (!start) { console.error("usage: node seo-crawl.mjs <https://site> [--max 200] [--json out.json]"); process.exit(2); }
const origin = new URL(start).origin;
const MAX = Math.max(1, Number(opt("--max", 200)) || 200);
const UA = "Mozilla/5.0 (compatible; seo-crawl/1.0)";

const MAX_BYTES = 5 * 1024 * 1024;
// Same-origin only, even across redirects (followed by hand, max 5 hops); bodies capped at 5 MB.
async function get(url) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 20000);
  try {
    let cur = url;
    for (let hop = 0; hop <= 5; hop++) {
      const r = await fetch(cur, { headers: { "user-agent": UA }, redirect: "manual", signal: ac.signal });
      if (r.status >= 300 && r.status < 400 && r.headers.get("location")) {
        const next = safeURL(r.headers.get("location"), cur);
        if (!next || new URL(next).origin !== new URL(url).origin) return { status: r.status, url: cur, headers: r.headers, body: "", err: `redirects off-site to ${next}` };
        cur = next; continue;
      }
      let body = "", big = false;
      if ((r.headers.get("content-type") || "").match(/html|xml|text/) && r.body) {
        const dec = new TextDecoder(); let n = 0;
        for await (const chunk of r.body) { n += chunk.length; body += dec.decode(chunk, { stream: true }); if (n > MAX_BYTES) { big = true; break; } }
      }
      return big ? { status: 0, url: cur, headers: r.headers, body: "", err: "page over 5 MB (not read)" } : { status: r.status, url: cur, headers: r.headers, body };
    }
    return { status: 0, url, headers: new Headers(), body: "", err: "too many redirects" };
  } catch (e) { return { status: 0, url, headers: new Headers(), body: "", err: String(e.message || e) }; }
  finally { clearTimeout(t); }
}
const safeURL = (u, base) => { try { return new URL(u, base).href; } catch { return null; } };
// Page content is untrusted: strip control characters (terminal escapes) before printing.
const log = (s = "") => console.log(String(s).replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, ""));
const sameOrigin = (u) => { try { return new URL(u).origin === origin; } catch { return false; } };
const decode = (s = "") => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&nbsp;/g, " ").replace(/&#(\d+);/g, (_, n) => (+n <= 0x10ffff ? String.fromCodePoint(+n) : ""));
const attrs = (tag) => { const o = {}; for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) o[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4]); return o; };
const TAG = { meta: /<meta\b[^>]*>/gi, link: /<link\b[^>]*>/gi, img: /<img\b[^>]*>/gi, a: /<a\b[^>]*>/gi };
const tags = (h, name) => [...h.matchAll(TAG[name])].map((m) => attrs(m[0]));
const text = (s) => decode(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

// robots.txt and sitemaps
const robots = await get(origin + "/robots.txt");
const smFromRobots = robots.status === 200 ? [...robots.body.matchAll(/^\s*sitemap:\s*(\S+)/gim)].map((m) => m[1]).filter(sameOrigin) : [];
const sitemaps = smFromRobots.length ? smFromRobots : [origin + "/sitemap.xml"];
const urls = new Set(); const seenSm = new Set(); const site = [];
while (sitemaps.length && seenSm.size < 50) {
  const sm = sitemaps.shift(); if (seenSm.has(sm)) continue; seenSm.add(sm);
  const r = await get(sm);
  if (r.status !== 200) { site.push(`WARN sitemap ${sm} → HTTP ${r.status}${r.err ? " " + r.err : ""}`); continue; }
  const locs = [...r.body.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => decode(m[1]));
  if (/<sitemapindex/i.test(r.body)) sitemaps.push(...locs.filter(sameOrigin));
  else locs.forEach((u) => { if (sameOrigin(u)) urls.add(u); else site.push(`WARN sitemap lists another host (not crawled): ${u}`); });
}
if (robots.status !== 200) site.push(`INFO robots.txt → HTTP ${robots.status} (fine if missing, but add one with a Sitemap: line)`);
else if (/^\s*user-agent:\s*\*\s*$[\s\S]*?^\s*disallow:\s*\/\s*$/im.test(robots.body)) site.push("WARN robots.txt may block everything (User-agent: * / Disallow: /): check it");
if (!urls.size) { site.push("WARN no sitemap URLs found: crawling the start page only"); urls.add(start); }

const rows = [];
for (const u of [...urls].slice(0, MAX)) {
  const r = await get(u); const h = r.body; const f = [];
  const row = { url: u.replace(origin, "") || "/", status: r.status, flags: f };
  if (r.status !== 200) { f.push(`FAIL HTTP ${r.status}${r.err ? " " + r.err : ""}`); rows.push(row); continue; }
  if (r.url !== u) f.push(`WARN sitemap URL redirects to ${r.url}`);
  const head = h.split(/<\/head>/i)[0];
  row.title = text(head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "");
  const metas = tags(head, "meta"); const links = tags(head, "link");
  row.description = metas.find((m) => m.name?.toLowerCase() === "description")?.content || "";
  const robotsMeta = [metas.find((m) => m.name?.toLowerCase() === "robots")?.content, r.headers.get("x-robots-tag")].filter(Boolean).join(", ");
  row.canonical = links.find((l) => l.rel?.toLowerCase().split(/\s+/).includes("canonical"))?.href || "";
  row.h1 = [...h.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => text(m[1]));
  const body = h.replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, " ");
  const main = body.split(/<body\b/i)[1] || body;
  row.words = text(main).split(" ").filter(Boolean).length;
  const imgs = tags(main, "img"); row.imgsNoAlt = imgs.filter((i) => !("alt" in i) && i["aria-hidden"] !== "true").length;
  row.jsonld = []; for (const m of h.matchAll(/<script\b[^>]*type=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === "object") { if (o["@type"]) row.jsonld.push([].concat(o["@type"]).join("/")); Object.values(o).forEach(walk); } }; walk(JSON.parse(m[1])); }
    catch { f.push("FAIL JSON-LD block does not parse"); }
  }
  row.internalLinks = tags(main, "a").filter((a) => a.href && sameOrigin(safeURL(a.href, r.url))).length;

  if (/noindex/i.test(robotsMeta)) f.push("FAIL noindex on a page listed in the sitemap");
  if (!row.title) f.push("FAIL no <title>"); else if (row.title.length > 62) f.push(`WARN title ${row.title.length} chars (Google cuts ~60)`); else if (row.title.length < 25) f.push(`WARN title only ${row.title.length} chars`);
  if (!row.description) f.push("WARN no meta description"); else if (row.description.length > 165 || row.description.length < 70) f.push(`WARN description ${row.description.length} chars (aim 120–160)`);
  if (row.h1.length !== 1) f.push(`WARN ${row.h1.length} <h1> (want exactly 1)`);
  if (!row.canonical) f.push("WARN no canonical"); else if (safeURL(row.canonical, r.url) !== r.url) f.push(`INFO canonical points to ${row.canonical} (then leave it out of the sitemap)`);
  if (!/<html\b[^>]*\blang=/i.test(h)) f.push("WARN no <html lang>");
  if (!metas.some((m) => m.name?.toLowerCase() === "viewport")) f.push("FAIL no viewport meta (not mobile-friendly)");
  if (!metas.some((m) => m.property === "og:title")) f.push("INFO no og:title (link previews)");
  if (row.imgsNoAlt) f.push(`WARN ${row.imgsNoAlt} <img> without alt`);
  if (row.words < 250) f.push(`WARN thin: ${row.words} words in the HTML (content added by JS may not be read)`);
  if (!row.jsonld.length) f.push("INFO no JSON-LD structured data");
  rows.push(row);
}
// duplicates across pages
for (const k of ["title", "description"]) {
  const by = {}; rows.forEach((r) => r[k] && (by[r[k]] ||= []).push(r));
  Object.values(by).filter((g) => g.length > 1).forEach((g) => g.forEach((r) => r.flags.push(`WARN duplicate ${k} (${g.length} pages)`)));
}
if (urls.size > MAX) site.push(`INFO only the first ${MAX} of ${urls.size} sitemap URLs checked (--max)`);

log(`SEO crawl ${origin}: ${rows.length} pages\n`);
site.forEach((s) => log("SITE " + s));
for (const r of rows) {
  log(`\n${r.url}  [${r.status}] ${r.words ?? "-"}w  ld=${[...new Set(r.jsonld || [])].join(",") || "-"}`);
  if (r.title) log(`  title: ${r.title}`);
  r.flags.forEach((x) => log("  " + x));
}
const n = (lvl) => rows.reduce((a, r) => a + r.flags.filter((x) => x.startsWith(lvl)).length, 0) + site.filter((s) => s.startsWith(lvl)).length;
log(`\n${n("FAIL")} FAIL, ${n("WARN")} WARN, ${n("INFO")} INFO`);
const out = opt("--json"); if (out) writeFileSync(out, JSON.stringify({ origin, site, rows }, null, 1));
process.exit(n("FAIL") ? 1 : 0);
