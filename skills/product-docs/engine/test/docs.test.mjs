import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { frontMatter, inline, linkHref, slugify, toHtml, toMarkdown } from "../markdown.mjs";
import { llmsTxt, loadConfig, loadPages, outputs, renderPage, stripComments, themeCss } from "../build.mjs";


test("inline: escapes HTML, code, bold, links to other pages", () => {
  assert.equal(inline("<b>x</b> `a<b>` **bold** [Q](quickstart.md#tabs) [E](https://e.com)", "../"),
    '&lt;b&gt;x&lt;/b&gt; <code>a&lt;b&gt;</code> <strong>bold</strong> <a href="../quickstart/#tabs">Q</a> <a href="https://e.com" rel="noopener">E</a>');
  assert.equal(linkHref("index.md", "../"), "../");
  assert.equal(linkHref("/join/privacy.html", "../"), "/join/privacy.html");
  assert.equal(slugify("What's in it? (AU)"), "whats-in-it-au");
});

test("front matter, headings with ids and a TOC, tables, lists, code", () => {
  const { meta, body } = frontMatter("---\ntitle: T\ndescription: D: with colon\n---\n## One\ntext\n### Two\n| a | b |\n|---|---|\n| 1 | 2 |\n\n- x\n  - y\n1. z\n\n```bash\necho <hi>\n```");
  assert.deepEqual(meta, { title: "T", description: "D: with colon" });
  const ctx = { toc: [] };
  const html = toHtml(body, ctx);
  assert.deepEqual(ctx.toc.map((h) => [h.level, h.id]), [[2, "one"], [3, "two"]]);
  assert.match(html, /<table><thead><tr><th>a<\/th><th>b<\/th>/);
  assert.match(html, /<ul><li>x<ul><li>y<\/li><\/ul><\/li><\/ul>/);
  assert.match(html, /<ol><li>z<\/li><\/ol>/);
  assert.match(html, /<div class="code" data-lang="bash"><pre><code>echo &lt;hi&gt;<\/code><\/pre><\/div>/);
});

test("directives: steps, callouts, nested tabs with steps, cards", () => {
  const src = ":::tabs\n@tab iPhone\n:::steps\n### Open\nGo.\n### Share\nTap.\n:::\n@tab Web\nPaste.\n:::\n\n:::warning Careful\nDon't.\n:::\n\n:::cards\n- [Labels](labels.md): What they mean\n:::";
  const html = toHtml(src, { toc: [] });
  assert.match(html, /role="tab"[^>]*data-tab="iPhone"/);
  assert.match(html, /<ol class="steps">\n<li class="step"><h3 class="step-title" id="open">Open<\/h3>/);
  assert.match(html, /<div class="callout warning" role="note"><p class="callout-title">Careful<\/p><p>Don't\.<\/p><\/div>/);
  assert.match(html, /<a class="card" href="labels\/"><span class="card-title">Labels<\/span>/);
  const md = toMarkdown(src);
  assert.match(md, /### iPhone\n\n#### Step 1: Open\n\nGo\./);
  assert.match(md, /> \*\*Careful:\*\* Don't\./);
  assert.ok(!md.includes(":::"));
  assert.ok(!md.includes("@tab"));
});

function fixture(config, pages) {
  const dir = mkdtempSync(join(tmpdir(), "docs-"));
  mkdirSync(join(dir, "content"));
  writeFileSync(join(dir, "docs.config.json"), JSON.stringify(config));
  for (const [slug, body] of Object.entries(pages)) writeFileSync(join(dir, "content", `${slug}.md`), body);
  return dir;
}
const CONFIG = { name: "Acme", title: "Acme docs", description: "How to use Acme.", groups: [{ title: "Start here", pages: ["index", "quickstart"] }] };
const PAGES = {
  index: "---\ntitle: Acme\ndescription: What Acme is.\n---\nSee the [quickstart](quickstart.md).",
  quickstart: "---\ntitle: Quickstart\ndescription: Run it in five minutes.\n---\n## Install\n```bash\nmake setup\n```",
};

test("a docs folder builds: pages, Markdown copies, llms.txt, theme, no inline styles or scripts", () => {
  const src = fixture(CONFIG, PAGES);
  const cfg = loadConfig(src);
  const pages = loadPages(src, cfg);
  assert.deepEqual(pages.map((p) => p.slug), ["index", "quickstart"]);
  const files = outputs(src, cfg, pages).map((f) => f.path);
  for (const f of ["index.html", "quickstart/index.html", "index.md", "quickstart.md", "llms.txt", "llms-full.txt", "assets/theme.css", "assets/docs.css", "assets/docs.js", "assets/search-index.js"]) assert.ok(files.includes(f), f);
  for (const p of pages) {
    const html = renderPage(cfg, p, pages);
    assert.ok(!/ style=/.test(html), `${p.slug} has an inline style (CSP forbids it)`);
    assert.ok(!/<script>/.test(html), `${p.slug} has an inline script`);
  }
  assert.ok(llmsTxt(cfg, pages).includes("- [Quickstart](/docs/quickstart.md): Run it in five minutes."));
});

test("config and pages are checked", () => {
  assert.throws(() => loadConfig(fixture({ ...CONFIG, groups: [{ title: "x", pages: ["quickstart"] }] }, PAGES)), /"index" page/);
  assert.throws(() => loadConfig(fixture({ ...CONFIG, groups: [{ title: "x", pages: ["index", "Bad Slug"] }] }, PAGES)), /lowercase/);
  const src = fixture({ ...CONFIG, groups: [{ title: "x", pages: ["index", "missing"] }] }, PAGES);
  assert.throws(() => loadPages(src, loadConfig(src)), /missing\.md is missing/);
  assert.throws(() => themeCss({ ...loadConfig(fixture(CONFIG, PAGES)).theme, accent: "red;}" }), /hex/);
});

test("every link between pages resolves", () => {
  const src = fixture(CONFIG, PAGES);
  const pages = loadPages(src, loadConfig(src));
  const slugs = new Set(pages.map((p) => p.slug));
  for (const p of pages) for (const m of p.src.matchAll(/\]\(([a-z0-9-]+)\.md(#[\w-]+)?\)/g)) assert.ok(slugs.has(m[1]), `${p.slug} links to missing ${m[1]}.md`);
});

test("writer's notes in HTML comments are dropped, except inside code", () => {
  assert.equal(stripComments("a\n<!-- note\nmore -->\nb\n```html\n<!-- keep -->\n```"), "a\nb\n```html\n<!-- keep -->\n```");
});

test("plain text keeps underscores in names and drops emphasis", async () => {
  const { plain } = await import("../markdown.mjs");
  assert.equal(plain("list_notes"), "list_notes");
  assert.equal(plain("**Bold**, *it* and `a_b`"), "Bold, it and a_b");
});

test("links: only web, mail, relative and in-page targets", () => {
  assert.equal(inline("[x](javascript:alert%281%29)"), "<a href=\"#\">x</a>");
  assert.equal(inline("[x]( JaVaScRiPt:alert)"), "[x]( JaVaScRiPt:alert)");
  assert.equal(inline("[x](data:text/html,hi)"), '<a href="#">x</a>');
  assert.match(inline("[x](mailto:a@b.c)"), /href="mailto:a@b.c"/);
  assert.match(inline("[x](../faq/#top)"), /href="..\/faq\/#top"/);
});
