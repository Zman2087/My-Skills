#!/usr/bin/env node
// Compare https://motion.dev/examples with references/examples-catalogue.md.
// Prints examples that are new on the site, removed from it, or whose Motion+ status changed.
// Exit 0 = catalogue up to date, 1 = out of date, 2 = could not fetch or parse the site.
// No dependencies; Node 20+.
//   node scripts/check-examples.mjs                 # diff
//   node scripts/check-examples.mjs --rows          # also print draft catalogue rows for new examples
//   node scripts/check-examples.mjs --json          # machine-readable result
//   options: --catalogue <path>  --timeout <ms per request, default 20000>
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = "https://motion.dev";
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
const here = path.dirname(fileURLToPath(import.meta.url));
const cataloguePath = path.resolve(opt("--catalogue", path.join(here, "..", "references", "examples-catalogue.md")));
const TIMEOUT = Number(opt("--timeout", 20000));
const asJson = args.includes("--json");
const wantRows = args.includes("--rows");

class StructureError extends Error {}

async function get(url, tries = 3) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { "user-agent": "motion-catalogue-check/1 (+node)" }, signal: AbortSignal.timeout(TIMEOUT) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, 800 * (i + 1)));
    }
  }
  throw new Error(`fetch ${url} failed after ${tries} tries: ${last?.message || last}`);
}

// Decode the few entities the site uses, then drop control characters so remote text can't inject terminal escapes.
const decode = (s) => s.replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/[\u0000-\u001f\u007f-\u009f]/g, "");

// The "All examples" grid: <section class="ex-flat"> with a count in its header and one
// <a href="/examples/<slug>" aria-label="<Name>, <Platform>"> per card.
function parseGrid(html, url) {
  const at = html.indexOf('<section class="ex-flat"');
  if (at < 0) throw new StructureError(`${url}: no <section class="ex-flat"> (the "All examples" grid). The page structure changed; update parseGrid() in check-examples.mjs.`);
  const seg = html.slice(at);
  const count = Number((seg.match(/section-header-count-num">(\d+)</) || [])[1]);
  const items = new Map();
  for (const m of seg.matchAll(/<a href="\/examples\/([a-z0-9-]+)"[^>]*?aria-label="([^"]+)"/g)) {
    const label = decode(m[2]);
    const k = label.lastIndexOf(", ");
    items.set(m[1], { slug: m[1], name: k > 0 ? label.slice(0, k) : label, platform: k > 0 ? label.slice(k + 2) : "?" });
  }
  if (!items.size) throw new StructureError(`${url}: found the grid but no example links in it. The card markup changed; update parseGrid().`);
  if (count && count !== items.size) throw new StructureError(`${url}: header says ${count} examples but ${items.size} links were parsed. The card markup changed; update parseGrid().`);
  return items;
}

function parseCatalogue(md) {
  const items = new Map();
  for (const m of md.matchAll(/\[([^\]]+)\]\(https:\/\/motion\.dev\/examples\/([a-z0-9-]+)\)/g)) {
    items.set(m[2], { slug: m[2], plus: /\bM\+/.test(m[1]) });
  }
  return items;
}

async function builtWith(slug) {
  const html = await get(`${BASE}/examples/${slug}`);
  const nav = html.match(/<nav class="epg-apis"[^>]*>([\s\S]*?)<\/nav>/);
  return nav ? [...nav[1].matchAll(/<code>([^<]+)<\/code>/g)].map((x) => decode(x[1])) : [];
}

try {
  if (!fs.existsSync(cataloguePath)) throw new Error(`catalogue not found: ${cataloguePath}`);
  const catalogue = parseCatalogue(fs.readFileSync(cataloguePath, "utf8"));
  if (!catalogue.size) throw new Error(`no motion.dev/examples links found in ${cataloguePath}`);
  const [indexHtml, plusHtml] = await Promise.all([get(`${BASE}/examples`), get(`${BASE}/examples?plus=true`)]);
  const site = parseGrid(indexHtml, `${BASE}/examples`);
  const plus = new Set(parseGrid(plusHtml, `${BASE}/examples?plus=true`).keys());
  for (const it of site.values()) it.plus = plus.has(it.slug);

  const added = [...site.values()].filter((i) => !catalogue.has(i.slug));
  const removed = [...catalogue.values()].filter((i) => !site.has(i.slug));
  const access = [...site.values()].filter((i) => catalogue.has(i.slug) && catalogue.get(i.slug).plus !== i.plus);
  const count = (pred) => [...site.values()].filter(pred).length;
  const summary = {
    site: site.size, catalogue: catalogue.size, plus: plus.size, free: site.size - plus.size,
    platforms: Object.fromEntries([...new Set([...site.values()].map((i) => i.platform))].map((p) => [p, count((i) => i.platform === p)])),
  };

  if (wantRows) for (const i of added) i.apis = await builtWith(i.slug).catch(() => []);

  if (asJson) {
    console.log(JSON.stringify({ summary, added, removed, accessChanged: access }, null, 2));
  } else {
    console.log(`motion.dev/examples: ${summary.site} examples (${summary.free} free, ${summary.plus} Motion+) ${JSON.stringify(summary.platforms)}`);
    console.log(`catalogue: ${summary.catalogue} examples (${path.relative(process.cwd(), cataloguePath)})`);
    for (const i of added) console.log(`NEW      ${i.slug}  "${i.name}" (${i.platform}${i.plus ? ", Motion+" : ""})  ${BASE}/examples/${i.slug}`);
    for (const i of removed) console.log(`REMOVED  ${i.slug}  (in the catalogue, gone from the site)`);
    for (const i of access) console.log(`ACCESS   ${i.slug}  now ${i.plus ? "Motion+" : "free"}`);
    if (wantRows && added.length) {
      console.log("\nDraft rows (put each under the right technique group, merge platform twins into one row, write the note yourself):");
      for (const i of added) {
        const short = { JavaScript: "JS", React: "React", Vue: "Vue" }[i.platform] || i.platform;
        console.log(`| ${i.name} | [${short}${i.plus ? " M+" : ""}](${BASE}/examples/${i.slug}) | ${(i.apis || []).join(", ") || "?"} | TODO |`);
      }
    }
    const diffs = added.length + removed.length + access.length;
    console.log(diffs ? `\n${diffs} difference(s): the catalogue is out of date.` : "\n0 differences: the catalogue is up to date.");
  }
  process.exit(added.length + removed.length + access.length ? 1 : 0);
} catch (e) {
  console.error(e instanceof StructureError ? `STRUCTURE CHANGED: ${e.message}` : `ERROR: ${e.message}`);
  process.exit(2);
}
