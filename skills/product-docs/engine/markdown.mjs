// A small Markdown renderer for the docs, with no dependencies. It handles what the pages use: front matter, headings,
// paragraphs, lists (nested by indenting), pipe tables, blockquotes, fenced code, inline code, bold, italic, links and
// four components written as directives:
//
//   :::steps            numbered steps; each "### Title" starts a step
//   :::note Title       callouts: note, tip, warning, danger (the title is optional)
//   :::tabs             tabs; each "@tab Name" starts a tab (tabs with the same name switch together on a page)
//   :::cards            a grid of link cards from "- [Title](page.md): description" lines
//   :::                 closes the innermost directive
//
// toHtml() renders a page body and collects its headings for "On this page"; toMarkdown() turns the directives into
// plain Markdown for the .md copy agents read. Links to "other-page.md" become "<root>other-page/" in HTML.

const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
export const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ESC[c]);

export const CALLOUTS = { note: "Note", tip: "Tip", warning: "Warning", danger: "Important" };

/** "Make your first check!" → "make-your-first-check" */
export function slugify(s) {
  return String(s).toLowerCase().replace(/<[^>]+>/g, "").replace(/[`*]/g, "").replace(/&[a-z]+;/g, "")
    .replace(/[^a-z0-9_\s-]/g, "").trim().replace(/\s+/g, "-").replace(/-+/g, "-") || "section";
}

/** Splits "---\nkey: value\n---\nbody" into { meta, body }. */
export function frontMatter(src) {
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(src);
  if (!m) return { meta: {}, body: src };
  const meta = {};
  for (const l of m[1].split("\n")) {
    const i = l.indexOf(":");
    if (i > 0) meta[l.slice(0, i).trim()] = l.slice(i + 1).trim();
  }
  return { meta, body: src.slice(m[0].length) };
}

/** Rewrites a link target for HTML: "page.md#x" → "<root>page/#x", "index.md" → "<root>". */
/** Only web, mail, relative and in-page links: a generated page may carry text from a third-party server. */
export const safeHref = (href) => {
  const h = String(href).replace(/[\u0000-\u0020]/g, "");
  return !/^[a-z][a-z0-9+.-]*:/i.test(h) || /^(https?|mailto):/i.test(h);
};

export function linkHref(href, root) {
  if (!safeHref(href)) return "#";
  const m = /^([a-z0-9-]+)\.md(#[\w-]+)?$/.exec(href);
  if (!m) return href;
  return `${root}${m[1] === "index" ? "" : `${m[1]}/`}${m[2] ?? ""}`;
}

export function inline(src, root = "") {
  const codes = [];
  let s = String(src).replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  s = escapeHtml(s);
  s = s.replace(/&lt;(https?:\/\/[^\s<>]+?)&gt;/g, (_, u) => `<a href="${u}" rel="noopener">${u}</a>`);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => {
    const href = linkHref(u.replace(/&amp;/g, "&"), root);
    const ext = /^https?:/.test(href) ? ' rel="noopener"' : "";
    return `<a href="${escapeHtml(href)}"${ext}>${t}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s).,;:!?]|$)/g, "$1<em>$2</em>");
  s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${escapeHtml(codes[Number(i)])}</code>`);
  return s;
}

/** Plain text of inline Markdown (for the search index and TOC). */
export const plain = (s) => String(s).replace(/`([^`]+)`/g, "$1").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
  .replace(/(\*\*|__)(.+?)\1/g, "$2").replace(/(^|[^\w*])[*_]([^*_\s][^*_]*?)[*_](?![\w*])/g, "$1$2"); // emphasis only: list_notes keeps its underscore

const isBlank = (l) => /^\s*$/.test(l);
const indentOf = (l) => /^ */.exec(l)[0].length;
const LIST = /^(\s*)([-*]|\d+\.)\s+(.*)$/;

/** Reads a directive block starting at lines[i] (":::name rest"). Returns { name, arg, inner, next }. */
function readDirective(lines, i) {
  const [, name, arg = ""] = /^:::(\w+)\s*(.*)$/.exec(lines[i].trim());
  let depth = 1;
  let j = i + 1;
  const inner = [];
  let fence = false;
  for (; j < lines.length; j += 1) {
    const t = lines[j].trim();
    if (t.startsWith("```")) fence = !fence;
    if (!fence && /^:::\w+/.test(t)) depth += 1;
    else if (!fence && t === ":::") { depth -= 1; if (depth === 0) break; }
    inner.push(lines[j]);
  }
  return { name, arg: arg.trim(), inner, next: j + 1 };
}

/** Splits lines on a marker line ("### x" or "@tab x") into [{ title, lines }]. */
function sections(lines, re) {
  const out = [];
  let fence = false;
  for (const l of lines) {
    if (l.trim().startsWith("```")) fence = !fence;
    const m = !fence ? re.exec(l) : null;
    if (m) out.push({ title: m[1].trim(), lines: [] });
    else if (out.length) out[out.length - 1].lines.push(l);
  }
  return out;
}

/**
 * Renders Markdown to HTML. ctx: { root, toc: [] (collects {level, id, text}), ids: Set, tabGroup: n }.
 */
export function toHtml(src, ctx = {}) {
  ctx.root ??= "";
  ctx.toc ??= [];
  ctx.ids ??= new Set();
  ctx.tabGroup ??= 0;
  ctx.inDirective ??= 0;
  const lines = String(src).replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  const uid = (text) => {
    const base = slugify(text);
    let id = base;
    for (let n = 2; ctx.ids.has(id); n += 1) id = `${base}-${n}`;
    ctx.ids.add(id);
    return id;
  };
  const sub = (ls) => { ctx.inDirective += 1; const h = toHtml(ls.join("\n"), ctx); ctx.inDirective -= 1; return h; };
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    const t = l.trim();
    if (isBlank(l)) { i += 1; continue; }

    if (/^:::\w+/.test(t)) {
      const d = readDirective(lines, i);
      i = d.next;
      if (d.name === "steps") {
        const steps = sections(d.inner, /^###\s+(.*)$/);
        out.push('<ol class="steps">');
        for (const s of steps) {
          const id = uid(plain(s.title));
          out.push(`<li class="step"><h3 class="step-title" id="${id}">${inline(s.title, ctx.root)}</h3><div class="step-body">${sub(s.lines)}</div></li>`);
        }
        out.push("</ol>");
      } else if (d.name === "tabs") {
        const tabs = sections(d.inner, /^@tab\s+(.*)$/);
        const g = (ctx.tabGroup += 1);
        out.push('<div class="tabs">');
        out.push(`<div class="tab-list" role="tablist">${tabs.map((tb, k) => `<button type="button" role="tab" id="tab-${g}-${k}" aria-controls="panel-${g}-${k}" aria-selected="${k === 0}" tabindex="${k === 0 ? 0 : -1}" data-tab="${escapeHtml(tb.title)}">${escapeHtml(tb.title)}</button>`).join("")}</div>`);
        tabs.forEach((tb, k) => {
          out.push(`<div class="tab-panel" role="tabpanel" id="panel-${g}-${k}" aria-labelledby="tab-${g}-${k}" data-tab="${escapeHtml(tb.title)}"><p class="tab-name">${escapeHtml(tb.title)}</p>${sub(tb.lines)}</div>`);
        });
        out.push("</div>");
      } else if (d.name === "cards") {
        out.push('<div class="cards">');
        for (const c of d.inner) {
          const m = /^\s*-\s+\[([^\]]+)\]\(([^)]+)\):?\s*(.*)$/.exec(c);
          if (m) out.push(`<a class="card" href="${escapeHtml(linkHref(m[2], ctx.root))}"><span class="card-title">${inline(m[1], ctx.root)}</span><span class="card-text">${inline(m[3], ctx.root)}</span></a>`);
        }
        out.push("</div>");
      } else {
        const kind = CALLOUTS[d.name] ? d.name : "note";
        const title = d.arg || CALLOUTS[kind];
        out.push(`<div class="callout ${kind}" role="note"><p class="callout-title">${inline(title, ctx.root)}</p>${sub(d.inner)}</div>`);
      }
      continue;
    }

    if (t.startsWith("```")) {
      const lang = t.slice(3).trim();
      const code = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) { code.push(lines[i]); i += 1; }
      i += 1;
      const base = Math.min(...code.filter((c) => !isBlank(c)).map(indentOf), Infinity);
      const body = code.map((c) => c.slice(Number.isFinite(base) ? base : 0)).join("\n");
      out.push(`<div class="code"${lang ? ` data-lang="${escapeHtml(lang)}"` : ""}><pre><code>${escapeHtml(body)}</code></pre></div>`);
      continue;
    }

    const h = /^(#{2,4})\s+(.*)$/.exec(t);
    if (h) {
      const level = h[1].length;
      const id = uid(plain(h[2]));
      if (level <= 3 && !ctx.inDirective) ctx.toc.push({ level, id, text: plain(h[2]) });
      out.push(`<h${level} id="${id}"><a class="anchor" href="#${id}" aria-hidden="true" tabindex="-1">#</a>${inline(h[2], ctx.root)}</h${level}>`);
      i += 1;
      continue;
    }

    if (t.startsWith("|") && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
      const row = (r) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const head = row(l);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) { rows.push(row(lines[i])); i += 1; }
      out.push(`<div class="table"><table><thead><tr>${head.map((c) => `<th>${inline(c, ctx.root)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c, ctx.root)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
      continue;
    }

    if (t.startsWith(">")) {
      const q = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) { q.push(lines[i].trim().replace(/^>\s?/, "")); i += 1; }
      out.push(`<blockquote>${sub(q)}</blockquote>`);
      continue;
    }

    const lm = LIST.exec(l);
    if (lm) {
      const base = lm[1].length;
      const ordered = /\d/.test(lm[2]);
      const items = [];
      while (i < lines.length) {
        const m = LIST.exec(lines[i]);
        if (m && m[1].length === base && /\d/.test(m[2]) === ordered) {
          items.push([m[3]]);
          i += 1;
          continue;
        }
        if (isBlank(lines[i])) {
          // A blank line ends the list unless the next line is indented under it or is another item.
          const nxt = lines[i + 1];
          if (nxt !== undefined && (indentOf(nxt) > base || (LIST.exec(nxt) && LIST.exec(nxt)[1].length === base))) { items.at(-1).push(""); i += 1; continue; }
          break;
        }
        if (indentOf(lines[i]) > base) { items.at(-1).push(lines[i].slice(Math.min(indentOf(lines[i]), base + (ordered ? 3 : 2)))); i += 1; continue; }
        break;
      }
      const tag = ordered ? "ol" : "ul";
      out.push(`<${tag}>${items.map((it) => {
        const rest = it.slice(1);
        if (!rest.some((x) => !isBlank(x))) return `<li>${inline(it[0], ctx.root)}</li>`;
        const firstBlock = [];
        let k = 0;
        while (k < rest.length && !isBlank(rest[k]) && !LIST.exec(rest[k]) && !rest[k].trim().startsWith("```") && !rest[k].trim().startsWith(":::")) { firstBlock.push(rest[k].trim()); k += 1; }
        return `<li>${inline([it[0], ...firstBlock].join(" "), ctx.root)}${sub(rest.slice(k))}</li>`;
      }).join("")}</${tag}>`);
      continue;
    }

    const para = [];
    while (i < lines.length && !isBlank(lines[i]) && !/^(#{2,4}\s|```|:::|>|\|)/.test(lines[i].trim()) && !LIST.exec(lines[i])) { para.push(lines[i].trim()); i += 1; }
    if (!para.length) { para.push(t); i += 1; }
    out.push(`<p>${inline(para.join(" "), ctx.root)}</p>`);
  }
  return out.join("\n");
}

/** Directives → plain Markdown, for the .md copies and "Copy page". */
export function toMarkdown(src, level = 3) {
  const h = "#".repeat(Math.min(6, level));
  const lines = String(src).replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let i = 0;
  let fence = false;
  while (i < lines.length) {
    const l = lines[i];
    const t = l.trim();
    if (t.startsWith("```")) fence = !fence;
    if (!fence && /^:::\w+/.test(t)) {
      const d = readDirective(lines, i);
      i = d.next;
      if (d.name === "steps") {
        sections(d.inner, /^###\s+(.*)$/).forEach((s, k) => out.push("", `${h} Step ${k + 1}: ${s.title}`, "", ...toMarkdown(s.lines.join("\n"), level + 1).trim().split("\n")));
        out.push("");
      } else if (d.name === "tabs") {
        for (const tb of sections(d.inner, /^@tab\s+(.*)$/)) out.push("", `${h} ${tb.title}`, "", ...toMarkdown(tb.lines.join("\n"), level + 1).trim().split("\n"));
        out.push("");
      } else if (d.name === "cards") {
        out.push(...d.inner);
      } else {
        const title = d.arg || CALLOUTS[d.name] || "Note";
        const body = toMarkdown(d.inner.join("\n")).trim().split("\n");
        out.push(`> **${title}:** ${body[0] ?? ""}`, ...body.slice(1).map((x) => (x ? `> ${x}` : ">")));
      }
      continue;
    }
    out.push(l);
    i += 1;
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n");
}
