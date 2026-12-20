#!/usr/bin/env node
// Can AI assistants read and cite this site? Checks robots.txt per AI crawler (search vs training), llms.txt,
// the home page's business facts in JSON-LD, and whether the text is in the HTML without JavaScript.
// No dependencies (Node 20+).   node ai-check.mjs https://example.com [/page-to-check ...]
// robots.txt is only half of it: a CDN or firewall (e.g. a "block AI bots" toggle) can refuse these crawlers
// even when robots.txt allows them. That cannot be seen from here; check the host's bot settings by hand.

const args = process.argv.slice(2);
const start = args.find((a) => /^https?:\/\//.test(a));
if (!start) { console.error("usage: node ai-check.mjs <https://site> [/path ...]"); process.exit(2); }
const origin = new URL(start).origin;
const paths = ["/", ...args.filter((a) => a.startsWith("/"))];

// Robots tokens as the vendors publish them. Lists change: confirm against each vendor's crawler page.
const BOTS = [
  ["Googlebot", "search", "Google Search, AI Overviews and AI Mode"],
  ["Bingbot", "search", "Bing, Copilot; ChatGPT search leans on Bing's index"],
  ["OAI-SearchBot", "search", "ChatGPT search results"],
  ["ChatGPT-User", "user", "ChatGPT fetching a page a user asked about"],
  ["Claude-SearchBot", "search", "Claude search results"],
  ["Claude-User", "user", "Claude fetching a page a user asked about"],
  ["PerplexityBot", "search", "Perplexity results"],
  ["Perplexity-User", "user", "Perplexity fetching a page a user asked about"],
  ["GPTBot", "training", "OpenAI model training"],
  ["ClaudeBot", "training", "Anthropic model training"],
  ["Google-Extended", "training", "Gemini training/grounding; does NOT affect Google Search or AI Overviews"],
  ["Applebot-Extended", "training", "Apple model training"],
  ["CCBot", "training", "Common Crawl (used by many model makers)"],
];

const MAX_BYTES = 5 * 1024 * 1024;
// Same-origin only, even across redirects (followed by hand, max 5 hops); bodies capped at 5 MB.
const UA = "Mozilla/5.0 (compatible; ai-check/1.0)";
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

// Minimal robots.txt evaluation (RFC 9309): pick the most specific matching group, longest matching rule wins.
function parseRobots(txt) {
  const groups = []; let cur = null, lastWasUA = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim(); const m = line.match(/^([\w-]+)\s*:\s*(.*)$/); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === "user-agent") { if (!lastWasUA) groups.push(cur = { agents: [], rules: [] }); cur.agents.push(v.toLowerCase()); lastWasUA = true; continue; }
    lastWasUA = false; if (cur && (k === "allow" || k === "disallow")) cur.rules.push({ allow: k === "allow", path: v });
  }
  return groups;
}
// robots.txt path pattern: "*" matches any run of characters, a trailing "$" anchors the end. No RegExp built from input.
function matches(pattern, path) {
  const anchored = pattern.endsWith("$");
  const parts = (anchored ? pattern.slice(0, -1) : pattern).split("*");
  if (!path.startsWith(parts[0])) return false;
  let pos = parts[0].length;
  for (let k = 1; k < parts.length; k++) {
    // the last piece of an anchored pattern must sit at the very end
    const at = anchored && k === parts.length - 1 ? path.length - parts[k].length : path.indexOf(parts[k], pos);
    if (at < pos || !path.startsWith(parts[k], at)) return false;
    pos = at + parts[k].length;
  }
  return !anchored || pos === path.length;
}
function allowed(groups, bot, path) {
  const b = bot.toLowerCase();
  let g = groups.filter((x) => x.agents.includes(b)); const own = g.length > 0;
  if (!own) g = groups.filter((x) => x.agents.includes("*"));
  const rules = g.flatMap((x) => x.rules).filter((r) => r.path !== "");
  let best = null;
  for (const r of rules) {
    if (matches(r.path, path) && (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow))) best = r;
  }
  return { ok: best ? best.allow : true, own };
}

let fails = 0, warns = 0; const say = (lvl, s) => { if (lvl === "FAIL") fails++; if (lvl === "WARN") warns++; log(`${lvl.padEnd(4)} ${s}`); };
log(`AI search check ${origin}\n`);

const rb = await get(origin + "/robots.txt");
const groups = rb.status === 200 ? parseRobots(rb.body) : [];
if (rb.status !== 200) say("INFO", `robots.txt → HTTP ${rb.status}: every crawler is allowed by default`);
log("\nrobots.txt, home page:");
for (const [bot, kind, what] of BOTS) {
  const a = allowed(groups, bot, "/");
  const lvl = a.ok ? "ok" : kind === "training" ? "INFO" : "FAIL";
  say(lvl, `${bot.padEnd(18)} ${(a.ok ? "allowed" : "BLOCKED").padEnd(8)} ${kind.padEnd(8)} ${what}${a.own ? "" : " (via *)"}`);
}
log("  Blocking training bots is the owner's choice and does not stop citations; blocking search/user bots does.");

const llms = await get(origin + "/llms.txt");
log("");
if (llms.status !== 200) say("INFO", "no /llms.txt (optional: cheap to add, few assistants read it today)");
else if (!/^#\s+\S/.test(llms.body.trimStart())) say("WARN", "/llms.txt does not start with a '# Name' heading");
else say("ok", "/llms.txt present");

for (const p of paths) {
  const r = await get(origin + p); log(`\n${p}  [${r.status}]`);
  if (r.status !== 200) { say("FAIL", `HTTP ${r.status}${r.err ? " " + r.err : ""}`); continue; }
  const h = r.body;
  if (/<meta[^>]+name=["']robots["'][^>]+noindex/i.test(h)) say("FAIL", "noindex: nothing will cite this page");
  if (/<meta[^>]+name=["']robots["'][^>]+nosnippet/i.test(h)) say("WARN", "nosnippet: Google won't quote it in AI Overviews");
  const body = (h.split(/<body\b/i)[1] || h).replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, " ");
  const words = body.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  if (words < 150) say("FAIL", `only ${words} words in the raw HTML: most AI crawlers don't run JavaScript, so they see an empty page`);
  else say("ok", `${words} words readable without JavaScript`);
  const types = [], ents = [];
  for (const m of h.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { const walk = (o) => { if (Array.isArray(o)) return o.forEach(walk); if (o && typeof o === "object") { if (o["@type"]) { types.push(...[].concat(o["@type"])); ents.push(o); } Object.values(o).forEach(walk); } }; walk(JSON.parse(m[1])); }
    catch { say("FAIL", "a JSON-LD block does not parse"); }
  }
  if (p !== "/") { say(types.length ? "ok" : "INFO", `JSON-LD: ${[...new Set(types)].join(", ") || "none"}`); continue; }
  const org = ents.find((e) => [].concat(e["@type"]).some((t) => /Organization|Business|Store|Restaurant|Service|Electrician|Plumber|Dentist|Physician|Attorney|Agency|Contractor|Clinic|Shop/i.test(t)));
  if (!org) { say("WARN", "no Organization/LocalBusiness JSON-LD on the home page: assistants can't tie facts to one business"); continue; }
  say("ok", `business entity: ${[].concat(org["@type"]).join("/")} "${org.name || "?"}"`);
  for (const [k, why] of [["url", "the canonical site"], ["sameAs", "links to the business's profiles elsewhere (Google profile, LinkedIn, directories)"], ["telephone", "contact"], ["address", "location (or areaServed for service-area businesses)"], ["description", "one-line summary assistants reuse"]]) {
    if (!org[k] && !(k === "address" && org.areaServed)) say(k === "sameAs" ? "WARN" : "INFO", `entity has no ${k}: ${why}`);
  }
  if (org.aggregateRating || org.review) say("WARN", "rating/review markup: only if it shows real reviews visible on the page (Google ignores or penalises self-serving ratings)");
}
log(`\n${fails} FAIL, ${warns} WARN.  Not checkable from here: CDN/firewall bot blocking, Bing indexing (Bing Webmaster Tools), and whether assistants actually name the business (run the prompt test in SKILL.md).`);
process.exit(fails ? 1 : 0);
