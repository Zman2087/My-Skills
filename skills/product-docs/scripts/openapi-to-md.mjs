#!/usr/bin/env node
// Writes an API reference page (Markdown for the docs engine) from an OpenAPI 3.x file. No dependencies.
//
//   node openapi-to-md.mjs api/openapi.yaml > docs-src/content/api-reference.md
//   node openapi-to-md.mjs api/openapi.yaml --base-url https://api.example.com --title "API reference"
//
// One section per tag, one subsection per operation: method and path, what it does, parameters, request body
// fields, responses, and a curl example built from the schema (examples, defaults, then type placeholders).
// The page is generated: change the OpenAPI file (the contract), not the page.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { parseYaml } from "./lib/yaml.mjs";

const METHODS = ["get", "post", "put", "patch", "delete"];
const cell = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ").trim();

/** Follows a local $ref ("#/components/schemas/Note"). */
export function deref(spec, node, seen = new Set()) {
  if (!node || typeof node !== "object" || !node.$ref) return node;
  if (!node.$ref.startsWith("#/")) throw new Error(`only local $refs are supported: ${node.$ref}`);
  if (seen.has(node.$ref)) return {};
  seen.add(node.$ref);
  const target = node.$ref.slice(2).split("/").reduce((o, k) => o?.[k.replace(/~1/g, "/").replace(/~0/g, "~")], spec);
  if (!target) throw new Error(`unresolved $ref ${node.$ref}`);
  return deref(spec, target, seen);
}

const refName = (node) => (node?.$ref ? node.$ref.split("/").at(-1) : null);

/** A short type label: "string (uuid)", "integer 1–100", "Note[]", "string: low | high". */
export function typeLabel(spec, schema) {
  if (!schema) return "";
  if (schema.$ref) return refName(schema);
  const s = schema;
  if (s.enum) return `${s.type ?? "string"}: ${s.enum.join(" \\| ")}`;
  const t = Array.isArray(s.type) ? s.type.filter((x) => x !== "null").join(" or ") + (s.type.includes("null") ? ", nullable" : "") : s.type;
  if (t === "array" || s.items) return `${typeLabel(spec, s.items) || "any"}[]`;
  const bits = [];
  if (s.format) bits.push(s.format);
  if (s.minimum !== undefined || s.maximum !== undefined) bits.push(`${s.minimum ?? ""}–${s.maximum ?? ""}`);
  if (s.minLength !== undefined || s.maxLength !== undefined) bits.push(`${s.minLength ?? 0}–${s.maxLength ?? "∞"} chars`);
  if (s.nullable) bits.push("nullable");
  return `${t ?? (s.oneOf || s.anyOf ? "one of" : "object")}${bits.length ? ` (${bits.join(", ")})` : ""}`;
}

/** An example value for a schema: example, default, first enum value, then a placeholder by type. */
export function sample(spec, schema, depth = 0, mode = "response") {
  const s = deref(spec, schema);
  if (!s || depth > 6) return null;
  if (s.example !== undefined) return s.example;
  if (s.examples?.length) return s.examples[0];
  if (s.default !== undefined) return s.default;
  if (s.enum) return s.enum[0];
  if (s.oneOf || s.anyOf) return sample(spec, (s.oneOf || s.anyOf)[0], depth + 1, mode);
  const type = Array.isArray(s.type) ? s.type.find((x) => x !== "null") : s.type;
  if (type === "array" || s.items) return [sample(spec, s.items, depth + 1, mode)];
  if (type === "object" || s.properties) {
    const o = {};
    for (const [k, v] of Object.entries(s.properties ?? {})) {
      const d = deref(spec, v);
      if ((mode === "request" && d?.readOnly) || (mode === "response" && d?.writeOnly)) continue;
      o[k] = sample(spec, v, depth + 1, mode);
    }
    return o;
  }
  if (type === "integer" || type === "number") return s.minimum ?? 1;
  if (type === "boolean") return true;
  if (s.format === "uuid") return "0190c0de-0000-7000-8000-000000000001";
  if (s.format === "date-time") return "2026-01-01T09:00:00Z";
  if (s.format === "uri") return "https://example.com";
  return "string";
}

function fieldsTable(spec, schema) {
  const s = deref(spec, schema);
  if (!s?.properties) return "";
  const req = new Set(s.required ?? []);
  const rows = Object.entries(s.properties).map(([k, v]) => {
    const d = deref(spec, v);
    return `| \`${k}\` | ${cell(typeLabel(spec, v))} | ${req.has(k) ? "yes" : "no"} | ${cell(d?.description)} |`;
  });
  return ["| Field | Type | Required | Description |", "|---|---|---|---|", ...rows].join("\n");
}

function curl(spec, method, path, op, baseUrl) {
  let url = baseUrl + path.replace(/\{(\w+)\}/g, (_, n) => {
    const p = (op.parameters ?? []).map((x) => deref(spec, x)).find((x) => x.name === n);
    return String(sample(spec, p?.schema) ?? n);
  });
  const lines = [`curl -sS${method === "get" ? "" : ` -X ${method.toUpperCase()}`} '${url}'`];
  if (op.security?.length || spec.security?.length) lines.push(`  -H 'Authorization: Bearer $TOKEN'`);
  const body = deref(spec, op.requestBody);
  const json = body?.content?.["application/json"];
  if (json) {
    lines.push("  -H 'Content-Type: application/json'");
    lines.push(`  -d '${JSON.stringify(sample(spec, json.schema, 0, "request"))}'`);
  }
  return lines.join(" \\\n");
}

/** Renders the whole reference page. */
export function toMarkdown(spec, { title = "API reference", baseUrl } = {}) {
  const base = (baseUrl ?? spec.servers?.[0]?.url ?? "http://localhost:8080").replace(/\/$/, "");
  const out = [
    "---",
    `title: ${title}`,
    `description: Every endpoint of the ${spec.info?.title ?? "service"} API (version ${spec.info?.version ?? "unversioned"}), with parameters, responses and examples.`,
    "---",
    "",
    ":::note Generated",
    "This page is generated from `api/openapi.yaml`. Change the contract, then rebuild the docs.",
    ":::",
    "",
  ];
  if (spec.info?.description) out.push(spec.info.description.trim(), "");
  out.push(`Base URL: \`${base}\``, "");

  const ops = [];
  for (const [path, item] of Object.entries(spec.paths ?? {})) {
    for (const m of METHODS) if (item[m]) ops.push({ path, method: m, op: { ...item[m], parameters: [...(item.parameters ?? []), ...(item[m].parameters ?? [])] } });
  }
  const tagOrder = [...(spec.tags ?? []).map((t) => t.name), ...ops.flatMap((o) => o.op.tags ?? ["other"])];
  const tags = [...new Set(tagOrder)].filter((t) => ops.some((o) => (o.op.tags ?? ["other"]).includes(t)));

  for (const tag of tags) {
    const tagInfo = (spec.tags ?? []).find((t) => t.name === tag);
    out.push(`## ${tag[0].toUpperCase()}${tag.slice(1)}`, "");
    if (tagInfo?.description) out.push(tagInfo.description.trim(), "");
    for (const { path, method, op } of ops.filter((o) => (o.op.tags ?? ["other"])[0] === tag)) {
      out.push(`### ${op.summary ?? `${method.toUpperCase()} ${path}`}`, "");
      out.push("```http", `${method.toUpperCase()} ${path}`, "```", "");
      if (op.description) out.push(op.description.trim(), "");
      const params = op.parameters.map((p) => deref(spec, p));
      if (params.length) {
        out.push("| Parameter | In | Type | Required | Description |", "|---|---|---|---|---|");
        for (const p of params) out.push(`| \`${p.name}\` | ${p.in} | ${cell(typeLabel(spec, p.schema))}${p.schema?.default !== undefined ? `, default \`${p.schema.default}\`` : ""} | ${p.required ? "yes" : "no"} | ${cell(p.description)} |`);
        out.push("");
      }
      const body = deref(spec, op.requestBody);
      const json = body?.content?.["application/json"];
      if (json) {
        out.push(`**Request body** (\`application/json\`${body.required ? ", required" : ""}): ${refName(json.schema) ? `\`${refName(json.schema)}\`` : ""}`, "");
        const t = fieldsTable(spec, json.schema);
        if (t) out.push(t, "");
      }
      out.push("| Status | Meaning |", "|---|---|");
      for (const [code, r] of Object.entries(op.responses ?? {})) {
        const res = deref(spec, r);
        const schema = Object.values(res?.content ?? {})[0]?.schema;
        const name = refName(schema) ?? (schema && schema.type !== "object" ? typeLabel(spec, schema) : "");
        out.push(`| ${code} | ${cell(res?.description)}${name ? ` (\`${name}\`)` : ""} |`);
      }
      out.push("", "```bash", curl(spec, method, path, op, base), "```", "");
      const ok = Object.entries(op.responses ?? {}).find(([c]) => /^2/.test(c));
      const okSchema = ok && Object.values(deref(spec, ok[1])?.content ?? {})[0]?.schema;
      if (okSchema) out.push(`Example response (${ok[0]}):`, "", "```json", JSON.stringify(sample(spec, okSchema), null, 2), "```", "");
    }
  }

  const schemas = Object.entries(spec.components?.schemas ?? {});
  if (schemas.length) {
    out.push("## Schemas", "");
    for (const [name, schema] of schemas) {
      out.push(`### ${name}`, "");
      if (schema.description) out.push(schema.description.trim(), "");
      out.push(fieldsTable(spec, schema) || `\`${typeLabel(spec, schema)}\``, "");
    }
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}

export function load(file) {
  const text = readFileSync(file, "utf8");
  return file.endsWith(".json") ? JSON.parse(text) : parseYaml(text);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
  const title = opt("--title");
  const baseUrl = opt("--base-url");
  if (!args[0]) { console.error("usage: openapi-to-md.mjs <openapi.yaml|json> [--title T] [--base-url URL]"); process.exit(2); }
  try { process.stdout.write(toMarkdown(load(args[0]), { title, baseUrl })); }
  catch (e) { console.error(`openapi-to-md: ${e.message}`); process.exit(1); }
}
