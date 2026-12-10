// A small YAML reader with no dependencies, enough for OpenAPI files: block mappings and sequences, flow
// collections ({ a: 1 }, [a, b]), plain, single- and double-quoted scalars, | and > block scalars, and comments.
// Not supported (throws or reads literally): anchors/aliases, tags, multi-document streams, complex keys.

const NUM = /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/;

/** Turns a plain scalar into a JS value. */
function scalar(s) {
  const t = s.trim();
  if (t === "" || t === "~" || t === "null") return null;
  if (t === "true") return true;
  if (t === "false") return false;
  if (NUM.test(t) && !/^0\d/.test(t)) return Number(t);
  if (t.startsWith('"')) return JSON.parse(t);
  if (t.startsWith("'")) return t.slice(1, -1).replace(/''/g, "'");
  if (t.startsWith("&") || t.startsWith("*") || t.startsWith("!")) throw new Error(`YAML anchors, aliases and tags are not supported: ${t}`);
  return t;
}

/** Strips a trailing comment that is outside quotes. */
function stripComment(line) {
  let q = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === q && !(q === '"' && line[i - 1] === "\\")) q = null; }
    else if (c === '"' || c === "'") q = c;
    else if (c === "#" && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i).trimEnd();
  }
  return line.trimEnd();
}

/** Parses a flow collection or scalar such as { a: 1, b: [x, "y"] }. */
export function parseFlow(src) {
  let i = 0;
  const ws = () => { while (i < src.length && /\s/.test(src[i])) i++; };
  function value() {
    ws();
    if (src[i] === "{") {
      i++; const o = {};
      for (;;) {
        ws(); if (i >= src.length) throw new Error(`YAML: unclosed { in ${src}`);
        if (src[i] === "}") { i++; return o; }
        const k = token(":,}"); if (src[i] === ":") { i++; o[k] = value(); } else o[k] = null; ws();
        if (src[i] === ",") i++;
      }
    }
    if (src[i] === "[") {
      i++; const a = [];
      for (;;) {
        ws(); if (i >= src.length) throw new Error(`YAML: unclosed [ in ${src}`);
        if (src[i] === "]") { i++; return a; }
        a.push(value()); ws();
        if (src[i] === ",") i++;
      }
    }
    return scalar(token(",]}"));
  }
  function token(stops) {
    ws();
    if (src[i] === '"' || src[i] === "'") {
      const q = src[i]; let j = i + 1;
      while (j < src.length && !(src[j] === q && !(q === '"' && src[j - 1] === "\\"))) j++;
      const raw = src.slice(i, j + 1); i = j + 1;
      return stops.startsWith(":") ? scalar(raw) : raw;
    }
    let j = i;
    while (j < src.length && !stops.includes(src[j])) j++;
    const raw = src.slice(i, j).trim(); i = j;
    return raw;
  }
  const v = value();
  return v;
}

/** Parses a YAML document into plain objects, arrays and scalars. */
export function parseYaml(text) {
  const lines = text.replace(/\r\n?/g, "\n").replace(/\t/g, "  ").split("\n");
  let i = 0;
  const indentOf = (l) => l.length - l.trimStart().length;
  const blank = (l) => l.trim() === "" || l.trim().startsWith("#") || l.trim() === "---";
  const skip = () => { while (i < lines.length && blank(lines[i])) i++; };

  function blockScalar(style, parentIndent) {
    const out = [];
    let ind = null;
    while (i < lines.length) {
      const l = lines[i];
      if (l.trim() === "") { out.push(""); i++; continue; }
      const n = indentOf(l);
      if (n <= parentIndent) break;
      if (ind === null) ind = n;
      out.push(l.slice(ind)); i++;
    }
    while (out.length && out[out.length - 1] === "") out.pop();
    const keep = style.includes("-") ? "" : "\n";
    if (style.startsWith(">")) return out.join("\n").replace(/([^\n])\n(?=[^\n ])/g, "$1 ") + keep;
    return out.join("\n") + keep;
  }

  function inlineValue(rest, indent) {
    const v = rest.trim();
    if (v === "") { skip(); return i < lines.length && indentOf(lines[i]) > indent ? node(indentOf(lines[i])) : (i < lines.length && indentOf(lines[i]) === indent && lines[i].trim().startsWith("- ") ? node(indent) : null); }
    if (v === "|" || v === ">" || /^[|>][-+]?$/.test(v)) return blockScalar(v, indent);
    if (v.startsWith("{") || v.startsWith("[")) {
      let flow = v;
      const depth = (x) => (x.replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, "").match(/[{[]/g) || []).length - (x.replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, "").match(/[}\]]/g) || []).length;
      while (depth(flow) > 0 && i < lines.length) flow += " " + stripComment(lines[i++]).trim();
      return parseFlow(flow);
    }
    return scalar(v);
  }

  function node(indent) {
    skip();
    const first = stripComment(lines[i]).trim();
    if (first.startsWith("- ") || first === "-") {
      const arr = [];
      while (i < lines.length) {
        skip(); if (i >= lines.length) break;
        const l = stripComment(lines[i]);
        if (indentOf(l) !== indent || !(l.trim().startsWith("- ") || l.trim() === "-")) break;
        const rest = l.trim().slice(1).trimStart();
        if (/^[^\s"'{[][^:]*:(\s|$)/.test(rest) || /^["'][^"']*["']:(\s|$)/.test(rest)) {
          // "- key: value" starts a mapping whose keys sit at the dash's indent + 2
          lines[i] = " ".repeat(indent + 2) + rest;
          arr.push(node(indent + 2));
        } else { i++; arr.push(inlineValue(rest, indent)); }
      }
      return arr;
    }
    const obj = {};
    while (i < lines.length) {
      skip(); if (i >= lines.length) break;
      const l = stripComment(lines[i]);
      if (indentOf(l) !== indent) break;
      const t = l.trim();
      if (t.startsWith("- ")) break;
      const m = /^("(?:[^"\\]|\\.)*"|'[^']*'|[^:]+?):(\s+(.*))?$/.exec(t);
      if (!m) throw new Error(`YAML line ${i + 1}: cannot read "${t}"`);
      const key = String(scalar(m[1]));
      i++;
      obj[key] = inlineValue(m[3] ?? "", indent);
    }
    return obj;
  }

  skip();
  if (i >= lines.length) return null;
  return node(indentOf(lines[i]));
}
