import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseYaml } from "../lib/yaml.mjs";
import { sample, toMarkdown as apiMd, typeLabel } from "../openapi-to-md.mjs";
import { behaviour, connect, inspect, toMarkdown as mcpMd } from "../mcp-to-md.mjs";
import { helpText, toMarkdown as cliMd } from "../cli-to-md.mjs";

test("yaml: block maps, sequences of maps, flow collections, block scalars, comments, quoting", () => {
  const y = parseYaml(`
a: 1            # comment
b: "x # not a comment"
c: [one, 'two', { k: v, n: 2 }]
d:
  - name: limit
    in: query
  - plain
e: |
  line one
  line two
f: { description: "RFC 3339, UTC", flag }
g: 007
`);
  assert.deepEqual(y, { a: 1, b: "x # not a comment", c: ["one", "two", { k: "v", n: 2 }], d: [{ name: "limit", in: "query" }, "plain"], e: "line one\nline two\n", f: { description: "RFC 3339, UTC", flag: null }, g: "007" });
  assert.throws(() => parseYaml("a: *ref"), /anchors/);
});

const SPEC = parseYaml(`
openapi: 3.1.0
info: { title: Notes, version: 1.2.0, description: Notes API. }
servers: [{ url: "https://api.example.com" }]
tags: [{ name: notes, description: Your notes. }]
paths:
  /v1/notes/{id}:
    parameters:
      - { name: id, in: path, required: true, schema: { type: string, format: uuid } }
    get:
      tags: [notes]
      summary: Get a note
      responses:
        "200": { description: The note., content: { application/json: { schema: { $ref: "#/components/schemas/Note" } } } }
        "404": { $ref: "#/components/responses/Problem" }
    patch:
      tags: [notes]
      summary: Update a note
      requestBody:
        required: true
        content: { application/json: { schema: { $ref: "#/components/schemas/NotePatch" } } }
      responses:
        "200": { description: Updated. }
components:
  responses:
    Problem: { description: Problem details., content: { application/problem+json: { schema: { type: object } } } }
  schemas:
    Note:
      type: object
      required: [id, title]
      properties:
        id: { type: string, format: uuid, readOnly: true }
        title: { type: string, minLength: 1, maxLength: 200, description: Short title. }
        tags: { type: array, items: { type: string } }
    NotePatch:
      type: object
      properties:
        title: { type: string, example: Groceries }
`);

test("openapi: type labels, samples and a reference page with params, body, responses and curl", () => {
  assert.equal(typeLabel(SPEC, SPEC.components.schemas.Note.properties.title), "string (1–200 chars)");
  assert.equal(typeLabel(SPEC, SPEC.components.schemas.Note.properties.tags), "string[]");
  assert.deepEqual(sample(SPEC, { $ref: "#/components/schemas/NotePatch" }), { title: "Groceries" });
  assert.deepEqual(Object.keys(sample(SPEC, { $ref: "#/components/schemas/Note" })), ["id", "title", "tags"]);
  assert.deepEqual(Object.keys(sample(SPEC, { $ref: "#/components/schemas/Note" }, 0, "request")), ["title", "tags"]);
  const md = apiMd(SPEC);
  assert.match(md, /^---\ntitle: API reference\ndescription: Every endpoint of the Notes API \(version 1\.2\.0\)/);
  assert.match(md, /## Notes\n\nYour notes\./);
  assert.match(md, /### Get a note\n\n```http\nGET \/v1\/notes\/\{id\}\n```/);
  assert.match(md, /\| `id` \| path \| string \(uuid\) \| yes \|/);
  assert.match(md, /\| 404 \| Problem details\. \|/);
  assert.match(md, /curl -sS -X PATCH 'https:\/\/api\.example\.com\/v1\/notes\/0190c0de-0000-7000-8000-000000000001' \\\n  -H 'Content-Type: application\/json' \\\n  -d '\{"title":"Groceries"\}'/);
  assert.match(md, /\| `title` \| string \(1–200 chars\) \| yes \| Short title\. \|/);
});

const FAKE_MCP = `
const rl = require("node:readline").createInterface({ input: process.stdin });
const send = (m) => process.stdout.write(JSON.stringify(m) + "\\n");
rl.on("line", (l) => {
  const m = JSON.parse(l);
  if (m.id === undefined) return;
  const r = {
    initialize: { protocolVersion: "2025-06-18", serverInfo: { name: "notes-mcp", version: "0.1.0" }, capabilities: { tools: {}, resources: {}, prompts: {} } },
    "tools/list": m.params.cursor ? { tools: [{ name: "delete_note", description: "Deletes a note.", inputSchema: { type: "object", properties: { id: { type: "string", format: "uuid" } }, required: ["id"] }, annotations: { destructiveHint: true } }] }
      : { tools: [{ name: "list_notes", title: "List notes", description: "Lists notes, newest first.", inputSchema: { type: "object", properties: { limit: { type: "integer", minimum: 1, maximum: 100, default: 20 } } }, outputSchema: { type: "object", properties: { items: {}, next_cursor: {} } }, annotations: { readOnlyHint: true, openWorldHint: false } }], nextCursor: "p2" },
    "resources/list": { resources: [] },
    "resources/templates/list": { resourceTemplates: [{ uriTemplate: "notes://{id}", name: "note", description: "One note as JSON." }] },
    "prompts/list": { prompts: [{ name: "summarise_notes", description: "Summarise recent notes.", arguments: [{ name: "limit" }] }] },
  }[m.method];
  send(r ? { jsonrpc: "2.0", id: m.id, result: r } : { jsonrpc: "2.0", id: m.id, error: { code: -32601, message: "no" } });
});`;

test("mcp: handshake, paginated tools, templates and prompts become a reference page", async () => {
  const dir = mkdtempSync(join(tmpdir(), "mcp-"));
  writeFileSync(join(dir, "server.cjs"), FAKE_MCP);
  const rpc = connect(process.execPath, [join(dir, "server.cjs")]);
  const info = await inspect(rpc);
  rpc.close();
  assert.deepEqual(info.tools.map((t) => t.name), ["list_notes", "delete_note"]);
  const md = mcpMd(info);
  assert.match(md, /\| \[`list_notes`\]\(#list_notes\) \| List notes \| read-only \|/);
  assert.match(md, /\| \[`delete_note`\]\(#delete_note\) \| Deletes a note \| \*\*destructive\*\* \|/);
  assert.match(md, /\| `limit` \| integer \(1–100\), default `20` \| no \|/);
  assert.match(md, /Returns structured content with: `items`, `next_cursor`\./);
  assert.match(md, /\| `notes:\/\/\{id\}` \| note \| One note as JSON\. \|/);
  assert.match(md, /\| `summarise_notes` \| `limit` \*optional\* \|/);
  assert.equal(behaviour({ destructiveHint: false, idempotentHint: true }), "writes (not destructive), idempotent");
});

test("mcp: a server that exits early gives a clear error", async () => {
  const rpc = connect(process.execPath, ["-e", "process.exit(3)"]);
  await assert.rejects(inspect(rpc), /exited \(code 3\)/);
});

test("cli: help output becomes a page, one section per command", () => {
  const dir = mkdtempSync(join(tmpdir(), "cli-"));
  writeFileSync(join(dir, "cli.cjs"), 'const a=process.argv.slice(2); console.log(a[0]==="--help" ? "usage: notes <command>" : `usage: notes ${a[0]} [flags]`);');
  const cmd = [process.execPath, join(dir, "cli.cjs")];
  const md = cliMd("notes", helpText(cmd, ["--help"]), [["list", helpText(cmd, ["list", "--help"])]]);
  assert.match(md, /## Overview\n\n```text\nusage: notes <command>\n```/);
  assert.match(md, /## notes list\n\n```text\nusage: notes list \[flags\]\n```/);
});

test("MCP tool links match the docs engine's heading ids", async () => {
  const { anchor } = await import("../mcp-to-md.mjs");
  const { slugify } = await import("../../engine/markdown.mjs");
  for (const name of ["list_notes", "getNote", "delete-note"]) assert.equal(anchor(name), slugify(name));
});
