#!/usr/bin/env node
// Builds a product docs site from Markdown. No dependencies; Node 20+.
//
//   node build.mjs --src docs-src --out docs           write the site
//   node build.mjs --src docs-src --out docs --check   exit 1 if the site is out of date (CI, pre-commit)
//
// Input (--src):
//   docs.config.json      name, title, description, nav groups, header links, footer, theme (see SKILL.md)
//   content/<slug>.md     one page each, with "title" and "description" front matter
//   logo.svg              optional; shown in the header and used as the favicon
//
// Output (--out), all relative links so the folder works under any path:
//   index.html, <slug>/index.html   the pages
//   index.md, <slug>.md             each page as plain Markdown, for agents and "Copy page"
//   llms.txt, llms-full.txt         the page list with descriptions, and every page in one file
//   assets/docs.css, docs.js        copied from this engine
//   assets/theme.css                accent colours and font from the config
//   assets/search-index.js          the client-side search index (⌘K)
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { escapeHtml, frontMatter, plain, safeHref, toHtml, toMarkdown } from "./markdown.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));

const DEFAULT_THEME = {
  accent: "#2F5BD3", accentInk: "#2346A6", accentBtn: "#2A50BD",
  accentDark: "#7DA2FF", accentInkDark: "#93B2FF",
  font: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
};

/** Reads and checks docs.config.json. */
export function loadConfig(src) {
  const cfg = JSON.parse(readFileSync(join(src, "docs.config.json"), "utf8"));
  for (const k of ["name", "title", "description", "groups"]) if (!cfg[k]) throw new Error(`docs.config.json needs "${k}"`);
  const seen = new Set();
  for (const g of cfg.groups) for (const s of g.pages) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(s)) throw new Error(`page slug "${s}" must be lowercase letters, digits and hyphens`);
    if (seen.has(s)) throw new Error(`page "${s}" is listed twice in docs.config.json`);
    seen.add(s);
  }
  if (!seen.has("index")) throw new Error('docs.config.json must list an "index" page');
  return {
    lang: "en", basePath: "/docs/", links: [], footer: "", ...cfg,
    theme: { ...DEFAULT_THEME, ...(cfg.theme || {}) },
    logo: existsSync(join(src, "logo.svg")),
  };
}

/** Loads every page in nav order: { slug, group, title, description, src }. */
export function loadPages(src, cfg) {
  const pages = [];
  for (const g of cfg.groups) {
    for (const slug of g.pages) {
      const file = join(src, "content", `${slug}.md`);
      if (!existsSync(file)) throw new Error(`docs.config.json lists "${slug}" but content/${slug}.md is missing`);
      const { meta, body } = frontMatter(readFileSync(file, "utf8"));
      if (!meta.title || !meta.description) throw new Error(`${slug}.md needs a title and description in its front matter`);
      pages.push({ slug, group: g.title, title: meta.title, description: meta.description, src: stripComments(body).trim() });
    }
  }
  return pages;
}

/** Removes <!-- writer's notes --> outside fenced code, so starter guidance never reaches the site. */
export function stripComments(src) {
  return src.split(/(^```[\s\S]*?^```)/m).map((part, i) => (i % 2 ? part : part.replace(/<!--[\s\S]*?-->\n?/g, ""))).join("");
}

const pageHref = (slug, root) => `${root}${slug === "index" ? "" : `${slug}/`}`;

function sidebar(cfg, pages, current, root) {
  return cfg.groups.map((g) => `<div class="nav-group"><p class="nav-title">${escapeHtml(g.title)}</p><ul>${g.pages.map((slug) => {
    const p = pages.find((x) => x.slug === slug);
    const cur = slug === current ? ' aria-current="page"' : "";
    return `<li><a href="${pageHref(slug, root)}"${cur}>${escapeHtml(p.title)}</a></li>`;
  }).join("")}</ul></div>`).join("");
}

const linkTag = (l) => `<a${l.primary ? ' class="pill"' : ""} href="${escapeHtml(safeHref(l.href) ? l.href : "#")}"${/^https?:/.test(l.href) ? ' rel="noopener"' : ""}>${escapeHtml(l.label)}</a>`;

export function renderPage(cfg, page, pages) {
  const root = page.slug === "index" ? "" : "../";
  const ctx = { root, toc: [] };
  const body = toHtml(page.src, ctx);
  const i = pages.indexOf(page);
  const prev = pages[i - 1];
  const next = pages[i + 1];
  const md = `${root}${page.slug}.md`;
  const toc = ctx.toc.length
    ? `<aside class="toc" aria-label="On this page"><p class="toc-title">On this page</p><ul>${ctx.toc.map((h) => `<li class="l${h.level}"><a href="#${h.id}">${escapeHtml(h.text)}</a></li>`).join("")}</ul></aside>`
    : '<aside class="toc" aria-hidden="true"></aside>';
  const pager = `<nav class="pager" aria-label="Previous and next">${prev ? `<a class="prev" href="${pageHref(prev.slug, root)}"><span>Previous</span>${escapeHtml(prev.title)}</a>` : "<span></span>"}${next ? `<a class="next" href="${pageHref(next.slug, root)}"><span>Next</span>${escapeHtml(next.title)}</a>` : "<span></span>"}</nav>`;
  const title = page.slug === "index" ? cfg.title : `${page.title} · ${cfg.title}`;
  const logo = cfg.logo ? `<img class="mark" src="${root}assets/logo.svg" width="26" height="26" alt="">` : "";
  const foot = [cfg.footer ? `<p>${escapeHtml(cfg.footer)}</p>` : "", `<p><a href="${root}llms.txt">llms.txt</a> · <a href="${md}">This page as Markdown</a></p>`].join("");
  return `<!doctype html>
<html lang="${escapeHtml(cfg.lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(page.description)}">
<meta name="color-scheme" content="light dark">
${cfg.logo ? `<link rel="icon" href="${root}assets/logo.svg" type="image/svg+xml">\n` : ""}<link rel="stylesheet" href="${root}assets/docs.css">
<link rel="stylesheet" href="${root}assets/theme.css">
<link rel="alternate" type="text/markdown" href="${md}" title="This page as Markdown">
<script src="${root}assets/search-index.js" defer></script>
<script src="${root}assets/docs.js" defer></script>
</head>
<body data-root="${root}" data-md="${md}">
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <div class="top-inner">
    <button class="menu-btn" type="button" aria-controls="sidebar" aria-expanded="false"><span class="sr">Menu</span><span class="bars" aria-hidden="true"></span></button>
    <a class="brand" href="${pageHref("index", root)}">${logo}<span>${escapeHtml(cfg.name)}</span><span class="badge">Docs</span></a>
    <button class="search-btn" type="button" aria-haspopup="dialog"><span class="search-icon" aria-hidden="true"></span><span class="search-label">Search docs…</span><kbd>⌘K</kbd></button>
    <nav class="top-links" aria-label="Site">${cfg.links.map(linkTag).join("")}</nav>
  </div>
</header>
<div class="layout">
  <aside class="sidebar" id="sidebar" aria-label="Docs"><nav>${sidebar(cfg, pages, page.slug, root)}</nav></aside>
  <main id="main" class="content">
    <article>
      <header class="page-head">
        <div class="eyebrow-row"><p class="eyebrow">${escapeHtml(page.group)}</p><div class="page-actions"><button class="copy-page" type="button">Copy page</button><a class="view-md" href="${md}">View as Markdown</a></div></div>
        <h1>${escapeHtml(page.title)}</h1>
        <p class="lede">${escapeHtml(page.description)}</p>
      </header>
      <div class="prose">
${body}
      </div>
      ${pager}
      <footer class="page-foot">${foot}</footer>
    </article>
  </main>
  ${toc}
</div>
<div class="scrim" hidden></div>
</body>
</html>
`;
}

export function pageMarkdown(page) {
  return `# ${page.title}\n\n> ${page.description}\n\n${toMarkdown(page.src).trim()}\n`;
}

export function llmsTxt(cfg, pages) {
  const base = cfg.basePath.endsWith("/") ? cfg.basePath : `${cfg.basePath}/`;
  const out = [`# ${cfg.title}`, "", `> ${cfg.description}`, "", `Each page is also available as Markdown at the address below. The whole set is in ${base}llms-full.txt.`, ""];
  for (const g of cfg.groups) {
    out.push(`## ${g.title}`, "");
    for (const slug of g.pages) {
      const p = pages.find((x) => x.slug === slug);
      out.push(`- [${p.title}](${base}${slug}.md): ${p.description}`);
    }
    out.push("");
  }
  return out.join("\n");
}

export function searchIndex(pages) {
  const items = pages.map((p) => {
    const md = toMarkdown(p.src);
    const heads = [...md.matchAll(/^#{2,4}\s+(.*)$/gm)].map((m) => plain(m[1]));
    const text = plain(md.replace(/```[\s\S]*?```/g, " ").replace(/^[#>|].*$/gm, (l) => l.replace(/[#>|]/g, " "))).replace(/\s+/g, " ").trim().slice(0, 4000);
    return { s: p.slug, t: p.title, g: p.group, d: p.description, h: heads, x: text };
  });
  return `// Generated by the product-docs engine (build.mjs). Don't edit.\nwindow.DOCS_INDEX = ${JSON.stringify(items)};\n`;
}

const HEX = /^#[0-9a-fA-F]{3,8}$/;
export function themeCss(t) {
  for (const k of ["accent", "accentInk", "accentBtn", "accentDark", "accentInkDark"]) if (!HEX.test(t[k])) throw new Error(`theme.${k} must be a hex colour`);
  if (/[;{}<]/.test(t.font)) throw new Error("theme.font must be a plain font-family list");
  return `/* Generated from docs.config.json "theme". Don't edit. */
:root { --accent: ${t.accent}; --accent-ink: ${t.accentInk}; --accent-btn: ${t.accentBtn}; --accent-wash: color-mix(in srgb, ${t.accent} 9%, transparent); --font: ${t.font}; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --accent: ${t.accentDark}; --accent-ink: ${t.accentInkDark}; --accent-wash: color-mix(in srgb, ${t.accentDark} 12%, transparent); } }
:root[data-theme="dark"] { --accent: ${t.accentDark}; --accent-ink: ${t.accentInkDark}; --accent-wash: color-mix(in srgb, ${t.accentDark} 12%, transparent); }
`;
}

/** Every output file: { path relative to --out, content (string) or copy (source path) }. */
export function outputs(src, cfg, pages) {
  const files = [];
  for (const p of pages) {
    files.push({ path: p.slug === "index" ? "index.html" : `${p.slug}/index.html`, content: renderPage(cfg, p, pages) });
    files.push({ path: `${p.slug}.md`, content: pageMarkdown(p) });
  }
  files.push({ path: "llms.txt", content: llmsTxt(cfg, pages) });
  files.push({ path: "llms-full.txt", content: pages.map(pageMarkdown).join("\n---\n\n") });
  files.push({ path: "assets/search-index.js", content: searchIndex(pages) });
  files.push({ path: "assets/theme.css", content: themeCss(cfg.theme) });
  files.push({ path: "assets/docs.css", copy: join(HERE, "assets", "docs.css") });
  files.push({ path: "assets/docs.js", copy: join(HERE, "assets", "docs.js") });
  if (cfg.logo) files.push({ path: "assets/logo.svg", copy: join(src, "logo.svg") });
  return files;
}

function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

function main() {
  const src = resolve(arg("--src", "docs-src"));
  const out = resolve(arg("--out", "docs"));
  const check = process.argv.includes("--check");
  const cfg = loadConfig(src);
  const pages = loadPages(src, cfg);
  const stale = [];
  for (const f of outputs(src, cfg, pages)) {
    const dest = join(out, f.path);
    const want = f.copy ? readFileSync(f.copy) : Buffer.from(f.content, "utf8");
    const have = existsSync(dest) ? readFileSync(dest) : null;
    if (have && have.equals(want)) continue;
    stale.push(f.path);
    if (!check) {
      mkdirSync(dirname(dest), { recursive: true });
      if (f.copy) copyFileSync(f.copy, dest);
      else writeFileSync(dest, want);
    }
  }
  if (check && stale.length) {
    console.error(`${out} is out of date (${stale.length} file(s), e.g. ${stale.slice(0, 3).join(", ")}). Rebuild the docs.`);
    process.exit(1);
  }
  console.log(check ? `${out} is up to date.` : `Built ${pages.length} pages into ${out} (${stale.length} file(s) changed).`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try { main(); } catch (e) { console.error(`docs build failed: ${e.message}`); process.exit(1); }
}
